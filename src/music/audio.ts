/**
 * Web Audio API Warm Saxophone Reed Synthesizer & Metronome Engine
 * Zero external audio files — low-latency, warm acoustic reed timbre.
 */

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class SaxAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timerId: number | null = null;
  private isPlaying = false;
  private refOsc1: OscillatorNode | null = null;
  private refOsc2: OscillatorNode | null = null;
  private refGain: GainNode | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.36;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  /**
   * Plays a warm saxophone-inspired reed tone using dual detuned oscillators,
   * resonant acoustic formant filtering, gentle breath attack, and subtle vibrato.
   */
  public playSaxNote(
    midi: number,
    durationSec = 0.45,
    startDelay = 0,
    accent = false,
    expression: 'normal' | 'bend' | 'fall' = 'normal'
  ) {
    const ctx = this.ensureContext();
    if (!this.masterGain) return;

    const now = ctx.currentTime + startDelay;
    const freq = midiToFreq(midi);

    // Sawtooth core (rich reed harmonics) + warm triangle body
    const oscSaw = ctx.createOscillator();
    const oscTri = ctx.createOscillator();
    oscSaw.type = 'sawtooth';
    oscTri.type = 'triangle';

    if (expression === 'bend') {
      // Expressive sax scoop-up (~85 cents below target gliding cleanly into pitch)
      const startFreq = freq * 0.952;
      const scoopEnd = now + Math.min(0.085, durationSec * 0.35);
      oscSaw.frequency.setValueAtTime(startFreq, now);
      oscTri.frequency.setValueAtTime(startFreq * 1.0018, now);
      oscSaw.frequency.exponentialRampToValueAtTime(freq, scoopEnd);
      oscTri.frequency.exponentialRampToValueAtTime(freq * 1.0018, scoopEnd);
    } else {
      oscSaw.frequency.setValueAtTime(freq, now);
      oscTri.frequency.setValueAtTime(freq * 1.0018, now);
    }

    if (expression === 'fall' && durationSec >= 0.22) {
      // Expressive sax downward fall on release
      const fallStart = now + durationSec * 0.58;
      const fallEnd = now + durationSec + 0.05;
      const targetLow = freq * 0.81;
      oscSaw.frequency.setValueAtTime(freq, fallStart);
      oscTri.frequency.setValueAtTime(freq * 1.0018, fallStart);
      oscSaw.frequency.exponentialRampToValueAtTime(targetLow, fallEnd);
      oscTri.frequency.exponentialRampToValueAtTime(targetLow * 1.0018, fallEnd);
    }

    // Subtle saxophone vibrato kicking in softly after attack
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.setValueAtTime(5.2, now);
    lfoGain.gain.setValueAtTime(0, now);
    lfoGain.gain.linearRampToValueAtTime(freq * 0.005, now + Math.min(0.24, durationSec * 0.6));
    lfo.connect(lfoGain);
    lfoGain.connect(oscSaw.frequency);
    lfoGain.connect(oscTri.frequency);

    // Mix oscillators
    const sawGain = ctx.createGain();
    const triGain = ctx.createGain();
    sawGain.gain.value = 0.55;
    triGain.gain.value = 0.45;

    // Warm brass/reed lowpass envelope filter
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const baseCutoff = Math.min(2800, Math.max(920, freq * 4.4));
    filter.frequency.setValueAtTime(baseCutoff * 0.45, now);
    filter.frequency.exponentialRampToValueAtTime(baseCutoff, now + 0.038);
    filter.frequency.exponentialRampToValueAtTime(baseCutoff * 0.72, now + durationSec);
    filter.Q.value = 1.65;

    // Formant resonance peak around saxophone bell warmth
    const formant = ctx.createBiquadFilter();
    formant.type = 'peaking';
    formant.frequency.value = 720;
    formant.Q.value = 1.2;
    formant.gain.value = 3.5;

    // Expressive breath amplitude envelope
    const env = ctx.createGain();
    const peak = accent ? 0.94 : 0.74;
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peak, now + Math.min(0.03, durationSec * 0.25));
    env.gain.exponentialRampToValueAtTime(peak * 0.8, now + Math.max(0.05, durationSec * 0.75));
    env.gain.exponentialRampToValueAtTime(0.0001, now + durationSec + 0.055);

    oscSaw.connect(sawGain);
    oscTri.connect(triGain);
    sawGain.connect(filter);
    triGain.connect(filter);
    filter.connect(formant);
    formant.connect(env);
    env.connect(this.masterGain);

    oscSaw.start(now);
    oscTri.start(now);
    lfo.start(now);

    const stopTime = now + durationSec + 0.075;
    oscSaw.stop(stopTime);
    oscTri.stop(stopTime);
    lfo.stop(stopTime);
  }

  /** Crisp studio woodblock metronome click */
  public playMetronomeClick(accent: boolean, startDelay = 0) {
    const ctx = this.ensureContext();
    if (!this.masterGain) return;

    const now = ctx.currentTime + startDelay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1320 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(accent ? 660 : 440, now + 0.03);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(accent ? 0.32 : 0.16, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.05);
  }

  public stopSequence() {
    this.isPlaying = false;
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  public previewScale(midiNotes: number[], bpm = 120, onStep?: (index: number) => void, onEnd?: () => void) {
    this.stopSequence();
    if (midiNotes.length === 0) return;

    this.isPlaying = true;
    const stepMs = (60 / bpm) * 500; // eighth-note preview pace
    let idx = 0;

    const tick = () => {
      if (!this.isPlaying) return;
      if (idx >= midiNotes.length) {
        this.isPlaying = false;
        onEnd?.();
        return;
      }
      onStep?.(idx);
      this.playSaxNote(midiNotes[idx], Math.min(0.45, (stepMs / 1000) * 0.9), 0, idx === 0);
      idx += 1;
      this.timerId = window.setTimeout(tick, stepMs);
    };

    tick();
  }

  public playPattern(options: {
    getMidiNotes: () => number[];
    getBpm: () => number;
    getLoop: () => boolean;
    getMetronome: () => boolean;
    getSwing: () => boolean;
    startIndex?: number;
    onStep: (index: number) => void;
    onStop: () => void;
  }) {
    this.stopSequence();
    const initialNotes = options.getMidiNotes();
    if (initialNotes.length === 0) {
      options.onStop();
      return;
    }

    this.isPlaying = true;
    let idx = options.startIndex ?? 0;

    const tick = () => {
      if (!this.isPlaying) return;
      const notes = options.getMidiNotes();
      if (notes.length === 0) {
        this.stopSequence();
        options.onStop();
        return;
      }

      if (idx >= notes.length) {
        if (options.getLoop()) {
          idx = 0;
        } else {
          this.stopSequence();
          options.onStop();
          return;
        }
      }

      const bpm = options.getBpm();
      const beatMs = (60 / bpm) * 1000;
      const eighthMs = beatMs / 2;
      const swing = options.getSwing();

      // Jazz swing: odd steps (0, 2, 4...) take 62% of the beat, even off-beats take 38%
      const isDownbeat = idx % 2 === 0;
      const stepMs = swing ? (isDownbeat ? beatMs * 0.62 : beatMs * 0.38) : eighthMs;

      if (options.getMetronome() && isDownbeat) {
        const beatIndex = Math.floor(idx / 2) % 4;
        this.playMetronomeClick(beatIndex === 0);
      }

      onStepSafe(options.onStep, idx);
      const durationSec = Math.max(0.14, (stepMs / 1000) * 0.88);
      this.playSaxNote(notes[idx], durationSec, 0, idx === 0);

      idx += 1;
      this.timerId = window.setTimeout(tick, stepMs);
    };

    tick();
  }

  public playImprovSolo(options: {
    events: {
      id: string;
      isRest: boolean;
      soundingMidi: number;
      beats: number;
      articulation: 'normal' | 'accent' | 'staccato' | 'slur' | 'bend' | 'fall';
      beatOffsetInBar: number;
    }[];
    getBpm: () => number;
    getLoop: () => boolean;
    getMetronome: () => boolean;
    swing: boolean;
    onEvent: (eventId: string | null) => void;
    onStop: () => void;
  }) {
    this.stopSequence();
    if (options.events.length === 0) {
      options.onStop();
      return;
    }

    this.isPlaying = true;
    let idx = 0;

    const tick = () => {
      if (!this.isPlaying) return;
      if (idx >= options.events.length) {
        if (options.getLoop()) {
          idx = 0;
        } else {
          this.stopSequence();
          options.onEvent(null);
          options.onStop();
          return;
        }
      }

      const ev = options.events[idx];
      const bpm = options.getBpm();
      const beatMs = (60 / bpm) * 1000;

      // Apply subtle jazz swing on 0.5-beat offbeat eighth pairs (keep triplets & 16ths crisp)
      let durationBeats = ev.beats;
      if (options.swing && Math.abs(ev.beats - 0.5) < 0.02) {
        const frac = ev.beatOffsetInBar % 1;
        durationBeats = frac < 0.25 ? 0.62 : 0.38;
      }

      const stepMs = Math.max(55, durationBeats * beatMs);

      // Schedule beat clicks inside this event's span if metronome is enabled
      if (options.getMetronome()) {
        const startBeat = ev.beatOffsetInBar;
        const endBeat = startBeat + ev.beats - 0.01;
        for (let b = Math.ceil(startBeat - 0.01); b <= Math.floor(endBeat + 0.01); b += 1) {
          if (b >= startBeat - 0.01 && b < startBeat + ev.beats - 0.01) {
            const delaySec = Math.max(0, ((b - startBeat) * beatMs) / 1000);
            this.playMetronomeClick(b % 4 === 0, delaySec);
          }
        }
      }

      options.onEvent(ev.id);

      if (!ev.isRest && ev.soundingMidi > 0) {
        const gateFactor =
          ev.articulation === 'staccato'
            ? 0.45
            : ev.articulation === 'slur'
            ? 0.98
            : 0.9;
        const durationSec = Math.max(0.065, (stepMs / 1000) * gateFactor);
        const expr =
          ev.articulation === 'bend'
            ? 'bend'
            : ev.articulation === 'fall'
            ? 'fall'
            : 'normal';
        this.playSaxNote(
          ev.soundingMidi,
          durationSec,
          0,
          ev.articulation === 'accent',
          expr
        );
      }

      idx += 1;
      this.timerId = window.setTimeout(tick, stepMs);
    };

    tick();
  }

  /**
   * Starts a continuous warm reference tuning drone (pure fundamental + gentle 2nd harmonic)
   * at the exact target frequency in Hz for ear-training and saxophone mouthpiece tuning.
   */
  public startReferenceTone(freqHz: number) {
    this.stopSequence();
    this.stopReferenceTone();

    const ctx = this.ensureContext();
    if (!this.masterGain) return;

    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const osc2Gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freqHz, now);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freqHz * 2, now);
    osc2Gain.gain.setValueAtTime(0.12, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(3200, freqHz * 4), now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.45, now + 0.08);

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);

    this.refOsc1 = osc1;
    this.refOsc2 = osc2;
    this.refGain = env;
  }

  public stopReferenceTone() {
    if (this.ctx && this.refGain) {
      const now = this.ctx.currentTime;
      try {
        this.refGain.gain.cancelScheduledValues(now);
        this.refGain.gain.setValueAtTime(Math.max(0.0001, this.refGain.gain.value), now);
        this.refGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      } catch {
        // ignore
      }
    }

    const osc1 = this.refOsc1;
    const osc2 = this.refOsc2;
    this.refOsc1 = null;
    this.refOsc2 = null;
    this.refGain = null;

    if (osc1 || osc2) {
      window.setTimeout(() => {
        try {
          osc1?.stop();
          osc1?.disconnect();
        } catch {
          // ignore
        }
        try {
          osc2?.stop();
          osc2?.disconnect();
        } catch {
          // ignore
        }
      }, 75);
    }
  }
  /**
   * Plays a warm balanced chord (either simultaneous block voicing or ascending arpeggio).
   */
  public playChord(
    midiNotes: number[],
    durationSec = 1.0,
    style: 'block' | 'arpeggio' = 'block'
  ) {
    if (midiNotes.length === 0) return;

    if (style === 'arpeggio') {
      const gap = Math.min(0.22, Math.max(0.11, durationSec / (midiNotes.length + 1)));
      midiNotes.forEach((midi, idx) => {
        this.playSaxNote(
          midi,
          Math.max(0.28, durationSec - idx * gap * 0.5),
          idx * gap,
          idx === 0
        );
      });
      return;
    }

    const ctx = this.ensureContext();
    if (!this.masterGain) return;
    const now = ctx.currentTime;
    const perNoteScale = 0.58 / Math.max(1, Math.sqrt(midiNotes.length));

    midiNotes.forEach((midi) => {
      const freq = midiToFreq(midi);
      const oscMain = ctx.createOscillator();
      const oscWarm = ctx.createOscillator();
      const mix = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();

      oscMain.type = 'triangle';
      oscWarm.type = 'sine';
      oscMain.frequency.setValueAtTime(freq, now);
      oscWarm.frequency.setValueAtTime(freq * 1.0012, now);

      mix.gain.value = 0.55;

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(2400, freq * 5.2), now);
      filter.frequency.exponentialRampToValueAtTime(Math.min(1800, freq * 3.1), now + durationSec);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(perNoteScale, now + 0.035);
      env.gain.exponentialRampToValueAtTime(perNoteScale * 0.65, now + Math.max(0.08, durationSec * 0.65));
      env.gain.exponentialRampToValueAtTime(0.0001, now + durationSec + 0.14);

      oscMain.connect(mix);
      oscWarm.connect(mix);
      mix.connect(filter);
      filter.connect(env);
      env.connect(this.masterGain!);

      oscMain.start(now);
      oscWarm.start(now);
      const stopTime = now + durationSec + 0.16;
      oscMain.stop(stopTime);
      oscWarm.stop(stopTime);
    });
  }

  /**
   * Cycles through the active chord cards in tempo (2 beats per chord) with live key updates.
   */
  public playChordProgression(options: {
    getChords: () => number[][];
    getBpm: () => number;
    getLoop: () => boolean;
    getStyle: () => 'block' | 'arpeggio';
    onChord: (index: number) => void;
    onStop: () => void;
  }) {
    this.stopSequence();
    if (options.getChords().length === 0) {
      options.onStop();
      return;
    }

    this.isPlaying = true;
    let idx = 0;

    const tick = () => {
      if (!this.isPlaying) return;
      const chords = options.getChords();
      if (chords.length === 0) {
        this.stopSequence();
        options.onStop();
        return;
      }

      if (idx >= chords.length) {
        if (options.getLoop()) {
          idx = 0;
        } else {
          this.stopSequence();
          options.onStop();
          return;
        }
      }

      const bpm = options.getBpm();
      const beatMs = (60 / bpm) * 1000;
      const chordMs = beatMs * 2;
      const durationSec = Math.max(0.55, (chordMs / 1000) * 0.94);

      onStepSafe(options.onChord, idx);
      this.playChord(chords[idx], durationSec, options.getStyle());

      idx += 1;
      this.timerId = window.setTimeout(tick, chordMs);
    };

    tick();
  }
}

function onStepSafe(fn: (i: number) => void, i: number) {
  try {
    fn(i);
  } catch {
    // Ignore callback cleanup errors
  }
}

export const saxAudio = new SaxAudioEngine();
