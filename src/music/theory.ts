export type NotationStyle = 'both' | 'solfege' | 'cipher';

export type InstrumentId =
  | 'tenor-bb'
  | 'soprano-bb'
  | 'alto-eb'
  | 'baritone-eb'
  | 'concert-c';

export type PentatonicId =
  | 'major'
  | 'minor'
  | 'blues-minor'
  | 'blues-major'
  | 'dominant'
  | 'minor-6'
  | 'suspended'
  | 'hirajoshi';

export type PatternCategoryId =
  | 'crescente'
  | 'saltando'
  | 'ida-e-volta'
  | 'repeticao';

export interface InstrumentConfig {
  id: InstrumentId;
  name: string;
  shortName: string;
  tuningLabel: string;
  /** Semitones added to Concert pitch to obtain Written sax pitch */
  writtenOffset: number;
  /** Semitones subtracted from Written MIDI to get real acoustic sounding MIDI */
  soundingDrop: number;
  intervalDescription: string;
  exampleNote: string;
}

export interface ConcertKeyOption {
  pitchClass: number; // 0 = C ... 11 = B
  cipher: string;
  solfege: string;
  preferFlats: boolean;
  altCipher?: string;
  altSolfege?: string;
}

export interface PentatonicDefinition {
  id: PentatonicId;
  name: string;
  shortName: string;
  intervals: number[]; // semitones from tonic
  diatonicSteps: number[]; // 0..6 relative diatonic letter offsets
  degreeLabels: string[];
  blueNoteIndices: number[];
  harmonicUse: string;
  character: string;
  relativeShift?: {
    semitones: number;
    targetScaleId: PentatonicId;
    label: string;
  };
}

export interface SpelledNote {
  midi: number;
  pitchClass: number;
  letterIndex: number; // 0=C, 1=D, 2=E, 3=F, 4=G, 5=A, 6=B
  accidental: -1 | 0 | 1; // -1 = flat, 0 = natural, 1 = sharp
  octave: number;
  cipher: string; // e.g. "F#"
  solfege: string; // e.g. "Fá♯"
  cipherWithOctave: string; // e.g. "F#4"
  solfegeWithOctave: string; // e.g. "Fá♯4"
  /** Diatonic step relative to C4 (0 = C4, 2 = E4 bottom line, 10 = F5 top line) */
  staffStep: number;
  degreeLabel: string;
  scaleIndex: number;
  isTonic: boolean;
  isBlueNote: boolean;
}

export interface PatternVariation {
  id: string;
  category: PatternCategoryId;
  name: string;
  formula: string;
  description: string;
  groupSize: number;
}

export interface PatternStep {
  stepIndex: number;
  note: SpelledNote;
  soundingMidi: number;
  soundingCipher: string;
  soundingSolfege: string;
  groupIndex: number;
  positionInGroup: number;
  direction: 'up' | 'down' | 'same' | 'start';
  isLeap: boolean;
}

export interface SaxFingering {
  midi: number;
  register: string;
  octaveKey: boolean;
  lh: [boolean, boolean, boolean]; // Keys 1, 2, 3 (left hand)
  rh: [boolean, boolean, boolean]; // Keys 4, 5, 6 (right hand)
  bis?: boolean;
  gSharp?: boolean; // LH pinky G#
  lowB?: boolean;
  lowBb?: boolean;
  lowCSharp?: boolean;
  lowC?: boolean;
  lowEb?: boolean;
  sideBb?: boolean; // Ta
  sideC?: boolean; // Tc
  sideFSharp?: boolean; // Tf / Fork F#
  palmD?: boolean;
  palmEb?: boolean;
  palmF?: boolean;
  tip: string;
}

export const INSTRUMENTS: InstrumentConfig[] = [
  {
    id: 'tenor-bb',
    name: 'Sax Tenor (Si♭)',
    shortName: 'Tenor Si♭',
    tuningLabel: 'Si♭ (Bb)',
    writtenOffset: 2,
    soundingDrop: 14,
    intervalDescription: '+2 semitons · 2ª Maior acima',
    exampleNote: 'Lê Ré para soar Dó',
  },
  {
    id: 'soprano-bb',
    name: 'Sax Soprano (Si♭)',
    shortName: 'Soprano Si♭',
    tuningLabel: 'Si♭ (Bb)',
    writtenOffset: 2,
    soundingDrop: 2,
    intervalDescription: '+2 semitons · 2ª Maior acima',
    exampleNote: 'Lê Ré para soar Dó',
  },
  {
    id: 'alto-eb',
    name: 'Sax Alto (Mi♭)',
    shortName: 'Alto Mi♭',
    tuningLabel: 'Mi♭ (Eb)',
    writtenOffset: 9,
    soundingDrop: 9,
    intervalDescription: '+9 semitons · 6ª Maior acima',
    exampleNote: 'Lê Lá para soar Dó',
  },
  {
    id: 'baritone-eb',
    name: 'Sax Barítono (Mi♭)',
    shortName: 'Barítono Mi♭',
    tuningLabel: 'Mi♭ (Eb)',
    writtenOffset: 9,
    soundingDrop: 21,
    intervalDescription: '+9 semitons · 6ª Maior acima',
    exampleNote: 'Lê Lá para soar Dó',
  },
  {
    id: 'concert-c',
    name: 'Som Real (Dó)',
    shortName: 'Som Real Dó',
    tuningLabel: 'Dó (C)',
    writtenOffset: 0,
    soundingDrop: 0,
    intervalDescription: 'Sem transposição · 0 semitons',
    exampleNote: 'Mesmo tom do arranjo',
  },
];

export const CONCERT_KEYS: ConcertKeyOption[] = [
  { pitchClass: 0, cipher: 'C', solfege: 'Dó', preferFlats: false },
  {
    pitchClass: 1,
    cipher: 'D♭',
    solfege: 'Ré♭',
    preferFlats: true,
    altCipher: 'C♯',
    altSolfege: 'Dó♯',
  },
  { pitchClass: 2, cipher: 'D', solfege: 'Ré', preferFlats: false },
  {
    pitchClass: 3,
    cipher: 'E♭',
    solfege: 'Mi♭',
    preferFlats: true,
    altCipher: 'D♯',
    altSolfege: 'Ré♯',
  },
  { pitchClass: 4, cipher: 'E', solfege: 'Mi', preferFlats: false },
  { pitchClass: 5, cipher: 'F', solfege: 'Fá', preferFlats: true },
  {
    pitchClass: 6,
    cipher: 'F♯',
    solfege: 'Fá♯',
    preferFlats: false,
    altCipher: 'G♭',
    altSolfege: 'Sol♭',
  },
  { pitchClass: 7, cipher: 'G', solfege: 'Sol', preferFlats: false },
  {
    pitchClass: 8,
    cipher: 'A♭',
    solfege: 'Lá♭',
    preferFlats: true,
    altCipher: 'G♯',
    altSolfege: 'Sol♯',
  },
  { pitchClass: 9, cipher: 'A', solfege: 'Lá', preferFlats: false },
  {
    pitchClass: 10,
    cipher: 'B♭',
    solfege: 'Si♭',
    preferFlats: true,
    altCipher: 'A♯',
    altSolfege: 'Lá♯',
  },
  { pitchClass: 11, cipher: 'B', solfege: 'Si', preferFlats: false },
];

