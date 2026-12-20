import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const INSTRUMENT_INFO: Record<
  string,
  { name: string; tuning: string; writtenOffset: number; rangeDesc: string }
> = {
  'tenor-bb': {
    name: 'Sax Tenor (Si♭)',
    tuning: 'Bb (transpõe +2 semitons acima do tom da banda)',
    writtenOffset: 2,
    rangeDesc: 'MIDI escrito 58 (Bb3) a 86 (D6)',
  },
  'soprano-bb': {
    name: 'Sax Soprano (Si♭)',
    tuning: 'Bb (transpõe +2 semitons acima do tom da banda)',
    writtenOffset: 2,
    rangeDesc: 'MIDI escrito 60 (C4) a 86 (D6)',
  },
  'alto-eb': {
    name: 'Sax Alto (Mi♭)',
    tuning: 'Eb (transpõe +9 semitons / -3 semitons em relação ao tom da banda)',
    writtenOffset: 9,
    rangeDesc: 'MIDI escrito 58 (Bb3) a 86 (D6)',
  },
  'baritone-eb': {
    name: 'Sax Barítono (Mi♭)',
    tuning: 'Eb (transpõe +9 semitons / -3 semitons em relação ao tom da banda)',
    writtenOffset: 9,
    rangeDesc: 'MIDI escrito 58 (Bb3) a 82 (Bb5)',
  },
  'concert-c': {
    name: 'Som Real (Dó / C)',
    tuning: 'C (sem transposição, +0 semitons)',
    writtenOffset: 0,
    rangeDesc: 'MIDI escrito 60 (C4) a 86 (D6)',
  },
};

const PITCH_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

const CREATIVE_SPARKS = [
  'Explore contraste extremo: comece com uma nota longa cantada com scoop (bend) no registro médio e dispare uma corrida rápida de semicolcheias (0.25) rumo ao agudo no compasso 5.',
  'Use síncopes marcantes com colcheia pontuada + semicolcheia (0.75 + 0.25), tercinas expressivas (0.33 × 3) nos conectores de acorde e finalize um motivo com fall (queda).',
  'Construa uma narrativa em arco dramático: pergunta rítmica sincopada nos compassos 1–2, resposta lírica com mínimas (2) e semínimas pontuadas (1.5) nos compassos 3–4, clímax virtuoso com saltos amplos e semicolcheias nos compassos 5–6, e pouso suave com respiração nos compassos 7–8.',
  'Misture linguagem de soul/jazz moderno: use aproximações cromáticas rápidas em semicolcheias (0.25), tercinas de colcheia (0.33 × 3) sobre a dominante, blue notes expressivas e notas longas acentuadas fora do tempo forte.',
];

