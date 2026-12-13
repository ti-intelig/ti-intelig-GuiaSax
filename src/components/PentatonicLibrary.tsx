import React, { useState } from 'react';
import { Volume2, ArrowUpRight, Check } from 'lucide-react';
import {
  InstrumentConfig,
  NotationStyle,
  PENTATONIC_SCALES,
  PentatonicId,
  buildScaleNotes,
  formatSpelledNote,
  getHarmonicFieldPentatonics,
  getKeyLabelForPitchClass,
} from '../music/theory';

interface PentatonicLibraryProps {
  transposedTonicPc: number;
  concertTonicPc: number;
  concertKeyLabel: string;
  instrument: InstrumentConfig;
  activeScaleId: PentatonicId;
  notation: NotationStyle;
  previewingScaleId: string | null;
  onSelectScale: (scaleId: PentatonicId, customTonicPc?: number) => void;
  onPreviewScale: (scaleKey: string, midiNotes: number[]) => void;
}

export const PentatonicLibrary: React.FC<PentatonicLibraryProps> = ({
  transposedTonicPc,
  concertTonicPc,
  concertKeyLabel,
  instrument,
  activeScaleId,
  notation,
  previewingScaleId,
  onSelectScale,
  onPreviewScale,
}) => {
  const [libraryTab, setLibraryTab] = useState<'all' | 'harmonic'>('all');

  const keyLabel = getKeyLabelForPitchClass(transposedTonicPc, false);
  const transposedDisplay =
    notation === 'cipher'
      ? keyLabel.cipher
      : notation === 'solfege'
      ? keyLabel.solfege
      : `${keyLabel.solfege} (${keyLabel.cipher})`;

  const harmonicField = getHarmonicFieldPentatonics(transposedTonicPc);

  return (
    <section
      id="escalas"
      className="pt-10 pb-12 border-t border-stone-200 dark:border-zinc-800 scroll-mt-20"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-medium text-stone-500 dark:text-zinc-400">
            Catálogo Transposto · Arranjo em {concertKeyLabel} · {instrument.name}
          </p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-stone-900 dark:text-zinc-50 text-balance">
            Escalas Pentatônicas em {transposedDisplay}
          </h2>
        </div>

        {/* Interactive segmented filter control */}
        <div className="inline-flex items-center gap-1 p-1 bg-stone-200/70 dark:bg-zinc-900 rounded-lg border border-stone-200 dark:border-zinc-800 self-start md:self-auto">
          <button
            type="button"
            onClick={() => setLibraryTab('all')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              libraryTab === 'all'
                ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-50 shadow-xs'
                : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
            }`}
          >
            Todas as Pentatônicas ({PENTATONIC_SCALES.length})
          </button>
          <button
            type="button"
            onClick={() => setLibraryTab('harmonic')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              libraryTab === 'harmonic'
                ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-50 shadow-xs'
                : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
            }`}
          >
            Campo Harmônico e Relativas
          </button>
        </div>
      </div>

      {libraryTab === 'all' ? (
        <div className="bg-white dark:bg-[#17181C] border border-stone-200 dark:border-zinc-800 rounded-xl overflow-hidden">
          <div className="divide-y divide-stone-200/90 dark:divide-zinc-800/90">
            {PENTATONIC_SCALES.map((scale) => {
              const notes = buildScaleNotes(transposedTonicPc, scale, 1, 'low');
              const uniqueScaleNotes = notes.slice(0, scale.intervals.length);
              const concertRefNotes =
                instrument.writtenOffset !== 0
                  ? buildScaleNotes(concertTonicPc, scale, 1, 'low').slice(
                      0,
                      scale.intervals.length
                    )
                  : [];
              const isSelected = scale.id === activeScaleId;
              const previewId = `scale-${scale.id}`;
              const isPreviewing = previewingScaleId === previewId;

              return (
                <div
                  key={scale.id}
                  className={`px-5 py-4 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                    isSelected
                      ? 'bg-amber-50/60 dark:bg-amber-950/20'
                      : 'hover:bg-stone-50/90 dark:hover:bg-zinc-900/60'
                  }`}
                >
                  {/* Scale Title & Harmonic Context */}
                  <div className="min-w-0 lg:w-[30%]">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                        {scale.name}
                      </h3>
                      {isSelected && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 dark:text-amber-300">
                          <Check className="w-3.5 h-3.5" />
                          Ativa
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-stone-500 dark:text-zinc-400">
                      {scale.harmonicUse}
                    </p>
                  </div>

                  {/* Transposed Written Notes & Degrees + Concert Reference */}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      {uniqueScaleNotes.map((n, idx) => (
                        <span key={`${scale.id}-${idx}`} className="inline-flex items-baseline gap-1">
                          <span
                            className={`text-sm font-semibold ${
                              n.isTonic
                                ? 'text-amber-800 dark:text-amber-300'
                                : n.isBlueNote
                                ? 'text-sky-700 dark:text-sky-400'
                                : 'text-stone-900 dark:text-zinc-100'
                            }`}
                          >
                            {formatSpelledNote(n, notation, false)}
                          </span>
                          <span className="font-mono text-[11px] text-stone-400 dark:text-zinc-500">
                            {n.degreeLabel}
                          </span>
                          {idx < uniqueScaleNotes.length - 1 && (
                            <span aria-hidden="true" className="ml-2 text-stone-300 dark:text-zinc-700">
                              ·
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                    {concertRefNotes.length > 0 && (
                      <p className="mt-1 text-xs text-stone-500 dark:text-zinc-400">
                        <span className="font-medium text-stone-600 dark:text-zinc-300">
                          Banda ({concertKeyLabel}):
                        </span>{' '}
                        {concertRefNotes
                          .map((cn) => formatSpelledNote(cn, notation, false))
                          .join(' · ')}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-stone-500 dark:text-zinc-400">
                      {scale.character}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onPreviewScale(
                          previewId,
                          notes.map((n) => n.midi)
                        )
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isPreviewing
                          ? 'bg-amber-700 text-white border-amber-700 dark:bg-amber-500 dark:text-zinc-950 dark:border-amber-500'
                          : 'border-stone-300 dark:border-zinc-700 text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      {isPreviewing ? 'Tocando' : 'Ouvir'}
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelectScale(scale.id)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isSelected
                          ? 'bg-stone-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                          : 'bg-stone-100 text-stone-900 hover:bg-stone-200 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700'
                      }`}
                    >
                      Gerar Padrões
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#17181C] border border-stone-200 dark:border-zinc-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-stone-200 dark:border-zinc-800 text-xs text-stone-600 dark:text-zinc-400">
            No campo harmônico maior de <strong className="text-stone-900 dark:text-zinc-100">{transposedDisplay}</strong>, existem 3 pares de pentatônicas diatônicas que soam sempre dentro do tom — muito usadas por saxofonistas para criar frases sofisticadas sem notas evitadas.
          </div>
          <div className="divide-y divide-stone-200/90 dark:divide-zinc-800/90">
            {harmonicField.map((entry, idx) => {
              const majName =
                notation === 'cipher'
                  ? `${entry.majLabel.cipher} Maior`
                  : notation === 'solfege'
                  ? `${entry.majLabel.solfege} Maior`
                  : `${entry.majLabel.solfege} (${entry.majLabel.cipher}) Maior`;

              const minName =
                notation === 'cipher'
                  ? `${entry.minLabel.cipher}m`
                  : notation === 'solfege'
                  ? `${entry.minLabel.solfege} Menor`
                  : `${entry.minLabel.solfege}m (${entry.minLabel.cipher}m)`;

              const previewId = `harmonic-${idx}`;
              const isPreviewing = previewingScaleId === previewId;
              const previewMidis = [
                ...entry.notes.map((n) => n.midi),
                entry.notes[0].midi + 12,
              ];

              return (
                <div
                  key={entry.degree}
                  className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-stone-50/90 dark:hover:bg-zinc-900/60 transition-colors"
                >
                  <div className="lg:w-[32%]">
                    <p className="font-mono text-xs text-amber-800 dark:text-amber-300 font-medium">
                      {entry.degree}
                    </p>
                    <h3 className="mt-0.5 text-sm font-semibold text-stone-900 dark:text-zinc-100">
                      {majName} <span className="font-normal text-stone-400 mx-1">↔</span> {minName}
                    </h3>
                    <p className="mt-0.5 text-xs text-stone-500 dark:text-zinc-400">
                      {entry.functionText}
                    </p>
                  </div>

                  <div className="flex-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    {entry.notes.map((n, nIdx) => (
                      <span key={`${entry.degree}-${nIdx}`} className="inline-flex items-baseline gap-2">
                        <span className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                          {formatSpelledNote(n, notation, false)}
                        </span>
                        {nIdx < entry.notes.length - 1 && (
                          <span aria-hidden="true" className="text-stone-300 dark:text-zinc-700">
                            ·
                          </span>
                        )}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onPreviewScale(previewId, previewMidis)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isPreviewing
                          ? 'bg-amber-700 text-white border-amber-700 dark:bg-amber-500 dark:text-zinc-950 dark:border-amber-500'
                          : 'border-stone-300 dark:border-zinc-700 text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      {isPreviewing ? 'Tocando' : 'Ouvir'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectScale('major', entry.majPc)}
                      className="px-3 py-2 text-xs font-medium rounded-lg bg-stone-100 text-stone-900 hover:bg-stone-200 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Estudar Maior
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectScale('minor', entry.minPc)}
                      className="px-3 py-2 text-xs font-medium rounded-lg bg-stone-100 text-stone-900 hover:bg-stone-200 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Estudar Menor
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