export const PENTATONIC_SCALES: PentatonicDefinition[] = [
  {
    id: 'major',
    name: 'Pentatônica Maior',
    shortName: 'Maior',
    intervals: [0, 2, 4, 7, 9],
    diatonicSteps: [0, 1, 2, 4, 5],
    degreeLabels: ['1', '2', '3', '5', '6'],
    blueNoteIndices: [],
    harmonicUse: 'Acordes Maj7, 6 e progressões maiores (I, IV, V)',
    character: 'Aberta, brilhante e melódica — base para pop, MPB e jazz',
    relativeShift: {
      semitones: 9,
      targetScaleId: 'minor',
      label: 'Relativa Menor',
    },
  },
  {
    id: 'minor',
    name: 'Pentatônica Menor',
    shortName: 'Menor',
    intervals: [0, 3, 5, 7, 10],
    diatonicSteps: [0, 2, 3, 4, 6],
    degreeLabels: ['1', '♭3', '4', '5', '♭7'],
    blueNoteIndices: [],
    harmonicUse: 'Acordes m7, blues, soul, funk e groove',
    character: 'Expressiva e direta — excelente para fraseado moderno no sax',
    relativeShift: {
      semitones: 3,
      targetScaleId: 'major',
      label: 'Relativa Maior',
    },
  },
  {
    id: 'blues-minor',
    name: 'Pentatônica Blues Menor',
    shortName: 'Blues Menor',
    intervals: [0, 3, 5, 6, 7, 10],
    diatonicSteps: [0, 2, 3, 4, 4, 6],
    degreeLabels: ['1', '♭3', '4', '♭5', '5', '♭7'],
    blueNoteIndices: [3],
    harmonicUse: 'Blues 12 compassos, m7, acordes 7 e solos de R&B',
    character: 'Adiciona a tensão cromática da blue note (♭5) entre o 4º e 5º grau',
  },
  {
    id: 'blues-major',
    name: 'Pentatônica Blues Maior',
    shortName: 'Blues Maior',
    intervals: [0, 2, 3, 4, 7, 9],
    diatonicSteps: [0, 1, 2, 2, 4, 5],
    degreeLabels: ['1', '2', '♭3', '3', '5', '6'],
    blueNoteIndices: [2],
    harmonicUse: 'Acordes Maj7, blues maior, gospel e swing clássico',
    character: 'Aproximação expressiva da ♭3 para a 3ª maior (efeito vocal)',
  },
  {
    id: 'dominant',
    name: 'Pentatônica Dominante',
    shortName: 'Dominante (7)',
    intervals: [0, 2, 4, 7, 10],
    diatonicSteps: [0, 1, 2, 4, 6],
    degreeLabels: ['1', '2', '3', '5', '♭7'],
    blueNoteIndices: [],
    harmonicUse: 'Acordes dominantes (V7, 9, 13) e cadências II-V-I',
    character: 'Destaca o trítono interno (3 e ♭7) com máxima fluência no jazz',
  },
  {
    id: 'minor-6',
    name: 'Pentatônica Menor 6 (Dórica)',
    shortName: 'Menor 6',
    intervals: [0, 3, 5, 7, 9],
    diatonicSteps: [0, 2, 3, 4, 5],
    degreeLabels: ['1', '♭3', '4', '5', '6'],
    blueNoteIndices: [],
    harmonicUse: 'Acordes m6, m7 (Dórico) e jazz modal',
    character: 'Sofisticada — destaca a 6ª maior sobre harmonia menor',
  },
  {
    id: 'suspended',
    name: 'Pentatônica Suspensa (Sus4)',
    shortName: 'Suspensa',
    intervals: [0, 2, 5, 7, 10],
    diatonicSteps: [0, 1, 3, 4, 6],
    degreeLabels: ['1', '2', '4', '5', '♭7'],
    blueNoteIndices: [],
    harmonicUse: 'Acordes 7sus4, quartais, fusion e jazz contemporâneo',
    character: 'Sonoridade aberta em quartas, sem terça definida (estilo Coltrane)',
  },
  {
    id: 'hirajoshi',
    name: 'Pentatônica Menor ♭6 (Hirajoshi)',
    shortName: 'Menor ♭6',
    intervals: [0, 2, 3, 7, 8],
    diatonicSteps: [0, 1, 2, 4, 5],
    degreeLabels: ['1', '2', '♭3', '5', '♭6'],
    blueNoteIndices: [],
    harmonicUse: 'Acordes menores dramáticos, baladas e improvisação modal',
    character: 'Intervalos amplos com 2ª menor melódica muito cantabile no sax',
  },
];

export const PATTERN_CATEGORIES: {
  id: PatternCategoryId;
  name: string;
  shortDesc: string;
}[] = [
  {
    id: 'crescente',
    name: 'Crescente',
    shortDesc: 'Progressões ascendentes em sequência contínua ou grupos',
  },
  {
    id: 'saltando',
    name: 'Saltando',
    shortDesc: 'Saltos de terças, quartas e zigue-zague melódico',
  },
  {
    id: 'ida-e-volta',
    name: 'Ida e Volta',
    shortDesc: 'Movimento pendular que sobe, inverte e retorna',
  },
  {
    id: 'repeticao',
    name: 'Repetição',
    shortDesc: 'Notas dobradas, nota pedal e células rítmicas repetidas',
  },
];

export const PATTERN_VARIATIONS: PatternVariation[] = [
  // Crescente
  {
    id: 'crescente-grupos-3',
    category: 'crescente',
    name: 'Grupos de 3 (1-2-3 · 2-3-4)',
    formula: '1-2-3 · 2-3-4 · 3-4-5 · 4-5-6',
    description: 'Padrão clássico em tercinas ou grupos de 3 subindo grau a grau na pentatônica.',
    groupSize: 3,
  },
  {
    id: 'crescente-grupos-4',
    category: 'crescente',
    name: 'Grupos de 4 (1-2-3-4 · 2-3-4-5)',
    formula: '1-2-3-4 · 2-3-4-5 · 3-4-5-6',
    description: 'Células de 4 colcheias/semicolcheias para ganhar fluência e agilidade nos dedos.',
    groupSize: 4,
  },
  {
    id: 'crescente-linear',
    category: 'crescente',
    name: 'Escala Direta Ascendente',
    formula: '1 · 2 · 3 · 4 · 5 · 1\'',
    description: 'Subida limpa grau por grau para memorizar a digitação no tom transposto.',
    groupSize: 5,
  },

  // Saltando
  {
    id: 'saltando-tercas',
    category: 'saltando',
    name: 'Saltos em Terças (Pula 1)',
    formula: '1-3 · 2-4 · 3-5 · 4-6 · 5-7',
    description: 'Salta uma nota da pentatônica a cada par, criando linhas abertas e musicais.',
    groupSize: 2,
  },
  {
    id: 'saltando-quartas',
    category: 'saltando',
    name: 'Saltos em Quartas (Pula 2)',
    formula: '1-4 · 2-5 · 3-6 · 4-7 · 5-8',
    description: 'Abertura intervalar moderna muito usada no jazz contemporâneo para saxofone.',
    groupSize: 2,
  },
  {
    id: 'saltando-zigue-zague',
    category: 'saltando',
    name: 'Salto e Retorno (1-3-2-4)',
    formula: '1-3-2-4 · 2-4-3-5 · 3-5-4-6',
    description: 'Alterna salto ascendente com retorno de um grau, gerando contorno de solo.',
    groupSize: 4,
  },

  // Ida e Volta
  {
    id: 'ida-volta-arco',
    category: 'ida-e-volta',
    name: 'Arco Completo (Sobe e Desce)',
    formula: '1-2-3-4-5-6 · 5-4-3-2-1',
    description: 'Percorre toda a extensão ascendente e retorna suavemente até a tônica inicial.',
    groupSize: 5,
  },
  {
    id: 'ida-volta-onda-4',
    category: 'ida-e-volta',
    name: 'Onda de 4 Notas',
    formula: '1-2-3-4 · 5-4-3-2 · 3-4-5-6 · 7-6-5-4',
    description: 'Sobe 4 notas e desce 4 notas avançando pela escala — ótimo para controle da quebra do sax.',
    groupSize: 4,
  },
  {
    id: 'ida-volta-pendulo',
    category: 'ida-e-volta',
    name: 'Pêndulo Melódico (1-2-3-2)',
    formula: '1-2-3-2 · 2-3-4-3 · 3-4-5-4',
    description: 'Avança 3 notas e recua 1 grau a cada compasso, criando balanço contínuo.',
    groupSize: 4,
  },

  // Repetição
  {
    id: 'repeticao-dupla',
    category: 'repeticao',
    name: 'Nota Dobrada (Articulação)',
    formula: '1-1 · 2-2 · 3-3 · 4-4 · 5-5',
    description: 'Repete cada nota da pentatônica duas vezes — excelente para precisão de língua e staccato.',
    groupSize: 2,
  },
  {
    id: 'repeticao-pedal',
    category: 'repeticao',
    name: 'Nota Pedal na Tônica',
    formula: '1-2-1-3 · 1-4-1-5 · 1-6-1-5',
    description: 'Mantém a tônica como âncora rítmica enquanto expande a melodia para os graus superiores.',
    groupSize: 4,
  },
  {
    id: 'repeticao-motivo-2x',
    category: 'repeticao',
    name: 'Motivo Repetido 2x',
    formula: '1-2-3 · 1-2-3 · 2-3-4 · 2-3-4',
    description: 'Reafirma cada célula melódica duas vezes antes de transpor o motivo para o próximo grau.',
    groupSize: 3,
  },
];