const improviseResponseSchema = {
  type: Type.OBJECT,
  properties: {
    songTitle: {
      type: Type.STRING,
      description: 'Nome completo da música e artista/compositor reconhecido.',
    },
    originalConcertKey: {
      type: Type.STRING,
      description: 'Tom de concerto (som real) usado para o solo, ex.: "F Maior", "Am", "C Maior".',
    },
    concertPitchClass: {
      type: Type.INTEGER,
      description:
        'Classe de altura de 0 a 11 do tom da banda (0=C, 1=Db/C#, 2=D, 3=Eb, 4=E, 5=F, 6=F#/Gb, 7=G, 8=Ab, 9=A, 10=Bb, 11=B).',
    },
    mode: {
      type: Type.STRING,
      description: 'Modo principal da música: "major" ou "minor".',
    },
    style: {
      type: Type.STRING,
      description:
        'Estilo musical em português (ex.: Bossa Nova, Jazz Swing, Pop Balada, Louvor, MPB, Soul/Funk).',
    },
    bpm: {
      type: Type.INTEGER,
      description: 'Andamento típico em BPM entre 60 e 160.',
    },
    swing: {
      type: Type.BOOLEAN,
      description:
        'True se a música pede colcheias em swing jazz/shuffle, false se for ritmo reto.',
    },
    recommendedScaleId: {
      type: Type.STRING,
      description:
        'Um destes valores exatos: major, minor, blues-minor, blues-major, dominant, minor-6, suspended.',
    },
    arrangementNotes: {
      type: Type.STRING,
      description:
        'Dica prática de 1 a 2 frases em português explicando o conceito rítmico, os bends/falls e o clímax deste solo no saxofone.',
    },
    bars: {
      type: Type.ARRAY,
      description:
        'Exatamente 8 compassos em 4/4 de um solo de improviso ousado e expressivo, escrito já transposto para o saxofone, com variedade rica de figuras rítmicas (semicolcheias, tercinas, colcheias pontuadas, síncopes, mínimas e pausas).',
      items: {
        type: Type.OBJECT,
        properties: {
          barNumber: { type: Type.INTEGER },
          concertChord: {
            type: Type.STRING,
            description: 'Cifra do acorde da banda neste compasso (som real), ex.: "Fmaj7", "G7".',
          },
          saxChord: {
            type: Type.STRING,
            description: 'Cifra do acorde já transposta para a afinação do saxofone.',
          },
          phraseLabel: {
            type: Type.STRING,
            description:
              'Indicação curta de fraseado (ex.: "Entrada com bend", "Corrida 16th", "Clímax agudo", "Resolução") ou string vazia.',
          },
          events: {
            type: Type.ARRAY,
            description:
              'Notas e pausas do compasso cuja soma exata de beats seja 4.0. Combine figuras ricas: 0.25 (semicolcheia), 0.333 (tercina — sempre em grupo de 3 somando 1.0 tempo!), 0.5 (colcheia), 0.75 (colcheia pontuada), 1 (semínima), 1.5 (semínima pontuada), 2 (mínima), 3 (mínima pontuada), 4 (semibreve).',
            items: {
              type: Type.OBJECT,
              properties: {
                isRest: {
                  type: Type.BOOLEAN,
                  description: 'True se for pausa de respiração, false se for nota tocada.',
                },
                writtenMidi: {
                  type: Type.INTEGER,
                  description:
                    'MIDI da nota ESCRITA PARA O SAXOFONE (entre 58 e 86, onde 60=C4, 72=C5, 84=C6). Use 0 quando isRest=true.',
                },
                beats: {
                  type: Type.NUMBER,
                  description:
                    'Duração em tempos: 0.25, 0.333 (em grupos de 3 = 1 tempo), 0.5, 0.75, 1, 1.5, 2, 3 ou 4. A soma do compasso deve ser exatamente 4.0.',
                },
                articulation: {
                  type: Type.STRING,
                  description:
                    'Um destes valores: "normal", "accent", "staccato", "slur", "bend" (scoop ascendente expressivo de sax) ou "fall" (queda descendente no fim da nota).',
                },
              },
              required: ['isRest', 'writtenMidi', 'beats', 'articulation'],
            },
          },
        },
        required: ['barNumber', 'concertChord', 'saxChord', 'phraseLabel', 'events'],
      },
    },
  },
  required: [
    'songTitle',
    'originalConcertKey',
    'concertPitchClass',
    'mode',
    'style',
    'bpm',
    'swing',
    'recommendedScaleId',
    'arrangementNotes',
    'bars',
  ],
};

type ArticulationType = 'normal' | 'accent' | 'staccato' | 'slur' | 'bend' | 'fall';

interface CleanEvent {
  isRest: boolean;
  writtenMidi: number;
  beats: number;
  articulation: ArticulationType;
}

const VALID_BEATS = [0.25, 0.333, 0.5, 0.75, 1, 1.5, 2, 3, 4];

function snapBeat(rawBeat: number): number {
  if (rawBeat >= 0.3 && rawBeat <= 0.37) return 0.333;
  return VALID_BEATS.reduce((prev, curr) =>
    Math.abs(curr - rawBeat) < Math.abs(prev - rawBeat) ? curr : prev
  );
}

