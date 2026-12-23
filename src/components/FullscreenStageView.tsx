import React, { useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Minimize2,
  Moon,
  Play,
  Square,
  Sun,
  Volume2,
} from 'lucide-react';
import {
  DiatonicChord,
  InstrumentConfig,
  NotationStyle,
  PentatonicDefinition,
  SpelledNote,
  formatChordDisplay,
  formatNoteWithEnharmonic,
} from '../music/theory';
import { saxAudio } from '../music/audio';

interface FullscreenStageViewProps {
  instrument: InstrumentConfig;
  notation: NotationStyle;
  activeScale: PentatonicDefinition;
  isMinorLikeScale: boolean;
  concertDisplay: string;
  concertKeyMain: string;
  transposedMain: string;
  transposedSecondary: string | null;
  scaleNotes: SpelledNote[];
  concertScaleNotes: SpelledNote[];
  chords: DiatonicChord[];
  counterpartChords: DiatonicChord[];
  chordPerspective: 'band' | 'sax';
  onChangeChordPerspective: (p: 'band' | 'sax') => void;
  activeChordIndex: number | null;
  selectedChordIndex: number;
  isPlayingChords: boolean;
  onSelectChord: (index: number) => void;
  onTogglePlayChords: () => void;
  onPreviewScale: () => void;
  onShiftKey: (deltaSemitones: number) => void;
  isDark: boolean;
  onToggleDark: () => void;
  onClose: () => void;
}