const LETTER_NAMES_CIPHER = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_NAMES_SOLFEGE = ['Dó', 'Ré', 'Mi', 'Fá', 'Sol', 'Lá', 'Si'];
const NATURAL_PITCH_CLASSES = [0, 2, 4, 5, 7, 9, 11];

const SHARP_CIPHER = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const FLAT_CIPHER = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const SHARP_SOLFEGE = ['Dó', 'Dó♯', 'Ré', 'Ré♯', 'Mi', 'Fá', 'Fá♯', 'Sol', 'Sol♯', 'Lá', 'Lá♯', 'Si'];
const FLAT_SOLFEGE = ['Dó', 'Ré♭', 'Ré', 'Mi♭', 'Mi', 'Fá', 'Sol♭', 'Sol', 'Lá♭', 'Lá', 'Si♭', 'Si'];

/** Preferred tonic letter + accidental for clean musician-friendly key signatures */
function getCleanTonicSpelling(
  pitchClass: number,
  isMinorLike: boolean
): { letterIndex: number; accidental: -1 | 0 | 1 } {
  const pc = ((pitchClass % 12) + 12) % 12;
  // Standard sax-friendly spellings:
  // Major-like: C, Db, D, Eb, E, F, F#, G, Ab, A, Bb, B
  // Minor-like: C, C#, D, Eb, E, F, F#, G, G# (or Ab->G#m avoids Fb/Cb!), A, Bb, B
  if (isMinorLike) {
    switch (pc) {
      case 0: return { letterIndex: 0, accidental: 0 }; // C
      case 1: return { letterIndex: 0, accidental: 1 }; // C#
      case 2: return { letterIndex: 1, accidental: 0 }; // D
      case 3: return { letterIndex: 2, accidental: -1 }; // Eb
      case 4: return { letterIndex: 2, accidental: 0 }; // E
      case 5: return { letterIndex: 3, accidental: 0 }; // F
      case 6: return { letterIndex: 3, accidental: 1 }; // F#
      case 7: return { letterIndex: 4, accidental: 0 }; // G
      case 8: return { letterIndex: 4, accidental: 1 }; // G#
      case 9: return { letterIndex: 5, accidental: 0 }; // A
      case 10: return { letterIndex: 6, accidental: -1 }; // Bb
      case 11: return { letterIndex: 6, accidental: 0 }; // B
    }
  } else {
    switch (pc) {
      case 0: return { letterIndex: 0, accidental: 0 }; // C
      case 1: return { letterIndex: 1, accidental: -1 }; // Db
      case 2: return { letterIndex: 1, accidental: 0 }; // D
      case 3: return { letterIndex: 2, accidental: -1 }; // Eb
      case 4: return { letterIndex: 2, accidental: 0 }; // E
      case 5: return { letterIndex: 3, accidental: 0 }; // F
      case 6: return { letterIndex: 3, accidental: 1 }; // F#
      case 7: return { letterIndex: 4, accidental: 0 }; // G
      case 8: return { letterIndex: 5, accidental: -1 }; // Ab
      case 9: return { letterIndex: 5, accidental: 0 }; // A
      case 10: return { letterIndex: 6, accidental: -1 }; // Bb
      case 11: return { letterIndex: 6, accidental: 0 }; // B
    }
  }
  return { letterIndex: 0, accidental: 0 };
}

export function getEnharmonicCounterpart(note: {
  pitchClass: number;
  cipher: string;
  solfege: string;
}): { cipher: string; solfege: string } | null {
  const pc = ((note.pitchClass % 12) + 12) % 12;
  const sharpCipher = SHARP_CIPHER[pc];
  const flatCipher = FLAT_CIPHER[pc];
  const sharpSolfege = SHARP_SOLFEGE[pc];
  const flatSolfege = FLAT_SOLFEGE[pc];

  // Chromatic (black-key) notes always have an enharmonic pair (C#/Db, D#/Eb, F#/Gb, G#/Ab, A#/Bb)
  if (sharpCipher !== flatCipher) {
    if (note.cipher === sharpCipher) {
      return { cipher: flatCipher, solfege: flatSolfege };
    }
    return { cipher: sharpCipher, solfege: sharpSolfege };
  }

  // Theoretical enharmonics on white keys (e.g. E# -> F, Fb -> E, B# -> C, Cb -> B)
  if (note.cipher !== sharpCipher) {
    return { cipher: sharpCipher, solfege: sharpSolfege };
  }

  return null;
}

export function formatNoteWithEnharmonic(
  note: { pitchClass: number; cipher: string; solfege: string },
  notation: NotationStyle
): {
  primary: string;
  enharmonic: string | null;
  combined: string;
  cipherCombined: string;
} {
  const alt = getEnharmonicCounterpart(note);
  const primary = notation === 'cipher' ? note.cipher : note.solfege;
  const enharmonic = alt ? (notation === 'cipher' ? alt.cipher : alt.solfege) : null;
  const combined = enharmonic ? `${primary}/${enharmonic}` : primary;
  const cipherCombined = alt ? `${note.cipher}/${alt.cipher}` : note.cipher;
  return { primary, enharmonic, combined, cipherCombined };
}

export function formatPitchClass(
  pitchClass: number,
  preferFlats: boolean,
  notation: NotationStyle
): string {
  const pc = ((pitchClass % 12) + 12) % 12;
  const cipher = preferFlats ? FLAT_CIPHER[pc] : SHARP_CIPHER[pc];
  const solfege = preferFlats ? FLAT_SOLFEGE[pc] : SHARP_SOLFEGE[pc];
  const alt = getEnharmonicCounterpart({ pitchClass: pc, cipher, solfege });
  const cipherText = alt ? `${cipher}/${alt.cipher}` : cipher;
  const solfegeText = alt ? `${solfege}/${alt.solfege}` : solfege;
  if (notation === 'cipher') return cipherText;
  if (notation === 'solfege') return solfegeText;
  return `${solfegeText} (${cipherText})`;
}