function sanitizeImprovPayload(raw: Record<string, unknown>) {
  const validScales = new Set([
    'major',
    'minor',
    'blues-minor',
    'blues-major',
    'dominant',
    'minor-6',
    'suspended',
    'hirajoshi',
  ]);

  const concertPitchClass =
    typeof raw.concertPitchClass === 'number'
      ? ((Math.round(raw.concertPitchClass) % 12) + 12) % 12
      : 0;
  const mode = raw.mode === 'minor' ? 'minor' : 'major';
  const bpm =
    typeof raw.bpm === 'number' ? Math.max(56, Math.min(172, Math.round(raw.bpm))) : 96;
  const recommendedScaleId =
    typeof raw.recommendedScaleId === 'string' && validScales.has(raw.recommendedScaleId)
      ? raw.recommendedScaleId
      : mode === 'minor'
      ? 'minor'
      : 'major';

  const rawBars = Array.isArray(raw.bars) ? raw.bars.slice(0, 8) : [];
  const bars = rawBars.map((barObj, idx) => {
    const b = (barObj ?? {}) as Record<string, unknown>;
    const rawEvents = Array.isArray(b.events) ? b.events : [];
    const cleanedEvents: CleanEvent[] = [];

    let beatSum = 0;
    let i = 0;
    while (i < rawEvents.length && beatSum < 3.98) {
      const ev = (rawEvents[i] ?? {}) as Record<string, unknown>;
      const rawBeat = typeof ev.beats === 'number' ? ev.beats : 1;
      const snapped = snapBeat(rawBeat);

      // Handle triplet group (3 notes of 1/3 beat = 1.0 exact beat) cleanly
      if (snapped === 0.333 && i + 2 < rawEvents.length && beatSum <= 3.02) {
        const group = [rawEvents[i], rawEvents[i + 1], rawEvents[i + 2]];
        const allTripletLike = group.every((g) => {
          const gb = typeof (g as Record<string, unknown>)?.beats === 'number'
            ? ((g as Record<string, unknown>).beats as number)
            : 0;
          return gb >= 0.28 && gb <= 0.38;
        });

        if (allTripletLike) {
          group.forEach((gObj) => {
            const g = (gObj ?? {}) as Record<string, unknown>;
            const isRest = Boolean(g.isRest);
            let midi = typeof g.writtenMidi === 'number' ? Math.round(g.writtenMidi) : 72;
            if (!isRest) {
              while (midi < 58) midi += 12;
              while (midi > 88) midi -= 12;
            } else {
              midi = 0;
            }
            cleanedEvents.push({
              isRest,
              writtenMidi: midi,
              beats: 1 / 3,
              articulation: parseArticulation(g.articulation),
            });
          });
          beatSum += 1;
          i += 3;
          continue;
        }
      }

      const remaining = Math.max(0, Math.round((4 - beatSum) * 4) / 4);
      let beats = snapped === 0.333 ? 0.5 : snapped;
      if (beats > remaining + 0.01) {
        if (remaining >= 3) beats = 3;
        else if (remaining >= 2) beats = 2;
        else if (remaining >= 1.5) beats = 1.5;
        else if (remaining >= 1) beats = 1;
        else if (remaining >= 0.75) beats = 0.75;
        else if (remaining >= 0.5) beats = 0.5;
        else beats = 0.25;
      }

      if (beats <= 0) {
        i += 1;
        continue;
      }

      const isRest = Boolean(ev.isRest);
      let writtenMidi = typeof ev.writtenMidi === 'number' ? Math.round(ev.writtenMidi) : 72;
      if (!isRest) {
        while (writtenMidi < 58) writtenMidi += 12;
        while (writtenMidi > 88) writtenMidi -= 12;
      } else {
        writtenMidi = 0;
      }

      cleanedEvents.push({
        isRest,
        writtenMidi,
        beats,
        articulation: parseArticulation(ev.articulation),
      });
      beatSum += beats;
      i += 1;
    }

    // Pad gracefully if bar is slightly under 4 beats
    let rem = Math.round((4 - beatSum) * 4) / 4;
    while (rem >= 0.25) {
      const pad =
        rem >= 2 ? 2 : rem >= 1.5 ? 1.5 : rem >= 1 ? 1 : rem >= 0.75 ? 0.75 : rem >= 0.5 ? 0.5 : 0.25;
      cleanedEvents.push({
        isRest: true,
        writtenMidi: 0,
        beats: pad,
        articulation: 'normal',
      });
      rem = Math.round((rem - pad) * 4) / 4;
    }

    return {
      barNumber: idx + 1,
      concertChord: typeof b.concertChord === 'string' && b.concertChord ? b.concertChord : 'C',
      saxChord: typeof b.saxChord === 'string' && b.saxChord ? b.saxChord : 'D',
      phraseLabel: typeof b.phraseLabel === 'string' ? b.phraseLabel : '',
      events: cleanedEvents,
    };
  });

  return {
    songTitle:
      typeof raw.songTitle === 'string' && raw.songTitle ? raw.songTitle : 'Solo de Improviso',
    originalConcertKey:
      typeof raw.originalConcertKey === 'string' && raw.originalConcertKey
        ? raw.originalConcertKey
        : `${PITCH_NAMES[concertPitchClass]} ${mode === 'minor' ? 'Menor' : 'Maior'}`,
    concertPitchClass,
    mode,
    style: typeof raw.style === 'string' && raw.style ? raw.style : 'Contemporâneo',
    bpm,
    swing: Boolean(raw.swing),
    recommendedScaleId,
    arrangementNotes:
      typeof raw.arrangementNotes === 'string'
        ? raw.arrangementNotes
        : 'Valorize o contraste entre notas longas cantadas e passagens rápidas sincopadas.',
    bars,
  };
}

