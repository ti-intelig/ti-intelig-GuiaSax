import React, { useMemo } from 'react';
import { NotationStyle, PatternStep, formatNoteWithEnharmonic } from '../music/theory';

interface StaffNotationProps {
  steps: PatternStep[];
  activeStepIndex: number | null;
  selectedStepIndex: number;
  notation: NotationStyle;
  onSelectStep: (index: number) => void;
}

const HALF_STEP = 5.5;
const STAFF_TOP_Y = 58; // F5 (staffStep = 10)
const SYSTEM_HEIGHT = 166;
const VIEWBOX_WIDTH = 860;
const CLEF_AREA_WIDTH = 72;
const RIGHT_MARGIN = 26;

function stepToY(staffStep: number): number {
  return STAFF_TOP_Y + (10 - staffStep) * HALF_STEP;
}

function getShortNoteLabel(step: PatternStep, notation: NotationStyle): string {
  const fmt = formatNoteWithEnharmonic(step.note, notation);
  return fmt.combined;
}

function getSubNoteLabel(step: PatternStep, notation: NotationStyle): string {
  const fmt = formatNoteWithEnharmonic(step.note, notation);
  if (notation === 'both') return `${fmt.cipherCombined} · ${step.note.degreeLabel}`;
  return step.note.degreeLabel;
}

/**
 * Splits pattern steps into readable sheet-music systems (rows) of ~10–14 notes,
 * preferring to break cleanly on phrase group boundaries.
 */
function splitIntoSystems(steps: PatternStep[], maxPerRow = 12): PatternStep[][] {
  if (steps.length <= maxPerRow) return [steps];

  const systems: PatternStep[][] = [];
  let current: PatternStep[] = [];

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const isNewGroup = i > 0 && step.groupIndex !== steps[i - 1].groupIndex;

    if (current.length >= maxPerRow || (isNewGroup && current.length >= maxPerRow - 2)) {
      // Avoid stranding 1-2 notes on a trailing row if we can fit them
      const remaining = steps.length - i;
      if (remaining > 2 || current.length >= maxPerRow + 2) {
        systems.push(current);
        current = [];
      }
    }
    current.push(step);
  }

  if (current.length > 0) {
    systems.push(current);
  }

  return systems;
}

