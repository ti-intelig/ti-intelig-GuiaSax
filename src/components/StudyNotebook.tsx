import React from 'react';
import { Trash2, Play } from 'lucide-react';
import {
  CONCERT_KEYS,
  INSTRUMENTS,
  InstrumentId,
  PATTERN_CATEGORIES,
  PATTERN_VARIATIONS,
  PENTATONIC_SCALES,
  PatternCategoryId,
  PentatonicId,
  getKeyLabelForPitchClass,
  getTransposedPitchClass,
} from '../music/theory';

export interface SavedExercise {
  id: string;
  concertPitchClass: number;
  instrumentId: InstrumentId;
  scaleId: PentatonicId;
  patternCategory: PatternCategoryId;
  variationId: string;
  octaves: 1 | 2;
  registerPreference: 'low' | 'mid';
  bpm: number;
  swing: boolean;
  createdAt: number;
}

interface StudyNotebookProps {
  exercises: SavedExercise[];
  onLoad: (exercise: SavedExercise) => void;
  onDelete: (id: string) => void;
}

export const StudyNotebook: React.FC<StudyNotebookProps> = ({
  exercises,
  onLoad,
  onDelete,
}) => {
  return (
    <section
      id="caderno"
      className="pt-10 pb-16 border-t border-stone-200 dark:border-zinc-800 scroll-mt-20"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
        <div>
          <p className="text-xs font-medium text-stone-500 dark:text-zinc-400">
            Rotina de Prática · Salvo localmente neste dispositivo
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-stone-900 dark:text-zinc-50">
            Caderno de Estudo
          </h2>
        </div>
        <p className="text-xs font-mono text-stone-500 dark:text-zinc-400">
          {exercises.length} {exercises.length === 1 ? 'exercício salvo' : 'exercícios salvos'}
        </p>
      </div>

      {exercises.length === 0 ? (
        <div className="bg-white dark:bg-[#17181C] border border-stone-200 dark:border-zinc-800 rounded-xl px-6 py-10 text-center">
          <p className="text-sm font-medium text-stone-800 dark:text-zinc-200">
            Nenhum padrão salvo ainda
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-zinc-400 max-w-md mx-auto">
            Configure o tom do arranjo, escolha uma pentatônica e clique em &ldquo;Salvar no Caderno&rdquo; na barra do estudo para montar sua lista diária de exercícios.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#17181C] border border-stone-200 dark:border-zinc-800 rounded-xl divide-y divide-stone-200 dark:divide-zinc-800 overflow-hidden">
          {exercises.map((ex) => {
            const concertKey = CONCERT_KEYS.find((k) => k.pitchClass === ex.concertPitchClass) ?? CONCERT_KEYS[0];
            const instrument = INSTRUMENTS.find((i) => i.id === ex.instrumentId) ?? INSTRUMENTS[0];
            const scale = PENTATONIC_SCALES.find((s) => s.id === ex.scaleId) ?? PENTATONIC_SCALES[0];
            const cat = PATTERN_CATEGORIES.find((c) => c.id === ex.patternCategory) ?? PATTERN_CATEGORIES[0];
            const variation = PATTERN_VARIATIONS.find((v) => v.id === ex.variationId) ?? PATTERN_VARIATIONS[0];
            const transposedPc = getTransposedPitchClass(concertKey.pitchClass, instrument);
            const transposedLabel = getKeyLabelForPitchClass(
              transposedPc,
              scale.id === 'minor' || scale.id === 'blues-minor'
            );

            return (
              <div
                key={ex.id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-stone-50 dark:hover:bg-zinc-900/50 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                      {scale.name} de {transposedLabel.solfege} ({transposedLabel.cipher})
                    </span>
                    <span aria-hidden="true" className="text-stone-300 dark:text-zinc-700">
                      ·
                    </span>
                    <span className="text-sm font-medium text-amber-800 dark:text-amber-300">
                      {cat.name}: {variation.name}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-stone-500 dark:text-zinc-400 font-mono">
                    Arranjo {concertKey.solfege} ({concertKey.cipher}) → {instrument.shortName} · {ex.octaves}{' '}
                    {ex.octaves === 1 ? 'oitava' : 'oitavas'} · {ex.bpm} BPM · {ex.swing ? 'Swing' : 'Reto'}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onLoad(ex)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-stone-900 text-white hover:bg-stone-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Carregar
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(ex.id)}
                    aria-label="Remover exercício salvo"
                    className="p-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-stone-500 hover:text-red-600 hover:border-red-200 dark:text-zinc-400 dark:hover:text-red-400 dark:hover:border-red-900/60 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
