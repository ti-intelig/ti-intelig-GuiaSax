import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Square,
  Repeat,
  RefreshCw,
  Printer,
  ArrowRight,
  Loader2,
  Minus,
  Plus,
} from 'lucide-react';
import {
  InstrumentConfig,
  NotationStyle,
  PentatonicId,
  formatKeyWithEnharmonic,
  formatNoteWithEnharmonic,
  getKeyLabelForPitchClass,
  getTransposedPitchClass,
  spellWrittenMidiNote,
} from '../music/theory';
import { saxAudio } from '../music/audio';

export interface ImprovEvent {
  isRest: boolean;
  writtenMidi: number;
  beats: number;
  articulation: 'normal' | 'accent' | 'staccato' | 'slur' | 'bend' | 'fall';
}

export interface ImprovBar {
  barNumber: number;
  concertChord: string;
  saxChord: string;
  phraseLabel: string;
  events: ImprovEvent[];
}

export interface ImprovSheetData {
  songTitle: string;
  originalConcertKey: string;
  concertPitchClass: number;
  mode: 'major' | 'minor';
  style: string;
  bpm: number;
  swing: boolean;
  recommendedScaleId: PentatonicId;
  arrangementNotes: string;
  bars: ImprovBar[];
}

interface ImprovStudioProps {
  instrument: InstrumentConfig;
  concertPitchClass: number;
  concertKeyDisplay: string;
  currentMode: 'major' | 'minor';
  notation: NotationStyle;
  onStopOtherAudio: () => void;
  onApplySongToStage: (concertPc: number, scaleId: PentatonicId) => void;
}

const EXAMPLE_SONGS = [
  'Garota de Ipanema',
  'Autumn Leaves',
  'Careless Whisper',
  'Stand By Me',
  'A Casa é Sua',
  'Fly Me to the Moon',
];

const HALF_STEP = 5.4;
const STAFF_TOP_Y = 74; // F5 (staffStep = 10)
const SYSTEM_HEIGHT = 186;
const VIEWBOX_WIDTH = 860;
const CLEF_WIDTH = 80;
const RIGHT_PAD = 18;

function stepToY(staffStep: number): number {
  return STAFF_TOP_Y + (10 - staffStep) * HALF_STEP;
}