export function formatSpelledNote(
  note: Pick<SpelledNote, 'cipher' | 'solfege' | 'octave'> & { pitchClass?: number },
  notation: NotationStyle,
  withOctave = false
): string {
  const oct = withOctave ? String(note.octave) : '';
  const alt =
    typeof note.pitchClass === 'number'
      ? getEnharmonicCounterpart({
          pitchClass: note.pitchClass,
          cipher: note.cipher,
          solfege: note.solfege,
        })
      : null;

  const cipherText = alt ? `${note.cipher}${oct}/${alt.cipher}${oct}` : `${note.cipher}${oct}`;
  const solfegeText = alt ? `${note.solfege}${oct}/${alt.solfege}${oct}` : `${note.solfege}${oct}`;

  if (notation === 'cipher') return cipherText;
  if (notation === 'solfege') return solfegeText;
  return `${solfegeText} · ${cipherText}`;
}

export function formatMidiSimple(
  midi: number,
  preferFlats: boolean,
  notation: NotationStyle
): string {
  const pc = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  const baseCipher = preferFlats ? FLAT_CIPHER[pc] : SHARP_CIPHER[pc];
  const baseSolfege = preferFlats ? FLAT_SOLFEGE[pc] : SHARP_SOLFEGE[pc];
  const alt = getEnharmonicCounterpart({
    pitchClass: pc,
    cipher: baseCipher,
    solfege: baseSolfege,
  });
  const cipher = alt ? `${baseCipher}${octave}/${alt.cipher}${octave}` : `${baseCipher}${octave}`;
  const solfege = alt
    ? `${baseSolfege}${octave}/${alt.solfege}${octave}`
    : `${baseSolfege}${octave}`;
  if (notation === 'cipher') return cipher;
  if (notation === 'solfege') return solfege;
  return `${solfege} (${cipher})`;
}

export function getTransposedPitchClass(
  concertPitchClass: number,
  instrument: InstrumentConfig
): number {
  return (concertPitchClass + instrument.writtenOffset + 12) % 12;
}

export function getKeyLabelForPitchClass(
  pitchClass: number,
  isMinorLike = false
): {
  cipher: string;
  solfege: string;
  altCipher?: string;
  altSolfege?: string;
  preferFlats: boolean;
} {
  const pc = ((pitchClass % 12) + 12) % 12;
  const { letterIndex, accidental } = getCleanTonicSpelling(pc, isMinorLike);
  const accStr = accidental === 1 ? '♯' : accidental === -1 ? '♭' : '';
  const cipher = `${LETTER_NAMES_CIPHER[letterIndex]}${accStr}`;
  const solfege = `${LETTER_NAMES_SOLFEGE[letterIndex]}${accStr}`;
  const alt = getEnharmonicCounterpart({ pitchClass: pc, cipher, solfege });
  return {
    cipher,
    solfege,
    altCipher: alt?.cipher,
    altSolfege: alt?.solfege,
    preferFlats: accidental === -1 || pc === 5,
  };
}

export function formatKeyWithEnharmonic(
  key: {
    cipher: string;
    solfege: string;
    altCipher?: string;
    altSolfege?: string;
  },
  notation: NotationStyle
): { main: string; secondary: string | null; full: string } {
  const solfegePair = key.altSolfege ? `${key.solfege}/${key.altSolfege}` : key.solfege;
  const cipherPair = key.altCipher ? `${key.cipher}/${key.altCipher}` : key.cipher;

  if (notation === 'cipher') {
    return { main: cipherPair, secondary: null, full: cipherPair };
  }
  if (notation === 'solfege') {
    return { main: solfegePair, secondary: null, full: solfegePair };
  }
  return {
    main: solfegePair,
    secondary: cipherPair,
    full: `${solfegePair} (${cipherPair})`,
  };
}

/**
 * Spells an arbitrary written saxophone MIDI note into letter, accidental, octave, and treble-clef staffStep.
 */
export function spellWrittenMidiNote(
  midi: number,
  preferFlats: boolean
): {
  midi: number;
  octave: number;
  letterIndex: number;
  accidental: -1 | 0 | 1;
  cipher: string;
  solfege: string;
  staffStep: number;
} {
  const pc = ((midi % 12) + 12) % 12;
  const sharpMap: { letterIndex: number; accidental: -1 | 0 | 1 }[] = [
    { letterIndex: 0, accidental: 0 }, // C
    { letterIndex: 0, accidental: 1 }, // C#
    { letterIndex: 1, accidental: 0 }, // D
    { letterIndex: 1, accidental: 1 }, // D#
    { letterIndex: 2, accidental: 0 }, // E
    { letterIndex: 3, accidental: 0 }, // F
    { letterIndex: 3, accidental: 1 }, // F#
    { letterIndex: 4, accidental: 0 }, // G
    { letterIndex: 4, accidental: 1 }, // G#
    { letterIndex: 5, accidental: 0 }, // A
    { letterIndex: 5, accidental: 1 }, // A#
    { letterIndex: 6, accidental: 0 }, // B
  ];
  const flatMap: { letterIndex: number; accidental: -1 | 0 | 1 }[] = [
    { letterIndex: 0, accidental: 0 }, // C
    { letterIndex: 1, accidental: -1 }, // Db
    { letterIndex: 1, accidental: 0 }, // D
    { letterIndex: 2, accidental: -1 }, // Eb
    { letterIndex: 2, accidental: 0 }, // E
    { letterIndex: 3, accidental: 0 }, // F
    { letterIndex: 4, accidental: -1 }, // Gb
    { letterIndex: 4, accidental: 0 }, // G
    { letterIndex: 5, accidental: -1 }, // Ab
    { letterIndex: 5, accidental: 0 }, // A
    { letterIndex: 6, accidental: -1 }, // Bb
    { letterIndex: 6, accidental: 0 }, // B
  ];

  const choice = preferFlats ? flatMap[pc] : sharpMap[pc];
  const midiNatural = midi - choice.accidental;
  const octave = Math.floor(midiNatural / 12) - 1;
  const staffStep = (octave - 4) * 7 + choice.letterIndex;
  const accStr = choice.accidental === 1 ? '♯' : choice.accidental === -1 ? '♭' : '';

  return {
    midi,
    octave,
    letterIndex: choice.letterIndex,
    accidental: choice.accidental,
    cipher: `${LETTER_NAMES_CIPHER[choice.letterIndex]}${accStr}`,
    solfege: `${LETTER_NAMES_SOLFEGE[choice.letterIndex]}${accStr}`,
    staffStep,
  };
}

/**
 * Computes the ideal starting MIDI octave on saxophone (written range Bb3=58 to F6=89)
 * so 1-octave or 2-octave patterns sit comfortably inside the playable horn register.
 */
export function getStartingWrittenMidi(
  tonicPitchClass: number,
  registerPreference: 'low' | 'mid',
  octaves: 1 | 2
): number {
  const pc = ((tonicPitchClass % 12) + 12) % 12;
  // Base octave 4 => C4 (60) to B4 (71). Bb3 (58) and B3 (59) are playable low notes!
  if (registerPreference === 'low') {
    // For Bb (10) or B (11), octave 3 keeps 2 octaves well inside Bb3..B5
    if (pc >= 10) return 48 + pc; // Bb3=58, B3=59
    // For G, Ab, A in 2-octave mode, 4th octave goes to G6/A6 (above F6), so keep octave 4 only if 1 octave, else C4..F#4
    return 60 + pc; // C4 (60) .. A4 (69)
  } else {
    // Mid/High register
    if (octaves === 2) {
      if (pc >= 10) return 48 + pc;
      if (pc >= 6) return 60 + pc;
      return 60 + pc;
    }
    if (pc >= 6) return 60 + pc; // F#4..B4 -> F#5..B5 (well inside F6)
    return 72 + pc; // C5..F5 -> C6..F6 (upper saxophone register)
  }
}

