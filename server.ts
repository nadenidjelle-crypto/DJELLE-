import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { GenerateContentResponse, Schema } from '@google/genai';
import type {
  ConfidenceLevel,
  GroundingSource,
  LeagueFilter,
  MatchAnalysis,
  MatchFilterStatus,
  MatchItem,
  Prediction1X2,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new HttpError(
      503,
      'Clé API Gemini manquante. Veuillez configurer GEMINI_API_KEY dans le panneau Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('RESOURCE_EXHAUSTED') || /\b429\b/.test(msg);
}

function getFriendlyGeminiError(err: unknown): { status: number; message: string } {
  if (err instanceof HttpError) {
    return { status: err.status, message: err.message };
  }
  const message = err instanceof Error ? err.message : String(err);
  const statusMatch = message.match(/\b(400|403|404|429|500|503)\b/);
  const code = statusMatch ? Number(statusMatch[1]) : 500;

  if (message.includes('API_KEY_INVALID') || (code === 400 && message.toLowerCase().includes('api key'))) {
    return {
      status: 400,
      message: 'Clé API Gemini invalide. Vérifiez votre clé dans Settings > Secrets.',
    };
  }
  if (message.includes('PERMISSION_DENIED') || code === 403) {
    return {
      status: 403,
      message: 'Accès refusé par Gemini. Vérifiez les permissions de votre clé API dans Settings > Secrets.',
    };
  }
  if (message.includes('RESOURCE_EXHAUSTED') || code === 429) {
    return {
      status: 429,
      message:
        'Quota Gemini temporairement atteint. Patientez quelques secondes ou vérifiez votre clé dans Settings > Secrets.',
    };
  }
  if (message.includes('NOT_FOUND') || code === 404) {
    return {
      status: 404,
      message: `Modèle (${MODEL_NAME}) introuvable ou indisponible.`,
    };
  }
  return {
    status: code >= 400 && code < 600 ? code : 500,
    message: `Erreur lors de l'analyse des matchs : ${message}`,
  };
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes('503') || msg.includes('ECONNRESET');
      if (!isTransient || attempt >= maxRetries) {
        throw err;
      }
      attempt += 1;
      const delayMs = 450 * Math.pow(2, attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

function extractGroundingSources(response: GenerateContentResponse | undefined): GroundingSource[] {
  const chunks = response?.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) return [];
  const seen = new Set<string>();
  const sources: GroundingSource[] = [];
  for (const chunk of chunks) {
    const uri = chunk?.web?.uri;
    const title = chunk?.web?.title;
    if (typeof uri === 'string' && uri.startsWith('http') && !seen.has(uri)) {
      seen.add(uri);
      sources.push({
        uri,
        title: typeof title === 'string' && title.trim() ? title.trim() : new URL(uri).hostname,
      });
    }
  }
  return sources.slice(0, 6);
}

function extractJsonObject<T>(rawText: string): T {
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
    }
    throw new Error('Réponse structurée invalide reçue du modèle.');
  }
}

function normalizeProbabilities(raw?: { home?: number; draw?: number; away?: number }): {
  home: number;
  draw: number;
  away: number;
} {
  const h = Math.max(5, Math.round(Number(raw?.home ?? 40)));
  const d = Math.max(5, Math.round(Number(raw?.draw ?? 28)));
  const a = Math.max(5, Math.round(Number(raw?.away ?? 32)));
  const sum = h + d + a;
  if (sum === 100) return { home: h, draw: d, away: a };
  const normH = Math.round((h / sum) * 100);
  const normD = Math.round((d / sum) * 100);
  const normA = Math.max(1, 100 - normH - normD);
  return { home: normH, draw: normD, away: normA };
}

