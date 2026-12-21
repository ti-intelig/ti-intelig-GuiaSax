import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Square,
  Repeat,
  Sun,
  Moon,
  Volume2,
  Music2,
  ListMusic,
  Mic,
  MicOff,
  RotateCcw,
  SlidersHorizontal,
  Gauge,
  Maximize2,
} from 'lucide-react';
import {
  CONCERT_KEYS,
  INSTRUMENTS,
  InstrumentId,
  NotationStyle,
  PATTERN_CATEGORIES,
  PATTERN_VARIATIONS,
  PENTATONIC_SCALES,
  PatternCategoryId,
  PentatonicId,
  buildChordArpeggioSteps,
  buildScaleNotes,
  formatChordDisplay,
  formatKeyWithEnharmonic,
  formatMidiSimple,
  formatNoteWithEnharmonic,
  formatSpelledNote,
  generateMelodicPattern,
  getDiatonicChords,
  getKeyLabelForPitchClass,
  getTransposedPitchClass,
} from './music/theory';
import { saxAudio } from './music/audio';
import { KeyDetectionUpdate, liveKeyDetector } from './music/keyDetector';
import { StaffNotation } from './components/StaffNotation';
import { SaxFingeringDiagram } from './components/SaxFingeringDiagram';
import { PentatonicLibrary } from './components/PentatonicLibrary';
import { SaxTuner } from './components/SaxTuner';
import { FullscreenStageView } from './components/FullscreenStageView';
import {
  OfflineIndicator,
  PWAInstallBanner,
  PWAInstallButton,
} from './components/PWAInstallPrompt';

type ActiveView = 'palco' | 'afinador' | 'escalas' | 'digitacao';
type TempoPreset = { label: string; bpm: number };

const TEMPO_PRESETS: TempoPreset[] = [
  { label: 'Lento', bpm: 76 },
  { label: 'Médio', bpm: 100 },
  { label: 'Rápido', bpm: 128 },
];

const QUICK_SCALES: { id: PentatonicId; label: string }[] = [
  { id: 'major', label: 'Maior' },
  { id: 'minor', label: 'Menor' },
  { id: 'blues-minor', label: 'Blues' },
  { id: 'dominant', label: 'Dom 7' },
];

const DEFAULT_VARIATION_BY_CATEGORY: Record<PatternCategoryId, string> = {
  crescente: 'crescente-grupos-3',
  saltando: 'saltando-tercas',
  'ida-e-volta': 'ida-volta-arco',
  repeticao: 'repeticao-dupla',
};

