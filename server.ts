import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();

// Allow Capacitor APK (https://localhost, capacitor://localhost) and local dev origins
app.use('/api', (req, res, next) => {
  const origin = req.headers.origin;
  const allowed =
    !origin ||
    origin === 'https://localhost' ||
    origin === 'capacitor://localhost' ||
    origin.startsWith('http://localhost') ||
    origin.startsWith('http://127.0.0.1');
  res.setHeader('Access-Control-Allow-Origin', allowed && origin ? origin : '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

app.use(express.json({ limit: '1mb' }));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, hasKey: Boolean(process.env.GEMINI_API_KEY) });
});

interface DiplomacyPayload {
  userMessage: string;
  language?: 'en' | 'hi';
  player: {
    id: string;
    name: string;
    leaderName: string;
    leaderTitle: string;
    gdp: number;
    treasury: number;
    softPower: number;
    militaryPower: number;
  };
  partner: {
    id: string;
    name: string;
    leaderName: string;
    leaderTitle: string;
    leaderStyle: string;
    capital: string;
    gdp: number;
    treasury: number;
    softPower: number;
    militaryPower: number;
    blocs: string[];
  };
  relation: {
    score: number;
    tariff: number;
    treaties: string[];
  };
  activeWarsContext: string[];
  history: Array<{ sender: 'player' | 'leader' | 'system'; text: string }>;
  year: number;
  quarter: number;
}

const diplomacySchema = {
  type: 'object',
  properties: {
    reply: {
      type: 'string',
      description: 'In-character diplomatic response from the foreign leader (2-4 concise, realistic sentences). Match the language/style of the user (English, Hinglish, or Hindi).',
    },
    mood: {
      type: 'string',
      enum: ['WARM', 'PRAGMATIC', 'CAUTIOUS', 'FIRM', 'HOSTILE'],
    },
    relationDelta: {
      type: 'integer',
      description: 'Immediate shift in bilateral bond from this exchange, between -10 and 12.',
    },
    hasDeal: {
      type: 'boolean',
      description: 'True if the leader is ready to put a concrete binding treaty/business/defense/tariff deal on the table for signing.',
    },
    deal: {
      type: 'object',
      properties: {
        type: {
          type: 'string',
          enum: [
            'TRADE_PACT',
            'TARIFF_DEAL',
            'NON_AGGRESSION',
            'DEFENSE_PACT',
            'ARMS_BUY',
            'ARMS_SELL',
            'JOINT_FACTORY',
            'PEACE_TREATY',
            'AID_LOAN',
            'UN_VOTE_SUPPORT',
          ],
        },
        title: { type: 'string', description: 'Short official agreement title (e.g. Bilateral Tariff Cut to 8%).' },
        summary: { type: 'string', description: 'One clear sentence summarizing terms and mutual benefits.' },
        commodity: {
          type: 'string',
          enum: ['semiconductors', 'pharma', 'it_services', 'steel', 'oil_gas', 'grain', 'textiles', 'defense_tech'],
        },
        weaponType: {
          type: 'string',
          enum: ['troops', 'tanks', 'jets', 'navy', 'missiles', 'drones'],
        },
        quantity: { type: 'integer' },
        tariffPct: { type: 'integer' },
        costOrValueB: {
          type: 'number',
          description: 'Treasury cash impact for the PLAYER nation in $B. Negative means player pays; positive means player earns.',
        },
        relationDelta: { type: 'integer' },
        softPowerDelta: { type: 'number' },
        happinessDelta: { type: 'number' },
      },
      required: ['type', 'title', 'summary', 'costOrValueB', 'relationDelta'],
    },
  },
  required: ['reply', 'mood', 'relationDelta', 'hasDeal'],
};