function normalizeForm(arr: unknown): Array<'V' | 'N' | 'D'> {
  if (!Array.isArray(arr)) return ['V', 'N', 'V', 'D', 'V'];
  const mapped = arr
    .slice(0, 5)
    .map((item) => {
      const s = String(item).toUpperCase().trim();
      if (s === 'V' || s === 'W') return 'V';
      if (s === 'N' || s === 'D_DRAW') return 'N';
      if (s === 'D' || s === 'L') return 'D';
      return 'N';
    }) as Array<'V' | 'N' | 'D'>;
  return mapped.length > 0 ? mapped : ['V', 'N', 'V', 'D', 'V'];
}

function formatTodayFrench(): { isoDate: string; frenchDate: string } {
  const now = new Date();
  const isoDate = now.toISOString().slice(0, 10);
  const frenchDate = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);
  return { isoDate, frenchDate };
}

const MATCHES_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  required: ['dateLabel', 'summary', 'matches'],
  properties: {
    dateLabel: { type: Type.STRING },
    summary: { type: Type.STRING },
    matches: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: [
          'id',
          'league',
          'homeTeam',
          'awayTeam',
          'status',
          'timeLabel',
          'prediction1X2',
          'doubleChance',
          'predictedScore',
          'probabilities',
          'confidenceLevel',
          'confidenceScore',
          'stats',
          'keyInsight',
        ],
        properties: {
          id: { type: Type.STRING },
          league: { type: Type.STRING },
          homeTeam: { type: Type.STRING },
          awayTeam: { type: Type.STRING },
          homeScore: { type: Type.STRING, nullable: true },
          awayScore: { type: Type.STRING, nullable: true },
          status: { type: Type.STRING },
          timeLabel: { type: Type.STRING },
          venue: { type: Type.STRING },
          broadcaster: { type: Type.STRING },
          prediction1X2: { type: Type.STRING },
          doubleChance: { type: Type.STRING },
          predictedScore: { type: Type.STRING },
          probabilities: {
            type: Type.OBJECT,
            required: ['home', 'draw', 'away'],
            properties: {
              home: { type: Type.INTEGER },
              draw: { type: Type.INTEGER },
              away: { type: Type.INTEGER },
            },
          },
          confidenceLevel: { type: Type.STRING },
          confidenceScore: { type: Type.INTEGER },
          stats: {
            type: Type.OBJECT,
            required: [
              'homeForm',
              'awayForm',
              'homeGoalsAvg',
              'awayGoalsAvg',
              'bttsProbability',
              'over25Probability',
            ],
            properties: {
              homeForm: { type: Type.ARRAY, items: { type: Type.STRING } },
              awayForm: { type: Type.ARRAY, items: { type: Type.STRING } },
              homeGoalsAvg: { type: Type.STRING },
              awayGoalsAvg: { type: Type.STRING },
              bttsProbability: { type: Type.INTEGER },
              over25Probability: { type: Type.INTEGER },
            },
          },
          keyInsight: { type: Type.STRING },
        },
      },
    },
  },
};

