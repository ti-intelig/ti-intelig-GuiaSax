/**
 * Real-time precision chromatic pitch detector for saxophone & band instruments.
 * Uses Normalized Square Difference Function (McLeod Pitch Method / YIN-style)
 * with parabolic peak interpolation for sub-cent accuracy and octave-jump resistance.
 */

export interface TunerReading {
  frequency: number;
  soundingMidi: number;
  cents: number; // -50 to +50
  clarity: number; // 0 to 1
  level: number; // 0 to 1 normalized input loudness
  inTune: boolean;
}

export interface TunerStatusUpdate {
  reading: TunerReading | null;
  level: number;
  isSilent: boolean;
}

const MIN_FREQ_HZ = 62; // Low B1 / Baritone sax low range
const MAX_FREQ_HZ = 1350; // Above Soprano altissimo F6
const CLARITY_THRESHOLD = 0.78;
const SILENCE_RMS_THRESHOLD = 0.011;

/**
 * Computes fundamental frequency & clarity using the McLeod Normalized Square Difference Function (NSDF).
 */
function detectPitchNSDF(
  buffer: Float32Array,
  sampleRate: number
): { frequency: number; clarity: number; rms: number } | null {
  const size = buffer.length;

  // Compute RMS & remove DC offset
  let mean = 0;
  for (let i = 0; i < size; i++) {
    mean += buffer[i];
  }
  mean /= size;

  let sumSq = 0;
  for (let i = 0; i < size; i++) {
    const v = buffer[i] - mean;
    buffer[i] = v;
    sumSq += v * v;
  }
  const rms = Math.sqrt(sumSq / size);
  if (rms < SILENCE_RMS_THRESHOLD) {
    return null;
  }

  const minLag = Math.max(8, Math.floor(sampleRate / MAX_FREQ_HZ));
  const maxLag = Math.min(Math.floor(size / 2), Math.ceil(sampleRate / MIN_FREQ_HZ));
  if (maxLag <= minLag) return null;

  const nsdf = new Float32Array(maxLag + 1);

  for (let tau = minLag; tau <= maxLag; tau++) {
    let acf = 0;
    let divisor = 0;
    const limit = size - tau;
    for (let i = 0; i < limit; i++) {
      const x1 = buffer[i];
      const x2 = buffer[i + tau];
      acf += x1 * x2;
      divisor += x1 * x1 + x2 * x2;
    }
    nsdf[tau] = divisor > 0 ? (2 * acf) / divisor : 0;
  }

  // Find positive local maxima after the first negative-to-positive zero crossing
  const keyMaxima: { lag: number; val: number }[] = [];
  let inPositiveSegment = false;
  let passedFirstZero = false;
  let currentMaxLag = 0;
  let currentMaxVal = -Infinity;

  for (let tau = minLag; tau <= maxLag; tau++) {
    const val = nsdf[tau];
    if (!passedFirstZero) {
      if (val <= 0) {
        passedFirstZero = true;
      }
      continue;
    }

    if (val > 0) {
      if (!inPositiveSegment) {
        inPositiveSegment = true;
        currentMaxLag = tau;
        currentMaxVal = val;
      } else if (val > currentMaxVal) {
        currentMaxVal = val;
        currentMaxLag = tau;
      }
    } else if (inPositiveSegment) {
      keyMaxima.push({ lag: currentMaxLag, val: currentMaxVal });
      inPositiveSegment = false;
    }
  }
  if (inPositiveSegment) {
    keyMaxima.push({ lag: currentMaxLag, val: currentMaxVal });
  }

  if (keyMaxima.length === 0) return null;

  // Global highest peak
  let globalMax = -Infinity;
  for (const m of keyMaxima) {
    if (m.val > globalMax) globalMax = m.val;
  }
  if (globalMax < CLARITY_THRESHOLD) return null;

  // Pick the FIRST key maximum that is within 90% of globalMax (avoids sub-harmonic / octave errors)
  const threshold = globalMax * 0.9;
  const chosen = keyMaxima.find((m) => m.val >= threshold) ?? keyMaxima[0];

  // Parabolic interpolation around chosen.lag for sub-sample precision
  let refinedLag = chosen.lag;
  if (chosen.lag > minLag && chosen.lag < maxLag) {
    const y1 = nsdf[chosen.lag - 1];
    const y2 = nsdf[chosen.lag];
    const y3 = nsdf[chosen.lag + 1];
    const denom = 2 * (y1 - 2 * y2 + y3);
    if (Math.abs(denom) > 1e-9) {
      const delta = (y1 - y3) / denom;
      if (Math.abs(delta) < 1) {
        refinedLag = chosen.lag + delta;
      }
    }
  }

  const frequency = sampleRate / refinedLag;
  if (!Number.isFinite(frequency) || frequency < MIN_FREQ_HZ || frequency > MAX_FREQ_HZ) {
    return null;
  }

  return {
    frequency,
    clarity: Math.max(0, Math.min(1, chosen.val)),
    rms,
  };
}