export const StaffNotation: React.FC<StaffNotationProps> = ({
  steps,
  activeStepIndex,
  selectedStepIndex,
  notation,
  onSelectStep,
}) => {
  const systems = useMemo(() => splitIntoSystems(steps, 12), [steps]);

  const totalHeight = Math.max(SYSTEM_HEIGHT, systems.length * SYSTEM_HEIGHT);
  const staffLineSteps = [10, 8, 6, 4, 2]; // F5, D5, B4, G4, E4

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${VIEWBOX_WIDTH} ${totalHeight}`}
        className="w-full min-w-[620px] h-auto select-none"
        role="img"
        aria-label="Partitura em Clave de Sol com o padrão melódico transposto para saxofone"
      >
        {systems.map((rowSteps, sysIdx) => {
          const offsetY = sysIdx * SYSTEM_HEIGHT;
          const usableWidth = VIEWBOX_WIDTH - CLEF_AREA_WIDTH - RIGHT_MARGIN;
          const count = rowSteps.length;
          const spacing = count > 1 ? usableWidth / count : usableWidth / 2;

          // Compute coordinates for every note in this system
          const coords = rowSteps.map((st, localIdx) => {
            const cx = CLEF_AREA_WIDTH + spacing * (localIdx + 0.5);
            const cy = offsetY + stepToY(st.note.staffStep);
            return { step: st, cx, cy, localIdx };
          });

          // Melodic contour path connecting noteheads softly
          const contourPath = coords
            .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.cx.toFixed(1)} ${c.cy.toFixed(1)}`)
            .join(' ');

          return (
            <g key={`sys-${sysIdx}`}>
              {/* 5 Engraved Staff Lines */}
              {staffLineSteps.map((s) => {
                const y = offsetY + stepToY(s);
                return (
                  <line
                    key={`line-${s}`}
                    x1={14}
                    y1={y}
                    x2={VIEWBOX_WIDTH - 14}
                    y2={y}
                    className="stroke-stone-300 dark:stroke-zinc-700"
                    strokeWidth={1.1}
                  />
                );
              })}

              {/* Left & Right Barlines */}
              <line
                x1={14}
                y1={offsetY + stepToY(10)}
                x2={14}
                y2={offsetY + stepToY(2)}
                className="stroke-stone-700 dark:stroke-zinc-400"
                strokeWidth={1.6}
              />
              {sysIdx === systems.length - 1 ? (
                <>
                  <line
                    x1={VIEWBOX_WIDTH - 20}
                    y1={offsetY + stepToY(10)}
                    x2={VIEWBOX_WIDTH - 20}
                    y2={offsetY + stepToY(2)}
                    className="stroke-stone-700 dark:stroke-zinc-400"
                    strokeWidth={1.2}
                  />
                  <line
                    x1={VIEWBOX_WIDTH - 14}
                    y1={offsetY + stepToY(10)}
                    x2={VIEWBOX_WIDTH - 14}
                    y2={offsetY + stepToY(2)}
                    className="stroke-stone-900 dark:stroke-zinc-200"
                    strokeWidth={3.2}
                  />
                </>
              ) : (
                <line
                  x1={VIEWBOX_WIDTH - 14}
                  y1={offsetY + stepToY(10)}
                  x2={VIEWBOX_WIDTH - 14}
                  y2={offsetY + stepToY(2)}
                  className="stroke-stone-400 dark:stroke-zinc-600"
                  strokeWidth={1.2}
                />
              )}

              {/* Engraved Treble Clef Glyph */}
              <text
                x={22}
                y={offsetY + stepToY(4) + 12}
                fontSize="58"
                className="fill-stone-800 dark:fill-zinc-200"
                style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
                aria-hidden="true"
              >
                𝄞
              </text>

              {/* Subtle phrase group divider lines */}
              {coords.map((c, idx) => {
                if (idx === 0) return null;
                const prev = coords[idx - 1];
                if (c.step.groupIndex !== prev.step.groupIndex) {
                  const dividerX = (prev.cx + c.cx) / 2;
                  return (
                    <line
                      key={`div-${c.step.stepIndex}`}
                      x1={dividerX}
                      y1={offsetY + stepToY(10)}
                      x2={dividerX}
                      y2={offsetY + stepToY(2)}
                      className="stroke-stone-300/90 dark:stroke-zinc-700/90"
                      strokeWidth={1}
                      strokeDasharray="3 3"
                    />
                  );
                }
                return null;
              })}

              {/* Subtle melodic contour polyline */}
              {coords.length > 1 && (
                <path
                  d={contourPath}
                  fill="none"
                  className="stroke-amber-600/25 dark:stroke-amber-400/25"
                  strokeWidth={1.5}
                  strokeDasharray="2 3"
                />
              )}

              {/* Notes */}
              {coords.map(({ step, cx, cy }) => {
                const isPlaying = activeStepIndex === step.stepIndex;
                const isSelected = selectedStepIndex === step.stepIndex && activeStepIndex === null;
                const isHighlighted = isPlaying || isSelected;
                const stemDown = step.note.staffStep >= 6;

                // Ledger lines
                const ledgerYs: number[] = [];
                if (step.note.staffStep <= 0) {
                  for (let s = 0; s >= step.note.staffStep; s -= 2) {
                    ledgerYs.push(offsetY + stepToY(s));
                  }
                } else if (step.note.staffStep >= 12) {
                  for (let s = 12; s <= step.note.staffStep; s += 2) {
                    ledgerYs.push(offsetY + stepToY(s));
                  }
                }

                const noteFillClass = isPlaying
                  ? 'fill-amber-600 dark:fill-amber-400'
                  : isSelected
                  ? 'fill-amber-700 dark:fill-amber-400'
                  : step.note.isBlueNote
                  ? 'fill-sky-700 dark:fill-sky-400'
                  : step.note.isTonic
                  ? 'fill-stone-950 dark:fill-zinc-50'
                  : 'fill-stone-800 dark:fill-zinc-200';

                const stemStrokeClass = isPlaying
                  ? 'stroke-amber-600 dark:stroke-amber-400'
                  : isSelected
                  ? 'stroke-amber-700 dark:stroke-amber-400'
                  : step.note.isBlueNote
                  ? 'stroke-sky-700 dark:stroke-sky-400'
                  : 'stroke-stone-800 dark:stroke-zinc-300';

                return (
                  <g
                    key={`note-${step.stepIndex}`}
                    onClick={() => onSelectStep(step.stepIndex)}
                    className="cursor-pointer group"
                    role="button"
                    tabIndex={0}
                    aria-label={`Nota ${step.note.solfegeWithOctave} (${step.note.cipherWithOctave}), grau ${step.note.degreeLabel}`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectStep(step.stepIndex);
                      }
                    }}
                  >
                    {/* Generous invisible click target */}
                    <rect
                      x={cx - Math.min(24, spacing / 2)}
                      y={offsetY + 6}
                      width={Math.min(48, spacing)}
                      height={SYSTEM_HEIGHT - 12}
                      rx={6}
                      className={
                        isPlaying
                          ? 'fill-amber-500/12 dark:fill-amber-400/14'
                          : isSelected
                          ? 'fill-stone-900/5 dark:fill-white/7'
                          : 'fill-transparent group-hover:fill-stone-900/4 dark:group-hover:fill-white/5'
                      }
                    />

                    {/* Ledger lines */}
                    {ledgerYs.map((ly, idx) => (
                      <line
                        key={`led-${idx}`}
                        x1={cx - 11}
                        y1={ly}
                        x2={cx + 11}
                        y2={ly}
                        className="stroke-stone-400 dark:stroke-zinc-600"
                        strokeWidth={1.2}
                      />
                    ))}

                    {/* Accidental symbol */}
                    {step.note.accidental !== 0 && (
                      <text
                        x={cx - 14.5}
                        y={cy + 4.5}
                        fontSize="14"
                        fontWeight="600"
                        className={noteFillClass}
                      >
                        {step.note.accidental === 1 ? '♯' : '♭'}
                      </text>
                    )}

                    {/* Stem */}
                    <line
                      x1={stemDown ? cx - 5.2 : cx + 5.2}
                      y1={cy}
                      x2={stemDown ? cx - 5.2 : cx + 5.2}
                      y2={stemDown ? cy + 28 : cy - 28}
                      className={stemStrokeClass}
                      strokeWidth={1.5}
                    />

                    {/* Tonic halo ring */}
                    {step.note.isTonic && (
                      <ellipse
                        cx={cx}
                        cy={cy}
                        rx={8.5}
                        ry={6.5}
                        transform={`rotate(-18 ${cx} ${cy})`}
                        fill="none"
                        className={
                          isHighlighted
                            ? 'stroke-amber-600 dark:stroke-amber-400'
                            : 'stroke-amber-700/45 dark:stroke-amber-400/45'
                        }
                        strokeWidth={1.2}
                      />
                    )}

                    {/* Notehead */}
                    <ellipse
                      cx={cx}
                      cy={cy}
                      rx={5.8}
                      ry={4.3}
                      transform={`rotate(-18 ${cx} ${cy})`}
                      className={`${noteFillClass} transition-transform duration-150`}
                    />

                    {/* Written Note Name below staff (with enharmonic pair when applicable) */}
                    {(() => {
                      const label = getShortNoteLabel(step, notation);
                      const isPair = label.includes('/');
                      return (
                        <text
                          x={cx}
                          y={offsetY + 129}
                          textAnchor="middle"
                          fontSize={isPair ? '9.2' : '11.5'}
                          fontWeight={isHighlighted || step.note.isTonic ? '700' : '500'}
                          className={
                            isHighlighted
                              ? 'fill-amber-800 dark:fill-amber-300'
                              : step.note.isBlueNote
                              ? 'fill-sky-700 dark:fill-sky-400'
                              : 'fill-stone-800 dark:fill-zinc-200'
                          }
                        >
                          {label}
                        </text>
                      );
                    })()}

                    {/* Degree / Cipher sub-label */}
                    <text
                      x={cx}
                      y={offsetY + 145}
                      textAnchor="middle"
                      fontSize="9"
                      className="fill-stone-500 dark:fill-zinc-400 font-mono"
                    >
                      {getSubNoteLabel(step, notation)}
                    </text>
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
    </div>
  );
};