/**
 * Generates an accurately spelled sequence of scale notes across N octaves + top tonic.
 */
export function buildScaleNotes(
  tonicPitchClass: number,
  scale: PentatonicDefinition,
  octaves: 1 | 2,
  registerPreference: 'low' | 'mid' = 'low'
): SpelledNote[] {
  const isMinorLike =
    scale.id === 'minor' ||
    scale.id === 'blues-minor' ||
    scale.id === 'minor-6' ||
    scale.id === 'hirajoshi';

  const tonicSpelling = getCleanTonicSpelling(tonicPitchClass, isMinorLike);
  const startMidi = getStartingWrittenMidi(tonicPitchClass, registerPreference, octaves);
  const preferFlats = tonicSpelling.accidental === -1 || tonicPitchClass === 5;

  const notes: SpelledNote[] = [];
  const totalSteps = scale.intervals.length * octaves + 1; // inclusive of top tonic

  for (let i = 0; i < totalSteps; i++) {
    const octaveOffset = Math.floor(i / scale.intervals.length);
    const scaleIdx = i % scale.intervals.length;
    const semitoneOffset = scale.intervals[scaleIdx] + octaveOffset * 12;
    const midi = startMidi + semitoneOffset;

    // Prevent going excessively above saxophone F6 (89) in 2-octave mode
    if (midi > 91 && i > scale.intervals.length) {
      break;
    }

    const pc = ((midi % 12) + 12) % 12;
    const rawLetterIndex = (tonicSpelling.letterIndex + scale.diatonicSteps[scaleIdx]) % 7;
    const naturalPc = NATURAL_PITCH_CLASSES[rawLetterIndex];
    let diff = pc - naturalPc;
    if (diff > 6) diff -= 12;
    if (diff < -6) diff += 12;

    let letterIndex = rawLetterIndex;
    let accidental: -1 | 0 | 1;

    if (diff === -1 || diff === 0 || diff === 1) {
      accidental = diff;
    } else {
      // Fallback cleanly without double accidentals
      const fallback = getCleanTonicSpelling(pc, preferFlats);
      letterIndex = fallback.letterIndex;
      accidental = fallback.accidental;
    }

    // Calculate accurate visual octave for the spelled letter (e.g. Cb5 vs B4, B#3 vs C4)
    const midiNatural = midi - accidental;
    const visualOctave = Math.floor(midiNatural / 12) - 1;
    const staffStep = (visualOctave - 4) * 7 + letterIndex;

    const accSymbol = accidental === 1 ? '♯' : accidental === -1 ? '♭' : '';
    const cipher = `${LETTER_NAMES_CIPHER[letterIndex]}${accSymbol}`;
    const solfege = `${LETTER_NAMES_SOLFEGE[letterIndex]}${accSymbol}`;

    notes.push({
      midi,
      pitchClass: pc,
      letterIndex,
      accidental,
      octave: visualOctave,
      cipher,
      solfege,
      cipherWithOctave: `${cipher}${visualOctave}`,
      solfegeWithOctave: `${solfege}${visualOctave}`,
      staffStep,
      degreeLabel: scale.degreeLabels[scaleIdx],
      scaleIndex: scaleIdx,
      isTonic: scaleIdx === 0,
      isBlueNote: scale.blueNoteIndices.includes(scaleIdx),
    });
  }

  return notes;
}

/**
 * Generates the melodic pattern sequence for the chosen variation.
 */
export function generateMelodicPattern(
  tonicPitchClass: number,
  scale: PentatonicDefinition,
  variationId: string,
  octaves: 1 | 2,
  registerPreference: 'low' | 'mid',
  instrument: InstrumentConfig
): PatternStep[] {
  const pool = buildScaleNotes(tonicPitchClass, scale, octaves, registerPreference);
  const variation =
    PATTERN_VARIATIONS.find((v) => v.id === variationId) ?? PATTERN_VARIATIONS[0];
  const n = pool.length;
  if (n === 0) return [];

  const indexedSequence: { idx: number; group: number; pos: number }[] = [];

  const pushGroup = (indices: number[], groupIndex: number) => {
    indices.forEach((idx, pos) => {
      if (idx >= 0 && idx < n) {
        indexedSequence.push({ idx, group: groupIndex, pos });
      }
    });
  };

  let g = 0;

  switch (variation.id) {
    case 'crescente-linear': {
      for (let i = 0; i < n; i++) {
        indexedSequence.push({
          idx: i,
          group: Math.floor(i / scale.intervals.length),
          pos: i % scale.intervals.length,
        });
      }
      break;
    }

    case 'crescente-grupos-3': {
      for (let i = 0; i <= n - 3; i++) {
        pushGroup([i, i + 1, i + 2], g++);
      }
      break;
    }

    case 'crescente-grupos-4': {
      for (let i = 0; i <= n - 4; i++) {
        pushGroup([i, i + 1, i + 2, i + 3], g++);
      }
      break;
    }

    case 'saltando-tercas': {
      for (let i = 0; i <= n - 3; i++) {
        pushGroup([i, i + 2], g++);
      }
      break;
    }

    case 'saltando-quartas': {
      for (let i = 0; i <= n - 4; i++) {
        pushGroup([i, i + 3], g++);
      }
      break;
    }

    case 'saltando-zigue-zague': {
      for (let i = 0; i <= n - 4; i++) {
        pushGroup([i, i + 2, i + 1, i + 3], g++);
      }
      break;
    }

    case 'ida-volta-arco': {
      const upIndices = Array.from({ length: n }, (_, i) => i);
      const downIndices = Array.from({ length: Math.max(0, n - 1) }, (_, i) => n - 2 - i);
      const full = [...upIndices, ...downIndices];
      full.forEach((idx, i) => {
        indexedSequence.push({
          idx,
          group: Math.floor(i / scale.intervals.length),
          pos: i % scale.intervals.length,
        });
      });
      break;
    }

    case 'ida-volta-onda-4': {
      for (let i = 0; i <= n - 4; i += 2) {
        pushGroup([i, i + 1, i + 2, i + 3], g++);
        const peak = Math.min(n - 1, i + 4);
        if (peak >= 3) {
          pushGroup([peak, peak - 1, peak - 2, peak - 3], g++);
        }
      }
      break;
    }

    case 'ida-volta-pendulo': {
      for (let i = 0; i <= n - 3; i++) {
        pushGroup([i, i + 1, i + 2, i + 1], g++);
      }
      break;
    }

    case 'repeticao-dupla': {
      for (let i = 0; i < n; i++) {
        pushGroup([i, i], g++);
      }
      break;
    }

    case 'repeticao-pedal': {
      const maxTarget = Math.min(n - 1, scale.intervals.length + (octaves === 2 ? 3 : 0));
      for (let i = 1; i <= maxTarget; i += 2) {
        if (i + 1 <= maxTarget) {
          pushGroup([0, i, 0, i + 1], g++);
        } else {
          pushGroup([0, i, 0, Math.max(1, i - 1)], g++);
        }
      }
      break;
    }

    case 'repeticao-motivo-2x': {
      const limit = Math.min(n - 3, octaves === 2 ? 5 : 3);
      for (let i = 0; i <= Math.max(0, limit); i++) {
        pushGroup([i, i + 1, i + 2], g++);
        pushGroup([i, i + 1, i + 2], g++);
      }
      break;
    }

    default: {
      for (let i = 0; i < n; i++) {
        indexedSequence.push({ idx: i, group: 0, pos: i });
      }
    }
  }

  const keyInfo = getKeyLabelForPitchClass(tonicPitchClass, false);

  return indexedSequence.map((item, stepIndex) => {
    const note = pool[item.idx];
    const prevNote = stepIndex > 0 ? pool[indexedSequence[stepIndex - 1].idx] : null;
    const prevPoolIdx = stepIndex > 0 ? indexedSequence[stepIndex - 1].idx : item.idx;

    let direction: PatternStep['direction'] = 'start';
    if (prevNote) {
      if (note.midi > prevNote.midi) direction = 'up';
      else if (note.midi < prevNote.midi) direction = 'down';
      else direction = 'same';
    }

    const soundingMidi = note.midi - instrument.soundingDrop;
    const soundPc = ((soundingMidi % 12) + 12) % 12;
    const soundOctave = Math.floor(soundingMidi / 12) - 1;
    const soundingCipher = `${keyInfo.preferFlats ? FLAT_CIPHER[soundPc] : SHARP_CIPHER[soundPc]}${soundOctave}`;
    const soundingSolfege = `${keyInfo.preferFlats ? FLAT_SOLFEGE[soundPc] : SHARP_SOLFEGE[soundPc]}${soundOctave}`;

    return {
      stepIndex,
      note,
      soundingMidi,
      soundingCipher,
      soundingSolfege,
      groupIndex: item.group,
      positionInGroup: item.pos,
      direction,
      isLeap: stepIndex > 0 && Math.abs(item.idx - prevPoolIdx) >= 2,
    };
  });
}

