import React from 'react';
import {
  InstrumentConfig,
  NotationStyle,
  PatternStep,
  formatSpelledNote,
  getSaxFingering,
} from '../music/theory';

interface SaxFingeringDiagramProps {
  step: PatternStep | null;
  instrument: InstrumentConfig;
  notation: NotationStyle;
  onAudition: () => void;
}

export const SaxFingeringDiagram: React.FC<SaxFingeringDiagramProps> = ({
  step,
  instrument,
  notation,
  onAudition,
}) => {
  if (!step) return null;

  const fingering = getSaxFingering(step.note.midi);

  const keyFill = (pressed?: boolean) =>
    pressed
      ? 'fill-amber-600 dark:fill-amber-400 stroke-amber-800 dark:stroke-amber-200'
      : 'fill-white dark:fill-zinc-900 stroke-stone-400 dark:stroke-zinc-600';

  const soundingText =
    notation === 'cipher'
      ? step.soundingCipher
      : notation === 'solfege'
      ? step.soundingSolfege
      : `${step.soundingSolfege} (${step.soundingCipher})`;

  return (
    <div className="flex flex-col gap-5">
      {/* Header Readout */}
      <div className="flex items-start justify-between gap-4 pb-4 border-b border-stone-200 dark:border-zinc-800">
        <div>
          <p className="text-xs font-medium text-stone-500 dark:text-zinc-400">
            Digitação no Sax · {fingering.register}
          </p>
          <div className="mt-1 flex items-baseline gap-2.5">
            <span className="font-display text-2xl font-semibold text-stone-900 dark:text-zinc-50">
              {formatSpelledNote(step.note, notation, true)}
            </span>
            <span className="font-mono text-xs text-amber-800 dark:text-amber-300 font-medium">
              Grau {step.note.degreeLabel}
            </span>
          </div>
          <p className="mt-1 text-xs text-stone-500 dark:text-zinc-400">
            {instrument.writtenOffset === 0
              ? 'Som real (sem transposição)'
              : `No ${instrument.shortName}, soa ${soundingText} no arranjo`}
          </p>
        </div>

        <button
          type="button"
          onClick={onAudition}
          className="px-3 py-1.5 text-xs font-medium rounded-md border border-stone-300 dark:border-zinc-700 text-stone-800 dark:text-zinc-100 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Ouvir nota
        </button>
      </div>

      {/* Architectural SVG Key Stack */}
      <div className="flex items-center gap-6">
        <div className="shrink-0">
          <svg
            viewBox="0 0 156 268"
            className="w-[144px] h-[246px]"
            role="img"
            aria-label={`Diagrama de digitação de saxofone para ${step.note.solfegeWithOctave}`}
          >
            {/* Central brass body guide */}
            <line
              x1="78"
              y1="26"
              x2="78"
              y2="244"
              className="stroke-stone-200 dark:stroke-zinc-800"
              strokeWidth="2"
            />

            {/* Octave Key (Polegar Esq) */}
            <g>
              <rect
                x="18"
                y="12"
                width="34"
                height="20"
                rx="10"
                strokeWidth="1.6"
                className={keyFill(fingering.octaveKey)}
              />
              <text
                x="35"
                y="25.5"
                textAnchor="middle"
                fontSize="8.5"
                fontWeight="600"
                className={
                  fingering.octaveKey
                    ? 'fill-white dark:fill-zinc-950'
                    : 'fill-stone-500 dark:fill-zinc-400'
                }
              >
                8va
              </text>
            </g>

            {/* Left Palm Keys (C1, C2, C4) */}
            <g>
              <ellipse
                cx="116"
                cy="20"
                rx="8"
                ry="5"
                strokeWidth="1.4"
                className={keyFill(fingering.palmD)}
              />
              <ellipse
                cx="131"
                cy="32"
                rx="8"
                ry="5"
                strokeWidth="1.4"
                className={keyFill(fingering.palmEb)}
              />
              <ellipse
                cx="116"
                cy="42"
                rx="8"
                ry="5"
                strokeWidth="1.4"
                className={keyFill(fingering.palmF)}
              />
              <text
                x="136"
                y="18"
                fontSize="7.5"
                className="fill-stone-400 dark:fill-zinc-500 font-mono"
              >
                C1
              </text>
            </g>

            {/* Left Hand Main Keys 1, Bis, 2, 3 */}
            <text
              x="16"
              y="62"
              fontSize="8.5"
              className="fill-stone-400 dark:fill-zinc-500 font-medium"
            >
              M. Esq
            </text>
            <circle cx="78" cy="52" r="11" strokeWidth="1.7" className={keyFill(fingering.lh[0])} />
            <text
              x="78"
              y="55.5"
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="600"
              className={fingering.lh[0] ? 'fill-white dark:fill-zinc-950' : 'fill-stone-500 dark:fill-zinc-400'}
            >
              1
            </text>

            {/* Bis Key */}
            <circle cx="78" cy="71" r="5.5" strokeWidth="1.4" className={keyFill(fingering.bis)} />

            {/* LH 2 */}
            <circle cx="78" cy="91" r="11" strokeWidth="1.7" className={keyFill(fingering.lh[1])} />
            <text
              x="78"
              y="94.5"
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="600"
              className={fingering.lh[1] ? 'fill-white dark:fill-zinc-950' : 'fill-stone-500 dark:fill-zinc-400'}
            >
              2
            </text>

            {/* LH 3 */}
            <circle cx="78" cy="119" r="11" strokeWidth="1.7" className={keyFill(fingering.lh[2])} />
            <text
              x="78"
              y="122.5"
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="600"
              className={fingering.lh[2] ? 'fill-white dark:fill-zinc-950' : 'fill-stone-500 dark:fill-zinc-400'}
            >
              3
            </text>

            {/* Left Pinky Table (G#, C#, B, Bb) */}
            <g>
              <rect x="104" y="103" width="26" height="10" rx="3" strokeWidth="1.3" className={keyFill(fingering.gSharp)} />
              <rect x="100" y="115" width="16" height="10" rx="3" strokeWidth="1.3" className={keyFill(fingering.lowCSharp)} />
              <rect x="118" y="115" width="16" height="10" rx="3" strokeWidth="1.3" className={keyFill(fingering.lowB)} />
              <rect x="104" y="127" width="26" height="10" rx="3" strokeWidth="1.3" className={keyFill(fingering.lowBb)} />
              <text x="135" y="111" fontSize="7.5" className="fill-stone-400 dark:fill-zinc-500 font-mono">
                G♯
              </text>
            </g>

            {/* Center Divider */}
            <line
              x1="46"
              y1="142"
              x2="110"
              y2="142"
              className="stroke-stone-300 dark:stroke-zinc-700"
              strokeWidth="1.2"
              strokeDasharray="3 3"
            />

            {/* Side Keys Ta / Tc (Right Index) */}
            <g>
              <rect x="34" y="150" width="13" height="18" rx="4" strokeWidth="1.4" className={keyFill(fingering.sideC)} />
              <rect x="34" y="172" width="13" height="18" rx="4" strokeWidth="1.4" className={keyFill(fingering.sideBb)} />
              <text x="16" y="162" fontSize="7.5" className="fill-stone-400 dark:fill-zinc-500 font-mono">
                Tc
              </text>
              <text x="16" y="184" fontSize="7.5" className="fill-stone-400 dark:fill-zinc-500 font-mono">
                Ta
              </text>
            </g>

            {/* Right Hand Main Keys 4, 5, 6 */}
            <text
              x="114"
              y="165"
              fontSize="8.5"
              className="fill-stone-400 dark:fill-zinc-500 font-medium"
            >
              M. Dir
            </text>
            <circle cx="78" cy="164" r="11" strokeWidth="1.7" className={keyFill(fingering.rh[0])} />
            <text
              x="78"
              y="167.5"
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="600"
              className={fingering.rh[0] ? 'fill-white dark:fill-zinc-950' : 'fill-stone-500 dark:fill-zinc-400'}
            >
              1
            </text>

            <circle cx="78" cy="192" r="11" strokeWidth="1.7" className={keyFill(fingering.rh[1])} />
            <text
              x="78"
              y="195.5"
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="600"
              className={fingering.rh[1] ? 'fill-white dark:fill-zinc-950' : 'fill-stone-500 dark:fill-zinc-400'}
            >
              2
            </text>

            <circle cx="78" cy="220" r="11" strokeWidth="1.7" className={keyFill(fingering.rh[2])} />
            <text
              x="78"
              y="223.5"
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="600"
              className={fingering.rh[2] ? 'fill-white dark:fill-zinc-950' : 'fill-stone-500 dark:fill-zinc-400'}
            >
              3
            </text>

            {/* Right Pinky Keys (Eb, Low C) */}
            <g>
              <rect x="24" y="218" width="24" height="11" rx="4" strokeWidth="1.4" className={keyFill(fingering.lowEb)} />
              <rect x="24" y="233" width="24" height="11" rx="4" strokeWidth="1.4" className={keyFill(fingering.lowC)} />
              <text x="8" y="226" fontSize="7.5" className="fill-stone-400 dark:fill-zinc-500 font-mono">
                E♭
              </text>
              <text x="12" y="241" fontSize="7.5" className="fill-stone-400 dark:fill-zinc-500 font-mono">
                C
              </text>
            </g>
          </svg>
        </div>

        {/* Practical Text Breakdown (WCAG non-color-only state cues) */}
        <div className="flex-1 space-y-3 text-xs">
          <div className="space-y-1">
            <p className="font-semibold text-stone-800 dark:text-zinc-200">
              Chave de Oitava
            </p>
            <p className="text-stone-600 dark:text-zinc-400">
              {fingering.octaveKey ? 'Ativada (polegar esquerdo)' : 'Livre (sem oitava)'}
            </p>
          </div>

          <div className="space-y-1">
            <p className="font-semibold text-stone-800 dark:text-zinc-200">
              Chaves Principais
            </p>
            <p className="font-mono text-stone-700 dark:text-zinc-300">
              Esq: {fingering.lh.map((on, i) => (on ? String(i + 1) : '–')).join(' ')}
              <span className="mx-2 text-stone-300 dark:text-zinc-700">|</span>
              Dir: {fingering.rh.map((on, i) => (on ? String(i + 1) : '–')).join(' ')}
            </p>
          </div>

          <div className="space-y-1 pt-2 border-t border-stone-200 dark:border-zinc-800">
            <p className="font-semibold text-stone-800 dark:text-zinc-200">
              Orientação Prática
            </p>
            <p className="leading-relaxed text-stone-600 dark:text-zinc-400">
              {fingering.tip}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