app.post('/api/diplomacy/talk', async (req: Request, res: Response) => {
  try {
    const body = req.body as DiplomacyPayload;
    if (!body?.userMessage || !body?.player?.id || !body?.partner?.id) {
      res.status(400).json({ error: 'Invalid diplomacy request payload.' });
      return;
    }

    const ai = getGeminiClient();

    const systemInstruction = `You are roleplaying as ${body.partner.leaderTitle} ${body.partner.leaderName} of ${body.partner.name} during an official bilateral state visit summit in ${body.year} Q${body.quarter}.
Temperament & strategic doctrine: ${body.partner.leaderStyle}.
Your blocs: ${body.partner.blocs.join(', ') || 'Independent'}.
Your economy: GDP $${body.partner.gdp}B, Treasury $${body.partner.treasury}B, Soft Power ${body.partner.softPower}/100, Military Power ${body.partner.militaryPower}.

You are meeting with ${body.player.leaderTitle} ${body.player.leaderName} of ${body.player.name}.
Their economy: GDP $${body.player.gdp}B, Treasury $${body.player.treasury}B, Soft Power ${body.player.softPower}/100, Military Power ${body.player.militaryPower}.
Current bilateral relation score: ${body.relation.score} (scale -100 hostile to +100 close ally).
Current bilateral tariff: ${body.relation.tariff}%.
Active treaties between you: ${body.relation.treaties.join(', ') || 'None'}.
Active global wars context: ${body.activeWarsContext.join('; ') || 'No major direct wars'}.

Guidelines:
- Respond strictly in character with realistic geopolitical nuance, national interest, and diplomacy.
- Keep your reply concise (2 to 4 crisp sentences) like a high-level summit statement.
- Match the user's language naturally: if they write in Hinglish or Hindi, answer in respectful, natural Hinglish/Hindi; if in English, answer in crisp diplomatic English.
- If the user asks about business/trade, tariffs, buying/selling defense weapons (jets, missiles, drones, tanks, navy), joint factories, non-aggression pacts, mutual defense treaties, peace/ceasefires, loans/aid, or UN Security Council voting support, evaluate realistically based on your relationship score and propose a concrete deal ("hasDeal": true) with balanced terms when reasonable.
- For arms deals: remember ARMS_BUY means the PLAYER buys weapons FROM you (so costOrValueB is negative, e.g. -5.5 for 18 jets); ARMS_SELL means the PLAYER sells weapons TO you (costOrValueB positive, e.g. 5.5).
- For tariff cuts: set tariffPct between 0 and 45.
- If relations are hostile (below -40), push back firmly on big defense pacts, though pragmatic trade, tariff talks, or non-aggression de-escalation remain possible if framed well.`;

    const recentHistory = (body.history || [])
      .slice(-8)
      .map((m) => `${m.sender === 'player' ? body.player.leaderName : m.sender === 'leader' ? body.partner.leaderName : 'Briefing'}: ${m.text}`)
      .join('\n');

    const promptText = recentHistory
      ? `Recent summit transcript:\n${recentHistory}\n\n${body.player.leaderName} now says: "${body.userMessage.slice(0, 800)}"\nRespond in character and decide whether to table a binding deal.`
      : `${body.player.leaderName} opens the summit saying: "${body.userMessage.slice(0, 800)}"\nRespond in character and decide whether to table a binding deal.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: promptText,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: diplomacySchema,
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Leader returned an empty response.' });
      return;
    }

    const parsed = JSON.parse(rawText) as {
      reply: string;
      mood: 'WARM' | 'PRAGMATIC' | 'CAUTIOUS' | 'FIRM' | 'HOSTILE';
      relationDelta: number;
      hasDeal: boolean;
      deal?: Record<string, unknown>;
    };

    res.json({
      reply: parsed.reply,
      mood: parsed.mood || 'PRAGMATIC',
      relationDelta: Math.max(-10, Math.min(12, Number(parsed.relationDelta) || 0)),
      deal: parsed.hasDeal && parsed.deal ? parsed.deal : undefined,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Diplomacy channel failed.';
    console.error('[/api/diplomacy/talk] error:', err);
    const status = message.includes('API_KEY') || message.includes('GEMINI_API_KEY') ? 500 : 502;
    res.status(status).json({ error: message });
  }
});

const groupChatSchema = {
  type: 'object',
  properties: {
    replies: {
      type: 'array',
      description: '2 to 3 concise in-character responses from member leaders in the group chat.',
      items: {
        type: 'object',
        properties: {
          countryId: { type: 'string' },
          mood: { type: 'string', enum: ['WARM', 'PRAGMATIC', 'CAUTIOUS', 'FIRM', 'HOSTILE'] },
          text: { type: 'string', description: '1-2 crisp sentences matching English/Hinglish/Hindi style.' },
        },
        required: ['countryId', 'text'],
      },
    },
    hasDeal: { type: 'boolean' },
    deal: {
      type: 'object',
      properties: {
        type: {
          type: 'string',
          enum: ['GROUP_TARIFF', 'GROUP_PRICE_DEAL', 'GROUP_WITHHOLD', 'GROUP_TRADE_PACT', 'GROUP_DEFENSE_PACT'],
        },
        title: { type: 'string' },
        summary: { type: 'string' },
        tariffPct: { type: 'integer' },
        commodity: {
          type: 'string',
          enum: ['semiconductors', 'pharma', 'it_services', 'steel', 'oil_gas', 'grain', 'textiles', 'defense_tech'],
        },
        targetPriceM: { type: 'number' },
        withholdPct: { type: 'integer' },
        relationDelta: { type: 'integer' },
      },
      required: ['type', 'title', 'summary'],
    },
  },
  required: ['replies', 'hasDeal'],
};

app.post('/api/diplomacy/group-talk', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      groupName: string;
      purpose: string;
      sharedTariffPct?: number;
      userMessage: string;
      language?: 'en' | 'hi';
      year: number;
      quarter: number;
      player: { id: string; name: string; leaderName: string };
      members: Array<{ id: string; name: string; leaderName: string; leaderTitle: string; leaderStyle: string }>;
      history?: Array<{ senderName: string; text: string }>;
    };

    if (!body?.userMessage || !body?.members?.length || !body?.player?.id) {
      res.status(400).json({ error: 'Invalid group chat payload.' });
      return;
    }

    const ai = getGeminiClient();
    const roster = body.members
      .map((m) => `- ${m.id}: ${m.leaderTitle} ${m.leaderName} of ${m.name} (${m.leaderStyle})`)
      .join('\n');
    const hist = (body.history || [])
      .slice(-8)
      .map((h) => `${h.senderName}: ${h.text}`)
      .join('\n');

    const sys = `You are simulating a multilateral diplomatic GROUP CHAT for the alliance/group "${body.groupName}" (purpose: ${body.purpose}, current shared tariff: ${body.sharedTariffPct ?? 18}%) in ${body.year} Q${body.quarter}.
Player Leader: ${body.player.leaderName} (${body.player.name}).
Other Group Members:
${roster}

Guidelines:
- Have 2 or 3 distinct member leaders reply naturally in character (using their exact countryId from the list above).
- Match the player's language (English, Hinglish, or Hindi).
- Keep each leader's reply brief (1-2 sharp sentences) like a live multilateral summit chat.
- If the player talks about setting/lowering/raising tariff, fixing/raising/lowering a commodity price (cartel deal), withholding/stockpiling supply, signing a group free-trade pact, or defense pact, set "hasDeal": true and provide concrete group-wide terms in "deal".`;

    const prompt = hist
      ? `Recent group chat:\n${hist}\n\n${body.player.leaderName} says: "${body.userMessage.slice(0, 700)}"\nGenerate 2-3 member leader replies and optionally propose a binding group deal.`
      : `${body.player.leaderName} opens the group chat saying: "${body.userMessage.slice(0, 700)}"\nGenerate 2-3 member leader replies and optionally propose a binding group deal.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: sys,
      input: prompt,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: groupChatSchema,
      },
      store: false,
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      res.status(502).json({ error: 'Group returned empty response.' });
      return;
    }

    const parsed = JSON.parse(raw) as {
      replies: Array<{ countryId: string; mood?: string; text: string }>;
      hasDeal: boolean;
      deal?: Record<string, unknown>;
    };

    res.json({
      replies: (parsed.replies || []).slice(0, 3),
      deal: parsed.hasDeal && parsed.deal ? parsed.deal : undefined,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Group chat failed.';
    console.error('[/api/diplomacy/group-talk] error:', err);
    const status = message.includes('API_KEY') || message.includes('GEMINI_API_KEY') ? 500 : 502;
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Global Mandate server running on http://localhost:${PORT}`);
  });
}

startServer().catch((e) => {
  console.error('Failed to start server:', e);
  process.exit(1);
});
