import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Mic, MicOff, Volume2, VolumeX, Minus, Plus, RotateCcw } from 'lucide-react';
import {
  InstrumentConfig,
  InstrumentId,
  NotationStyle,
  formatKeyWithEnharmonic,
  getKeyLabelForPitchClass,
} from '../music/theory';
import { saxAudio } from '../music/audio';
import { TunerReading, liveTuner } from '../music/tuner';

interface SaxTunerProps {
  instrument: InstrumentConfig;
  instrumentId: InstrumentId;
  notation: NotationStyle;
  onSelectInstrument: (id: InstrumentId) => void;
  onStopOtherAudio: () => void;
}

interface ReferencePreset {
  id: string;
  saxNoteLabel: string;
  bandNoteLabel: string;
  soundingMidi: number;
  hint: string;
}

function getReferencePresets(instrument: InstrumentConfig): ReferencePreset[] {
  if (instrument.writtenOffset === 2) {
    // Bb Sax (Tenor / Soprano)
    const isTenor = instrument.id === 'tenor-bb';
    return [
      {
        id: 'bb-a',
        saxNoteLabel: 'Si (B)',
        bandNoteLabel: 'Lá (A)',
        soundingMidi: isTenor ? 57 : 69, // A3 (220Hz) for Tenor, A4 (440Hz) for Soprano
        hint: 'Afinação padrão da banda',
      },
      {
        id: 'bb-bb',
        saxNoteLabel: 'Dó (C)',
        bandNoteLabel: 'Si♭/Lá♯ (B♭/A♯)',
        soundingMidi: isTenor ? 58 : 70, // Bb3 / Bb4
        hint: 'Padrão de naipes de sopro',
      },
      {
        id: 'bb-e',
        saxNoteLabel: 'Fá♯/Sol♭ (F♯/G♭)',
        bandNoteLabel: 'Mi (E)',
        soundingMidi: isTenor ? 52 : 64, // E3 / E4
        hint: 'Checagem de estabilidade',
      },
    ];
  }

  if (instrument.writtenOffset === 9) {
    // Eb Sax (Alto / Baritone)
    const isBari = instrument.id === 'baritone-eb';
    return [
      {
        id: 'eb-a',
        saxNoteLabel: 'Fá♯/Sol♭ (F♯/G♭)',
        bandNoteLabel: 'Lá (A)',
        soundingMidi: isBari ? 57 : 69, // A3 / A4
        hint: 'Afinação padrão da banda',
      },
      {
        id: 'eb-bb',
        saxNoteLabel: 'Sol (G)',
        bandNoteLabel: 'Si♭/Lá♯ (B♭/A♯)',
        soundingMidi: isBari ? 58 : 70, // Bb3 / Bb4
        hint: 'Padrão de naipes de sopro',
      },
      {
        id: 'eb-eb',
        saxNoteLabel: 'Dó (C)',
        bandNoteLabel: 'Mi♭/Ré♯ (E♭/D♯)',
        soundingMidi: isBari ? 51 : 63, // Eb3 / Eb4
        hint: 'Centro do registro médio',
      },
    ];
  }

  // Concert C
  return [
    {
      id: 'c-a',
      saxNoteLabel: 'Lá (A4)',
      bandNoteLabel: '440 Hz padrão',
      soundingMidi: 69,
      hint: 'Referência universal',
    },
    {
      id: 'c-bb',
      saxNoteLabel: 'Si♭/Lá♯ (B♭4)',
      bandNoteLabel: 'Sopros',
      soundingMidi: 70,
      hint: 'Padrão de banda',
    },
    {
      id: 'c-c',
      saxNoteLabel: 'Dó (C4)',
      bandNoteLabel: 'Dó central',
      soundingMidi: 60,
      hint: 'Referência tonal',
    },
  ];
}