function parseArticulation(val: unknown): ArticulationType {
  if (
    val === 'accent' ||
    val === 'staccato' ||
    val === 'slur' ||
    val === 'bend' ||
    val === 'fall'
  ) {
    return val;
  }
  return 'normal';
}

async function createServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/improvise', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({
        error: 'Chave GEMINI_API_KEY não configurada no servidor.',
      });
    }

    const body = (req.body ?? {}) as {
      songName?: string;
      instrumentId?: string;
      useCustomBandKey?: boolean;
      concertPitchClass?: number;
      preferredMode?: 'major' | 'minor';
      difficulty?: 'melodico' | 'intermediario' | 'avancado';
    };

    const songName = typeof body.songName === 'string' ? body.songName.trim() : '';
    if (!songName || songName.length < 2) {
      return res.status(400).json({
        error: 'Digite o nome da música para gerar a partitura de improviso.',
      });
    }

    if (songName.length > 140) {
      return res.status(400).json({
        error: 'Nome da música muito longo. Use até 140 caracteres.',
      });
    }

    const instrumentKey =
      typeof body.instrumentId === 'string' && INSTRUMENT_INFO[body.instrumentId]
        ? body.instrumentId
        : 'tenor-bb';
    const inst = INSTRUMENT_INFO[instrumentKey];

    const difficultyMap = {
      melodico:
        'Nível MELÓDICO (Expressivo e Cantabile): abuse de notas longas (mínimas 2, mínimas pontuadas 3, semínimas pontuadas 1.5), ornamentos curtos com colcheia pontuada + semicolcheia (0.75 + 0.25), bends suaves e pausas de respiração expressivas. NÃO faça sequências monótonas de apenas semínimas e colcheias!',
      intermediario:
        'Nível INTERMEDIÁRIO (Groove e Ousadia): crie frases sincopadas de verdade misturando mínimas (2), semínimas pontuadas (1.5), pares de colcheia pontuada + semicolcheia (0.75 + 0.25), tercinas (0.333 × 3), pequenas corridas de 4 semicolcheias (0.25 × 4), bends, acentos fora do tempo forte e pelo menos um fall dramático.',
      avancado:
        'Nível AVANÇADO (Virtuoso / Jazz-Fusion): seja ousado! Alterne notas longas tensas (9ª, 11♯, 13ª) com double-time runs em semicolcheias (0.25), tercinas be-bop (0.333 × 3), aproximações cromáticas, saltos largos de 6ª/7ª/oitava rumo ao registro agudo (MIDI 80–86), síncopes quebradas (0.75 + 0.25 e 1.5), bends e falls.',
    };
    const difficulty =
      body.difficulty && difficultyMap[body.difficulty] ? body.difficulty : 'intermediario';

    const spark = CREATIVE_SPARKS[Math.floor(Math.random() * CREATIVE_SPARKS.length)];

    const customKeyNote =
      body.useCustomBandKey && typeof body.concertPitchClass === 'number'
        ? (() => {
            const pc = ((Math.round(body.concertPitchClass) % 12) + 12) % 12;
            const modeStr = body.preferredMode === 'minor' ? 'Menor' : 'Maior';
            const saxPc = (pc + inst.writtenOffset) % 12;
            return `A banda está tocando esta música transposta em ${PITCH_NAMES[pc]} ${modeStr} (concertPitchClass=${pc}, mode="${body.preferredMode ?? 'major'}"). Escreva TODO o solo e todas as cifras saxChord já transpostos para ${PITCH_NAMES[saxPc]} ${modeStr} no ${inst.name}.`;
          })()
        : `Identifique o tom original mais conhecido desta música (em som real / concert pitch) e transponha corretamente TODAS as notas writtenMidi e cifras saxChord em +${inst.writtenOffset} semitons para o ${inst.name}.`;

    const prompt = [
      `Você é um saxofonista solista de altíssimo nível (estilo Michael Brecker, Grover Washington Jr., David Sanborn e Leo Gandelman) compondo uma partitura de improviso ORIGINAL, CRIATIVA e OUSADA de 8 compassos (4/4) sobre a harmonia real da música "${songName}".`,
      `Instrumento do usuário: ${inst.name} — ${inst.tuning}.`,
      customKeyNote,
      difficultyMap[difficulty],
      `DIREÇÃO CRIATIVA DESTA VARIAÇÃO: ${spark}`,
      `REGRAS RÍTMICAS E MELÓDICAS OBRIGATÓRIAS (CRÍTICO):`,
      `1. PROIBIDO escrever um solo quadrado só de semínimas (1) e colcheias (0.5)! Use OBRIGATORIAMENTE contraste rítmico marcante ao longo dos 8 compassos, combinando pelo menos 5 figuras diferentes entre: semibreve (4), mínima pontuada (3), mínima (2), semínima pontuada (1.5), semínima (1), colcheia pontuada (0.75), colcheia (0.5), tercina de colcheia (0.333 — SEMPRE em 3 notas consecutivas somando 1.0 tempo) e semicolcheia (0.25).`,
      `2. Inclua pelo menos: (a) 2 notas longas cantadas (2 ou 3 tempos) com "bend" ou "fall"; (b) 1 ou 2 síncopes fortes usando 0.75 + 0.25 ou 1.5 + 0.5; (c) 1 passagem ágil usando semicolcheias (0.25) ou tercinas (0.333 × 3); (d) pausas musicais estratégicas para o fraseado respirar.`,
      `3. Crie arco melódico expressivo com saltos ousados (terças, sextas, oitavas), tensões harmônicas saborosas (9ª, 13ª, blue notes) e um ponto culminante no registro agudo (MIDI 79–86) entre os compassos 5 e 6.`,
      `4. Todas as notas em writtenMidi DEVEM estar já transpostas para o ${inst.name} dentro de ${inst.rangeDesc}.`,
      `5. A soma exata de beats em CADA compasso (1 a 8) DEVE ser rigorosamente 4.0 (para tercinas, 3 eventos seguidos de 0.333 contam como 1.0 tempo).`,
      `6. Não copie a melodia original nota por nota; componha um solo de improviso inédito sobre os acordes da música.`,
      `7. Responda exclusivamente no JSON estruturado.`,
    ].join('\n');

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: improviseResponseSchema,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.MEDIUM,
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        return res.status(502).json({
          error: 'O modelo retornou uma resposta vazia. Tente novamente.',
        });
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const sanitized = sanitizeImprovPayload(parsed);

      if (!sanitized.bars.length) {
        return res.status(502).json({
          error: 'Não foi possível montar os compassos do improviso. Tente novamente.',
        });
      }

      return res.json(sanitized);
    } catch (err) {
      console.error('Error generating improvisation sheet:', err);
      const message = err instanceof Error ? err.message : 'Erro desconhecido';
      if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
        return res.status(429).json({
          error: 'Limite temporário de requisições atingido. Aguarde alguns segundos e tente novamente.',
        });
      }
      if (message.includes('403') || message.includes('API_KEY_INVALID')) {
        return res.status(403).json({
          error: 'Verifique a chave de API do Gemini nas configurações (Settings > Secrets).',
        });
      }
      return res.status(500).json({
        error: 'Não foi possível gerar a partitura de improviso agora. Tente novamente.',
      });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) return next();
        const patched = result.code.replace(
          'transport.connect(createHMRHandler(handleMessage));',
          '/* HMR WebSocket disabled */'
        );
        res.type('application/javascript').send(patched);
      } catch {
        next();
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Guia Sax server listening on http://0.0.0.0:${PORT}`);
  });
}

void createServer();
