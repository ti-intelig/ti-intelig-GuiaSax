/**
 * Real-Time Musical Key Detector (Web Audio API FFT -> Harmonic Chromagram -> Krumhansl-Schmuckler)
 * Analyzes live band audio from the tablet/phone microphone and identifies the concert key (Major / Minor).
 */

export interface KeyDetectionCandidate {
  pitchClass: number; // 0 = C ... 11 = B
  mode: 'major' | 'minor';
  score: number; // Pearson correlation (-1..1)
}

export interface KeyDetectionUpdate {
  status: 'listening' | 'detected';
  level: number; // 0..1 normalized input volume
  chroma: number[]; // 12 pitch-class energies (0..1)
  primary: KeyDetectionCandidate | null;
  secondary: KeyDetectionCandidate | null;
  confidence: number; // 0..100
  signalSeconds: number;
}

// Empirically validated Temperley / Krumhansl-Kessler tonal key profiles (C=0..B=11)
const MAJOR_PROFILE = [
  6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88,
];

const MINOR_PROFILE = [
  6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17,
];

function pearsonCorrelation(x: number[], y: number[]): number {
  const n = x.length;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += x[i];
    sumY += y[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;

  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i] - meanX;
    const dy = y[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const den = Math.sqrt(denX * denY);
  return den === 0 ? 0 : num / den;
}

function rotateProfile(profile: number[], rootPitchClass: number): number[] {
  const rotated = new Array<number>(12);
  for (let i = 0; i < 12; i++) {
    rotated[(i + rootPitchClass) % 12] = profile[i];
  }
  return rotated;
}

function rankKeys(chroma: number[]): KeyDetectionCandidate[] {
  const candidates: KeyDetectionCandidate[] = [];

  for (let pc = 0; pc < 12; pc++) {
    candidates.push({
      pitchClass: pc,
      mode: 'major',
      score: pearsonCorrelation(chroma, rotateProfile(MAJOR_PROFILE, pc)),
    });
    candidates.push({
      pitchClass: pc,
      mode: 'minor',
      score: pearsonCorrelation(chroma, rotateProfile(MINOR_PROFILE, pc)),
    });
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates;
}

export class LiveKeyDetector {
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private analyser: AnalyserNode | null = null;
  private rafId: number | null = null;
  private running = false;

  // Smoothed 12-pitch-class accumulator
  private chromaAccum = new Float64Array(12);
  private bassChromaAccum = new Float64Array(12);
  private signalSeconds = 0;
  private lastFrameTime = 0;
  private lastEmitTime = 0;

  public async start(
    onUpdate: (update: KeyDetectionUpdate) => void,
    onError: (message: string) => void
  ): Promise<boolean> {
    this.stop();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      onError('Seu navegador não suporta acesso ao microfone neste dispositivo.');
      return false;
    }

    try {
      // Disable voice speech filters so musical chords & bass remain intact
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
        });
      } catch {
        this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }

      const source = this.ctx.createMediaStreamSource(this.stream);
      this.analyser = this.ctx.createAnalyser();
      // High FFT size gives ~2.9 Hz resolution at 48kHz to cleanly resolve bass & low-mid notes
      this.analyser.fftSize = 16384;
      this.analyser.smoothingTimeConstant = 0.65;
      source.connect(this.analyser);

      this.chromaAccum.fill(0);
      this.bassChromaAccum.fill(0);
      this.signalSeconds = 0;
      this.running = true;
      this.lastFrameTime = performance.now();
      this.lastEmitTime = 0;

      const freqData = new Float32Array(this.analyser.frequencyBinCount);
      const timeData = new Float32Array(this.analyser.fftSize);

      const loop = (now: number) => {
        if (!this.running || !this.analyser || !this.ctx) return;

        const dt = Math.min(0.15, Math.max(0.01, (now - this.lastFrameTime) / 1000));
        this.lastFrameTime = now;

        // 1. Measure input RMS volume
        this.analyser.getFloatTimeDomainData(timeData);
        let sumSq = 0;
        const stepStride = 4;
        for (let i = 0; i < timeData.length; i += stepStride) {
          const v = timeData[i];
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / (timeData.length / stepStride));
        const level = Math.min(1, rms * 5.5);

        // 2. Extract Harmonic Chromagram when musical sound is present
        if (rms > 0.008) {
          this.analyser.getFloatFrequencyData(freqData);
          const sampleRate = this.ctx.sampleRate;
          const binHz = sampleRate / this.analyser.fftSize;

          // Focus on musical pitch range: 62 Hz (B1) to 1480 Hz (F#6)
          const minBin = Math.max(1, Math.floor(62 / binHz));
          const maxBin = Math.min(freqData.length - 1, Math.ceil(1480 / binHz));

          // Find peak dB in musical range to set an adaptive noise gate
          let peakDb = -100;
          for (let b = minBin; b <= maxBin; b++) {
            if (freqData[b] > peakDb) peakDb = freqData[b];
          }

          if (peakDb > -74) {
            const thresholdDb = Math.max(-78, peakDb - 26);
            const frameChroma = new Float64Array(12);
            const frameBass = new Float64Array(12);
            let frameEnergy = 0;

            for (let b = minBin; b <= maxBin; b++) {
              const db = freqData[b];
              if (db < thresholdDb) continue;

              // Local spectral peak check reduces broadband percussion/noise leakage
              if (
                b > minBin &&
                b < maxBin &&
                (db < freqData[b - 1] - 0.5 || db < freqData[b + 1] - 0.5)
              ) {
                continue;
              }

              const freq = b * binHz;
              const exactMidi = 69 + 12 * Math.log2(freq / 440);
              const nearestMidi = Math.round(exactMidi);
              const dist = Math.abs(exactMidi - nearestMidi);

              // Ignore out-of-tune noise between semitones
              if (dist > 0.34) continue;

              const tuningWeight = Math.cos((dist / 0.34) * (Math.PI / 2));
              const linearAmp = Math.pow(10, (db - peakDb) / 20);
              const pc = ((nearestMidi % 12) + 12) % 12;

              // Emphasize bass & mid-range fundamentals (harmonic root gravity)
              const bandWeight = freq < 260 ? 1.55 : freq < 650 ? 1.15 : 0.72;
              const energy = linearAmp * tuningWeight * bandWeight;

              frameChroma[pc] += energy;
              if (freq < 230) {
                frameBass[pc] += energy;
              }
              frameEnergy += energy;
            }

            if (frameEnergy > 0.05) {
              // Normalize frame so loud bursts don't overwhelm steady chords
              const decay = Math.exp(-dt / 5.5); // ~5.5s musical memory window
              for (let pc = 0; pc < 12; pc++) {
                this.chromaAccum[pc] =
                  this.chromaAccum[pc] * decay + (frameChroma[pc] / frameEnergy) * dt * 2.2;
                this.bassChromaAccum[pc] =
                  this.bassChromaAccum[pc] * decay + (frameBass[pc] / frameEnergy) * dt * 1.4;
              }
              this.signalSeconds = Math.min(30, this.signalSeconds + dt);
            }
          }
        }

        // Emit UI update at ~10 Hz to stay smooth and battery-friendly on tablets
        if (now - this.lastEmitTime >= 100) {
          this.lastEmitTime = now;

          // Combine general harmonic chroma + subtle bass root weight
          const combined = new Array<number>(12);
          let maxVal = 0;
          for (let pc = 0; pc < 12; pc++) {
            const val = this.chromaAccum[pc] + this.bassChromaAccum[pc] * 0.25;
            combined[pc] = val;
            if (val > maxVal) maxVal = val;
          }

          const normalizedChroma =
            maxVal > 0 ? combined.map((v) => v / maxVal) : new Array<number>(12).fill(0);

          let primary: KeyDetectionCandidate | null = null;
          let secondary: KeyDetectionCandidate | null = null;
          let confidence = 0;

          if (maxVal > 0.02 && this.signalSeconds >= 0.7) {
            const ranked = rankKeys(normalizedChroma);
            primary = ranked[0] ?? null;
            secondary = ranked[1] ?? null;

            if (primary && primary.score > 0.28) {
              const margin = secondary ? Math.max(0, primary.score - secondary.score) : 0.15;
              const timeFactor = Math.min(1, this.signalSeconds / 2.6);
              const rawConf = (primary.score * 0.65 + Math.min(0.35, margin * 1.8)) * timeFactor;
              confidence = Math.round(Math.min(99, Math.max(15, rawConf * 100)));
            }
          }

          onUpdate({
            status: primary && confidence >= 52 ? 'detected' : 'listening',
            level,
            chroma: normalizedChroma,
            primary,
            secondary,
            confidence,
            signalSeconds: this.signalSeconds,
          });
        }

        this.rafId = window.requestAnimationFrame(loop);
      };

      this.rafId = window.requestAnimationFrame(loop);
      return true;
    } catch (err) {
      this.stop();
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        onError('Permissão do microfone negada. Libere o microfone nas configurações do navegador.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        onError('Nenhum microfone encontrado neste dispositivo.');
      } else {
        onError('Não foi possível acessar o microfone. Verifique se outro app não está usando o áudio.');
      }
      return false;
    }
  }

  public resetMemory() {
    this.chromaAccum.fill(0);
    this.bassChromaAccum.fill(0);
    this.signalSeconds = 0;
  }

  public stop() {
    this.running = false;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.analyser = null;
  }
}

export const liveKeyDetector = new LiveKeyDetector();