const STORAGE_KEY_THEME = 'saxtransp_theme_v1';
const STORAGE_KEY_INSTRUMENT = 'saxtransp_instrument_v1';
const STORAGE_KEY_NOTATION = 'saxtransp_notation_v1';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('palco');

  // Core 1-tap state: Band Key (Concert) + Sax Tuning + Scale + Chords + Melodic Patterns
  const [concertPitchClass, setConcertPitchClass] = useState<number>(0); // Dó (C)
  const [keyInputMode, setKeyInputMode] = useState<'band' | 'sax'>('band');
  const [instrumentId, setInstrumentId] = useState<InstrumentId>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_INSTRUMENT) as InstrumentId | null;
      return saved && INSTRUMENTS.some((i) => i.id === saved) ? saved : 'tenor-bb';
    } catch {
      return 'tenor-bb';
    }
  });
  const [scaleId, setScaleId] = useState<PentatonicId>('major');
  const [showAllChords, setShowAllChords] = useState<boolean>(false);
  const [chordPerspective, setChordPerspective] = useState<'band' | 'sax'>('sax');
  const [chordSoundStyle, setChordSoundStyle] = useState<'block' | 'arpeggio'>('block');
  const [showChordStaff, setShowChordStaff] = useState<boolean>(false);
  const [isFullscreenStage, setIsFullscreenStage] = useState<boolean>(false);

  const [patternCategory, setPatternCategory] = useState<PatternCategoryId>('crescente');
  const [variationId, setVariationId] = useState<string>(DEFAULT_VARIATION_BY_CATEGORY.crescente);
  const [showPatternStaff, setShowPatternStaff] = useState<boolean>(false);

  const [notation, setNotation] = useState<NotationStyle>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_NOTATION) as NotationStyle | null;
      return saved === 'solfege' || saved === 'cipher' || saved === 'both' ? saved : 'both';
    } catch {
      return 'both';
    }
  });

  // Playback state (independent highlight for Chords vs Melodic Patterns)
  const [bpm, setBpm] = useState<number>(100);
  const [loop, setLoop] = useState<boolean>(true);
  const [playingMode, setPlayingMode] = useState<'chords' | 'pattern' | null>(null);
  const [lastPlayMode, setLastPlayMode] = useState<'chords' | 'pattern'>('chords');
  const [activeChordIndex, setActiveChordIndex] = useState<number | null>(null);
  const [selectedChordIndex, setSelectedChordIndex] = useState<number>(0);
  const [activeStepIndex, setActiveStepIndex] = useState<number | null>(null);
  const [selectedStepIndex, setSelectedStepIndex] = useState<number>(0);
  const [previewingScaleId, setPreviewingScaleId] = useState<string | null>(null);
  const isPlaying = playingMode !== null;
  const isPlayingChords = playingMode === 'chords';
  const isPlayingPattern = playingMode === 'pattern';

  // Live Microphone Key Detection state
  const [isListening, setIsListening] = useState<boolean>(false);
  const [autoApplyMic, setAutoApplyMic] = useState<boolean>(true);
  const [micUpdate, setMicUpdate] = useState<KeyDetectionUpdate | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const autoApplyMicRef = useRef<boolean>(true);
  const lastStableKeyRef = useRef<{ sig: string; count: number }>({ sig: '', count: 0 });

  // Dark / Light Stage Mode (persisted)
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_THEME) === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(STORAGE_KEY_THEME, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_INSTRUMENT, instrumentId);
    } catch {
      // Ignore storage errors
    }
  }, [instrumentId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_NOTATION, notation);
    } catch {
      // Ignore storage errors
    }
  }, [notation]);

  const concertKey = useMemo(
    () => CONCERT_KEYS.find((k) => k.pitchClass === concertPitchClass) ?? CONCERT_KEYS[0],
    [concertPitchClass]
  );

  const instrument = useMemo(
    () => INSTRUMENTS.find((i) => i.id === instrumentId) ?? INSTRUMENTS[0],
    [instrumentId]
  );

  const activeScale = useMemo(
    () => PENTATONIC_SCALES.find((s) => s.id === scaleId) ?? PENTATONIC_SCALES[0],
    [scaleId]
  );

  const isMinorLikeScale =
    activeScale.id === 'minor' ||
    activeScale.id === 'blues-minor' ||
    activeScale.id === 'minor-6' ||
    activeScale.id === 'hirajoshi';

  const transposedPitchClass = useMemo(
    () => getTransposedPitchClass(concertPitchClass, instrument),
    [concertPitchClass, instrument]
  );

  const transposedKeyLabel = useMemo(
    () => getKeyLabelForPitchClass(transposedPitchClass, isMinorLikeScale),
    [transposedPitchClass, isMinorLikeScale]
  );

  // Core 5 (or 6 for blues) notes of the active pentatonic in the transposed Sax key
  const scaleNotes = useMemo(
    () => buildScaleNotes(transposedPitchClass, activeScale, 1, 'low').slice(0, activeScale.intervals.length),
    [transposedPitchClass, activeScale]
  );

  // Reference 5 (or 6 for blues) notes of the same pentatonic in Concert Pitch (Band / Som Real)
  const concertScaleNotes = useMemo(
    () => buildScaleNotes(concertPitchClass, activeScale, 1, 'low').slice(0, activeScale.intervals.length),
    [concertPitchClass, activeScale]
  );

  // Diatonic chords updated instantaneously with the song key (Band & transposed Sax)
  const bandChords = useMemo(
    () => getDiatonicChords(concertPitchClass, isMinorLikeScale, 0, !showAllChords),
    [concertPitchClass, isMinorLikeScale, showAllChords]
  );

  const saxChords = useMemo(
    () =>
      getDiatonicChords(
        transposedPitchClass,
        isMinorLikeScale,
        instrument.soundingDrop,
        !showAllChords
      ),
    [transposedPitchClass, isMinorLikeScale, instrument.soundingDrop, showAllChords]
  );

  const activeChordPerspective: 'band' | 'sax' =
    instrument.writtenOffset === 0 ? 'band' : chordPerspective;

  const displayedChords = activeChordPerspective === 'band' ? bandChords : saxChords;
  const counterpartChords = activeChordPerspective === 'band' ? saxChords : bandChords;

  const primaryBandChords = useMemo(
    () => getDiatonicChords(concertPitchClass, isMinorLikeScale, 0, true),
    [concertPitchClass, isMinorLikeScale]
  );

  const primarySaxChords = useMemo(
    () =>
      getDiatonicChords(
        transposedPitchClass,
        isMinorLikeScale,
        instrument.soundingDrop,
        true
      ),
    [transposedPitchClass, isMinorLikeScale, instrument.soundingDrop]
  );

  const fullscreenChords =
    activeChordPerspective === 'band' ? primaryBandChords : primarySaxChords;
  const fullscreenCounterpartChords =
    activeChordPerspective === 'band' ? primarySaxChords : primaryBandChords;

  const chordArpeggioSteps = useMemo(
    () => buildChordArpeggioSteps(displayedChords),
    [displayedChords]
  );

  // Melodic patterns updated instantaneously with the song key & active pentatonic
  const categoryVariations = useMemo(
    () => PATTERN_VARIATIONS.filter((v) => v.category === patternCategory),
    [patternCategory]
  );

  const activeVariation = useMemo(
    () => PATTERN_VARIATIONS.find((v) => v.id === variationId) ?? categoryVariations[0],
    [variationId, categoryVariations]
  );

  const patternSteps = useMemo(
    () =>
      generateMelodicPattern(
        transposedPitchClass,
        activeScale,
        activeVariation.id,
        1,
        'low',
        instrument
      ),
    [transposedPitchClass, activeScale, activeVariation.id, instrument]
  );

  // Group pattern steps into readable visual phrase chunks for quick reading on a tablet stand
  const groupedPattern = useMemo(() => {
    const groups: { groupIndex: number; steps: typeof patternSteps }[] = [];
    for (const step of patternSteps) {
      const last = groups[groups.length - 1];
      if (!last || last.groupIndex !== step.groupIndex) {
        groups.push({ groupIndex: step.groupIndex, steps: [step] });
      } else {
        last.steps.push(step);
      }
    }
    return groups;
  }, [patternSteps]);

  // Live refs for smooth audio updates without restarting progression/pattern
  const displayedChordsRef = useRef(displayedChords);
  const chordSoundStyleRef = useRef(chordSoundStyle);
  const patternStepsRef = useRef(patternSteps);
  const bpmRef = useRef(bpm);
  const loopRef = useRef(loop);

  useEffect(() => {
    displayedChordsRef.current = displayedChords;
    if (selectedChordIndex >= displayedChords.length) {
      setSelectedChordIndex(0);
    }
  }, [displayedChords, selectedChordIndex]);

  useEffect(() => {
    patternStepsRef.current = patternSteps;
    if (selectedStepIndex >= patternSteps.length) {
      setSelectedStepIndex(0);
    }
  }, [patternSteps, selectedStepIndex]);

  useEffect(() => {
    chordSoundStyleRef.current = chordSoundStyle;
  }, [chordSoundStyle]);

  useEffect(() => {
    bpmRef.current = bpm;
  }, [bpm]);

  useEffect(() => {
    loopRef.current = loop;
  }, [loop]);

  useEffect(() => {
    autoApplyMicRef.current = autoApplyMic;
  }, [autoApplyMic]);

  useEffect(() => {
    return () => {
      saxAudio.stopSequence();
      saxAudio.stopReferenceTone();
      liveKeyDetector.stop();
    };
  }, []);

  const stopListening = useCallback(() => {
    liveKeyDetector.stop();
    setIsListening(false);
    setMicUpdate(null);
    lastStableKeyRef.current = { sig: '', count: 0 };
  }, []);

  const stopPlayback = useCallback(() => {
    saxAudio.stopSequence();
    saxAudio.stopReferenceTone();
    setPlayingMode(null);
    setActiveChordIndex(null);
    setActiveStepIndex(null);
    setPreviewingScaleId(null);
  }, []);

  const startListening = useCallback(async () => {
    // Pause synth playback so the microphone listens only to the band
    stopPlayback();
    setMicError(null);
    lastStableKeyRef.current = { sig: '', count: 0 };

    const started = await liveKeyDetector.start(
      (update) => {
        setMicUpdate(update);

        if (
          autoApplyMicRef.current &&
          update.status === 'detected' &&
          update.primary &&
          update.confidence >= 56
        ) {
          const sig = `${update.primary.pitchClass}-${update.primary.mode}`;
          if (lastStableKeyRef.current.sig === sig) {
            lastStableKeyRef.current.count += 1;
          } else {
            lastStableKeyRef.current = { sig, count: 1 };
          }

          // Lock and auto-transpose after ~0.6s of steady key agreement
          if (lastStableKeyRef.current.count === 6) {
            setConcertPitchClass(update.primary.pitchClass);
            setScaleId(update.primary.mode === 'minor' ? 'minor' : 'major');
            setSelectedStepIndex(0);
          }
        }
      },
      (errorMsg) => {
        setMicError(errorMsg);
        setIsListening(false);
        setMicUpdate(null);
      }
    );

    if (started) {
      setIsListening(true);
    }
  }, [stopPlayback]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      void startListening();
    }
  }, [isListening, startListening, stopListening]);

  const startChordPlayback = useCallback(() => {
    stopListening();
    setPreviewingScaleId(null);
    setActiveStepIndex(null);
    setLastPlayMode('chords');
    setPlayingMode('chords');
    saxAudio.playChordProgression({
      getChords: () => displayedChordsRef.current.map((c) => c.soundingMidis),
      getBpm: () => bpmRef.current,
      getLoop: () => loopRef.current,
      getStyle: () => chordSoundStyleRef.current,
      onChord: (idx) => {
        setActiveChordIndex(idx);
        setSelectedChordIndex(idx);
      },
      onStop: () => {
        setPlayingMode(null);
        setActiveChordIndex(null);
      },
    });
  }, [stopListening]);

  const startPatternPlayback = useCallback(() => {
    stopListening();
    setPreviewingScaleId(null);
    setActiveChordIndex(null);
    setLastPlayMode('pattern');
    setPlayingMode('pattern');
    saxAudio.playPattern({
      getMidiNotes: () => patternStepsRef.current.map((s) => s.soundingMidi),
      getBpm: () => bpmRef.current,
      getLoop: () => loopRef.current,
      getMetronome: () => false,
      getSwing: () => false,
      startIndex: 0,
      onStep: (idx) => {
        setActiveStepIndex(idx);
        setSelectedStepIndex(idx);
      },
      onStop: () => {
        setPlayingMode(null);
        setActiveStepIndex(null);
      },
    });
  }, [stopListening]);

  const toggleChordPlay = useCallback(() => {
    if (playingMode === 'chords') stopPlayback();
    else startChordPlayback();
  }, [playingMode, startChordPlayback, stopPlayback]);

  const togglePatternPlay = useCallback(() => {
    if (playingMode === 'pattern') stopPlayback();
    else startPatternPlayback();
  }, [playingMode, startPatternPlayback, stopPlayback]);

  const togglePlay = useCallback(() => {
    if (playingMode !== null) stopPlayback();
    else if (lastPlayMode === 'pattern') startPatternPlayback();
    else startChordPlayback();
  }, [playingMode, lastPlayMode, startChordPlayback, startPatternPlayback, stopPlayback]);

  const handleSelectCategory = (catId: PatternCategoryId) => {
    setPatternCategory(catId);
    setVariationId(DEFAULT_VARIATION_BY_CATEGORY[catId]);
    setSelectedStepIndex(0);
    if (playingMode === 'pattern') {
      window.setTimeout(() => startPatternPlayback(), 20);
    }
  };

  const handleSelectChord = (idx: number) => {
    setSelectedChordIndex(idx);
    const chord = displayedChords[idx];
    if (chord) {
      saxAudio.playChord(chord.soundingMidis, 1.05, chordSoundStyle);
    }
  };

  const handleSelectChordStaffStep = (idx: number) => {
    const step = chordArpeggioSteps[idx];
    if (step) {
      setSelectedChordIndex(step.groupIndex);
      saxAudio.playSaxNote(step.soundingMidi, 0.48, 0, step.note.isTonic);
    }
  };

  const handleSelectPatternStep = (idx: number) => {
    setSelectedStepIndex(idx);
    const step = patternSteps[idx];
    if (step) {
      saxAudio.playSaxNote(step.soundingMidi, 0.48, 0, step.note.isTonic);
    }
  };

  const handlePreviewScale = (previewKey: string, writtenMidis: number[]) => {
    if (previewingScaleId === previewKey) {
      stopPlayback();
      return;
    }
    stopListening();
    stopPlayback();
    setPreviewingScaleId(previewKey);
    const soundingMidis = writtenMidis.map((m) => m - instrument.soundingDrop);
    saxAudio.previewScale(soundingMidis, 112, undefined, () => {
      setPreviewingScaleId(null);
    });
  };

  const handleSelectScaleFromLibrary = (newScaleId: PentatonicId, customTransposedPc?: number) => {
    setScaleId(newScaleId);
    if (typeof customTransposedPc === 'number') {
      const newConcertPc = (customTransposedPc - instrument.writtenOffset + 12) % 12;
      setConcertPitchClass(newConcertPc);
    }
    setSelectedStepIndex(0);
    setActiveView('palco');
  };

  const handleShiftKey = useCallback((deltaSemitones: number) => {
    setConcertPitchClass((prev) => (prev + deltaSemitones + 12) % 12);
    setSelectedStepIndex(0);
    setSelectedChordIndex(0);
  }, []);

  const openFullscreenStage = useCallback(() => {
    setShowAllChords(false);
    setSelectedChordIndex((prev) => (prev >= 4 ? 0 : prev));
    setIsFullscreenStage(true);
    try {
      const el = document.documentElement;
      if (el.requestFullscreen && !document.fullscreenElement) {
        void el.requestFullscreen().catch(() => {
          // Overlay works even if native fullscreen is blocked inside an iframe
        });
      }
    } catch {
      // Ignore fullscreen API errors
    }
  }, []);

  const closeFullscreenStage = useCallback(() => {
    setIsFullscreenStage(false);
  }, []);

  const concertKeyFormatted = formatKeyWithEnharmonic(concertKey, notation);
  const transposedKeyFormatted = formatKeyWithEnharmonic(transposedKeyLabel, notation);

  const concertDisplay = concertKeyFormatted.full;
  const concertKeyMain = concertKeyFormatted.main;
  const transposedMain = transposedKeyFormatted.main;
  const transposedSecondary = transposedKeyFormatted.secondary;

  return (
    <div className="min-h-screen flex flex-col">
      {/* TOP BAR: Compact non-sticky header on mobile, 3-zone sticky bar on tablet/desktop */}
      <header className="print:hidden md:sticky md:top-0 z-30 bg-[#F8F7F4]/95 dark:bg-[#111215]/95 backdrop-blur-xs border-b border-stone-200 dark:border-zinc-800">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-13 md:h-14 flex items-center justify-between gap-6">
          {/* Zone 1: Brand icon + wordmark */}
          <button
            type="button"
            onClick={() => setActiveView('palco')}
            className="inline-flex items-center gap-2.5 font-display text-xl font-semibold tracking-tight text-stone-900 dark:text-zinc-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src="/pwa-192x192.png"
              alt="Ícone Guia Sax"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg border border-stone-200 dark:border-zinc-700 shadow-xs shrink-0"
            />
            <span>Guia Sax</span>
          </button>

          {/* Mobile quick actions: Install App + theme toggle (non-sticky top bar) */}
          <div className="md:hidden flex items-center gap-1.5 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => setIsDark((v) => !v)}
              aria-label={isDark ? 'Alternar para modo claro' : 'Alternar para modo palco escuro'}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-stone-600 dark:text-zinc-300 hover:bg-stone-200/70 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          {/* Zone 2: Clean single-line navigation links (tablet/desktop) */}
          <nav
            aria-label="Seções"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {(
              [
                { id: 'palco', label: 'Palco' },
                { id: 'afinador', label: 'Afinador' },
                { id: 'escalas', label: 'Pentatônicas' },
                { id: 'digitacao', label: 'Digitação' },
              ] as { id: ActiveView; label: string }[]
            ).map((nav) => {
              const active = activeView === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => setActiveView(nav.id)}
                  className={`py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-amber-800 dark:text-amber-400 underline underline-offset-8 decoration-2'
                      : 'text-stone-600 dark:text-zinc-400 hover:text-stone-950 dark:hover:text-zinc-100'
                  }`}
                >
                  {nav.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Install App (when eligible) + Primary Play CTA (tablet/desktop) */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={togglePlay}
              className={`min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isPlaying
                  ? 'bg-amber-700 hover:bg-amber-800 text-white dark:bg-amber-500 dark:hover:bg-amber-400 dark:text-zinc-950'
                  : 'bg-stone-900 hover:bg-stone-800 text-white dark:bg-zinc-100 dark:hover:bg-zinc-200 dark:text-zinc-950'
              }`}
            >
              {isPlaying ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  Parar
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Ouvir
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 pt-4 pb-6 md:py-6">
        <PWAInstallBanner />
        {/* VIEW 1: PALCO (SIMPLE TABLET LIVE VIEW) */}
        {activeView === 'palco' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT PANEL (5 cols): 1-TAP BAND KEY & SAX SETUP */}
            <section className="lg:col-span-5 bg-white dark:bg-[#17181C] border border-stone-200 dark:border-zinc-800 rounded-2xl p-5 space-y-5">
              {/* Step 1: Band/Sax Key Pad + Live Microphone Key Listener */}
              <div className="space-y-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <h1 className="text-base font-semibold text-stone-900 dark:text-zinc-50">
                    {keyInputMode === 'band' ? 'Qual é o tom da banda?' : `Tom direto no ${instrument.shortName}`}
                  </h1>
                  <span className="font-mono text-xs text-stone-500 dark:text-zinc-400">
                    {keyInputMode === 'band' ? 'Toque ou ouça' : 'Escala no sax'}
                  </span>
                </div>

                {/* Switch between entering Band key (Concert) or picking the scale key directly for the Sax */}
                {instrument.writtenOffset !== 0 && (
                  <div className="w-full grid grid-cols-2 items-center p-1 bg-stone-100 dark:bg-zinc-900 rounded-xl border border-stone-200 dark:border-zinc-800">
                    <button
                      type="button"
                      onClick={() => setKeyInputMode('band')}
                      className={`min-h-[38px] px-2 text-xs font-medium rounded-lg flex items-center justify-center transition-colors whitespace-nowrap cursor-pointer ${
                        keyInputMode === 'band'
                          ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-50 shadow-xs'
                          : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900'
                      }`}
                    >
                      Banda ({concertKeyFormatted.main})
                    </button>
                    <button
                      type="button"
                      onClick={() => setKeyInputMode('sax')}
                      className={`min-h-[38px] px-2 text-xs font-medium rounded-lg flex items-center justify-center transition-colors whitespace-nowrap cursor-pointer ${
                        keyInputMode === 'sax'
                          ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-50 shadow-xs'
                          : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900'
                      }`}
                    >
                      Sax ({transposedKeyFormatted.main})
                    </button>
                  </div>
                )}

                {/* Live Microphone Trigger (visible inline on tablet/desktop; mobile uses bottom thumb dock) */}
                {!isListening ? (
                  <button
                    type="button"
                    onClick={toggleListening}
                    className="hidden md:flex w-full min-h-[52px] px-4 rounded-xl border border-amber-600/70 dark:border-amber-400/60 bg-amber-50/80 dark:bg-amber-500/12 text-amber-950 dark:text-amber-200 hover:bg-amber-100/80 dark:hover:bg-amber-500/20 transition-colors items-center justify-center gap-2.5 text-sm font-semibold cursor-pointer active:scale-[0.99]"
                  >
                    <Mic className="w-4 h-4 shrink-0" />
                    Ouvir a Banda pelo Microfone
                  </button>
                ) : (
                  <div className="rounded-xl border border-amber-600 dark:border-amber-400 bg-amber-50/70 dark:bg-amber-500/10 p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          aria-hidden="true"
                          className="w-2.5 h-2.5 rounded-full bg-red-600 dark:bg-red-400 animate-pulse shrink-0"
                        />
                        <span className="text-xs font-semibold text-stone-900 dark:text-zinc-100 truncate">
                          Microfone ativo · Ouvindo a música
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            liveKeyDetector.resetMemory();
                            lastStableKeyRef.current = { sig: '', count: 0 };
                            setMicUpdate(null);
                          }}
                          title="Limpar leitura para nova música"
                          aria-label="Limpar leitura para nova música"
                          className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={stopListening}
                          className="min-h-[36px] inline-flex items-center gap-1.5 px-3 text-xs font-semibold rounded-lg bg-stone-900 text-white dark:bg-zinc-100 dark:text-zinc-950 cursor-pointer"
                        >
                          <MicOff className="w-3.5 h-3.5" />
                          Parar
                        </button>
                      </div>
                    </div>

                    {/* Real-time Audio Level Meter */}
                    <div className="h-1.5 w-full rounded-full bg-stone-200 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full bg-amber-600 dark:bg-amber-400 transition-transform duration-100 origin-left"
                        style={{
                          transform: `scaleX(${Math.max(0.03, micUpdate?.level ?? 0.03)})`,
                        }}
                      />
                    </div>

                    {/* Live Detection Result */}
                    {micUpdate?.primary && micUpdate.confidence >= 40 ? (() => {
                      const detKey = getKeyLabelForPitchClass(
                        micUpdate.primary.pitchClass,
                        micUpdate.primary.mode === 'minor'
                      );
                      const detModeLabel = micUpdate.primary.mode === 'minor' ? 'Menor' : 'Maior';
                      const detTransPc = getTransposedPitchClass(
                        micUpdate.primary.pitchClass,
                        instrument
                      );
                      const detTransKey = getKeyLabelForPitchClass(
                        detTransPc,
                        micUpdate.primary.mode === 'minor'
                      );
                      const sec = micUpdate.secondary;
                      const secKey = sec
                        ? getKeyLabelForPitchClass(sec.pitchClass, sec.mode === 'minor')
                        : null;

                      const detKeyFmt = formatKeyWithEnharmonic(detKey, notation);
                      const detTransFmt = formatKeyWithEnharmonic(detTransKey, notation);
                      const secKeyFmt = secKey ? formatKeyWithEnharmonic(secKey, notation) : null;

                      return (
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <p className="text-xs sm:text-sm font-semibold text-stone-900 dark:text-zinc-100">
                              Banda: {detKeyFmt.full} {detModeLabel} →{' '}
                              <span className="text-amber-800 dark:text-amber-300">
                                Sax: {detTransFmt.main} {detModeLabel}
                              </span>
                            </p>
                            <span className="font-mono text-xs text-stone-600 dark:text-zinc-400">
                              {micUpdate.confidence}%
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-2 text-xs text-stone-700 dark:text-zinc-300 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={autoApplyMic}
                                onChange={(e) => setAutoApplyMic(e.target.checked)}
                                className="accent-amber-700 w-4 h-4 rounded cursor-pointer"
                              />
                              Ajustar automaticamente
                            </label>

                            <div className="flex items-center gap-1.5">
                              {!autoApplyMic && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (!micUpdate.primary) return;
                                    setConcertPitchClass(micUpdate.primary.pitchClass);
                                    setScaleId(micUpdate.primary.mode);
                                    setSelectedStepIndex(0);
                                  }}
                                  className="min-h-[34px] px-2.5 text-xs font-semibold rounded-lg bg-amber-700 text-white dark:bg-amber-500 dark:text-zinc-950 cursor-pointer"
                                >
                                  Aplicar
                                </button>
                              )}

                              {sec && secKeyFmt && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAutoApplyMic(false);
                                    setConcertPitchClass(sec.pitchClass);
                                    setScaleId(sec.mode);
                                    setSelectedStepIndex(0);
                                  }}
                                  className="min-h-[34px] px-2.5 text-xs font-medium rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
                                >
                                  Ou {secKeyFmt.main} {sec.mode === 'minor' ? 'Menor' : 'Maior'}?
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })() : (
                      <p className="text-xs text-stone-600 dark:text-zinc-400">
                        Aguardando acordes ou melodia da banda (3 a 5 segundos para estabilizar o tom)...
                      </p>
                    )}
                  </div>
                )}

                {micError && (
                  <p
                    role="alert"
                    className="text-xs text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 rounded-xl px-3 py-2.5"
                  >
                    {micError}
                  </p>
                )}

                <div className="grid grid-cols-4 gap-2">
                  {CONCERT_KEYS.map((k) => {
                    const active =
                      keyInputMode === 'band' || instrument.writtenOffset === 0
                        ? k.pitchClass === concertPitchClass
                        : k.pitchClass === transposedPitchClass;
                    const keyFormatted = formatKeyWithEnharmonic(k, notation);
                    const hasEnharmonic = Boolean(k.altSolfege);
                    return (
                      <button
                        key={k.pitchClass}
                        type="button"
                        onClick={() => {
                          if (isListening) setAutoApplyMic(false);
                          if (keyInputMode === 'sax' && instrument.writtenOffset !== 0) {
                            const derivedConcertPc =
                              (((k.pitchClass - instrument.writtenOffset) % 12) + 12) % 12;
                            setConcertPitchClass(derivedConcertPc);
                          } else {
                            setConcertPitchClass(k.pitchClass);
                          }
                          setSelectedStepIndex(0);
                        }}
                        className={`min-h-[60px] px-1 rounded-xl border transition-colors flex flex-col items-center justify-center text-center leading-tight cursor-pointer active:scale-[0.98] ${
                          active
                            ? 'bg-stone-900 border-stone-900 text-white dark:bg-amber-500 dark:border-amber-500 dark:text-zinc-950'
                            : 'bg-stone-50 dark:bg-zinc-900 border-stone-200 dark:border-zinc-800 text-stone-900 dark:text-zinc-100 hover:border-stone-400 dark:hover:border-zinc-600'
                        }`}
                      >
                        <span
                          className={`${
                            hasEnharmonic
                              ? 'text-[12px] sm:text-sm font-semibold'
                              : 'text-base font-semibold'
                          } whitespace-nowrap`}
                        >
                          {keyFormatted.main}
                        </span>
                        {keyFormatted.secondary && (
                          <span
                            className={`text-[10px] sm:text-xs font-mono mt-0.5 whitespace-nowrap ${
                              active
                                ? 'text-stone-300 dark:text-zinc-900/80'
                                : 'text-stone-400 dark:text-zinc-500'
                            }`}
                          >
                            {keyFormatted.secondary}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Quick Scale Quality (Maior / Menor / Blues / Dom7) */}
              <div className="pt-4 border-t border-stone-200 dark:border-zinc-800">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-semibold text-stone-600 dark:text-zinc-400">
                    Tipo de Pentatônica
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveView('escalas')}
                    className="text-xs font-medium text-amber-800 dark:text-amber-400 hover:underline cursor-pointer"
                  >
                    Ver todas (8)
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {QUICK_SCALES.map((qs) => {
                    const active = scaleId === qs.id;
                    return (
                      <button
                        key={qs.id}
                        type="button"
                        onClick={() => {
                          setScaleId(qs.id);
                          setSelectedStepIndex(0);
                        }}
                        className={`min-h-[46px] px-2 rounded-xl border text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-amber-50 border-amber-600 text-amber-900 dark:bg-amber-500/15 dark:border-amber-400 dark:text-amber-200'
                            : 'bg-stone-50 dark:bg-zinc-900 border-stone-200 dark:border-zinc-800 text-stone-700 dark:text-zinc-300 hover:border-stone-400 dark:hover:border-zinc-600'
                        }`}
                      >
                        {qs.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 3: Saxophone Tuning + Tablet Preferences */}
              <div className="pt-4 border-t border-stone-200 dark:border-zinc-800 space-y-3">
                <span className="block text-xs font-semibold text-stone-600 dark:text-zinc-400">
                  Afinação do seu Saxofone
                </span>

                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'tenor-bb', title: 'Sax Si♭', sub: 'Tenor / Sop.' },
                      { id: 'alto-eb', title: 'Sax Mi♭', sub: 'Alto / Barít.' },
                      { id: 'concert-c', title: 'Som Real', sub: 'Dó (C)' },
                    ] as { id: InstrumentId; title: string; sub: string }[]
                  ).map((opt) => {
                    const isSelected =
                      (opt.id === 'tenor-bb' &&
                        (instrumentId === 'tenor-bb' || instrumentId === 'soprano-bb')) ||
                      (opt.id === 'alto-eb' &&
                        (instrumentId === 'alto-eb' || instrumentId === 'baritone-eb')) ||
                      (opt.id === 'concert-c' && instrumentId === 'concert-c');
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setInstrumentId(opt.id);
                          setSelectedStepIndex(0);
                        }}
                        className={`min-h-[54px] px-2.5 py-2 rounded-xl border text-center transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-stone-900 border-stone-900 text-white dark:bg-zinc-100 dark:border-zinc-100 dark:text-zinc-950'
                            : 'bg-stone-50 dark:bg-zinc-900 border-stone-200 dark:border-zinc-800 text-stone-800 dark:text-zinc-200 hover:border-stone-400'
                        }`}
                      >
                        <div className="text-xs sm:text-sm font-semibold whitespace-nowrap">
                          {opt.title}
                        </div>
                        <div
                          className={`text-[11px] whitespace-nowrap ${
                            isSelected
                              ? 'text-stone-300 dark:text-zinc-600'
                              : 'text-stone-500 dark:text-zinc-400'
                          }`}
                        >
                          {opt.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Compact notation + dark stage toggle */}
                <div className="flex items-stretch gap-2 pt-1">
                  <div className="flex-1 grid grid-cols-3 items-center p-1 bg-stone-100 dark:bg-zinc-900 rounded-xl border border-stone-200 dark:border-zinc-800">
                    {(
                      [
                        { id: 'both', label: 'Dó · C' },
                        { id: 'solfege', label: 'Dó Ré' },
                        { id: 'cipher', label: 'C D' },
                      ] as { id: NotationStyle; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setNotation(opt.id)}
                        className={`min-h-[38px] px-2 text-xs font-medium rounded-lg flex items-center justify-center transition-colors whitespace-nowrap cursor-pointer ${
                          notation === opt.id
                            ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-50 shadow-xs'
                            : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsDark((v) => !v)}
                    className="min-h-[46px] inline-flex items-center justify-center gap-2 px-3.5 text-xs font-medium rounded-xl border border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-900 text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                    {isDark ? 'Claro' : 'Modo Palco'}
                  </button>
                </div>
              </div>
            </section>

            {/* RIGHT PANEL (7 cols): GIANT TRANSPOSED RESULT + PENTATONIC + 4 MELODIC PATTERNS */}
            <section className="lg:col-span-7 space-y-5">
              {/* HERO READOUT CARD: Transposed Key & Big Pentatonic Scale Notes */}
              <div className="bg-white dark:bg-[#17181C] border border-stone-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-stone-200 dark:border-zinc-800">
                  <div>
                    <p className="text-xs sm:text-sm font-medium text-stone-500 dark:text-zinc-400">
                      Banda em {concertDisplay} · {instrument.name} ({instrument.intervalDescription})
                    </p>
                    <div className="mt-1.5 flex items-baseline gap-3 flex-wrap">
                      <span className="text-sm font-medium text-stone-600 dark:text-zinc-400">
                        Toque em
                      </span>
                      <span className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-amber-800 dark:text-amber-400">
                        {transposedMain}
                      </span>
                      {transposedSecondary && (
                        <span className="font-mono text-2xl sm:text-3xl font-medium text-stone-400 dark:text-zinc-500">
                          ({transposedSecondary})
                        </span>
                      )}
                      <span className="text-base sm:text-lg font-medium text-stone-700 dark:text-zinc-300">
                        {activeScale.shortName}
                      </span>
                    </div>
                  </div>

                  <div className="w-full sm:w-auto grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        handlePreviewScale(
                          'hero-scale',
                          [...scaleNotes.map((n) => n.midi), scaleNotes[0].midi + 12]
                        )
                      }
                      className="min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl border border-stone-300 dark:border-zinc-700 text-stone-800 dark:text-zinc-100 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" />
                      Ouvir Escala
                    </button>

                    <button
                      type="button"
                      onClick={openFullscreenStage}
                      className="min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-stone-900 hover:bg-stone-800 text-white dark:bg-zinc-100 dark:hover:bg-zinc-200 dark:text-zinc-950 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Maximize2 className="w-4 h-4" />
                      Tela Cheia
                    </button>
                  </div>
                </div>

                {/* GIANT READABLE PENTATONIC NOTES */}
                <div className="pt-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-3">
                    <span className="text-xs font-semibold text-stone-500 dark:text-zinc-400">
                      Notas da {activeScale.name} no seu Sax (toque para ouvir)
                    </span>
                    <span className="font-mono text-xs text-stone-400 dark:text-zinc-500">
                      {activeScale.degreeLabels.join(' · ')}
                    </span>
                  </div>

                  <div
                    className={`grid gap-1.5 sm:gap-2.5 ${
                      scaleNotes.length === 6 ? 'grid-cols-3 sm:grid-cols-6' : 'grid-cols-5'
                    }`}
                  >
                    {scaleNotes.map((note, idx) => {
                      const fmt = formatNoteWithEnharmonic(note, notation);
                      return (
                        <button
                          key={`pnote-${idx}`}
                          type="button"
                          onClick={() =>
                            saxAudio.playSaxNote(
                              note.midi - instrument.soundingDrop,
                              0.55,
                              0,
                              note.isTonic
                            )
                          }
                          className={`min-h-[82px] sm:min-h-[94px] px-1 py-1.5 rounded-2xl border flex flex-col items-center justify-center text-center transition-colors cursor-pointer active:scale-[0.97] ${
                            note.isTonic
                              ? 'bg-amber-50 border-amber-500 text-amber-950 dark:bg-amber-500/15 dark:border-amber-400 dark:text-amber-200'
                              : note.isBlueNote
                              ? 'bg-sky-50/70 border-sky-300 text-sky-900 dark:bg-sky-500/10 dark:border-sky-500/50 dark:text-sky-300'
                              : 'bg-stone-50 dark:bg-zinc-900 border-stone-200 dark:border-zinc-800 text-stone-900 dark:text-zinc-50 hover:border-stone-400 dark:hover:border-zinc-600'
                          }`}
                        >
                          <span className="text-lg sm:text-2xl font-bold tracking-tight leading-tight whitespace-nowrap">
                            {fmt.primary}
                          </span>
                          {fmt.enharmonic && (
                            <span className="text-[11px] sm:text-xs font-semibold leading-tight opacity-75 whitespace-nowrap">
                              {fmt.enharmonic}
                            </span>
                          )}
                          <span className="mt-1 font-mono tabular-nums text-[10px] sm:text-xs text-stone-500 dark:text-zinc-400 whitespace-nowrap">
                            {notation === 'both'
                              ? `${fmt.cipherCombined} · ${note.degreeLabel}`
                              : note.degreeLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* CONCERT / BAND REFERENCE PENTATONIC SCALE FOR SIDE-BY-SIDE OBSERVATION */}
                  {instrument.writtenOffset !== 0 && (
                    <div className="mt-4 pt-4 border-t border-dashed border-stone-200 dark:border-zinc-800">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-2.5">
                        <span className="text-xs font-medium text-stone-500 dark:text-zinc-400">
                          Referência da Banda em Som Real ({concertDisplay} {activeScale.shortName})
                        </span>
                        <span className="font-mono text-[11px] text-stone-400 dark:text-zinc-500">
                          Equivalência grau a grau
                        </span>
                      </div>

                      <div
                        className={`grid gap-1.5 sm:gap-2.5 ${
                          concertScaleNotes.length === 6 ? 'grid-cols-3 sm:grid-cols-6' : 'grid-cols-5'
                        }`}
                      >
                        {concertScaleNotes.map((cNote, idx) => {
                          const cFmt = formatNoteWithEnharmonic(cNote, notation);
                          return (
                            <button
                              key={`cnote-${idx}`}
                              type="button"
                              onClick={() => saxAudio.playSaxNote(cNote.midi, 0.5, 0, cNote.isTonic)}
                              className="min-h-[60px] px-1 py-1.5 rounded-xl border border-stone-200/80 dark:border-zinc-800/80 bg-[#FCFBF9] dark:bg-[#131418] text-stone-700 dark:text-zinc-300 hover:border-stone-400 dark:hover:border-zinc-600 flex flex-col items-center justify-center text-center transition-colors cursor-pointer active:scale-[0.97]"
                            >
                              <span className="text-sm sm:text-base font-semibold leading-tight whitespace-nowrap">
                                {cFmt.primary}
                              </span>
                              {cFmt.enharmonic && (
                                <span className="text-[10px] sm:text-[11px] font-medium leading-tight opacity-75 whitespace-nowrap">
                                  {cFmt.enharmonic}
                                </span>
                              )}
                              <span className="mt-0.5 font-mono tabular-nums text-[10px] sm:text-[11px] text-stone-400 dark:text-zinc-500 whitespace-nowrap">
                                {notation === 'both'
                                  ? `${cFmt.cipherCombined} · ${cNote.degreeLabel}`
                                  : cNote.degreeLabel}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* CHORDS CARD (INSTANT HARMONIC FIELD UPDATED ON KEY CHANGE) */}
              <div className="bg-white dark:bg-[#17181C] border border-stone-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
                <div className="p-5 border-b border-stone-200 dark:border-zinc-800 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-50">
                        Acordes
                      </h2>
                      <p className="text-xs text-stone-500 dark:text-zinc-400">
                        {activeChordPerspective === 'band'
                          ? `${concertDisplay} ${isMinorLikeScale ? 'Menor' : 'Maior'}`
                          : `${transposedMain}${transposedSecondary ? ` (${transposedSecondary})` : ''} ${isMinorLikeScale ? 'Menor' : 'Maior'} no ${instrument.shortName}`}
                        {' · '}
                        {showAllChords ? 'Campo completo (7)' : '4 principais'}
                      </p>
                    </div>

                    {/* Simple view toggle: Chord Cards vs Treble Staff Arpeggios */}
                    <div className="w-full sm:w-auto grid grid-cols-2 sm:inline-grid items-center p-1 bg-stone-100 dark:bg-zinc-900 rounded-xl border border-stone-200 dark:border-zinc-800">
                      <button
                        type="button"
                        onClick={() => setShowChordStaff(false)}
                        className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                          !showChordStaff
                            ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-50 shadow-xs'
                            : 'text-stone-600 dark:text-zinc-400'
                        }`}
                      >
                        <ListMusic className="w-3.5 h-3.5" />
                        Acordes
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowChordStaff(true)}
                        className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                          showChordStaff
                            ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-50 shadow-xs'
                            : 'text-stone-600 dark:text-zinc-400'
                        }`}
                      >
                        <Music2 className="w-3.5 h-3.5" />
                        Partitura
                      </button>
                    </div>
                  </div>

                  {/* Scope & Perspective Controls (single-line, full-width aligned) */}
                  <div
                    className={`grid gap-2 ${
                      instrument.writtenOffset !== 0 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
                    }`}
                  >
                    <div
                      role="tablist"
                      aria-label="Quantidade de acordes"
                      className="w-full grid grid-cols-2 items-center p-1 bg-stone-100 dark:bg-zinc-900 rounded-xl border border-stone-200 dark:border-zinc-800"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={!showAllChords}
                        onClick={() => {
                          setShowAllChords(false);
                          setSelectedChordIndex(0);
                        }}
                        className={`min-h-[40px] px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                          !showAllChords
                            ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-50 shadow-xs'
                            : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
                        }`}
                      >
                        4 Principais
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={showAllChords}
                        onClick={() => setShowAllChords(true)}
                        className={`min-h-[40px] px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                          showAllChords
                            ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-50 shadow-xs'
                            : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
                        }`}
                      >
                        Todos (7)
                      </button>
                    </div>

                    {instrument.writtenOffset !== 0 && (
                      <div
                        role="tablist"
                        aria-label="Referência dos acordes"
                        className="w-full grid grid-cols-2 items-center p-1 bg-stone-100 dark:bg-zinc-900 rounded-xl border border-stone-200 dark:border-zinc-800"
                      >
                        <button
                          type="button"
                          role="tab"
                          aria-selected={activeChordPerspective === 'band'}
                          onClick={() => setChordPerspective('band')}
                          className={`min-h-[40px] px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                            activeChordPerspective === 'band'
                              ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-50 shadow-xs'
                              : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
                          }`}
                        >
                          Banda ({concertKeyFormatted.main})
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={activeChordPerspective === 'sax'}
                          onClick={() => setChordPerspective('sax')}
                          className={`min-h-[40px] px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                            activeChordPerspective === 'sax'
                              ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-50 shadow-xs'
                              : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
                          }`}
                        >
                          Sax ({transposedMain})
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* CHORD DISPLAY: BIG SCANNABLE CARDS OR ARPEGGIO STAFF */}
                <div className="p-4 sm:p-5 bg-[#FCFBF9] dark:bg-[#141519]">
                  {showChordStaff ? (
                    <StaffNotation
                      steps={chordArpeggioSteps}
                      activeStepIndex={activeChordIndex !== null ? activeChordIndex * 3 : null}
                      selectedStepIndex={selectedChordIndex * 3}
                      notation={notation}
                      onSelectStep={handleSelectChordStaffStep}
                    />
                  ) : (
                    <div
                      className={`grid gap-2.5 sm:gap-3 ${
                        displayedChords.length === 4
                          ? 'grid-cols-2 sm:grid-cols-4'
                          : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
                      }`}
                    >
                      {displayedChords.map((chord, idx) => {
                        const otherChord = counterpartChords[idx];
                        const isActive = activeChordIndex === idx;
                        const isSelected =
                          activeChordIndex === null && selectedChordIndex === idx;
                        const fmt = formatChordDisplay(chord, notation);
                        const otherFmt = otherChord
                          ? formatChordDisplay(otherChord, notation)
                          : null;
                        const hasLongName = fmt.main.length >= 11;

                        return (
                          <button
                            key={`chord-${activeChordPerspective}-${chord.degreeIndex}`}
                            type="button"
                            onClick={() => handleSelectChord(idx)}
                            className={`min-h-[104px] p-3.5 rounded-2xl border flex flex-col justify-between text-left transition-colors cursor-pointer active:scale-[0.98] ${
                              isActive
                                ? 'bg-amber-700 border-amber-700 text-white dark:bg-amber-500 dark:border-amber-500 dark:text-zinc-950'
                                : isSelected
                                ? 'bg-amber-50 border-amber-500 text-amber-950 dark:bg-amber-500/15 dark:border-amber-400 dark:text-amber-100'
                                : 'bg-white dark:bg-[#1B1D22] border-stone-200 dark:border-zinc-800 text-stone-900 dark:text-zinc-100 hover:border-stone-400 dark:hover:border-zinc-600'
                            }`}
                          >
                            <div className="space-y-1">
                              <div
                                className={`text-[11px] font-mono tabular-nums truncate ${
                                  isActive
                                    ? 'text-amber-100 dark:text-zinc-900/80'
                                    : 'text-stone-500 dark:text-zinc-400'
                                }`}
                              >
                                {chord.roman} · {chord.roleLabel}
                              </div>
                              <div
                                className={`${
                                  hasLongName
                                    ? 'text-base sm:text-lg'
                                    : 'text-xl sm:text-2xl'
                                } font-display font-semibold tracking-tight leading-tight`}
                              >
                                {fmt.main}
                              </div>
                              {fmt.secondary && (
                                <div
                                  className={`font-mono text-xs font-medium ${
                                    isActive
                                      ? 'text-amber-100/90 dark:text-zinc-900/80'
                                      : 'text-stone-500 dark:text-zinc-400'
                                  }`}
                                >
                                  {fmt.secondary}
                                </div>
                              )}
                            </div>

                            {instrument.writtenOffset !== 0 && otherFmt && (
                              <div className="mt-3 pt-2 border-t border-current/12">
                                <div
                                  className={`text-[11px] font-semibold leading-snug ${
                                    isActive
                                      ? 'text-white dark:text-zinc-950'
                                      : activeChordPerspective === 'band'
                                      ? 'text-amber-800 dark:text-amber-400'
                                      : 'text-stone-600 dark:text-zinc-300'
                                  }`}
                                >
                                  {activeChordPerspective === 'band' ? 'Sax: ' : 'Banda: '}
                                  {otherFmt.main}
                                </div>
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* FULL-WIDTH RESPONSIVE PLAYBACK BAR (PHONE & TABLET ALIGNED) */}
                <div className="px-4 sm:px-5 py-4 border-t border-stone-200 dark:border-zinc-800 space-y-2.5">
                  <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-2.5 sm:gap-3">
                    <div className="lg:col-span-6 grid grid-cols-3 gap-2 w-full">
                      <button
                        type="button"
                        onClick={toggleChordPlay}
                        className={`col-span-2 w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 text-sm font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer active:scale-[0.98] ${
                          isPlayingChords
                            ? 'bg-amber-700 hover:bg-amber-800 text-white dark:bg-amber-500 dark:hover:bg-amber-400 dark:text-zinc-950'
                            : 'bg-stone-900 hover:bg-stone-800 text-white dark:bg-zinc-100 dark:hover:bg-zinc-200 dark:text-zinc-950'
                        }`}
                      >
                        {isPlayingChords ? (
                          <>
                            <Square className="w-4 h-4 fill-current shrink-0" />
                            Parar
                          </>
                        ) : (
                          <>
                            <Play className="w-4 h-4 fill-current shrink-0" />
                            Ouvir Acordes
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setLoop((v) => !v)}
                        aria-pressed={loop}
                        className={`col-span-1 w-full min-h-[48px] inline-flex items-center justify-center gap-1.5 px-3 text-xs sm:text-sm font-medium rounded-xl border transition-colors whitespace-nowrap cursor-pointer active:scale-[0.98] ${
                          loop
                            ? 'bg-amber-50 border-amber-600 text-amber-900 dark:bg-amber-500/15 dark:border-amber-400 dark:text-amber-200'
                            : 'border-stone-300 dark:border-zinc-700 text-stone-600 dark:text-zinc-400'
                        }`}
                      >
                        <Repeat className="w-4 h-4 shrink-0" />
                        Loop
                      </button>
                    </div>

                    {/* Full-width 3-speed segmented selector aligned with the buttons above */}
                    <div className="lg:col-span-6 w-full grid grid-cols-3 items-center p-1 bg-stone-100 dark:bg-zinc-900 rounded-xl border border-stone-200 dark:border-zinc-800">
                      {TEMPO_PRESETS.map((preset) => {
                        const active = bpm === preset.bpm;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => setBpm(preset.bpm)}
                            className={`w-full min-h-[40px] px-2 text-xs sm:text-sm font-medium rounded-lg flex items-center justify-center transition-colors whitespace-nowrap cursor-pointer ${
                              active
                                ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-50 shadow-xs'
                                : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Sound mode toggle: Chord pad vs Saxophone Arpeggio */}
                  <div className="w-full grid grid-cols-2 items-center p-1 bg-stone-100 dark:bg-zinc-900 rounded-xl border border-stone-200 dark:border-zinc-800">
                    <button
                      type="button"
                      onClick={() => setChordSoundStyle('block')}
                      className={`min-h-[38px] px-3 text-xs font-medium rounded-lg flex items-center justify-center transition-colors whitespace-nowrap cursor-pointer ${
                        chordSoundStyle === 'block'
                          ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-50 shadow-xs'
                          : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
                      }`}
                    >
                      Som em Acorde
                    </button>
                    <button
                      type="button"
                      onClick={() => setChordSoundStyle('arpeggio')}
                      className={`min-h-[38px] px-3 text-xs font-medium rounded-lg flex items-center justify-center transition-colors whitespace-nowrap cursor-pointer ${
                        chordSoundStyle === 'arpeggio'
                          ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-50 shadow-xs'
                          : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
                      }`}
                    >
                      Som em Arpejo
                    </button>
                  </div>
                </div>
              </div>

              {/* MELODIC PATTERNS CARD (4 SIMPLE BIG TABS) */}
              <div className="bg-white dark:bg-[#17181C] border border-stone-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
                <div className="p-5 border-b border-stone-200 dark:border-zinc-800 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-50">
                        Padrões Melódicos
                      </h2>
                      <p className="text-xs text-stone-500 dark:text-zinc-400">
                        {activeVariation.name} · {activeVariation.formula}
                      </p>
                    </div>

                    {/* Simple view toggle: Giant Notes vs Sheet Music */}
                    <div className="w-full sm:w-auto grid grid-cols-2 sm:inline-grid items-center p-1 bg-stone-100 dark:bg-zinc-900 rounded-xl border border-stone-200 dark:border-zinc-800">
                      <button
                        type="button"
                        onClick={() => setShowPatternStaff(false)}
                        className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                          !showPatternStaff
                            ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-50 shadow-xs'
                            : 'text-stone-600 dark:text-zinc-400'
                        }`}
                      >
                        <ListMusic className="w-3.5 h-3.5" />
                        Notas
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowPatternStaff(true)}
                        className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                          showPatternStaff
                            ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-50 shadow-xs'
                            : 'text-stone-600 dark:text-zinc-400'
                        }`}
                      >
                        <Music2 className="w-3.5 h-3.5" />
                        Partitura
                      </button>
                    </div>
                  </div>

                  {/* 4 BIG TOUCH PATTERN BUTTONS */}
                  <div
                    role="tablist"
                    aria-label="Escolha o padrão melódico"
                    className="grid grid-cols-2 sm:grid-cols-4 gap-2"
                  >
                    {PATTERN_CATEGORIES.map((cat) => {
                      const active = cat.id === patternCategory;
                      return (
                        <button
                          key={cat.id}
                          role="tab"
                          aria-selected={active}
                          type="button"
                          onClick={() => handleSelectCategory(cat.id)}
                          className={`min-h-[48px] px-3 rounded-xl border text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? 'bg-stone-900 border-stone-900 text-white dark:bg-amber-500 dark:border-amber-500 dark:text-zinc-950'
                              : 'bg-stone-50 dark:bg-zinc-900 border-stone-200 dark:border-zinc-800 text-stone-700 dark:text-zinc-300 hover:border-stone-400 dark:hover:border-zinc-600'
                          }`}
                        >
                          {cat.name}
                        </button>
                      );
                    })}
                  </div>

                  {/* Clean variation buttons (3 aligned full-width buttons on phone & tablet) */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {categoryVariations.map((v) => {
                      const active = v.id === activeVariation.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            setVariationId(v.id);
                            setSelectedStepIndex(0);
                            if (playingMode === 'pattern') {
                              window.setTimeout(() => startPatternPlayback(), 20);
                            }
                          }}
                          className={`w-full min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-xl border text-center transition-colors cursor-pointer ${
                            active
                              ? 'bg-amber-50 border-amber-600 text-amber-900 dark:bg-amber-500/15 dark:border-amber-400 dark:text-amber-200'
                              : 'border-stone-200 dark:border-zinc-800 text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
                          }`}
                        >
                          {v.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* PATTERN DISPLAY: BIG SCANNABLE PHRASE GROUPS OR TREBLE STAFF */}
                <div className="p-4 sm:p-5 bg-[#FCFBF9] dark:bg-[#141519]">
                  {showPatternStaff ? (
                    <StaffNotation
                      steps={patternSteps}
                      activeStepIndex={activeStepIndex}
                      selectedStepIndex={selectedStepIndex}
                      notation={notation}
                      onSelectStep={handleSelectPatternStep}
                    />
                  ) : (
                    (() => {
                      const maxGroupSize = groupedPattern.reduce(
                        (max, grp) => Math.max(max, grp.steps.length),
                        1
                      );
                      const colsClass =
                        maxGroupSize === 2
                          ? 'grid-cols-2'
                          : maxGroupSize === 3
                          ? 'grid-cols-3'
                          : maxGroupSize === 4
                          ? 'grid-cols-4'
                          : maxGroupSize === 5
                          ? 'grid-cols-5'
                          : 'grid-cols-3';
                      const isDenseMobile = maxGroupSize >= 5;

                      return (
                        <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2.5 sm:gap-3">
                          {groupedPattern.map((grp) => (
                            <div
                              key={`grp-${grp.groupIndex}`}
                              className={`w-full sm:w-auto grid ${colsClass} sm:inline-flex sm:items-center gap-1 sm:gap-1.5 p-1.5 sm:p-2 rounded-xl bg-white dark:bg-[#1B1D22] border border-stone-200/90 dark:border-zinc-800`}
                            >
                              {grp.steps.map((st) => {
                                const isActive = activeStepIndex === st.stepIndex;
                                const isSelected =
                                  activeStepIndex === null && selectedStepIndex === st.stepIndex;
                                const stFmt = formatNoteWithEnharmonic(st.note, notation);

                                return (
                                  <button
                                    key={`st-${st.stepIndex}`}
                                    type="button"
                                    onClick={() => handleSelectPatternStep(st.stepIndex)}
                                    className={`w-full sm:w-[70px] min-h-[62px] px-1 sm:px-2 py-1.5 rounded-lg flex flex-col items-center justify-center text-center transition-colors cursor-pointer ${
                                      isActive
                                        ? 'bg-amber-700 text-white dark:bg-amber-500 dark:text-zinc-950'
                                        : isSelected
                                        ? 'bg-amber-100 text-amber-950 dark:bg-amber-500/20 dark:text-amber-200'
                                        : 'hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-900 dark:text-zinc-100'
                                    }`}
                                  >
                                    <span
                                      className={`${
                                        isDenseMobile ? 'text-sm sm:text-base' : 'text-base'
                                      } font-bold leading-tight whitespace-nowrap`}
                                    >
                                      {stFmt.primary}
                                    </span>
                                    {stFmt.enharmonic && (
                                      <span
                                        className={`text-[10px] sm:text-[11px] font-medium leading-tight whitespace-nowrap ${
                                          isActive
                                            ? 'text-amber-100/90 dark:text-zinc-900/80'
                                            : 'text-stone-500 dark:text-zinc-400'
                                        }`}
                                      >
                                        {stFmt.enharmonic}
                                      </span>
                                    )}
                                    <span
                                      className={`mt-0.5 ${
                                        isDenseMobile ? 'text-[10px] sm:text-[11px]' : 'text-[11px]'
                                      } font-mono tabular-nums leading-tight whitespace-nowrap ${
                                        isActive
                                          ? 'text-amber-100 dark:text-zinc-900/80'
                                          : 'text-stone-400 dark:text-zinc-500'
                                      }`}
                                    >
                                      {notation === 'both'
                                        ? `${stFmt.cipherCombined} · ${st.note.degreeLabel}`
                                        : st.note.degreeLabel}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          ))}
                        </div>
                      );
                    })()
                  )}
                </div>

                {/* FULL-WIDTH RESPONSIVE PLAYBACK BAR (PHONE & TABLET ALIGNED) */}
                <div className="px-4 sm:px-5 py-4 border-t border-stone-200 dark:border-zinc-800 grid grid-cols-1 lg:grid-cols-12 items-center gap-2.5 sm:gap-3">
                  <div className="lg:col-span-6 grid grid-cols-3 gap-2 w-full">
                    <button
                      type="button"
                      onClick={togglePatternPlay}
                      className={`col-span-2 w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 text-sm font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer active:scale-[0.98] ${
                        isPlayingPattern
                          ? 'bg-amber-700 hover:bg-amber-800 text-white dark:bg-amber-500 dark:hover:bg-amber-400 dark:text-zinc-950'
                          : 'bg-stone-900 hover:bg-stone-800 text-white dark:bg-zinc-100 dark:hover:bg-zinc-200 dark:text-zinc-950'
                      }`}
                    >
                      {isPlayingPattern ? (
                        <>
                          <Square className="w-4 h-4 fill-current shrink-0" />
                          Parar
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4 fill-current shrink-0" />
                          Ouvir Padrão
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setLoop((v) => !v)}
                      aria-pressed={loop}
                      className={`col-span-1 w-full min-h-[48px] inline-flex items-center justify-center gap-1.5 px-3 text-xs sm:text-sm font-medium rounded-xl border transition-colors whitespace-nowrap cursor-pointer active:scale-[0.98] ${
                        loop
                          ? 'bg-amber-50 border-amber-600 text-amber-900 dark:bg-amber-500/15 dark:border-amber-400 dark:text-amber-200'
                          : 'border-stone-300 dark:border-zinc-700 text-stone-600 dark:text-zinc-400'
                      }`}
                    >
                      <Repeat className="w-4 h-4 shrink-0" />
                      Loop
                    </button>
                  </div>

                  {/* Full-width 3-speed segmented selector aligned with the buttons above */}
                  <div className="lg:col-span-6 w-full grid grid-cols-3 items-center p-1 bg-stone-100 dark:bg-zinc-900 rounded-xl border border-stone-200 dark:border-zinc-800">
                    {TEMPO_PRESETS.map((preset) => {
                      const active = bpm === preset.bpm;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setBpm(preset.bpm)}
                          className={`w-full min-h-[40px] px-2 text-xs sm:text-sm font-medium rounded-lg flex items-center justify-center transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-50 shadow-xs'
                              : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* VIEW 2: ALL PENTATONIC SCALES IN THE TRANSPOSED KEY */}
        {activeView === 'escalas' && (
          <div className="-mt-6">
            <PentatonicLibrary
              transposedTonicPc={transposedPitchClass}
              concertTonicPc={concertPitchClass}
              concertKeyLabel={concertDisplay}
              instrument={instrument}
              activeScaleId={scaleId}
              notation={notation}
              previewingScaleId={previewingScaleId}
              onSelectScale={handleSelectScaleFromLibrary}
              onPreviewScale={handlePreviewScale}
            />
          </div>
        )}

        {/* VIEW 3: OPTIONAL SAXOPHONE FINGERING REFERENCE */}
        {activeView === 'digitacao' && (() => {
          const safeIdx = selectedStepIndex % Math.max(1, scaleNotes.length);
          const chosenNote = scaleNotes[safeIdx] ?? scaleNotes[0];
          const soundingMidi = chosenNote ? chosenNote.midi - instrument.soundingDrop : 60;
          const fingeringStep = chosenNote
            ? {
                stepIndex: safeIdx,
                note: chosenNote,
                soundingMidi,
                soundingCipher: formatMidiSimple(soundingMidi, concertKey.preferFlats, 'cipher'),
                soundingSolfege: formatMidiSimple(soundingMidi, concertKey.preferFlats, 'solfege'),
                groupIndex: 0,
                positionInGroup: safeIdx,
                direction: 'start' as const,
                isLeap: false,
              }
            : null;

          return (
            <div className="max-w-3xl mx-auto space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-stone-500 dark:text-zinc-400">
                    Banda em {concertDisplay} · Toque em {transposedMain} ({instrument.shortName})
                  </p>
                  <h2 className="mt-0.5 font-display text-2xl font-semibold text-stone-900 dark:text-zinc-50">
                    Digitação da {activeScale.name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveView('palco')}
                  className="min-h-[44px] px-4 text-xs font-semibold rounded-xl bg-stone-900 text-white dark:bg-zinc-100 dark:text-zinc-950 cursor-pointer"
                >
                  Voltar ao Palco
                </button>
              </div>

              {/* Tap any note of the active scale to inspect its fingering */}
              <div className="flex flex-wrap gap-2">
                {scaleNotes.map((note, idx) => {
                  const selected = safeIdx === idx;
                  return (
                    <button
                      key={`fing-note-${idx}`}
                      type="button"
                      onClick={() => {
                        setSelectedStepIndex(idx);
                        saxAudio.playSaxNote(
                          note.midi - instrument.soundingDrop,
                          0.55,
                          0,
                          note.isTonic
                        );
                      }}
                      className={`min-h-[48px] min-w-[74px] px-3.5 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                        selected
                          ? 'bg-amber-700 border-amber-700 text-white dark:bg-amber-500 dark:border-amber-500 dark:text-zinc-950'
                          : 'bg-white dark:bg-[#17181C] border-stone-200 dark:border-zinc-800 text-stone-800 dark:text-zinc-100 hover:border-stone-400'
                      }`}
                    >
                      {formatSpelledNote(note, notation, false)}
                    </button>
                  );
                })}
              </div>

              <div className="bg-white dark:bg-[#17181C] border border-stone-200 dark:border-zinc-800 rounded-2xl p-6">
                <SaxFingeringDiagram
                  step={fingeringStep}
                  instrument={instrument}
                  notation={notation}
                  onAudition={() => {
                    if (fingeringStep) {
                      saxAudio.playSaxNote(fingeringStep.soundingMidi, 0.65);
                    }
                  }}
                />
              </div>
            </div>
          );
        })()}
        {/* VIEW 4: CHROMATIC SAXOPHONE TUNER */}
        {activeView === 'afinador' && (
          <SaxTuner
            instrument={instrument}
            instrumentId={instrumentId}
            notation={notation}
            onSelectInstrument={(id) => {
              setInstrumentId(id);
              setSelectedStepIndex(0);
            }}
            onStopOtherAudio={() => {
              stopPlayback();
              stopListening();
            }}
          />
        )}
      </main>

      <footer className="border-t border-stone-200/80 dark:border-zinc-800/80 bg-[#F8F7F4]/80 dark:bg-[#111215]/80 pt-5 pb-24 md:py-5 px-4 text-center">
        <div className="max-w-[1280px] mx-auto flex flex-col items-center justify-center gap-1 text-xs text-stone-500 dark:text-zinc-400">
          <p className="font-medium text-stone-700 dark:text-zinc-300">
            DEV: Erivelton Bezerra da Costa ·{' '}
            <a
              href="tel:+5567992031508"
              className="hover:text-amber-700 dark:hover:text-amber-400 transition-colors"
            >
              67 99203-1508
            </a>
          </p>
          <p>© Reservado a direitos autorais</p>
        </div>
      </footer>

      {/* MOBILE BOTTOM THUMB DOCK: Tabs + Primary Mic & Play Actions (< md) */}
      <nav
        aria-label="Navegação e ações principais"
        className="print:hidden md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#17181C]/95 backdrop-blur-md border-t border-stone-200 dark:border-zinc-800 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-6 items-center h-[68px] px-1.5 gap-1">
          {/* Tab 1: Palco */}
          <button
            type="button"
            onClick={() => setActiveView('palco')}
            aria-current={activeView === 'palco' ? 'page' : undefined}
            className={`min-h-[52px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors cursor-pointer ${
              activeView === 'palco'
                ? 'text-amber-800 dark:text-amber-400 bg-amber-50/70 dark:bg-amber-500/10'
                : 'text-stone-500 dark:text-zinc-400'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span className="text-[10px] font-semibold leading-none">Palco</span>
          </button>

          {/* Tab 2: Afinador */}
          <button
            type="button"
            onClick={() => setActiveView('afinador')}
            aria-current={activeView === 'afinador' ? 'page' : undefined}
            className={`min-h-[52px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors cursor-pointer ${
              activeView === 'afinador'
                ? 'text-amber-800 dark:text-amber-400 bg-amber-50/70 dark:bg-amber-500/10'
                : 'text-stone-500 dark:text-zinc-400'
            }`}
          >
            <Gauge className="w-4 h-4" />
            <span className="text-[10px] font-semibold leading-none">Afinar</span>
          </button>

          {/* Tab 3: Escalas */}
          <button
            type="button"
            onClick={() => setActiveView('escalas')}
            aria-current={activeView === 'escalas' ? 'page' : undefined}
            className={`min-h-[52px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors cursor-pointer ${
              activeView === 'escalas'
                ? 'text-amber-800 dark:text-amber-400 bg-amber-50/70 dark:bg-amber-500/10'
                : 'text-stone-500 dark:text-zinc-400'
            }`}
          >
            <ListMusic className="w-4 h-4" />
            <span className="text-[10px] font-semibold leading-none">Escalas</span>
          </button>

          {/* Tab 4: Chaves (Digitação) */}
          <button
            type="button"
            onClick={() => setActiveView('digitacao')}
            aria-current={activeView === 'digitacao' ? 'page' : undefined}
            className={`min-h-[52px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors cursor-pointer ${
              activeView === 'digitacao'
                ? 'text-amber-800 dark:text-amber-400 bg-amber-50/70 dark:bg-amber-500/10'
                : 'text-stone-500 dark:text-zinc-400'
            }`}
          >
            <Music2 className="w-4 h-4" />
            <span className="text-[10px] font-semibold leading-none">Chaves</span>
          </button>

          {/* Primary Action 1: Ouvir Banda (Microfone) */}
          <button
            type="button"
            onClick={() => {
              if (!isListening) {
                setActiveView('palco');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
              toggleListening();
            }}
            aria-pressed={isListening}
            className={`min-h-[52px] flex flex-col items-center justify-center gap-1 rounded-xl border transition-colors cursor-pointer active:scale-[0.97] ${
              isListening
                ? 'bg-red-600 border-red-600 text-white dark:bg-red-500 dark:border-red-500 dark:text-white'
                : 'bg-amber-50 border-amber-500/70 text-amber-900 dark:bg-amber-500/15 dark:border-amber-400/60 dark:text-amber-200'
            }`}
          >
            {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            <span className="text-[10px] font-semibold leading-none">
              {isListening ? 'Parar' : 'Mic'}
            </span>
          </button>

          {/* Primary Action 2: Tocar / Parar Padrão */}
          <button
            type="button"
            onClick={togglePlay}
            aria-pressed={isPlaying}
            className={`min-h-[52px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors cursor-pointer active:scale-[0.97] ${
              isPlaying
                ? 'bg-amber-700 text-white dark:bg-amber-500 dark:text-zinc-950'
                : 'bg-stone-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
            }`}
          >
            {isPlaying ? (
              <Square className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current" />
            )}
            <span className="text-[10px] font-semibold leading-none">
              {isPlaying ? 'Parar' : 'Tocar'}
            </span>
          </button>
        </div>
      </nav>

      {isFullscreenStage && (
        <FullscreenStageView
          instrument={instrument}
          notation={notation}
          activeScale={activeScale}
          isMinorLikeScale={isMinorLikeScale}
          concertDisplay={concertDisplay}
          concertKeyMain={concertKeyMain}
          transposedMain={transposedMain}
          transposedSecondary={transposedSecondary}
          scaleNotes={scaleNotes}
          concertScaleNotes={concertScaleNotes}
          chords={fullscreenChords}
          counterpartChords={fullscreenCounterpartChords}
          chordPerspective={activeChordPerspective}
          onChangeChordPerspective={setChordPerspective}
          activeChordIndex={playingMode === 'chords' ? activeChordIndex : null}
          selectedChordIndex={selectedChordIndex}
          isPlayingChords={playingMode === 'chords'}
          onSelectChord={(idx) => {
            setSelectedChordIndex(idx);
            const chord = fullscreenChords[idx];
            if (chord) {
              saxAudio.playChord(chord.soundingMidis, 1.05, chordSoundStyle);
            }
          }}
          onTogglePlayChords={toggleChordPlay}
          onPreviewScale={() =>
            handlePreviewScale(
              'hero-scale',
              [...scaleNotes.map((n) => n.midi), scaleNotes[0].midi + 12]
            )
          }
          onShiftKey={handleShiftKey}
          isDark={isDark}
          onToggleDark={() => setIsDark((v) => !v)}
          onClose={closeFullscreenStage}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