/**
 * Returns the 3 diatonic major/minor pentatonic pairs that live inside a major key center
 * (I / vi, IV / ii, V / iii) — a staple concept for jazz & contemporary saxophonists.
 */
export function getHarmonicFieldPentatonics(transposedTonicPc: number) {
  const majorScale = PENTATONIC_SCALES[0];
  const minorScale = PENTATONIC_SCALES[1];

  const entries = [
    { degree: 'I Maior / vi Menor', majorShift: 0, minorShift: 9, functionText: 'Tônica e Relativa Menor (som central do tom)' },
    { degree: 'IV Maior / ii Menor', majorShift: 5, minorShift: 2, functionText: 'Subdominante (excelente sobre acordes Maj7 e m7)' },
    { degree: 'V Maior / iii Menor', majorShift: 7, minorShift: 4, functionText: 'Dominante (destaca 9ª, 13ª e 7ª maior)' },
  ];

  return entries.map((e) => {
    const majPc = (transposedTonicPc + e.majorShift) % 12;
    const minPc = (transposedTonicPc + e.minorShift) % 12;
    const majLabel = getKeyLabelForPitchClass(majPc, false);
    const minLabel = getKeyLabelForPitchClass(minPc, true);
    const notes = buildScaleNotes(majPc, majorScale, 1, 'low').slice(0, 5);
    return {
      ...e,
      majPc,
      minPc,
      majLabel,
      minLabel,
      notes,
      majorScaleId: majorScale.id,
      minorScaleId: minorScale.id,
    };
  });
}

export type ChordQuality = 'major' | 'minor' | 'diminished';

export interface DiatonicChord {
  degreeIndex: number; // 0..6
  roman: string;
  quality: ChordQuality;
  qualityLabel: string;
  roleLabel: string;
  isPrimary: boolean;
  rootPitchClass: number;
  rootCipher: string;
  rootSolfege: string;
  altRootCipher?: string;
  altRootSolfege?: string;
  preferFlats: boolean;
  notes: SpelledNote[];
  soundingMidis: number[];
}

const MAJOR_CHORD_DEGREES: {
  degreeIndex: number;
  semitones: number;
  roman: string;
  quality: ChordQuality;
  roleLabel: string;
  isPrimary: boolean;
}[] = [
  { degreeIndex: 0, semitones: 0, roman: 'I', quality: 'major', roleLabel: 'Tônica', isPrimary: true },
  { degreeIndex: 1, semitones: 2, roman: 'ii', quality: 'minor', roleLabel: 'Supertônica', isPrimary: false },
  { degreeIndex: 2, semitones: 4, roman: 'iii', quality: 'minor', roleLabel: 'Mediante', isPrimary: false },
  { degreeIndex: 3, semitones: 5, roman: 'IV', quality: 'major', roleLabel: 'Subdominante', isPrimary: true },
  { degreeIndex: 4, semitones: 7, roman: 'V', quality: 'major', roleLabel: 'Dominante', isPrimary: true },
  { degreeIndex: 5, semitones: 9, roman: 'vi', quality: 'minor', roleLabel: 'Relativa menor', isPrimary: true },
  { degreeIndex: 6, semitones: 11, roman: 'vii°', quality: 'diminished', roleLabel: 'Sensível', isPrimary: false },
];

const MINOR_CHORD_DEGREES: {
  degreeIndex: number;
  semitones: number;
  roman: string;
  quality: ChordQuality;
  roleLabel: string;
  isPrimary: boolean;
}[] = [
  { degreeIndex: 0, semitones: 0, roman: 'i', quality: 'minor', roleLabel: 'Tônica', isPrimary: true },
  { degreeIndex: 1, semitones: 2, roman: 'ii°', quality: 'diminished', roleLabel: 'Supertônica', isPrimary: false },
  { degreeIndex: 2, semitones: 3, roman: '♭III', quality: 'major', roleLabel: 'Relativa maior', isPrimary: true },
  { degreeIndex: 3, semitones: 5, roman: 'iv', quality: 'minor', roleLabel: 'Subdominante', isPrimary: true },
  { degreeIndex: 4, semitones: 7, roman: 'v', quality: 'minor', roleLabel: 'Dominante', isPrimary: true },
  { degreeIndex: 5, semitones: 8, roman: '♭VI', quality: 'major', roleLabel: 'Submediante', isPrimary: false },
  { degreeIndex: 6, semitones: 10, roman: '♭VII', quality: 'major', roleLabel: 'Subtônica', isPrimary: false },
];

const PRIMARY_MAJOR_ORDER = [0, 3, 4, 5]; // I, IV, V, vi (ex.: Sol, Dó, Ré, Mi menor)
const PRIMARY_MINOR_ORDER = [0, 3, 4, 2]; // i, iv, v, ♭III (ex.: Mi menor, Lá menor, Si menor, Sol)