class LiveChromaticTuner {
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private rafId: number | null = null;
  private timeBuffer: Float32Array<ArrayBuffer> | null = null;

  private a4Hz = 440;
  private smoothedFreq: number | null = null;
  private lastSignalTime = 0;
  private recentMidis: number[] = [];

  setReferenceA4(hz: number) {
    this.a4Hz = Math.max(415, Math.min(466, Math.round(hz)));
  }

  async start(
    onUpdate: (update: TunerStatusUpdate) => void,
    initialA4Hz = 440
  ): Promise<void> {
    this.stop();
    this.a4Hz = initialA4Hz;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Este navegador não oferece suporte ao microfone.');
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 4096;
    analyser.smoothingTimeConstant = 0;
    source.connect(analyser);

    this.ctx = ctx;
    this.stream = stream;
    this.source = source;
    this.analyser = analyser;
    this.timeBuffer = new Float32Array(new ArrayBuffer(analyser.fftSize * 4));
    this.smoothedFreq = null;
    this.recentMidis = [];
    this.lastSignalTime = 0;

    let lastEmit = 0;

    const tick = (now: number) => {
      if (!this.analyser || !this.timeBuffer || !this.ctx) return;

      // Throttle UI updates to ~24fps for smooth, readable needle physics
      if (now - lastEmit >= 42) {
        lastEmit = now;
        this.analyser.getFloatTimeDomainData(this.timeBuffer);

        // Compute normalized input level before in-place DC removal
        let rawSq = 0;
        for (let i = 0; i < this.timeBuffer.length; i++) {
          rawSq += this.timeBuffer[i] * this.timeBuffer[i];
        }
        const rawRms = Math.sqrt(rawSq / this.timeBuffer.length);
        const level = Math.min(1, rawRms * 6.5);

        const detected = detectPitchNSDF(this.timeBuffer, this.ctx.sampleRate);

        if (detected) {
          this.lastSignalTime = now;
          // Smooth small pitch variations while snapping instantly on note changes (> 80 cents jump)
          if (this.smoothedFreq === null) {
            this.smoothedFreq = detected.frequency;
          } else {
            const semitoneDiff = Math.abs(12 * Math.log2(detected.frequency / this.smoothedFreq));
            if (semitoneDiff > 0.85) {
              this.smoothedFreq = detected.frequency;
              this.recentMidis = [];
            } else {
              this.smoothedFreq = this.smoothedFreq * 0.62 + detected.frequency * 0.38;
            }
          }

          const exactMidi = 69 + 12 * Math.log2(this.smoothedFreq / this.a4Hz);
          const nearestMidi = Math.round(exactMidi);

          // Tiny 3-frame stability buffer to prevent flicker on attack transients
          this.recentMidis.push(nearestMidi);
          if (this.recentMidis.length > 3) this.recentMidis.shift();
          const stableMidi =
            this.recentMidis.length >= 2 &&
            this.recentMidis[this.recentMidis.length - 1] ===
              this.recentMidis[this.recentMidis.length - 2]
              ? nearestMidi
              : this.recentMidis[0];

          const targetFreq = this.a4Hz * Math.pow(2, (stableMidi - 69) / 12);
          const rawCents = 1200 * Math.log2(this.smoothedFreq / targetFreq);
          const cents = Math.max(-50, Math.min(50, rawCents));

          onUpdate({
            reading: {
              frequency: this.smoothedFreq,
              soundingMidi: stableMidi,
              cents,
              clarity: detected.clarity,
              level,
              inTune: Math.abs(cents) <= 5,
            },
            level,
            isSilent: false,
          });
        } else {
          // Hold last reading briefly (~350ms) between breaths, then clear to silent
          const silentLongEnough = now - this.lastSignalTime > 380;
          if (silentLongEnough) {
            this.smoothedFreq = null;
            this.recentMidis = [];
            onUpdate({
              reading: null,
              level,
              isSilent: true,
            });
          } else {
            onUpdate({
              reading: null,
              level,
              isSilent: false,
            });
          }
        }
      }

      this.rafId = window.requestAnimationFrame(tick);
    };

    this.rafId = window.requestAnimationFrame(tick);
  }

  stop() {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.source) {
      try {
        this.source.disconnect();
      } catch {
        // ignore
      }
      this.source = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.analyser = null;
    this.timeBuffer = null;
    this.smoothedFreq = null;
    this.recentMidis = [];
  }
}

export const liveTuner = new LiveChromaticTuner();