export const SaxTuner: React.FC<SaxTunerProps> = ({
  instrument,
  instrumentId,
  notation,
  onSelectInstrument,
  onStopOtherAudio,
}) => {
  const [isActive, setIsActive] = useState(false);
  const [reading, setReading] = useState<TunerReading | null>(null);
  const [inputLevel, setInputLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [a4Hz, setA4Hz] = useState<number>(440);
  const [activeRefId, setActiveRefId] = useState<string | null>(null);

  const stopTuner = useCallback(() => {
    liveTuner.stop();
    setIsActive(false);
    setReading(null);
    setInputLevel(0);
  }, []);

  const stopRefTone = useCallback(() => {
    saxAudio.stopReferenceTone();
    setActiveRefId(null);
  }, []);

  useEffect(() => {
    liveTuner.setReferenceA4(a4Hz);
  }, [a4Hz]);

  // Clean up mic and drone when leaving the tuner tab
  useEffect(() => {
    return () => {
      liveTuner.stop();
      saxAudio.stopReferenceTone();
    };
  }, []);

  const toggleTuner = async () => {
    if (isActive) {
      stopTuner();
      return;
    }

    stopRefTone();
    onStopOtherAudio();
    setMicError(null);

    try {
      await liveTuner.start((update) => {
        setInputLevel(update.level);
        if (update.reading) {
          setReading(update.reading);
        } else if (update.isSilent) {
          setReading(null);
        }
      }, a4Hz);
      setIsActive(true);
    } catch (err) {
      setIsActive(false);
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        setMicError(
          'Permissão do microfone negada. Libere o acesso ao microfone no navegador para usar o afinador.'
        );
      } else if (err instanceof DOMException && err.name === 'NotFoundError') {
        setMicError('Nenhum microfone foi encontrado neste aparelho.');
      } else {
        setMicError('Não foi possível abrir o microfone agora. Verifique as permissões do navegador.');
      }
    }
  };

  const presets = useMemo(() => getReferencePresets(instrument), [instrument]);

  const handleToggleRefPreset = (preset: ReferencePreset) => {
    if (activeRefId === preset.id) {
      stopRefTone();
      return;
    }
    if (isActive) {
      stopTuner();
    }
    onStopOtherAudio();
    const freq = a4Hz * Math.pow(2, (preset.soundingMidi - 69) / 12);
    saxAudio.startReferenceTone(freq);
    setActiveRefId(preset.id);
  };

  // Compute written sax note & concert note from current live reading
  const noteDisplay = useMemo(() => {
    if (!reading) return null;

    const concertPc = ((reading.soundingMidi % 12) + 12) % 12;
    const concertOctave = Math.floor(reading.soundingMidi / 12) - 1;
    const concertKey = getKeyLabelForPitchClass(concertPc, false);
    const concertFmt = formatKeyWithEnharmonic(concertKey, notation);

    const writtenMidi = reading.soundingMidi + instrument.soundingDrop;
    const writtenPc = ((writtenMidi % 12) + 12) % 12;
    const writtenOctave = Math.floor(writtenMidi / 12) - 1;
    const writtenKey = getKeyLabelForPitchClass(writtenPc, false);
    const writtenFmt = formatKeyWithEnharmonic(writtenKey, notation);

    return {
      writtenMain: writtenFmt.main,
      writtenSecondary: writtenFmt.secondary,
      writtenOctave,
      concertFull: `${concertFmt.full}${concertOctave}`,
      cents: reading.cents,
      roundedCents: Math.round(reading.cents),
      frequency: reading.frequency,
      inTune: reading.inTune,
    };
  }, [reading, instrument.soundingDrop, notation]);

  // Gauge needle angle: -50 cents => -62 deg, 0 cents => 0 deg, +50 cents => +62 deg
  const needleAngle = noteDisplay ? (noteDisplay.cents / 50) * 62 : 0;

  const statusTone = !noteDisplay
    ? 'neutral'
    : noteDisplay.inTune
    ? 'in-tune'
    : Math.abs(noteDisplay.cents) <= 14
    ? 'close'
    : 'off';

  const guidanceText = !isActive
    ? 'Toque em "Ligar Afinador" e sopre uma nota longa no saxofone'
    : !noteDisplay
    ? 'Ouvindo... Sopre uma nota longa e firme no seu sax'
    : noteDisplay.inTune
    ? 'Afinado! Som centralizado no tom exato'
    : noteDisplay.cents > 0
    ? `Alto (+${noteDisplay.roundedCents}¢) — puxe a boquilha um pouco para fora`
    : `Baixo (${noteDisplay.roundedCents}¢) — empurre a boquilha um pouco para dentro`;

  const gaugeTicks = [-50, -40, -30, -20, -10, -5, 0, 5, 10, 20, 30, 40, 50];

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* MAIN TUNER INSTRUMENT CARD */}
      <section className="bg-white dark:bg-[#17181C] border border-stone-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-6 space-y-5">
        {/* Header & Instrument Summary */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-stone-200 dark:border-zinc-800">
          <div>
            <p className="text-xs font-medium text-stone-500 dark:text-zinc-400">
              Afinador Cromático · Leitura transposta para {instrument.name}
            </p>
            <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-stone-900 dark:text-zinc-50">
              Afinador de Saxofone
            </h1>
          </div>

          <span className="font-mono text-xs tabular-nums text-stone-500 dark:text-zinc-400">
            Lá = {a4Hz} Hz
          </span>
        </div>

        {/* PRECISION SEMICIRCULAR CENT GAUGE */}
        <div className="rounded-2xl bg-[#FCFBF9] dark:bg-[#121317] border border-stone-200/90 dark:border-zinc-800 px-4 pt-5 pb-6 flex flex-col items-center">
          <div className="w-full max-w-[360px]">
            <svg
              viewBox="0 0 320 172"
              className="w-full h-auto select-none overflow-visible"
              role="img"
              aria-label="Medidor de afinação em cents"
            >
              {/* Background Gauge Track */}
              <path
                d="M 38 152 A 122 122 0 0 1 282 152"
                fill="none"
                className="stroke-stone-200 dark:stroke-zinc-800"
                strokeWidth="10"
                strokeLinecap="round"
              />

              {/* Green In-Tune Center Sweet Spot Arc (-5¢ to +5¢) */}
              <path
                d="M 146.5 30.8 A 122 122 0 0 1 173.5 30.8"
                fill="none"
                className={
                  statusTone === 'in-tune'
                    ? 'stroke-emerald-500 dark:stroke-emerald-400'
                    : 'stroke-emerald-600/45 dark:stroke-emerald-400/40'
                }
                strokeWidth="10"
                strokeLinecap="round"
              />

              {/* Graduated Cent Ticks */}
              {gaugeTicks.map((t) => {
                const angleDeg = (t / 50) * 62;
                const rad = ((angleDeg - 90) * Math.PI) / 180;
                const isMajor = t % 10 === 0;
                const isCenter = t === 0;
                const rOuter = 136;
                const rInner = isCenter ? 108 : isMajor ? 114 : 118;
                const x1 = 160 + rInner * Math.cos(rad);
                const y1 = 152 + rInner * Math.sin(rad);
                const x2 = 160 + rOuter * Math.cos(rad);
                const y2 = 152 + rOuter * Math.sin(rad);

                return (
                  <g key={`tick-${t}`}>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      strokeWidth={isCenter ? 2.6 : isMajor ? 1.6 : 1}
                      className={
                        isCenter
                          ? 'stroke-emerald-600 dark:stroke-emerald-400'
                          : Math.abs(t) <= 5
                          ? 'stroke-emerald-600/60 dark:stroke-emerald-400/60'
                          : 'stroke-stone-400 dark:stroke-zinc-600'
                      }
                    />
                  </g>
                );
              })}

              {/* Flat (♭) / Center (0) / Sharp (♯) Markers */}
              <text
                x="28"
                y="142"
                textAnchor="middle"
                fontSize="14"
                fontWeight="700"
                className="fill-stone-400 dark:fill-zinc-500"
              >
                ♭
              </text>
              <text
                x="160"
                y="12"
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                className={
                  statusTone === 'in-tune'
                    ? 'fill-emerald-600 dark:fill-emerald-400 font-mono'
                    : 'fill-stone-400 dark:fill-zinc-500 font-mono'
                }
              >
                0¢
              </text>
              <text
                x="292"
                y="142"
                textAnchor="middle"
                fontSize="14"
                fontWeight="700"
                className="fill-stone-400 dark:fill-zinc-500"
              >
                ♯
              </text>

              {/* Rotating Precision Needle */}
              <g
                style={{
                  transform: `rotate(${needleAngle}deg)`,
                  transformOrigin: '160px 152px',
                  transition: 'transform 95ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                <line
                  x1="160"
                  y1="152"
                  x2="160"
                  y2="38"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  className={
                    !noteDisplay
                      ? 'stroke-stone-300 dark:stroke-zinc-700'
                      : statusTone === 'in-tune'
                      ? 'stroke-emerald-600 dark:stroke-emerald-400'
                      : statusTone === 'close'
                      ? 'stroke-amber-600 dark:stroke-amber-400'
                      : 'stroke-rose-600 dark:stroke-rose-400'
                  }
                />
              </g>

              {/* Needle Pivot Hub */}
              <circle
                cx="160"
                cy="152"
                r="7.5"
                className={
                  statusTone === 'in-tune'
                    ? 'fill-emerald-600 dark:fill-emerald-400'
                    : 'fill-stone-800 dark:fill-zinc-200'
                }
              />
            </svg>
          </div>

          {/* GIANT WRITTEN SAX NOTE READOUT */}
          <div className="mt-1 text-center space-y-1.5">
            <div className="flex items-baseline justify-center gap-2 flex-wrap">
              <span
                className={`font-display text-5xl sm:text-6xl font-bold tracking-tight transition-colors ${
                  !noteDisplay
                    ? 'text-stone-300 dark:text-zinc-700'
                    : statusTone === 'in-tune'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : statusTone === 'close'
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-stone-900 dark:text-zinc-50'
                }`}
              >
                {noteDisplay ? noteDisplay.writtenMain : '—'}
              </span>
              {noteDisplay && (
                <span className="font-mono text-lg sm:text-xl font-semibold text-stone-400 dark:text-zinc-500">
                  {noteDisplay.writtenOctave}
                </span>
              )}
            </div>

            {noteDisplay?.writtenSecondary && (
              <p className="font-mono text-sm font-medium text-stone-500 dark:text-zinc-400">
                ({noteDisplay.writtenSecondary})
              </p>
            )}

            {/* Cents + Hz + Concert Pitch Metrics */}
            <div className="pt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 font-mono text-xs sm:text-sm tabular-nums">
              <span
                className={`font-semibold ${
                  !noteDisplay
                    ? 'text-stone-400 dark:text-zinc-600'
                    : statusTone === 'in-tune'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : statusTone === 'close'
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {noteDisplay
                  ? `${noteDisplay.roundedCents > 0 ? '+' : ''}${noteDisplay.roundedCents} cents`
                  : '0 cents'}
              </span>
              <span aria-hidden="true" className="text-stone-300 dark:text-zinc-700">
                ·
              </span>
              <span className="text-stone-600 dark:text-zinc-300">
                {noteDisplay ? `${noteDisplay.frequency.toFixed(1)} Hz` : '— Hz'}
              </span>
              {instrument.writtenOffset !== 0 && (
                <>
                  <span aria-hidden="true" className="text-stone-300 dark:text-zinc-700">
                    ·
                  </span>
                  <span className="text-stone-500 dark:text-zinc-400">
                    Som real: {noteDisplay ? noteDisplay.concertFull : '—'}
                  </span>
                </>
              )}
            </div>

            {/* Practical Saxophone Mouthpiece Feedback */}
            <p
              className={`pt-2 text-xs sm:text-sm font-semibold ${
                statusTone === 'in-tune'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : statusTone === 'close'
                  ? 'text-amber-800 dark:text-amber-300'
                  : statusTone === 'off'
                  ? 'text-rose-700 dark:text-rose-400'
                  : 'text-stone-500 dark:text-zinc-400'
              }`}
            >
              {guidanceText}
            </p>
          </div>

          {/* Subtle Mic Input Signal Meter */}
          <div className="mt-4 w-full max-w-sm h-1.5 rounded-full bg-stone-200 dark:bg-zinc-800 overflow-hidden">
            <div
              className={`h-full transition-transform duration-100 origin-left ${
                statusTone === 'in-tune'
                  ? 'bg-emerald-600 dark:bg-emerald-400'
                  : 'bg-amber-600 dark:bg-amber-400'
              }`}
              style={{
                transform: `scaleX(${isActive ? Math.max(0.03, inputLevel) : 0})`,
              }}
            />
          </div>
        </div>

        {micError && (
          <p
            role="alert"
            className="text-xs text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 rounded-xl px-3.5 py-2.5"
          >
            {micError}
          </p>
        )}

        {/* PRIMARY FULL-WIDTH START/STOP TUNER BUTTON */}
        <button
          type="button"
          onClick={() => void toggleTuner()}
          className={`w-full min-h-[52px] px-5 rounded-xl font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer active:scale-[0.99] ${
            isActive
              ? 'bg-red-600 hover:bg-red-700 text-white dark:bg-red-500 dark:hover:bg-red-400 dark:text-white'
              : 'bg-stone-900 hover:bg-stone-800 text-white dark:bg-amber-500 dark:hover:bg-amber-400 dark:text-zinc-950'
          }`}
        >
          {isActive ? (
            <>
              <MicOff className="w-4 h-4 shrink-0" />
              Desligar Afinador
            </>
          ) : (
            <>
              <Mic className="w-4 h-4 shrink-0" />
              Ligar Afinador pelo Microfone
            </>
          )}
        </button>

        {/* INSTRUMENT TUNING + A4 CALIBRATION CONTROLS */}
        <div className="pt-4 border-t border-stone-200 dark:border-zinc-800 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-7 space-y-2">
            <span className="block text-xs font-semibold text-stone-600 dark:text-zinc-400">
              Afinação do instrumento exibido
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'tenor-bb', title: 'Sax Si♭', sub: 'Tenor / Sop.' },
                  { id: 'alto-eb', title: 'Sax Mi♭', sub: 'Alto / Barít.' },
                  { id: 'concert-c', title: 'Som Real', sub: 'Dó (C)' },
                ] as { id: InstrumentId; title: string; sub: string }[]
              ).map((opt) => {
                const selected =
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
                      stopRefTone();
                      onSelectInstrument(opt.id);
                    }}
                    className={`min-h-[50px] px-2 py-1.5 rounded-xl border text-center transition-colors cursor-pointer ${
                      selected
                        ? 'bg-stone-900 border-stone-900 text-white dark:bg-zinc-100 dark:border-zinc-100 dark:text-zinc-950'
                        : 'bg-stone-50 dark:bg-zinc-900 border-stone-200 dark:border-zinc-800 text-stone-800 dark:text-zinc-200 hover:border-stone-400'
                    }`}
                  >
                    <div className="text-xs sm:text-sm font-semibold whitespace-nowrap">
                      {opt.title}
                    </div>
                    <div
                      className={`text-[10px] sm:text-[11px] whitespace-nowrap ${
                        selected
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
          </div>

          <div className="md:col-span-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-stone-600 dark:text-zinc-400">
                Calibração (Lá4)
              </span>
              {a4Hz !== 440 && (
                <button
                  type="button"
                  onClick={() => setA4Hz(440)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800 dark:text-amber-400 hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  440 Hz
                </button>
              )}
            </div>
            <div className="w-full min-h-[50px] px-2.5 py-1.5 rounded-xl border border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-900 flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label="Diminuir frequência de referência"
                onClick={() => setA4Hz((v) => Math.max(430, v - 1))}
                className="min-h-[38px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-stone-700 dark:text-zinc-200 cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="font-mono text-sm font-semibold tabular-nums text-stone-900 dark:text-zinc-50">
                {a4Hz} Hz
              </span>
              <button
                type="button"
                aria-label="Aumentar frequência de referência"
                onClick={() => setA4Hz((v) => Math.min(450, v + 1))}
                className="min-h-[38px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-stone-700 dark:text-zinc-200 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* REFERENCE TUNING TONES CARD (AFINAR DE OUVIDO) */}
      <section className="bg-white dark:bg-[#17181C] border border-stone-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-50">
              Notas de Referência (Afinar de Ouvido)
            </h2>
            <p className="text-xs text-stone-500 dark:text-zinc-400">
              Toque para ouvir um som contínuo e igualar a afinação do seu {instrument.shortName}
            </p>
          </div>
          {activeRefId && (
            <button
              type="button"
              onClick={stopRefTone}
              className="w-full sm:w-auto min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 text-xs font-semibold rounded-xl bg-amber-700 text-white dark:bg-amber-500 dark:text-zinc-950 cursor-pointer"
            >
              <VolumeX className="w-3.5 h-3.5" />
              Parar Som
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {presets.map((preset) => {
            const playing = activeRefId === preset.id;
            const freq = a4Hz * Math.pow(2, (preset.soundingMidi - 69) / 12);

            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleToggleRefPreset(preset)}
                className={`w-full min-h-[76px] p-3.5 rounded-xl border text-left transition-colors flex flex-col justify-between gap-1 cursor-pointer active:scale-[0.98] ${
                  playing
                    ? 'bg-amber-50 border-amber-600 text-amber-950 dark:bg-amber-500/15 dark:border-amber-400 dark:text-amber-100'
                    : 'bg-stone-50 dark:bg-zinc-900 border-stone-200 dark:border-zinc-800 text-stone-900 dark:text-zinc-100 hover:border-stone-400 dark:hover:border-zinc-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold leading-tight">{preset.saxNoteLabel}</span>
                  <Volume2
                    className={`w-4 h-4 shrink-0 ${
                      playing
                        ? 'text-amber-700 dark:text-amber-400 animate-pulse'
                        : 'text-stone-400 dark:text-zinc-500'
                    }`}
                  />
                </div>
                <div className="text-xs text-stone-500 dark:text-zinc-400">
                  Banda: <strong className="text-stone-700 dark:text-zinc-200">{preset.bandNoteLabel}</strong>
                </div>
                <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px] font-mono tabular-nums text-stone-400 dark:text-zinc-500">
                  <span>{preset.hint}</span>
                  <span>{freq.toFixed(1)} Hz</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