const ANALYSIS_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  required: [
    'matchTitle',
    'competition',
    'kickoffInfo',
    'venue',
    'prediction1X2',
    'doubleChance',
    'probabilities',
    'predictedScore',
    'confidence',
    'confidenceScore',
    'bttsProbability',
    'over25Probability',
    'homeGoalsAvg',
    'awayGoalsAvg',
    'summary',
    'keyFactors',
    'homeForm',
    'awayForm',
    'playersToWatch',
  ],
  properties: {
    matchTitle: { type: Type.STRING },
    competition: { type: Type.STRING },
    kickoffInfo: { type: Type.STRING },
    venue: { type: Type.STRING },
    prediction1X2: { type: Type.STRING },
    doubleChance: { type: Type.STRING },
    probabilities: {
      type: Type.OBJECT,
      required: ['home', 'draw', 'away'],
      properties: {
        home: { type: Type.INTEGER },
        draw: { type: Type.INTEGER },
        away: { type: Type.INTEGER },
      },
    },
    predictedScore: { type: Type.STRING },
    confidence: { type: Type.STRING },
    confidenceScore: { type: Type.INTEGER },
    bttsProbability: { type: Type.INTEGER },
    over25Probability: { type: Type.INTEGER },
    homeGoalsAvg: { type: Type.STRING },
    awayGoalsAvg: { type: Type.STRING },
    summary: { type: Type.STRING },
    keyFactors: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['title', 'impact', 'detail'],
        properties: {
          title: { type: Type.STRING },
          impact: { type: Type.STRING },
          detail: { type: Type.STRING },
        },
      },
    },
    homeForm: { type: Type.ARRAY, items: { type: Type.STRING } },
    awayForm: { type: Type.ARRAY, items: { type: Type.STRING } },
    playersToWatch: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['name', 'team', 'note'],
        properties: {
          name: { type: Type.STRING },
          team: { type: Type.STRING },
          note: { type: Type.STRING },
        },
      },
    },
  },
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  // 1. Automatic Football Match Fetch + 1X2 Predictions, Probabilities, Stats & Confidence
  app.post('/api/matches', async (req, res) => {
    try {
      const ai = createGeminiClient();
      const body = (req.body ?? {}) as {
        league?: LeagueFilter;
        status?: MatchFilterStatus;
        query?: string;
        trackedTeams?: string[];
      };

      const league = body.league ?? 'all';
      const status = body.status ?? 'all';
      const query = (body.query ?? '').trim();
      const trackedTeams = Array.isArray(body.trackedTeams) ? body.trackedTeams.slice(0, 8) : [];

      const { isoDate, frenchDate } = formatTodayFrench();

      const leagueInstruction =
        league === 'all'
          ? 'Concentre-toi sur les principales compétitions de FOOTBALL (Ligue 1, Ligue des Champions, Premier League, Liga, Serie A, Bundesliga).'
          : `Concentre-toi prioritairement sur la compétition de football : ${league}.`;

      const statusInstruction =
        status === 'live'
          ? 'Priorité aux matchs de football actuellement EN DIRECT aujourd’hui.'
          : status === 'upcoming'
            ? 'Priorité aux prochains matchs de football À VENIR.'
            : status === 'finished'
              ? 'Priorité aux derniers matchs de football TERMINÉS récemment.'
              : 'Inclus les grandes affiches de football du moment.';

      const trackedClause =
        trackedTeams.length > 0 && !query
          ? `Inclus si possible des matchs des clubs suivis : ${trackedTeams.join(', ')}.`
          : '';

      const queryClause = query
        ? `Recherche spécifique demandée : "${query}" (matchs de football correspondants).`
        : leagueInstruction;

      const groundedPrompt = `Tu es MATCH BOT PRO, un moteur d'analyse statistique de football.
Nous sommes le ${frenchDate} (${isoDate}).
Utilise Google Search pour trouver les VRAIS matchs de FOOTBALL autour du ${isoDate} et analyse automatiquement chaque match pour fournir un pronostic 1X2, des probabilités de victoire, des statistiques et un niveau de confiance.

${queryClause}
${statusInstruction}
${trackedClause}

Retourne STRICTEMENT un objet JSON valide (sans texte autour) :
{
  "dateLabel": "Ex: Jeudi 10 décembre 2026",
  "summary": "Résumé concis en français des grandes affiches football du moment.",
  "matches": [
    {
      "id": "slug-unique-match",
      "league": "Ligue 1 | Ligue des Champions | Premier League | Liga | Serie A | Bundesliga",
      "homeTeam": "Équipe domicile",
      "awayTeam": "Équipe extérieure",
      "homeScore": "Score string ou null si pas commencé",
      "awayScore": "Score string ou null si pas commencé",
      "status": "live" | "upcoming" | "finished",
      "timeLabel": "Ex: '21:00' ou '67\\'' ou 'Terminé'",
      "venue": "Stade (optionnel)",
      "broadcaster": "Chaîne TV France ex: 'Canal+', 'DAZN', 'beIN Sports'",
      "prediction1X2": "1" | "X" | "2",
      "doubleChance": "1X" | "X2" | "12",
      "predictedScore": "Ex: '2 - 1'",
      "probabilities": { "home": 54, "draw": 25, "away": 21 },
      "confidenceLevel": "Élevée" | "Modérée" | "Faible",
      "confidenceScore": 76,
      "stats": {
        "homeForm": ["V", "V", "N", "V", "D"],
        "awayForm": ["D", "N", "V", "D", "V"],
        "homeGoalsAvg": "2.1",
        "awayGoalsAvg": "1.2",
        "bttsProbability": 62,
        "over25Probability": 58
      },
      "keyInsight": "1 phrase claire en français expliquant pourquoi ce pronostic 1X2 est privilégié."
    }
  ]
}`;

      const standardPrompt = `Tu es MATCH BOT PRO, un moteur d'analyse statistique de football utilisant Gemini 4 Hydrogen.
Date de référence : ${frenchDate} (${isoDate}).
${queryClause}
${trackedClause}

La recherche web en direct n'est pas disponible sur ce palier. Sélectionne donc 7 grandes affiches réelles et représentatives des championnats demandés (ex: PSG, OM, Monaco, Arsenal, Liverpool, Real Madrid, FC Barcelone, Inter, Bayern, etc.) et génère une analyse statistique 1X2 complète et réaliste pour chacune.
IMPORTANT :
- Comme il ne s'agit pas de scores temps réel, mets obligatoirement "status": "upcoming", "homeScore": null, "awayScore": null, et un libellé d'horaire indicatif comme "Affiche 21:00" ou "À venir".
- Pour chaque match : prediction1X2 ("1", "X" ou "2"), doubleChance ("1X", "X2" ou "12"), predictedScore (ex: "2 - 1"), probabilities (home + draw + away = 100), confidenceLevel ("Élevée", "Modérée" ou "Faible"), confidenceScore (55 à 88), stats (homeForm et awayForm avec 5 lettres parmi "V","N","D", homeGoalsAvg, awayGoalsAvg, bttsProbability, over25Probability), et keyInsight en français.`;

      let response: GenerateContentResponse;
      let grounded = true;

      try {
        response = await withRetry(() =>
          ai.models.generateContent({
            model: MODEL_NAME,
            contents: groundedPrompt,
            config: {
              tools: [{ googleSearch: {} }],
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          })
        );
      } catch (searchErr) {
        if (!isQuotaError(searchErr)) {
          throw searchErr;
        }
        // Fallback to standard Gemini 4 Hydrogen structured JSON without Google Search grounding
        grounded = false;
        response = await withRetry(() =>
          ai.models.generateContent({
            model: MODEL_NAME,
            contents: standardPrompt,
            config: {
              responseMimeType: 'application/json',
              responseSchema: MATCHES_RESPONSE_SCHEMA,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          })
        );
      }

      const parsed = extractJsonObject<{
        dateLabel?: string;
        summary?: string;
        matches?: Array<Partial<MatchItem>>;
      }>(response.text ?? '');

      const sources = grounded ? extractGroundingSources(response) : [];

      const matches: MatchItem[] = Array.isArray(parsed.matches)
        ? parsed.matches.map((m, idx) => {
            const probs = normalizeProbabilities(m.probabilities);
            const inferred1X2: Prediction1X2 =
              m.prediction1X2 === '1' || m.prediction1X2 === 'X' || m.prediction1X2 === '2'
                ? m.prediction1X2
                : probs.home >= probs.draw && probs.home >= probs.away
                  ? '1'
                  : probs.away >= probs.home && probs.away >= probs.draw
                    ? '2'
                    : 'X';

            const confLevel: ConfidenceLevel =
              m.confidenceLevel === 'Élevée' ||
              m.confidenceLevel === 'Modérée' ||
              m.confidenceLevel === 'Faible'
                ? m.confidenceLevel
                : Number(m.confidenceScore ?? 65) >= 74
                  ? 'Élevée'
                  : Number(m.confidenceScore ?? 65) >= 60
                    ? 'Modérée'
                    : 'Faible';

            return {
              id: m.id || `match-${idx}-${Date.now()}`,
              league: m.league || 'Football',
              homeTeam: m.homeTeam || 'Équipe A',
              awayTeam: m.awayTeam || 'Équipe B',
              homeScore:
                grounded && m.homeScore !== undefined && m.homeScore !== null
                  ? String(m.homeScore)
                  : null,
              awayScore:
                grounded && m.awayScore !== undefined && m.awayScore !== null
                  ? String(m.awayScore)
                  : null,
              status: grounded
                ? m.status === 'live' || m.status === 'upcoming' || m.status === 'finished'
                  ? m.status
                  : 'upcoming'
                : 'upcoming',
              timeLabel: m.timeLabel || 'À venir',
              venue: m.venue || undefined,
              broadcaster: m.broadcaster || undefined,
              prediction1X2: inferred1X2,
              doubleChance:
                m.doubleChance === '1X' || m.doubleChance === 'X2' || m.doubleChance === '12'
                  ? m.doubleChance
                  : inferred1X2 === '2'
                    ? 'X2'
                    : '1X',
              predictedScore: m.predictedScore || '1 - 1',
              probabilities: probs,
              confidenceLevel: confLevel,
              confidenceScore: Math.min(95, Math.max(45, Math.round(Number(m.confidenceScore ?? 68)))),
              stats: {
                homeForm: normalizeForm(m.stats?.homeForm),
                awayForm: normalizeForm(m.stats?.awayForm),
                homeGoalsAvg: String(m.stats?.homeGoalsAvg ?? '1.5'),
                awayGoalsAvg: String(m.stats?.awayGoalsAvg ?? '1.2'),
                bttsProbability: Math.min(
                  95,
                  Math.max(15, Math.round(Number(m.stats?.bttsProbability ?? 55)))
                ),
                over25Probability: Math.min(
                  95,
                  Math.max(15, Math.round(Number(m.stats?.over25Probability ?? 52)))
                ),
              },
              keyInsight:
                m.keyInsight || 'Analyse basée sur la dynamique récente et l’avantage du terrain.',
            };
          })
        : [];

      res.json({
        dateLabel: parsed.dateLabel || frenchDate,
        summary:
          parsed.summary ||
          (grounded
            ? 'Analyse automatique 1X2 et probabilités des matchs du jour.'
            : 'Analyse IA 1X2 des grandes affiches football (mode standard sans recherche web temps réel).'),
        matches,
        sources,
        grounded,
      });
    } catch (err) {
      const { status, message } = getFriendlyGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 2. Deep Football Match Analysis (1X2, Probabilities, Stats, Confidence, Players)
  app.post('/api/analyze', async (req, res) => {
    try {
      const ai = createGeminiClient();
      const body = (req.body ?? {}) as {
        homeTeam?: string;
        awayTeam?: string;
        competition?: string;
        timeLabel?: string;
      };

      const homeTeam = (body.homeTeam ?? '').trim();
      const awayTeam = (body.awayTeam ?? '').trim();
      if (!homeTeam || !awayTeam) {
        res.status(400).json({ error: 'Veuillez renseigner les deux équipes de football.' });
        return;
      }

      const { isoDate, frenchDate } = formatTodayFrench();

      const basePrompt = `Tu es MATCH BOT PRO, analyste football expert. Nous sommes le ${frenchDate} (${isoDate}).
Analyse le match de football suivant :
- Domicile : ${homeTeam}
- Extérieur : ${awayTeam}
- Compétition : ${body.competition || 'Football'}
- Contexte : ${body.timeLabel || 'Affiche analysée'}

Fournis le pronostic 1X2, double chance, probabilités (home + draw + away = 100), score estimé, niveau de confiance (Élevée, Modérée ou Faible) et score de confiance (50-95), probabilité BTTS et +2.5 buts, moyennes de buts, 5 derniers résultats estimés (V/N/D), 3 ou 4 facteurs clés tactiques, et 2 à 4 joueurs décisifs des deux clubs.`;

      let response: GenerateContentResponse;
      let grounded = true;

      try {
        response = await withRetry(() =>
          ai.models.generateContent({
            model: MODEL_NAME,
            contents: `${basePrompt}
Utilise Google Search pour vérifier les dernières informations réelles.
Retourne STRICTEMENT un objet JSON valide avec les champs : matchTitle, competition, kickoffInfo, venue, prediction1X2, doubleChance, probabilities {home, draw, away}, predictedScore, confidence, confidenceScore, bttsProbability, over25Probability, homeGoalsAvg, awayGoalsAvg, summary, keyFactors [{title, impact, detail}], homeForm, awayForm, playersToWatch [{name, team, note}].`,
            config: {
              tools: [{ googleSearch: {} }],
              thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
            },
          })
        );
      } catch (searchErr) {
        if (!isQuotaError(searchErr)) {
          throw searchErr;
        }
        grounded = false;
        response = await withRetry(() =>
          ai.models.generateContent({
            model: MODEL_NAME,
            contents: basePrompt,
            config: {
              responseMimeType: 'application/json',
              responseSchema: ANALYSIS_RESPONSE_SCHEMA,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          })
        );
      }

      const parsed = extractJsonObject<Partial<MatchAnalysis>>(response.text ?? '');
      const sources = grounded ? extractGroundingSources(response) : [];
      const probs = normalizeProbabilities(parsed.probabilities);

      const analysis: MatchAnalysis = {
        matchTitle: parsed.matchTitle || `${homeTeam} vs ${awayTeam}`,
        competition: parsed.competition || body.competition || 'Football',
        kickoffInfo: parsed.kickoffInfo || body.timeLabel || 'Analyse 1X2',
        venue: parsed.venue || 'Stade à confirmer',
        prediction1X2:
          parsed.prediction1X2 === '1' || parsed.prediction1X2 === 'X' || parsed.prediction1X2 === '2'
            ? parsed.prediction1X2
            : probs.home >= probs.draw && probs.home >= probs.away
              ? '1'
              : probs.away >= probs.home && probs.away >= probs.draw
                ? '2'
                : 'X',
        doubleChance:
          parsed.doubleChance === '1X' ||
          parsed.doubleChance === 'X2' ||
          parsed.doubleChance === '12'
            ? parsed.doubleChance
            : '1X',
        probabilities: probs,
        predictedScore: parsed.predictedScore || '1 - 1',
        confidence:
          parsed.confidence === 'Élevée' ||
          parsed.confidence === 'Modérée' ||
          parsed.confidence === 'Faible'
            ? parsed.confidence
            : 'Modérée',
        confidenceScore: Math.min(95, Math.max(45, Math.round(Number(parsed.confidenceScore ?? 70)))),
        bttsProbability: Math.min(95, Math.max(15, Math.round(Number(parsed.bttsProbability ?? 56)))),
        over25Probability: Math.min(
          95,
          Math.max(15, Math.round(Number(parsed.over25Probability ?? 54)))
        ),
        homeGoalsAvg: String(parsed.homeGoalsAvg ?? '1.6'),
        awayGoalsAvg: String(parsed.awayGoalsAvg ?? '1.2'),
        summary: parsed.summary || 'Analyse générée à partir des statistiques et forces en présence.',
        keyFactors: Array.isArray(parsed.keyFactors) ? parsed.keyFactors : [],
        homeForm: normalizeForm(parsed.homeForm),
        awayForm: normalizeForm(parsed.awayForm),
        playersToWatch: Array.isArray(parsed.playersToWatch) ? parsed.playersToWatch : [],
        sources,
        grounded,
      };

      res.json(analysis);
    } catch (err) {
      const { status, message } = getFriendlyGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 3. Streaming MATCH BOT PRO Chat (SSE)
  app.post('/api/chat', async (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    const sendEvent = (payload: Record<string, unknown>) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const ai = createGeminiClient();
      const body = (req.body ?? {}) as {
        messages?: Array<{ role: 'user' | 'model'; text: string }>;
        activeMatch?: MatchItem | null;
        trackedTeams?: string[];
      };

      const incoming = Array.isArray(body.messages) ? body.messages : [];
      if (incoming.length === 0) {
        sendEvent({ type: 'error', error: 'Le message est vide.' });
        res.end();
        return;
      }

      const { isoDate, frenchDate } = formatTodayFrench();
      const activeMatchContext = body.activeMatch
        ? `\nMatch sélectionné : ${body.activeMatch.homeTeam} vs ${body.activeMatch.awayTeam} (${body.activeMatch.league}, ${body.activeMatch.timeLabel}, pronostic 1X2 calculé: ${body.activeMatch.prediction1X2}, probabilités ${body.activeMatch.probabilities.home}% / ${body.activeMatch.probabilities.draw}% / ${body.activeMatch.probabilities.away}%, confiance ${body.activeMatch.confidenceLevel} ${body.activeMatch.confidenceScore}%).`
        : '';

      const trackedContext =
        Array.isArray(body.trackedTeams) && body.trackedTeams.length > 0
          ? `\nClubs suivis par l'utilisateur : ${body.trackedTeams.join(', ')}.`
          : '';

      const systemInstruction = `Tu es MATCH BOT PRO, un assistant d'analyse football francophone précis, fiable et direct.
Date de référence : ${frenchDate} (${isoDate}).${activeMatchContext}${trackedContext}

Tes règles :
1. Réponds toujours en français clair, structuré et concis (adapté à une lecture rapide sur smartphone Android).
2. Pour tout pronostic, fournis clairement le choix 1X2, les probabilités estimées (Domicile / Nul / Extérieur), les statistiques clés (buts marqués/encaissés, BTTS, +2.5 buts) et un niveau de confiance (Élevée, Modérée, Faible).
3. Ne fabrique jamais un score en direct ; si tu n'as pas accès à un score temps réel, indique clairement qu'il s'agit d'une estimation analytique.`;

      const contents = incoming.slice(-12).map((msg) => ({
        role: msg.role === 'model' ? 'model' : 'user',
        parts: [{ text: msg.text }],
      }));

      let grounded = true;
      let lastChunk: GenerateContentResponse | undefined;
      let streamedAny = false;

      try {
        const stream = await withRetry(() =>
          ai.models.generateContentStream({
            model: MODEL_NAME,
            contents,
            config: {
              systemInstruction,
              tools: [{ googleSearch: {} }],
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          })
        );

        for await (const chunk of stream) {
          lastChunk = chunk as GenerateContentResponse;
          const text = lastChunk.text;
          if (text) {
            streamedAny = true;
            sendEvent({ type: 'chunk', text });
          }
        }
      } catch (searchErr) {
        if (!isQuotaError(searchErr) || streamedAny) {
          throw searchErr;
        }
        // Fallback to standard Gemini 4 Hydrogen streaming without Google Search tool
        grounded = false;
        const fallbackStream = await withRetry(() =>
          ai.models.generateContentStream({
            model: MODEL_NAME,
            contents,
            config: {
              systemInstruction,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          })
        );

        for await (const chunk of fallbackStream) {
          lastChunk = chunk as GenerateContentResponse;
          const text = lastChunk.text;
          if (text) {
            sendEvent({ type: 'chunk', text });
          }
        }
      }

      const sources = grounded ? extractGroundingSources(lastChunk) : [];
      if (sources.length > 0) {
        sendEvent({ type: 'sources', sources });
      }
      sendEvent({ type: 'done', grounded });
      res.end();
    } catch (err) {
      const { message } = getFriendlyGeminiError(err);
      sendEvent({ type: 'error', error: message });
      res.end();
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.type('application/javascript');
      res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style && style.parentNode) {
    style.parentNode.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) {
  return url;
}
export class ErrorOverlay {}
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`MATCH BOT PRO server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MATCH BOT PRO server:', err);
  process.exit(1);
});