export const ImprovStudio: React.FC<ImprovStudioProps> = ({
  instrument,
  concertPitchClass,
  concertKeyDisplay,
  currentMode,
  notation,
  onStopOtherAudio,
  onApplySongToStage,
}) => {
  const [songInput, setSongInput] = useState<string>('');
  const [keySource, setKeySource] = useState<'original' | 'band'>('original');
  const [difficulty, setDifficulty] = useState<'melodico' | 'intermediario' | 'avancado'>(
    'intermediario'
  );

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sheet, setSheet] = useState<ImprovSheetData | null>(null);

  // Playback state for the improvisation solo
  const [isPlayingSolo, setIsPlayingSolo] = useState<boolean>(false);
  const [activeEventId, setActiveEventId] = useState<string | null>(null);
  const [soloBpm, setSoloBpm] = useState<number>(96);
  const [soloLoop, setSoloLoop] = useState<boolean>(true);
  const [soloMetronome, setSoloMetronome] = useState<boolean>(true);

  const soloBpmRef = useRef(soloBpm);
  const soloLoopRef = useRef(soloLoop);
  const soloMetronomeRef = useRef(soloMetronome);

  useEffect(() => {
    soloBpmRef.current = soloBpm;
  }, [soloBpm]);
  useEffect(() => {
    soloLoopRef.current = soloLoop;
  }, [soloLoop]);
  useEffect(() => {
    soloMetronomeRef.current = soloMetronome;
  }, [soloMetronome]);

  useEffect(() => {
    return () => {
      saxAudio.stopSequence();
    };
  }, []);

  const stopSolo = useCallback(() => {
    saxAudio.stopSequence();
    setIsPlayingSolo(false);
    setActiveEventId(null);
  }, []);

  // Flatten events with exact beat offsets for playback
  const flatEvents = useMemo(() => {
    if (!sheet) return [];
    const list: {
      id: string;
      barNumber: number;
      isRest: boolean;
      writtenMidi: number;
      soundingMidi: number;
      beats: number;
      articulation: ImprovEvent['articulation'];
      beatOffsetInBar: number;
    }[] = [];

    sheet.bars.forEach((bar) => {
      let beatOffset = 0;
      bar.events.forEach((ev, evIdx) => {
        list.push({
          id: `b${bar.barNumber}-e${evIdx}`,
          barNumber: bar.barNumber,
          isRest: ev.isRest,
          writtenMidi: ev.writtenMidi,
          soundingMidi: ev.isRest ? 0 : ev.writtenMidi - instrument.soundingDrop,
          beats: ev.beats,
          articulation: ev.articulation,
          beatOffsetInBar: beatOffset,
        });
        beatOffset += ev.beats;
      });
    });

    return list;
  }, [sheet, instrument.soundingDrop]);

  const handleGenerate = async (explicitSong?: string) => {
    const query = (explicitSong ?? songInput).trim();
    if (!query) {
      setErrorMsg('Digite o nome de uma música para gerar a partitura de improviso.');
      return;
    }

    stopSolo();
    onStopOtherAudio();
    setIsLoading(true);
    setErrorMsg(null);
    if (explicitSong) setSongInput(explicitSong);

    try {
      const resp = await fetch('/api/improvise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          songName: query,
          instrumentId: instrument.id,
          useCustomBandKey: keySource === 'band',
          concertPitchClass,
          preferredMode: currentMode,
          difficulty,
        }),
      });

      const data = (await resp.json()) as ImprovSheetData & { error?: string };
      if (!resp.ok) {
        setErrorMsg(data.error ?? 'Não foi possível gerar a partitura agora.');
        return;
      }

      setSheet(data);
      setSoloBpm(data.bpm);
    } catch {
      setErrorMsg('Erro de conexão ao gerar a partitura. Tente novamente.');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleSoloPlay = () => {
    if (isPlayingSolo) {
      stopSolo();
      return;
    }
    if (!sheet || flatEvents.length === 0) return;

    onStopOtherAudio();
    setIsPlayingSolo(true);
    saxAudio.playImprovSolo({
      events: flatEvents,
      getBpm: () => soloBpmRef.current,
      getLoop: () => soloLoopRef.current,
      getMetronome: () => soloMetronomeRef.current,
      swing: sheet.swing,
      onEvent: (id) => setActiveEventId(id),
      onStop: () => {
        setIsPlayingSolo(false);
        setActiveEventId(null);
      },
    });
  };

  const transposedInfo = useMemo(() => {
    if (!sheet) return null;
    const saxPc = getTransposedPitchClass(sheet.concertPitchClass, instrument);
    const label = getKeyLabelForPitchClass(saxPc, sheet.mode === 'minor');
    return {
      saxPc,
      label,
      display: formatKeyWithEnharmonic(label, notation).full,
      preferFlats: label.preferFlats,
    };
  }, [sheet, instrument, notation]);

  // Split 8 bars into 4 systems of 2 bars each for generous engraved legibility
  const barSystems = useMemo(() => {
    if (!sheet) return [];
    const rows: ImprovBar[][] = [];
    for (let i = 0; i < sheet.bars.length; i += 2) {
      rows.push(sheet.bars.slice(i, i + 2));
    }
    return rows;
  }, [sheet]);

  const staffLineSteps = [10, 8, 6, 4, 2];

  return (
    <div className="space-y-6">
      {/* INPUT & PARAMETERS CARD */}
      <section className="print:hidden bg-white dark:bg-[#17181C] border border-stone-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-6 space-y-5">
        <div>
          <p className="text-xs font-medium text-stone-500 dark:text-zinc-400">
            Partitura de Improviso · Transposta automaticamente para {instrument.name}
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-stone-900 dark:text-zinc-50 text-balance">
            Criar Partitura de Improviso por Música
          </h1>
        </div>

        {/* Song Name Search Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleGenerate();
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <label htmlFor="song-name-input" className="sr-only">
            Nome da música
          </label>
          <input
            id="song-name-input"
            type="text"
            value={songInput}
            onChange={(e) => setSongInput(e.target.value)}
            placeholder="Digite o nome da música (ex.: Garota de Ipanema, Careless Whisper, Evidências...)"
            className="flex-1 min-h-[50px] px-4 rounded-xl border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900 text-sm sm:text-base text-stone-900 dark:text-zinc-100 placeholder:text-stone-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-600/40 focus:border-amber-600"
          />
          <button
            type="submit"
            disabled={isLoading}
            className="min-h-[50px] px-6 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-60 text-white dark:bg-amber-500 dark:hover:bg-amber-400 dark:text-zinc-950 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Compondo Solo...
              </>
            ) : (
              'Gerar Partitura'
            )}
          </button>
        </form>

        {/* Key source & difficulty controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-stone-500 dark:text-zinc-400">Tom:</span>
            <div className="inline-flex items-center p-1 bg-stone-100 dark:bg-zinc-900 rounded-xl border border-stone-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setKeySource('original')}
                className={`min-h-[38px] px-3 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  keySource === 'original'
                    ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-50 shadow-xs'
                    : 'text-stone-600 dark:text-zinc-400'
                }`}
              >
                Tom original da música
              </button>
              <button
                type="button"
                onClick={() => setKeySource('band')}
                className={`min-h-[38px] px-3 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  keySource === 'band'
                    ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-50 shadow-xs'
                    : 'text-stone-600 dark:text-zinc-400'
                }`}
              >
                Tom da banda ({concertKeyDisplay})
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-stone-500 dark:text-zinc-400">Nível:</span>
            <div className="inline-flex items-center p-1 bg-stone-100 dark:bg-zinc-900 rounded-xl border border-stone-200 dark:border-zinc-800">
              {(
                [
                  { id: 'melodico', label: 'Melódico' },
                  { id: 'intermediario', label: 'Groove' },
                  { id: 'avancado', label: 'Jazz / Avançado' },
                ] as const
              ).map((lvl) => (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => setDifficulty(lvl.id)}
                  className={`min-h-[38px] px-3 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    difficulty === lvl.id
                      ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-50 shadow-xs'
                      : 'text-stone-600 dark:text-zinc-400'
                  }`}
                >
                  {lvl.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Quick 1-tap song suggestions */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-stone-200 dark:border-zinc-800">
          <span className="text-xs text-stone-500 dark:text-zinc-400 mr-1">Sugestões rápidas:</span>
          {EXAMPLE_SONGS.map((song) => (
            <button
              key={song}
              type="button"
              disabled={isLoading}
              onClick={() => void handleGenerate(song)}
              className="min-h-[36px] px-3 text-xs font-medium rounded-lg border border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-900 text-stone-700 dark:text-zinc-300 hover:border-stone-400 dark:hover:border-zinc-600 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              {song}
            </button>
          ))}
        </div>

        {errorMsg && (
          <p
            role="alert"
            className="text-xs sm:text-sm text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 rounded-xl px-4 py-3"
          >
            {errorMsg}
          </p>
        )}
      </section>

      {/* GENERATED ENGRAVED IMPROVISATION SHEET MUSIC */}
      {sheet && transposedInfo && (
        <section className="bg-white dark:bg-[#17181C] border border-stone-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
          {/* Sheet Music Header */}
          <div className="p-5 sm:p-6 border-b border-stone-200 dark:border-zinc-800 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-stone-500 dark:text-zinc-400">
                Solo de Improviso · {sheet.style} · {sheet.swing ? 'Swing' : 'Ritmo Reto'} ·{' '}
                {instrument.name}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-stone-900 dark:text-zinc-50">
                {sheet.songTitle}
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 dark:text-zinc-300">
                Banda em <strong>{sheet.originalConcertKey}</strong> · Partitura escrita em{' '}
                <strong className="text-amber-800 dark:text-amber-400">
                  {transposedInfo.display} {sheet.mode === 'minor' ? 'Menor' : 'Maior'}
                </strong>{' '}
                · {soloBpm} BPM
              </p>
              <p className="text-xs text-stone-500 dark:text-zinc-400 pt-1 max-w-2xl leading-relaxed">
                {sheet.arrangementNotes}
              </p>
            </div>

            {/* Sheet Utility Buttons */}
            <div className="print:hidden w-full lg:w-auto grid grid-cols-2 sm:grid-cols-3 lg:flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onApplySongToStage(sheet.concertPitchClass, sheet.recommendedScaleId)
                }
                className="col-span-2 sm:col-span-1 w-full lg:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 text-xs font-semibold rounded-xl border border-amber-600/60 dark:border-amber-400/50 bg-amber-50/70 dark:bg-amber-500/10 text-amber-900 dark:text-amber-200 hover:bg-amber-100/80 transition-colors whitespace-nowrap cursor-pointer"
              >
                Abrir tom no Palco
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                disabled={isLoading}
                onClick={() => void handleGenerate()}
                className="w-full lg:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 text-xs font-medium rounded-xl border border-stone-300 dark:border-zinc-700 text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Nova variação
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="w-full lg:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 text-xs font-medium rounded-xl border border-stone-300 dark:border-zinc-700 text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Imprimir
              </button>
            </div>
          </div>

          {/* Playback Controls Bar */}
          <div className="print:hidden px-4 sm:px-6 py-3.5 bg-stone-50/80 dark:bg-zinc-900/50 border-b border-stone-200 dark:border-zinc-800 grid grid-cols-1 lg:grid-cols-12 items-center gap-2.5 sm:gap-3">
            <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-2 w-full">
              <button
                type="button"
                onClick={toggleSoloPlay}
                className={`col-span-2 w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 text-xs sm:text-sm font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer ${
                  isPlayingSolo
                    ? 'bg-amber-700 hover:bg-amber-800 text-white dark:bg-amber-500 dark:hover:bg-amber-400 dark:text-zinc-950'
                    : 'bg-stone-900 hover:bg-stone-800 text-white dark:bg-zinc-100 dark:hover:bg-zinc-200 dark:text-zinc-950'
                }`}
              >
                {isPlayingSolo ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    Parar Solo
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Ouvir Partitura
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setSoloLoop((v) => !v)}
                aria-pressed={soloLoop}
                className={`w-full min-h-[46px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap cursor-pointer ${
                  soloLoop
                    ? 'bg-amber-50 border-amber-600 text-amber-900 dark:bg-amber-500/15 dark:border-amber-400 dark:text-amber-200'
                    : 'bg-white dark:bg-zinc-900 border-stone-300 dark:border-zinc-700 text-stone-600 dark:text-zinc-400'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
                Loop
              </button>

              <button
                type="button"
                onClick={() => setSoloMetronome((v) => !v)}
                aria-pressed={soloMetronome}
                className={`w-full min-h-[46px] inline-flex items-center justify-center px-3 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap cursor-pointer ${
                  soloMetronome
                    ? 'bg-amber-50 border-amber-600 text-amber-900 dark:bg-amber-500/15 dark:border-amber-400 dark:text-amber-200'
                    : 'bg-white dark:bg-zinc-900 border-stone-300 dark:border-zinc-700 text-stone-600 dark:text-zinc-400'
                }`}
              >
                Metrônomo
              </button>
            </div>

            {/* Clean Full-Width Stepper BPM Control for Phones & Tablets */}
            <div className="lg:col-span-4 w-full flex items-center justify-between lg:justify-end gap-2 bg-white dark:bg-zinc-900 lg:bg-transparent lg:dark:bg-transparent px-3 py-1.5 lg:p-0 rounded-xl border border-stone-200 dark:border-zinc-800 lg:border-0">
              <span className="text-xs font-medium text-stone-500 dark:text-zinc-400">Andamento</span>
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Diminuir BPM"
                  onClick={() => setSoloBpm((b) => Math.max(56, b - 4))}
                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-stone-700 dark:text-zinc-200 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono text-xs font-semibold tabular-nums text-stone-900 dark:text-zinc-100 w-16 text-center">
                  {soloBpm} BPM
                </span>
                <button
                  type="button"
                  aria-label="Aumentar BPM"
                  onClick={() => setSoloBpm((b) => Math.min(172, b + 4))}
                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-stone-700 dark:text-zinc-200 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* ENGRAVED 8-MEASURE SVG TREBLE CLEF SCORE */}
          <div className="p-4 sm:p-6 bg-[#FCFBF9] dark:bg-[#141519] overflow-x-auto">
            <svg
              viewBox={`0 0 ${VIEWBOX_WIDTH} ${barSystems.length * SYSTEM_HEIGHT}`}
              className="w-full min-w-[660px] h-auto select-none"
              role="img"
              aria-label={`Partitura de improviso de 8 compassos para ${sheet.songTitle} em ${instrument.name}`}
            >
              {barSystems.map((barsInRow, sysIdx) => {
                const offsetY = sysIdx * SYSTEM_HEIGHT;
                const barsWidth = VIEWBOX_WIDTH - CLEF_WIDTH - RIGHT_PAD;
                const barWidth = barsWidth / barsInRow.length;

                return (
                  <g key={`improv-sys-${sysIdx}`}>
                    {/* 5 Engraved Staff Lines */}
                    {staffLineSteps.map((s) => {
                      const y = offsetY + stepToY(s);
                      return (
                        <line
                          key={`line-${s}`}
                          x1={14}
                          y1={y}
                          x2={VIEWBOX_WIDTH - RIGHT_PAD}
                          y2={y}
                          className="stroke-stone-300 dark:stroke-zinc-700"
                          strokeWidth={1.1}
                        />
                      );
                    })}

                    {/* Left Barline */}
                    <line
                      x1={14}
                      y1={offsetY + stepToY(10)}
                      x2={14}
                      y2={offsetY + stepToY(2)}
                      className="stroke-stone-700 dark:stroke-zinc-400"
                      strokeWidth={1.6}
                    />

                    {/* Treble Clef */}
                    <text
                      x={20}
                      y={offsetY + stepToY(4) + 12}
                      fontSize="56"
                      className="fill-stone-800 dark:fill-zinc-200"
                      style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
                      aria-hidden="true"
                    >
                      𝄞
                    </text>

                    {/* 4/4 Time Signature on System 1 */}
                    {sysIdx === 0 && (
                      <g className="fill-stone-800 dark:fill-zinc-200 font-display font-bold">
                        <text x={58} y={offsetY + stepToY(8) + 5} fontSize="18">
                          4
                        </text>
                        <text x={58} y={offsetY + stepToY(4) + 7} fontSize="18">
                          4
                        </text>
                      </g>
                    )}

                    {/* Measures inside this system */}
                    {barsInRow.map((bar, localBarIdx) => {
                      const barStartX = CLEF_WIDTH + localBarIdx * barWidth;
                      const barEndX = barStartX + barWidth;
                      const innerPadLeft = 24;
                      const innerPadRight = 18;
                      const usableBarW = barWidth - innerPadLeft - innerPadRight;
                      const isFinalBar =
                        sysIdx === barSystems.length - 1 &&
                        localBarIdx === barsInRow.length - 1;

                      let runningBeat = 0;

                      return (
                        <g key={`bar-${bar.barNumber}`}>
                          {/* Bar Number */}
                          <text
                            x={barStartX + 4}
                            y={offsetY + 20}
                            fontSize="9.5"
                            className="fill-stone-400 dark:fill-zinc-500 font-mono"
                          >
                            {bar.barNumber}
                          </text>

                          {/* Transposed Sax Chord Symbol above the bar */}
                          <text
                            x={barStartX + 22}
                            y={offsetY + 24}
                            fontSize="14"
                            fontWeight="700"
                            className="fill-amber-800 dark:fill-amber-400"
                          >
                            {bar.saxChord}
                          </text>

                          {/* Subtle Concert Chord reference & phrase cue */}
                          <text
                            x={barStartX + 22}
                            y={offsetY + 38}
                            fontSize="9.5"
                            className="fill-stone-500 dark:fill-zinc-400 font-mono"
                          >
                            {instrument.writtenOffset !== 0
                              ? `Banda: ${bar.concertChord}${bar.phraseLabel ? ` · ${bar.phraseLabel}` : ''}`
                              : bar.phraseLabel}
                          </text>

                          {/* Bar Divider Line */}
                          {isFinalBar ? (
                            <>
                              <line
                                x1={barEndX - 6}
                                y1={offsetY + stepToY(10)}
                                x2={barEndX - 6}
                                y2={offsetY + stepToY(2)}
                                className="stroke-stone-700 dark:stroke-zinc-400"
                                strokeWidth={1.2}
                              />
                              <line
                                x1={barEndX}
                                y1={offsetY + stepToY(10)}
                                x2={barEndX}
                                y2={offsetY + stepToY(2)}
                                className="stroke-stone-900 dark:stroke-zinc-100"
                                strokeWidth={3.2}
                              />
                            </>
                          ) : (
                            <line
                              x1={barEndX}
                              y1={offsetY + stepToY(10)}
                              x2={barEndX}
                              y2={offsetY + stepToY(2)}
                              className="stroke-stone-500 dark:stroke-zinc-500"
                              strokeWidth={1.3}
                            />
                          )}

                          {/* Notes & Rests within this bar (hybrid beat + slot spacing so 16ths/triplets never collide) */}
                          {(() => {
                            const count = Math.max(1, bar.events.length);
                            const positions = bar.events.map((ev, evIdx) => {
                              const beatPos = (runningBeat + ev.beats * 0.35) / 4;
                              const slotPos = (evIdx + 0.5) / count;
                              runningBeat += ev.beats;
                              const blended = count >= 7 ? beatPos * 0.42 + slotPos * 0.58 : beatPos * 0.65 + slotPos * 0.35;
                              return barStartX + innerPadLeft + blended * usableBarW;
                            });

                            // Detect triplet groups (3 consecutive events with beats ~ 1/3)
                            const tripletBrackets: { startX: number; endX: number }[] = [];
                            let ti = 0;
                            while (ti + 2 < bar.events.length) {
                              if (
                                Math.abs(bar.events[ti].beats - 1 / 3) < 0.03 &&
                                Math.abs(bar.events[ti + 1].beats - 1 / 3) < 0.03 &&
                                Math.abs(bar.events[ti + 2].beats - 1 / 3) < 0.03
                              ) {
                                tripletBrackets.push({
                                  startX: positions[ti] - 6,
                                  endX: positions[ti + 2] + 6,
                                });
                                ti += 3;
                              } else {
                                ti += 1;
                              }
                            }

                            return (
                              <>
                                {/* Triplet "3" Brackets */}
                                {tripletBrackets.map((tb, tbIdx) => {
                                  const midX = (tb.startX + tb.endX) / 2;
                                  const by = offsetY + 51;
                                  return (
                                    <g key={`trip-${bar.barNumber}-${tbIdx}`} aria-hidden="true">
                                      <path
                                        d={`M ${tb.startX} ${by + 5} L ${tb.startX} ${by} L ${midX - 6} ${by} M ${midX + 6} ${by} L ${tb.endX} ${by} L ${tb.endX} ${by + 5}`}
                                        fill="none"
                                        className="stroke-amber-700/80 dark:stroke-amber-400/80"
                                        strokeWidth={1.1}
                                      />
                                      <text
                                        x={midX}
                                        y={by + 3.5}
                                        textAnchor="middle"
                                        fontSize="9.5"
                                        fontWeight="700"
                                        className="fill-amber-800 dark:fill-amber-300 font-mono"
                                      >
                                        3
                                      </text>
                                    </g>
                                  );
                                })}

                                {bar.events.map((ev, evIdx) => {
                                  const evId = `b${bar.barNumber}-e${evIdx}`;
                                  const cx = positions[evIdx];
                                  const isActive = activeEventId === evId;

                                  if (ev.isRest) {
                                    const restY = offsetY + stepToY(6) + 5;
                                    const restGlyph =
                                      ev.beats >= 2
                                        ? '𝄼'
                                        : ev.beats >= 1
                                        ? '𝄽'
                                        : ev.beats <= 0.28
                                        ? '𝄿'
                                        : '𝄾';
                                    return (
                                      <g key={evId}>
                                        {isActive && (
                                          <rect
                                            x={cx - 12}
                                            y={offsetY + 52}
                                            width={24}
                                            height={82}
                                            rx={6}
                                            className="fill-amber-500/12 dark:fill-amber-400/14"
                                          />
                                        )}
                                        <text
                                          x={cx}
                                          y={restY}
                                          textAnchor="middle"
                                          fontSize={ev.beats >= 2 ? '20' : '23'}
                                          className={
                                            isActive
                                              ? 'fill-amber-700 dark:fill-amber-400'
                                              : 'fill-stone-400 dark:fill-zinc-500'
                                          }
                                          style={{ fontFamily: 'Georgia, serif' }}
                                        >
                                          {restGlyph}
                                        </text>
                                      </g>
                                    );
                                  }

                                  const spelled = spellWrittenMidiNote(
                                    ev.writtenMidi,
                                    transposedInfo.preferFlats
                                  );
                                  const cy = offsetY + stepToY(spelled.staffStep);
                                  const stemDown = spelled.staffStep >= 6;
                                  const isHollow = ev.beats >= 1.95;
                                  const hasStem = ev.beats < 3.9;
                                  const hasDot =
                                    Math.abs(ev.beats - 0.75) < 0.03 ||
                                    Math.abs(ev.beats - 1.5) < 0.03 ||
                                    Math.abs(ev.beats - 3) < 0.03;
                                  const isSixteenth = ev.beats <= 0.28;
                                  const isEighthOrTriplet =
                                    !isSixteenth &&
                                    (ev.beats <= 0.55 || Math.abs(ev.beats - 0.75) < 0.03);

                                  const ledgerYs: number[] = [];
                                  if (spelled.staffStep <= 0) {
                                    for (let s = 0; s >= spelled.staffStep; s -= 2) {
                                      ledgerYs.push(offsetY + stepToY(s));
                                    }
                                  } else if (spelled.staffStep >= 12) {
                                    for (let s = 12; s <= spelled.staffStep; s += 2) {
                                      ledgerYs.push(offsetY + stepToY(s));
                                    }
                                  }

                                  const fillCls = isActive
                                    ? 'fill-amber-600 dark:fill-amber-400'
                                    : 'fill-stone-900 dark:fill-zinc-100';
                                  const strokeCls = isActive
                                    ? 'stroke-amber-600 dark:stroke-amber-400'
                                    : 'stroke-stone-900 dark:stroke-zinc-200';

                                  const noteFmt = formatNoteWithEnharmonic(
                                    {
                                      pitchClass: ((ev.writtenMidi % 12) + 12) % 12,
                                      cipher: spelled.cipher,
                                      solfege: spelled.solfege,
                                    },
                                    notation
                                  );
                                  const shortLabel = noteFmt.primary;
                                  const subEnharmonic =
                                    notation === 'both'
                                      ? noteFmt.enharmonic
                                        ? `${noteFmt.enharmonic} (${noteFmt.cipherCombined})`
                                        : spelled.cipher
                                      : noteFmt.enharmonic;
                                  const compactText = count >= 8;

                                  return (
                                    <g
                                      key={evId}
                                      onClick={() => {
                                        const expr =
                                          ev.articulation === 'bend'
                                            ? 'bend'
                                            : ev.articulation === 'fall'
                                            ? 'fall'
                                            : 'normal';
                                        saxAudio.playSaxNote(
                                          ev.writtenMidi - instrument.soundingDrop,
                                          Math.max(0.28, Math.min(0.9, ev.beats * 0.4)),
                                          0,
                                          ev.articulation === 'accent',
                                          expr
                                        );
                                        setActiveEventId(evId);
                                      }}
                                      className="cursor-pointer group"
                                    >
                                      <rect
                                        x={cx - 13}
                                        y={offsetY + 52}
                                        width={26}
                                        height={122}
                                        rx={6}
                                        className={
                                          isActive
                                            ? 'fill-amber-500/14 dark:fill-amber-400/16'
                                            : 'fill-transparent group-hover:fill-stone-900/5 dark:group-hover:fill-white/5'
                                        }
                                      />

                                      {/* Ledger lines */}
                                      {ledgerYs.map((ly, lIdx) => (
                                        <line
                                          key={`led-${lIdx}`}
                                          x1={cx - 9.5}
                                          y1={ly}
                                          x2={cx + 9.5}
                                          y2={ly}
                                          className="stroke-stone-400 dark:stroke-zinc-600"
                                          strokeWidth={1.2}
                                        />
                                      ))}

                                      {/* Accidental */}
                                      {spelled.accidental !== 0 && (
                                        <text
                                          x={cx - 12.5}
                                          y={cy + 3.8}
                                          fontSize="12"
                                          fontWeight="600"
                                          className={fillCls}
                                        >
                                          {spelled.accidental === 1 ? '♯' : '♭'}
                                        </text>
                                      )}

                                      {/* Sax Bend / Scoop curve approaching notehead */}
                                      {ev.articulation === 'bend' && (
                                        <path
                                          d={`M ${cx - 14} ${cy + 6} Q ${cx - 9} ${cy + 7} ${cx - 6} ${cy + 1}`}
                                          fill="none"
                                          className="stroke-amber-700 dark:stroke-amber-400"
                                          strokeWidth={1.5}
                                        />
                                      )}

                                      {/* Sax Fall curve exiting notehead */}
                                      {ev.articulation === 'fall' && (
                                        <path
                                          d={`M ${cx + 7} ${cy + 1} Q ${cx + 13} ${cy + 4} ${cx + 15} ${cy + 13}`}
                                          fill="none"
                                          className="stroke-amber-700 dark:stroke-amber-400"
                                          strokeWidth={1.5}
                                        />
                                      )}

                                      {/* Stem + Single (8th/triplet) or Double (16th) Flags */}
                                      {hasStem && (
                                        <>
                                          <line
                                            x1={stemDown ? cx - 4.8 : cx + 4.8}
                                            y1={cy}
                                            x2={stemDown ? cx - 4.8 : cx + 4.8}
                                            y2={stemDown ? cy + 27 : cy - 27}
                                            className={strokeCls}
                                            strokeWidth={1.4}
                                          />
                                          {(isEighthOrTriplet || isSixteenth) && (
                                            <path
                                              d={
                                                stemDown
                                                  ? `M ${cx - 4.8} ${cy + 27} Q ${cx + 4.5} ${cy + 21} ${cx + 2.5} ${cy + 12}`
                                                  : `M ${cx + 4.8} ${cy - 27} Q ${cx + 13.5} ${cy - 20} ${cx + 10.5} ${cy - 11}`
                                              }
                                              fill="none"
                                              className={strokeCls}
                                              strokeWidth={1.6}
                                            />
                                          )}
                                          {isSixteenth && (
                                            <path
                                              d={
                                                stemDown
                                                  ? `M ${cx - 4.8} ${cy + 21} Q ${cx + 4.5} ${cy + 15} ${cx + 2.5} ${cy + 6}`
                                                  : `M ${cx + 4.8} ${cy - 21} Q ${cx + 13.5} ${cy - 14} ${cx + 10.5} ${cy - 5}`
                                              }
                                              fill="none"
                                              className={strokeCls}
                                              strokeWidth={1.6}
                                            />
                                          )}
                                        </>
                                      )}

                                      {/* Notehead (Hollow for half/whole, Solid for quarter/8th/16th) */}
                                      <ellipse
                                        cx={cx}
                                        cy={cy}
                                        rx={ev.beats >= 3.9 ? 6.2 : 5.2}
                                        ry={3.9}
                                        transform={
                                          ev.beats >= 3.9 ? undefined : `rotate(-18 ${cx} ${cy})`
                                        }
                                        className={
                                          isHollow
                                            ? `fill-[#FCFBF9] dark:fill-[#141519] ${strokeCls}`
                                            : fillCls
                                        }
                                        strokeWidth={isHollow ? 1.8 : 0}
                                      />

                                      {/* Augmentation Dot */}
                                      {hasDot && (
                                        <circle
                                          cx={cx + 8.8}
                                          cy={cy - 1}
                                          r={1.7}
                                          className={fillCls}
                                        />
                                      )}

                                      {/* Articulation mark */}
                                      {ev.articulation === 'accent' && (
                                        <text
                                          x={cx}
                                          y={stemDown ? cy - 9 : cy + 15}
                                          textAnchor="middle"
                                          fontSize="11.5"
                                          fontWeight="700"
                                          className={fillCls}
                                        >
                                          &gt;
                                        </text>
                                      )}
                                      {ev.articulation === 'staccato' && (
                                        <circle
                                          cx={cx}
                                          cy={stemDown ? cy - 8.5 : cy + 9.5}
                                          r={1.6}
                                          className={fillCls}
                                        />
                                      )}

                                      {/* Written Note Name below staff + enharmonic equivalent when present */}
                                      <text
                                        x={cx}
                                        y={offsetY + 151}
                                        textAnchor="middle"
                                        fontSize={compactText ? '9' : '10.2'}
                                        fontWeight={isActive ? '700' : '600'}
                                        className={
                                          isActive
                                            ? 'fill-amber-800 dark:fill-amber-300'
                                            : 'fill-stone-800 dark:fill-zinc-200'
                                        }
                                      >
                                        {shortLabel}
                                      </text>
                                      {subEnharmonic && !compactText && (
                                        <text
                                          x={cx}
                                          y={offsetY + 164}
                                          textAnchor="middle"
                                          fontSize={subEnharmonic.length > 6 ? '7.4' : '8.4'}
                                          className="fill-stone-500 dark:fill-zinc-400 font-mono"
                                        >
                                          {subEnharmonic}
                                        </text>
                                      )}
                                      {noteFmt.enharmonic && compactText && (
                                        <text
                                          x={cx}
                                          y={offsetY + 162}
                                          textAnchor="middle"
                                          fontSize="7.5"
                                          className="fill-stone-500 dark:fill-zinc-400"
                                        >
                                          {noteFmt.enharmonic}
                                        </text>
                                      )}
                                    </g>
                                  );
                                })}
                              </>
                            );
                          })()}
                        </g>
                      );
                    })}
                  </g>
                );
              })}
            </svg>

            {/* Clean unboxed musical symbol legend */}
            <div className="mt-3 pt-3 border-t border-stone-200 dark:border-zinc-800 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-500 dark:text-zinc-400">
              <span>Figuras: Semibreve (4t) · Mínima (2t) · Semínima (1t) · Colcheia (½t) · Semicolcheia (¼t) · Tercina (3)</span>
              <span aria-hidden="true">·</span>
              <span>Expressão: ⌒ Bend (scoop) · ↘ Fall (queda) · &gt; Acento</span>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