function buildTriadSpelledNotes(
  rootPitchClass: number,
  quality: ChordQuality,
  preferFlats: boolean
): SpelledNote[] {
  const intervals =
    quality === 'major' ? [0, 4, 7] : quality === 'minor' ? [0, 3, 7] : [0, 3, 6];
  const degreeLabels =
    quality === 'major'
      ? ['1', '3', '5']
      : quality === 'minor'
      ? ['1', '♭3', '5']
      : ['1', '♭3', '♭5'];
  const letterOffsets = [0, 2, 4];

  const rootSpell = getCleanTonicSpelling(rootPitchClass, quality !== 'major');
  // Choose a comfortable treble-clef octave for saxophone reading (C4..F5)
  const rootMidi = rootPitchClass >= 10 ? 48 + rootPitchClass : 60 + rootPitchClass;

  return intervals.map((semi, idx) => {
    const midi = rootMidi + semi;
    const pc = ((midi % 12) + 12) % 12;
    const rawLetterIndex = (rootSpell.letterIndex + letterOffsets[idx]) % 7;
    const naturalPc = NATURAL_PITCH_CLASSES[rawLetterIndex];
    let diff = pc - naturalPc;
    if (diff > 6) diff -= 12;
    if (diff < -6) diff += 12;

    let letterIndex = rawLetterIndex;
    let accidental: -1 | 0 | 1;
    if (diff === -1 || diff === 0 || diff === 1) {
      accidental = diff;
    } else {
      const fb = getCleanTonicSpelling(pc, preferFlats);
      letterIndex = fb.letterIndex;
      accidental = fb.accidental;
    }

    const midiNatural = midi - accidental;
    const octave = Math.floor(midiNatural / 12) - 1;
    const staffStep = (octave - 4) * 7 + letterIndex;
    const accStr = accidental === 1 ? '♯' : accidental === -1 ? '♭' : '';
    const cipher = `${LETTER_NAMES_CIPHER[letterIndex]}${accStr}`;
    const solfege = `${LETTER_NAMES_SOLFEGE[letterIndex]}${accStr}`;

    return {
      midi,
      pitchClass: pc,
      letterIndex,
      accidental,
      octave,
      cipher,
      solfege,
      cipherWithOctave: `${cipher}${octave}`,
      solfegeWithOctave: `${solfege}${octave}`,
      staffStep,
      degreeLabel: degreeLabels[idx],
      scaleIndex: idx,
      isTonic: idx === 0,
      isBlueNote: false,
    };
  });
}

/**
 * Returns the diatonic chords for a key center (either the 4 primary chords
 * I, IV, V, vi / i, iv, v, ♭III, or the full 7-chord harmonic field).
 */
export function getDiatonicChords(
  tonicPitchClass: number,
  isMinor: boolean,
  soundingDrop: number,
  onlyPrimary = true
): DiatonicChord[] {
  const defs = isMinor ? MINOR_CHORD_DEGREES : MAJOR_CHORD_DEGREES;
  const tonicInfo = getKeyLabelForPitchClass(tonicPitchClass, isMinor);

  const orderedDefs = onlyPrimary
    ? (isMinor ? PRIMARY_MINOR_ORDER : PRIMARY_MAJOR_ORDER).map((idx) => defs[idx])
    : defs;

  return orderedDefs.map((def) => {
    const rootPc = (tonicPitchClass + def.semitones) % 12;
    const rootInfo = getKeyLabelForPitchClass(rootPc, def.quality !== 'major');
    const useFlats = tonicInfo.preferFlats || rootInfo.preferFlats;
    const notes = buildTriadSpelledNotes(rootPc, def.quality, useFlats);
    const qualityLabel =
      def.quality === 'major'
        ? 'Maior'
        : def.quality === 'minor'
        ? 'Menor'
        : 'Diminuto';

    // Keep sounding chord voicing warmly centered around C4 (MIDI 60) for balanced speakers
    const soundingRootBase =
      rootPc >= 9 ? 48 + rootPc : 60 + rootPc;
    const chordIntervals =
      def.quality === 'major' ? [0, 4, 7] : def.quality === 'minor' ? [0, 3, 7] : [0, 3, 6];
    const soundingMidis =
      soundingDrop === 0
        ? chordIntervals.map((semi) => soundingRootBase + semi)
        : notes.map((n) => n.midi - soundingDrop);

    // Ensure chord playback stays in an audible warm range (not sub-bass rumble)
    const normalizedSoundingMidis = soundingMidis.map((m) => {
      let val = m;
      while (val < 48) val += 12;
      while (val > 79) val -= 12;
      return val;
    });

    return {
      degreeIndex: def.degreeIndex,
      roman: def.roman,
      quality: def.quality,
      qualityLabel,
      roleLabel: def.roleLabel,
      isPrimary: def.isPrimary,
      rootPitchClass: rootPc,
      rootCipher: rootInfo.cipher,
      rootSolfege: rootInfo.solfege,
      altRootCipher: rootInfo.altCipher,
      altRootSolfege: rootInfo.altSolfege,
      preferFlats: useFlats,
      notes,
      soundingMidis: normalizedSoundingMidis,
    };
  });
}

export function formatChordDisplay(
  chord: Pick<
    DiatonicChord,
    'rootCipher' | 'rootSolfege' | 'altRootCipher' | 'altRootSolfege' | 'quality'
  >,
  notation: NotationStyle
): { main: string; secondary: string | null; full: string } {
  const cipherSuffix =
    chord.quality === 'minor' ? 'm' : chord.quality === 'diminished' ? '°' : '';
  const solfegeSuffix =
    chord.quality === 'minor' ? ' menor' : chord.quality === 'diminished' ? ' dim' : '';

  const solfegeBase = chord.altRootSolfege
    ? `${chord.rootSolfege}/${chord.altRootSolfege}`
    : chord.rootSolfege;
  const cipherBase = chord.altRootCipher
    ? `${chord.rootCipher}/${chord.altRootCipher}`
    : chord.rootCipher;

  const solfegeFull = `${solfegeBase}${solfegeSuffix}`;
  const cipherFull = `${cipherBase}${cipherSuffix}`;

  if (notation === 'cipher') {
    return { main: cipherFull, secondary: null, full: cipherFull };
  }
  if (notation === 'solfege') {
    return { main: solfegeFull, secondary: null, full: solfegeFull };
  }
  return {
    main: solfegeFull,
    secondary: cipherFull,
    full: `${solfegeFull} (${cipherFull})`,
  };
}

/**
 * Converts a list of diatonic chords into arpeggiated PatternSteps so they can
 * be displayed cleanly on the treble staff with bar separators per chord.
 */
export function buildChordArpeggioSteps(chords: DiatonicChord[]): PatternStep[] {
  const steps: PatternStep[] = [];
  chords.forEach((chord, chordIdx) => {
    chord.notes.forEach((note, posIdx) => {
      const soundingMidi = chord.soundingMidis[posIdx] ?? note.midi;
      const soundPc = ((soundingMidi % 12) + 12) % 12;
      const soundOctave = Math.floor(soundingMidi / 12) - 1;
      const soundingCipher = `${chord.preferFlats ? FLAT_CIPHER[soundPc] : SHARP_CIPHER[soundPc]}${soundOctave}`;
      const soundingSolfege = `${chord.preferFlats ? FLAT_SOLFEGE[soundPc] : SHARP_SOLFEGE[soundPc]}${soundOctave}`;
      const prev = steps.length > 0 ? steps[steps.length - 1] : null;
      let direction: PatternStep['direction'] = 'start';
      if (prev) {
        if (note.midi > prev.note.midi) direction = 'up';
        else if (note.midi < prev.note.midi) direction = 'down';
        else direction = 'same';
      }

      steps.push({
        stepIndex: steps.length,
        note,
        soundingMidi,
        soundingCipher,
        soundingSolfege,
        groupIndex: chordIdx,
        positionInGroup: posIdx,
        direction,
        isLeap: prev ? Math.abs(note.midi - prev.note.midi) >= 3 : false,
      });
    });
  });
  return steps;
}

/**
 * Standard Saxophone Fingerings for Written Notes Bb3 (MIDI 58) through F6 (MIDI 89).
 */