export const FullscreenStageView: React.FC<FullscreenStageViewProps> = ({
  instrument,
  notation,
  activeScale,
  isMinorLikeScale,
  concertDisplay,
  concertKeyMain,
  transposedMain,
  transposedSecondary,
  scaleNotes,
  concertScaleNotes,
  chords,
  counterpartChords,
  chordPerspective,
  onChangeChordPerspective,
  activeChordIndex,
  selectedChordIndex,
  isPlayingChords,
  onSelectChord,
  onTogglePlayChords,
  onPreviewScale,
  onShiftKey,
  isDark,
  onToggleDark,
  onClose,
}) => {
  // Lock body scroll and listen for Escape / native fullscreen exit
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        // Only close if the user pressed OS/browser Escape to leave native fullscreen
        // (leaving the overlay still controllable if native fullscreen was never granted)
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('fullscreenchange', handleFullscreenChange);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {
          // Ignore fullscreen exit errors in restricted iframes
        });
      }
    };
  }, [onClose]);

  const qualityLabel = isMinorLikeScale ? 'Menor' : 'Maior';
  const showTransposition = instrument.writtenOffset !== 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Modo tela cheia: pentatônica e 4 acordes principais"
      className="fixed inset-0 z-50 flex flex-col h-[100dvh] bg-[#F8F7F4] dark:bg-[#0D0E11] text-stone-900 dark:text-zinc-50 overflow-y-auto short-landscape:overflow-hidden pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
    >
      {/* COMPACT STAGE TOP BAR */}
      <header className="shrink-0 px-4 sm:px-6 lg:px-8 py-3 short-landscape:px-3.5 short-landscape:py-1.5 border-b border-stone-200 dark:border-zinc-800 bg-white/90 dark:bg-[#141519]/90 backdrop-blur-xs flex items-center justify-between gap-3 short-landscape:gap-2">
        {/* Quick Key Transpose Stepper + Summary */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="inline-flex items-center rounded-xl border border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-900 p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => onShiftKey(-1)}
              aria-label="Descer meio tom"
              className="min-h-[38px] min-w-[38px] short-landscape:min-h-[30px] short-landscape:min-w-[32px] inline-flex items-center justify-center rounded-lg text-stone-700 dark:text-zinc-200 hover:bg-stone-200/80 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onShiftKey(1)}
              aria-label="Subir meio tom"
              className="min-h-[38px] min-w-[38px] short-landscape:min-h-[30px] short-landscape:min-w-[32px] inline-flex items-center justify-center rounded-lg text-stone-700 dark:text-zinc-200 hover:bg-stone-200/80 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="min-w-0 short-landscape:flex short-landscape:items-baseline short-landscape:gap-2.5">
            <div className="flex items-baseline gap-2 truncate">
              <span className="font-display text-lg sm:text-2xl short-landscape:text-base font-semibold tracking-tight text-amber-800 dark:text-amber-400 truncate">
                {transposedMain}
                {transposedSecondary ? ` (${transposedSecondary})` : ''} {qualityLabel}
              </span>
              <span className="hidden sm:inline text-xs font-medium text-stone-500 dark:text-zinc-400 whitespace-nowrap">
                · {instrument.shortName}
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-stone-500 dark:text-zinc-400 truncate short-landscape:shrink-0">
              Banda em {concertDisplay} {qualityLabel}
            </p>
          </div>
        </div>

        {/* Right Controls: Stage Theme + Exit Fullscreen */}
        <div className="flex items-center gap-2 short-landscape:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleDark}
            aria-label={isDark ? 'Alternar para modo claro' : 'Alternar para modo palco escuro'}
            className="min-h-[42px] min-w-[42px] short-landscape:min-h-[32px] short-landscape:min-w-[32px] sm:px-3 short-landscape:px-2.5 inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-900 text-xs font-medium text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4 short-landscape:w-3.5 short-landscape:h-3.5" /> : <Moon className="w-4 h-4 short-landscape:w-3.5 short-landscape:h-3.5" />}
            <span className="hidden sm:inline">{isDark ? 'Claro' : 'Palco'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] short-landscape:min-h-[32px] px-3.5 sm:px-4 short-landscape:px-3 inline-flex items-center justify-center gap-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white dark:bg-zinc-100 dark:hover:bg-zinc-200 dark:text-zinc-950 text-xs sm:text-sm short-landscape:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <Minimize2 className="w-4 h-4 short-landscape:w-3.5 short-landscape:h-3.5" />
            <span>Sair</span>
          </button>
        </div>
      </header>

      {/* MAIN FULLSCREEN READING CANVAS */}
      <div className="flex-1 min-h-0 w-full max-w-[1440px] short-landscape:max-w-none mx-auto px-4 sm:px-6 lg:px-8 short-landscape:px-3.5 py-4 sm:py-6 short-landscape:py-2 flex flex-col gap-5 sm:gap-6 short-landscape:gap-2">
        {/* SECTION 1: GIANT PENTATONIC SCALE */}
        <section className="flex-1 flex flex-col gap-3 short-landscape:gap-1 min-h-0">
          <div className="shrink-0 flex flex-wrap short-landscape:flex-nowrap items-center justify-between gap-2">
            <div className="flex items-baseline gap-2.5 flex-wrap short-landscape:flex-nowrap min-w-0">
              <h2 className="text-sm sm:text-base short-landscape:text-xs font-semibold text-stone-800 dark:text-zinc-100 whitespace-nowrap truncate">
                {activeScale.name}
              </h2>
              <span className="font-mono text-xs short-landscape:text-[11px] text-stone-500 dark:text-zinc-400 whitespace-nowrap truncate">
                {activeScale.degreeLabels.join(' · ')}
              </span>
            </div>

            <button
              type="button"
              onClick={onPreviewScale}
              className="shrink-0 min-h-[40px] short-landscape:min-h-[28px] px-3.5 short-landscape:px-2.5 inline-flex items-center gap-1.5 rounded-xl short-landscape:rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-[#17181C] text-xs short-landscape:text-[11px] font-semibold text-stone-800 dark:text-zinc-100 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Volume2 className="w-4 h-4 short-landscape:w-3.5 short-landscape:h-3.5" />
              Ouvir Escala
            </button>
          </div>

          <div
            className={`flex-1 min-h-0 grid gap-2.5 sm:gap-4 short-landscape:gap-2 ${
              scaleNotes.length === 6
                ? 'grid-cols-3 sm:grid-cols-6 short-landscape:grid-cols-6'
                : 'grid-cols-5'
            }`}
          >
            {scaleNotes.map((note, idx) => {
              const fmt = formatNoteWithEnharmonic(note, notation);
              const hasEnh = Boolean(fmt.enharmonic);
              return (
                <button
                  key={`fs-note-${idx}`}
                  type="button"
                  onClick={() =>
                    saxAudio.playSaxNote(
                      note.midi - instrument.soundingDrop,
                      0.55,
                      0,
                      note.isTonic
                    )
                  }
                  className={`min-h-[112px] sm:min-h-[156px] lg:min-h-[185px] short-landscape:min-h-0 short-landscape:h-full px-1.5 sm:px-3 short-landscape:px-1 py-3 short-landscape:py-1 rounded-2xl short-landscape:rounded-xl border-2 flex flex-col items-center justify-center text-center transition-colors cursor-pointer active:scale-[0.98] ${
                    note.isTonic
                      ? 'bg-amber-50 border-amber-500 text-amber-950 dark:bg-amber-500/18 dark:border-amber-400 dark:text-amber-100'
                      : note.isBlueNote
                      ? 'bg-sky-50/80 border-sky-400 text-sky-950 dark:bg-sky-500/12 dark:border-sky-400/70 dark:text-sky-200'
                      : 'bg-white border-stone-200 text-stone-950 hover:border-stone-400 dark:bg-[#17181C] dark:border-zinc-800 dark:text-zinc-50 dark:hover:border-zinc-600'
                  }`}
                >
                  <span
                    className={`${
                      hasEnh
                        ? 'text-2xl sm:text-4xl lg:text-5xl short-landscape:text-xl'
                        : 'text-3xl sm:text-5xl lg:text-6xl short-landscape:text-3xl'
                    } font-bold tracking-tight leading-none whitespace-nowrap`}
                  >
                    {fmt.primary}
                  </span>
                  {fmt.enharmonic && (
                    <span className="mt-1 short-landscape:mt-0.5 text-sm sm:text-xl lg:text-2xl short-landscape:text-xs font-semibold leading-tight opacity-75 whitespace-nowrap">
                      {fmt.enharmonic}
                    </span>
                  )}
                  <span className="mt-2 sm:mt-3 short-landscape:mt-1 font-mono tabular-nums text-xs sm:text-sm short-landscape:text-[10px] short-landscape:leading-none font-medium text-stone-500 dark:text-zinc-400 whitespace-nowrap">
                    {notation === 'both'
                      ? `${fmt.cipherCombined} · ${note.degreeLabel}`
                      : note.degreeLabel}
                  </span>
                </button>
              );
            })}
          </div>

          {showTransposition && (
            <div className="shrink-0 flex flex-wrap short-landscape:flex-nowrap items-center gap-x-3 short-landscape:gap-x-2 gap-y-1.5 pt-1 short-landscape:pt-0 text-xs sm:text-sm short-landscape:text-[11px] short-landscape:leading-none text-stone-500 dark:text-zinc-400 short-landscape:overflow-hidden">
              <span className="font-medium whitespace-nowrap">Som Real (Banda):</span>
              <div className="flex flex-wrap short-landscape:flex-nowrap items-center gap-x-3 short-landscape:gap-x-2.5 gap-y-1 min-w-0">
                {concertScaleNotes.map((cNote, idx) => {
                  const cFmt = formatNoteWithEnharmonic(cNote, notation);
                  return (
                    <button
                      key={`fs-cnote-${idx}`}
                      type="button"
                      onClick={() => saxAudio.playSaxNote(cNote.midi, 0.5, 0, cNote.isTonic)}
                      className="font-semibold text-stone-700 dark:text-zinc-300 hover:text-amber-700 dark:hover:text-amber-400 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {cFmt.combined}
                      {notation === 'both' && (
                        <span className="ml-1 font-mono text-[11px] font-normal text-stone-400 dark:text-zinc-500 short-landscape:hidden">
                          ({cFmt.cipherCombined})
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* SECTION 2: GIANT 4 MAIN CHORDS */}
        <section className="flex-1 flex flex-col gap-3 short-landscape:gap-1.5 min-h-0 pt-4 short-landscape:pt-2 border-t border-stone-200 dark:border-zinc-800">
          <div className="shrink-0 flex flex-wrap short-landscape:flex-nowrap items-center justify-between gap-2.5 short-landscape:gap-2">
            <h2 className="text-sm sm:text-base short-landscape:text-xs font-semibold text-stone-800 dark:text-zinc-100 whitespace-nowrap truncate">
              4 Acordes Principais ·{' '}
              <span className="font-normal text-stone-500 dark:text-zinc-400">
                {chordPerspective === 'sax' && showTransposition
                  ? instrument.shortName
                  : `Banda (${concertKeyMain})`}
              </span>
            </h2>

            <div className="flex items-center gap-2 short-landscape:gap-1.5 shrink-0">
              {showTransposition && (
                <div
                  role="tablist"
                  aria-label="Referência dos acordes em tela cheia"
                  className="inline-grid grid-cols-2 p-0.5 rounded-xl short-landscape:rounded-lg border border-stone-200 dark:border-zinc-800 bg-stone-100 dark:bg-zinc-900"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={chordPerspective === 'sax'}
                    onClick={() => onChangeChordPerspective('sax')}
                    className={`min-h-[36px] short-landscape:min-h-[26px] px-3 short-landscape:px-2.5 text-xs short-landscape:text-[11px] font-semibold rounded-lg short-landscape:rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      chordPerspective === 'sax'
                        ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-50 shadow-xs'
                        : 'text-stone-600 dark:text-zinc-400'
                    }`}
                  >
                    Sax ({transposedMain})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={chordPerspective === 'band'}
                    onClick={() => onChangeChordPerspective('band')}
                    className={`min-h-[36px] short-landscape:min-h-[26px] px-3 short-landscape:px-2.5 text-xs short-landscape:text-[11px] font-semibold rounded-lg short-landscape:rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      chordPerspective === 'band'
                        ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-50 shadow-xs'
                        : 'text-stone-600 dark:text-zinc-400'
                    }`}
                  >
                    Banda ({concertKeyMain})
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={onTogglePlayChords}
                className={`min-h-[40px] short-landscape:min-h-[28px] px-4 short-landscape:px-3 inline-flex items-center gap-1.5 rounded-xl short-landscape:rounded-lg text-xs sm:text-sm short-landscape:text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  isPlayingChords
                    ? 'bg-amber-700 hover:bg-amber-800 text-white dark:bg-amber-500 dark:hover:bg-amber-400 dark:text-zinc-950'
                    : 'bg-stone-900 hover:bg-stone-800 text-white dark:bg-zinc-100 dark:hover:bg-zinc-200 dark:text-zinc-950'
                }`}
              >
                {isPlayingChords ? (
                  <>
                    <Square className="w-3.5 h-3.5 short-landscape:w-3 short-landscape:h-3 fill-current" />
                    Parar
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 short-landscape:w-3 short-landscape:h-3 fill-current" />
                    Ouvir
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 grid grid-cols-2 md:grid-cols-4 short-landscape:grid-cols-4 gap-3 sm:gap-4 short-landscape:gap-2">
            {chords.map((chord, idx) => {
              const otherChord = counterpartChords[idx];
              const isActive = activeChordIndex === idx;
              const isSelected = activeChordIndex === null && selectedChordIndex === idx;
              const fmt = formatChordDisplay(chord, notation);
              const otherFmt = otherChord ? formatChordDisplay(otherChord, notation) : null;
              const isLong = fmt.main.length >= 11;
              const triadText = chord.notes
                .map((n) => formatNoteWithEnharmonic(n, notation).combined)
                .join(' · ');

              return (
                <button
                  key={`fs-chord-${chordPerspective}-${chord.degreeIndex}`}
                  type="button"
                  onClick={() => onSelectChord(idx)}
                  className={`min-h-[148px] sm:min-h-[188px] lg:min-h-[220px] short-landscape:min-h-0 short-landscape:h-full p-4 sm:p-6 short-landscape:px-3 short-landscape:py-1.5 rounded-2xl short-landscape:rounded-xl border-2 flex flex-col justify-between text-left transition-colors cursor-pointer active:scale-[0.98] ${
                    isActive
                      ? 'bg-amber-700 border-amber-700 text-white dark:bg-amber-500 dark:border-amber-500 dark:text-zinc-950'
                      : isSelected
                      ? 'bg-amber-50 border-amber-500 text-amber-950 dark:bg-amber-500/18 dark:border-amber-400 dark:text-amber-100'
                      : 'bg-white border-stone-200 text-stone-950 hover:border-stone-400 dark:bg-[#17181C] dark:border-zinc-800 dark:text-zinc-50 dark:hover:border-zinc-600'
                  }`}
                >
                  <div className="space-y-1.5 sm:space-y-2 short-landscape:space-y-0.5 min-w-0">
                    <div
                      className={`text-xs sm:text-sm short-landscape:text-[10px] short-landscape:leading-tight font-mono tabular-nums truncate ${
                        isActive
                          ? 'text-amber-100 dark:text-zinc-900/80'
                          : 'text-stone-500 dark:text-zinc-400'
                      }`}
                    >
                      {chord.roman} · {chord.roleLabel}
                    </div>

                    <div
                      className={`${
                        isLong
                          ? 'text-2xl sm:text-4xl lg:text-[42px] short-landscape:text-lg'
                          : 'text-3xl sm:text-5xl lg:text-6xl short-landscape:text-2xl'
                      } font-display font-semibold tracking-tight leading-tight short-landscape:leading-none`}
                    >
                      {fmt.main}
                    </div>

                    {fmt.secondary && (
                      <div
                        className={`font-mono text-sm sm:text-lg short-landscape:text-xs short-landscape:leading-tight font-medium truncate ${
                          isActive
                            ? 'text-amber-100/90 dark:text-zinc-900/80'
                            : 'text-stone-500 dark:text-zinc-400'
                        }`}
                      >
                        {fmt.secondary}
                      </div>
                    )}
                  </div>

                  <div className="mt-3 short-landscape:mt-1 pt-2.5 short-landscape:pt-1 border-t border-current/15 space-y-1 short-landscape:space-y-0.5 min-w-0">
                    <div
                      title={`Tríade: ${triadText}`}
                      className={`text-xs sm:text-sm lg:text-base short-landscape:text-[11px] font-semibold leading-snug short-landscape:leading-tight short-landscape:truncate ${
                        isActive
                          ? 'text-white dark:text-zinc-950'
                          : 'text-stone-800 dark:text-zinc-100'
                      }`}
                    >
                      <span
                        className={`hidden sm:inline short-landscape:hidden font-normal ${
                          isActive
                            ? 'text-amber-100/90 dark:text-zinc-900/75'
                            : 'text-stone-500 dark:text-zinc-400'
                        }`}
                      >
                        Tríade:{' '}
                      </span>
                      {triadText}
                    </div>

                    {showTransposition && otherFmt && (
                      <div
                        className={`text-xs sm:text-sm short-landscape:text-[10px] font-medium leading-snug short-landscape:leading-none truncate ${
                          isActive
                            ? 'text-amber-100 dark:text-zinc-900/80'
                            : chordPerspective === 'band'
                            ? 'text-amber-800 dark:text-amber-400'
                            : 'text-stone-500 dark:text-zinc-400'
                        }`}
                      >
                        {chordPerspective === 'band' ? 'Sax: ' : 'Banda: '}
                        {otherFmt.main}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