export function getSaxFingering(writtenMidi: number): SaxFingering {
  const table: Record<number, Omit<SaxFingering, 'midi'>> = {
    // Low register (Bb3 - C#5)
    58: { register: 'Registro Grave', octaveKey: false, lh: [true, true, true], rh: [true, true, true], lowBb: true, lowC: true, tip: 'Mão esq. 1-2-3 + Mão dir. 1-2-3 + C grave + Si♭ grave (mindinho esq.)' },
    59: { register: 'Registro Grave', octaveKey: false, lh: [true, true, true], rh: [true, true, true], lowB: true, lowC: true, tip: 'Todas as 6 chaves principais + Dó grave + Si grave' },
    60: { register: 'Registro Grave', octaveKey: false, lh: [true, true, true], rh: [true, true, true], lowC: true, tip: 'Todas as 6 chaves principais + chave Dó grave (mindinho dir.)' },
    61: { register: 'Registro Grave', octaveKey: false, lh: [true, true, true], rh: [true, true, true], lowC: true, lowCSharp: true, tip: 'Posição de Dó grave + chave Dó♯ (mindinho esq.)' },
    62: { register: 'Registro Grave', octaveKey: false, lh: [true, true, true], rh: [true, true, true], tip: 'Mão esquerda 1-2-3 + Mão direita 1-2-3 (sem chave de oitava)' },
    63: { register: 'Registro Grave', octaveKey: false, lh: [true, true, true], rh: [true, true, true], lowEb: true, tip: 'Posição de Ré + chave Mi♭ (mindinho direito superior)' },
    64: { register: 'Registro Grave', octaveKey: false, lh: [true, true, true], rh: [true, true, false], tip: 'Mão esquerda 1-2-3 + Mão direita 1-2' },
    65: { register: 'Registro Grave', octaveKey: false, lh: [true, true, true], rh: [true, false, false], tip: 'Mão esquerda 1-2-3 + Mão direita 1' },
    66: { register: 'Registro Médio', octaveKey: false, lh: [true, true, true], rh: [false, true, false], tip: 'Mão esquerda 1-2-3 + dedo médio da mão direita (2)' },
    67: { register: 'Registro Médio', octaveKey: false, lh: [true, true, true], rh: [false, false, false], tip: 'Mão esquerda 1-2-3 fechadas, mão direita livre' },
    68: { register: 'Registro Médio', octaveKey: false, lh: [true, true, true], rh: [false, false, false], gSharp: true, tip: 'Posição de Sol + chave Sol♯ (mindinho esquerdo)' },
    69: { register: 'Registro Médio', octaveKey: false, lh: [true, true, false], rh: [false, false, false], tip: 'Mão esquerda 1-2' },
    70: { register: 'Registro Médio', octaveKey: false, lh: [true, false, false], rh: [false, false, false], bis: true, sideBb: true, tip: 'Dedo 1 + Bis (ou Lá + chave lateral Ta com indicador dir.)' },
    71: { register: 'Registro Médio', octaveKey: false, lh: [true, false, false], rh: [false, false, false], tip: 'Apenas dedo 1 da mão esquerda' },
    72: { register: 'Registro Médio', octaveKey: false, lh: [false, true, false], rh: [false, false, false], tip: 'Apenas dedo médio (2) da mão esquerda' },
    73: { register: 'Registro Médio (Quebra)', octaveKey: false, lh: [false, false, false], rh: [false, false, false], tip: 'Tubo aberto (nenhuma chave fechada) — atenção à afinação!' },

    // Upper / Octave register (D5 - F6)
    74: { register: 'Registro Médio-Agudo', octaveKey: true, lh: [true, true, true], rh: [true, true, true], tip: 'Chave de Oitava + Mão esq. 1-2-3 + Mão dir. 1-2-3' },
    75: { register: 'Registro Médio-Agudo', octaveKey: true, lh: [true, true, true], rh: [true, true, true], lowEb: true, tip: 'Chave de Oitava + Ré + chave Mi♭ (mindinho dir.)' },
    76: { register: 'Registro Médio-Agudo', octaveKey: true, lh: [true, true, true], rh: [true, true, false], tip: 'Chave de Oitava + Mão esq. 1-2-3 + Mão dir. 1-2' },
    77: { register: 'Registro Médio-Agudo', octaveKey: true, lh: [true, true, true], rh: [true, false, false], tip: 'Chave de Oitava + Mão esq. 1-2-3 + Mão dir. 1' },
    78: { register: 'Registro Médio-Agudo', octaveKey: true, lh: [true, true, true], rh: [false, true, false], tip: 'Chave de Oitava + Mão esq. 1-2-3 + dedo médio dir. (2)' },
    79: { register: 'Registro Agudo', octaveKey: true, lh: [true, true, true], rh: [false, false, false], tip: 'Chave de Oitava + Mão esquerda 1-2-3' },
    80: { register: 'Registro Agudo', octaveKey: true, lh: [true, true, true], rh: [false, false, false], gSharp: true, tip: 'Chave de Oitava + Sol + chave Sol♯ (mindinho esq.)' },
    81: { register: 'Registro Agudo', octaveKey: true, lh: [true, true, false], rh: [false, false, false], tip: 'Chave de Oitava + Mão esquerda 1-2' },
    82: { register: 'Registro Agudo', octaveKey: true, lh: [true, false, false], rh: [false, false, false], bis: true, sideBb: true, tip: 'Chave de Oitava + Dedo 1 + Bis (ou Lá + chave lateral Ta)' },
    83: { register: 'Registro Agudo', octaveKey: true, lh: [true, false, false], rh: [false, false, false], tip: 'Chave de Oitava + dedo 1 da mão esquerda' },
    84: { register: 'Registro Agudo', octaveKey: true, lh: [false, true, false], rh: [false, false, false], tip: 'Chave de Oitava + dedo médio (2) da mão esquerda' },
    85: { register: 'Registro Agudo', octaveKey: true, lh: [false, false, false], rh: [false, false, false], tip: 'Apenas Chave de Oitava pressionada' },
    86: { register: 'Chaves de Palma (Agudo)', octaveKey: true, lh: [false, false, false], rh: [false, false, false], palmD: true, tip: 'Chave de Oitava + Chave de Palma Ré (C1)' },
    87: { register: 'Chaves de Palma (Agudo)', octaveKey: true, lh: [false, false, false], rh: [false, false, false], palmD: true, palmEb: true, tip: 'Chave de Oitava + Palma Ré (C1) + Palma Mi♭ (C2)' },
    88: { register: 'Chaves de Palma (Agudo)', octaveKey: true, lh: [false, false, false], rh: [false, false, false], palmD: true, palmEb: true, sideC: true, tip: 'Oitava + Palma C1 + C2 + chave lateral Tc (indicador dir.)' },
    89: { register: 'Chaves de Palma (Agudo)', octaveKey: true, lh: [false, false, false], rh: [false, false, false], palmD: true, palmEb: true, palmF: true, sideC: true, tip: 'Oitava + Palma C1 + C2 + C4 (Fá) + chave lateral Tc' },
  };

  if (table[writtenMidi]) {
    return { midi: writtenMidi, ...table[writtenMidi] };
  }

  return {
    midi: writtenMidi,
    register: writtenMidi > 89 ? 'Registro Altíssimo' : 'Abaixo do Si♭ grave',
    octaveKey: writtenMidi >= 74,
    lh: [false, false, false],
    rh: [false, false, false],
    tip:
      writtenMidi > 89
        ? 'Nota no registro altíssimo — use dedilhado de harmônicos conforme seu sax e boquilha.'
        : 'Abaixo da extensão padrão (Si♭3). Suba o registro para tocar com conforto.',
  };
}
