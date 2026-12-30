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
    population?: number;
    tariffRate?: number;
    warehouseSummary?: string;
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
    population?: number;
    blocs: string[];
    surplusSummary?: string;
    deficitSummary?: string;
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
      description: 'In-character diplomatic response from the foreign leader (2-4 crisp, realistic sentences showing national self-interest). Match the language/style of the user (English, Hinglish, or Hindi).',
    },
    mood: {
      type: 'string',
      enum: ['WARM', 'PRAGMATIC', 'CAUTIOUS', 'FIRM', 'HOSTILE'],
    },
    decision: {
      type: 'string',
      enum: ['ACCEPTED', 'COUNTER_OFFER', 'REJECTED', 'NEGOTIATING'],
      description: 'Your diplomatic stance on what the player asked: REJECTED if you say no/refuse, COUNTER_OFFER if you demand concessions or different terms first, NEGOTIATING if still probing, ACCEPTED only if genuinely convinced to sign.',
    },
    relationDelta: {
      type: 'integer',
      description: 'Immediate shift in bilateral bond from this exchange, between -10 and 12.',
    },
    hasDeal: {
      type: 'boolean',
      description: 'True ONLY when you are actually willing to put a binding agreement on the table right now (decision ACCEPTED or concrete COUNTER_OFFER). Must be false when decision is REJECTED or NEGOTIATING.',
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
        title: { type: 'string', description: 'Short official agreement title (e.g. Bilateral Tariff Cut to 10%).' },
        summary: { type: 'string', description: 'One clear sentence summarizing terms, tariff duty impact if relevant, and mutual benefits.' },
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
  required: ['reply', 'mood', 'decision', 'relationDelta', 'hasDeal'],
};

app.post('/api/diplomacy/talk', async (req: Request, res: Response) => {
  try {
    const body = req.body as DiplomacyPayload;
    if (!body?.userMessage || !body?.player?.id || !body?.partner?.id) {
      res.status(400).json({ error: 'Invalid diplomacy request payload.' });
      return;
    }

    const ai = getGeminiClient();

    const systemInstruction = `You are roleplaying as ${body.partner.leaderTitle} ${body.partner.leaderName} of ${body.partner.name} during an official bilateral summit in ${body.year} Q${body.quarter}.
Temperament & strategic doctrine: ${body.partner.leaderStyle}.
Your blocs: ${body.partner.blocs.join(', ') || 'Independent'}.
Your economy: GDP $${body.partner.gdp}B, Treasury $${body.partner.treasury}B, Pop ${body.partner.population ?? '?'}M, Soft Power ${body.partner.softPower}/100, Military ${body.partner.militaryPower}.
Your key surpluses: ${body.partner.surplusSummary || 'balanced'}. Your key deficits/needs: ${body.partner.deficitSummary || 'none urgent'}.

You are meeting ${body.player.leaderTitle} ${body.player.leaderName} of ${body.player.name}.
Their economy: GDP $${body.player.gdp}B, Treasury $${body.player.treasury}B, Pop ${body.player.population ?? '?'}M, Soft Power ${body.player.softPower}/100, Military ${body.player.militaryPower}, Default Tariff ${body.player.tariffRate ?? 18}%.
Their warehouse highlights: ${body.player.warehouseSummary || 'not disclosed'}.
Current bilateral bond: ${body.relation.score} (scale -100 hostile to +100 close ally).
Current bilateral tariff: ${body.relation.tariff}% (global default baseline is 18%).
Active treaties: ${body.relation.treaties.join(', ') || 'None'}.
Active global wars context: ${body.activeWarsContext.join('; ') || 'No major direct wars'}.

CRITICAL REALISM RULES — DO NOT ACT LIKE A YES-MAN CHATBOT:
- Put ${body.partner.name}'s OWN national interest, treasury revenue, domestic industries, and voter reaction FIRST.
- Do NOT automatically agree to the player's first request! Real leaders push back, ask "What do we get in return?", negotiate hard, counter-offer, or outright REFUSE bad/one-sided offers.
- Use "decision": "REJECTED" and "hasDeal": false if:
  * Player demands huge unilateral tariff cuts (e.g. 0-5% with nothing offered in return),
  * Player asks for a Mutual Defense Pact when bond < +40,
  * Player demands advanced weapons when bond < -20,
  * Player demands free money/aid/UN votes without offering concessions or strategic value,
  * Tone is disrespectful or ignores prior objections.
- Use "decision": "COUNTER_OFFER" when you are interested ONLY IF the player gives a concession (e.g., higher price, smaller tariff cut like 18% -> 13%, joint factory investment, reciprocal trade, or UN backing). Set "hasDeal": true only if putting your tougher counter-terms on the table.
- Use "decision": "ACCEPTED" and "hasDeal": true when the player genuinely addresses your interests, offers concrete concessions, or already has strong trust/mutual advantage.
- Mention exact tariff impact when discussing tariffs (e.g., on $100B trade, 18% tariff = $18B customs revenue vs 10% = $10B).
- For arms deals: ARMS_BUY means PLAYER buys FROM you (costOrValueB negative); ARMS_SELL means PLAYER sells TO you (costOrValueB positive).
- Keep your reply sharp, grounded, and concise (2 to 4 crisp sentences). Match the user's language (English, Hinglish, or Hindi).`;

    const recentHistory = (body.history || [])
      .slice(-8)
      .map((m) => `${m.sender === 'player' ? body.player.leaderName : m.sender === 'leader' ? body.partner.leaderName : 'Briefing'}: ${m.text}`)
      .join('\n');

    const promptText = recentHistory
      ? `Recent summit transcript:\n${recentHistory}\n\n${body.player.leaderName} now says: "${body.userMessage.slice(0, 800)}"\nRespond firmly in ${body.partner.name}'s national interest. Decide REJECTED, COUNTER_OFFER, NEGOTIATING, or ACCEPTED.`
      : `${body.player.leaderName} opens the summit saying: "${body.userMessage.slice(0, 800)}"\nRespond firmly in ${body.partner.name}'s national interest. Decide REJECTED, COUNTER_OFFER, NEGOTIATING, or ACCEPTED.`;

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
      decision?: 'ACCEPTED' | 'COUNTER_OFFER' | 'REJECTED' | 'NEGOTIATING';
      relationDelta: number;
      hasDeal: boolean;
      deal?: Record<string, unknown>;
    };

    const decision = parsed.decision || (parsed.hasDeal ? 'ACCEPTED' : 'NEGOTIATING');
    res.json({
      reply: parsed.reply,
      mood: parsed.mood || 'PRAGMATIC',
      decision,
      relationDelta: Math.max(-10, Math.min(12, Number(parsed.relationDelta) || 0)),
      deal: parsed.hasDeal && decision !== 'REJECTED' && parsed.deal ? parsed.deal : undefined,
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
      description: '2 to 3 concise in-character responses from member leaders expressing their distinct national interests (some can disagree or push back!).',
      items: {
        type: 'object',
        properties: {
          countryId: { type: 'string' },
          mood: { type: 'string', enum: ['WARM', 'PRAGMATIC', 'CAUTIOUS', 'FIRM', 'HOSTILE'] },
          decision: { type: 'string', enum: ['ACCEPTED', 'COUNTER_OFFER', 'REJECTED', 'NEGOTIATING'] },
          text: { type: 'string', description: '1-2 crisp sentences matching English/Hinglish/Hindi style.' },
        },
        required: ['countryId', 'text', 'decision'],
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
      members: Array<{
        id: string;
        name: string;
        leaderName: string;
        leaderTitle: string;
        leaderStyle: string;
        bondScore?: number;
        oilRole?: string;
        chipRole?: string;
      }>;
      history?: Array<{ senderName: string; text: string }>;
    };

    if (!body?.userMessage || !body?.members?.length || !body?.player?.id) {
      res.status(400).json({ error: 'Invalid group chat payload.' });
      return;
    }

    const ai = getGeminiClient();
    const roster = body.members
      .map(
        (m) =>
          `- ${m.id}: ${m.leaderTitle} ${m.leaderName} of ${m.name} (Style: ${m.leaderStyle}, Bond: ${m.bondScore ?? 0}, Oil: ${m.oilRole ?? 'balanced'}, Chips: ${m.chipRole ?? 'balanced'})`
      )
      .join('\n');
    const hist = (body.history || [])
      .slice(-8)
      .map((h) => `${h.senderName}: ${h.text}`)
      .join('\n');

    const sys = `You are simulating a realistic multilateral GROUP SUMMIT for "${body.groupName}" (purpose: ${body.purpose}, current shared tariff: ${body.sharedTariffPct ?? 18}%) in ${body.year} Q${body.quarter}.
Player Leader: ${body.player.leaderName} (${body.player.name}).
Other Member States:
${roster}

CRITICAL REALISM RULES — NO YES-MAN CHORUS:
- Have 2 or 3 distinct member leaders reply using their exact countryId.
- Leaders must represent CONFLICTING NATIONAL INTERESTS!
  * Exporters love higher prices & supply withholding; IMPORTERS strongly push back / reject expensive withholding or price hikes because it hurts their citizens & inflation!
  * Tariff cuts lower customs revenue — cautious nations demand gradual cuts (e.g., 18% -> 14%, not 0%) unless compensated.
  * Defense pacts get rejected or delayed by low-bond/cautious nations.
- Each reply must set "decision": ACCEPTED, COUNTER_OFFER, REJECTED, or NEGOTIATING honestly.
- Only set "hasDeal": true when a majority compromise is actually reachable (never automatically when everyone rejects it).
- Match the player's language (English, Hinglish, or Hindi). Keep each leader's line sharp (1-2 sentences).`;

    const prompt = hist
      ? `Recent group chat:\n${hist}\n\n${body.player.leaderName} says: "${body.userMessage.slice(0, 700)}"\nGenerate 2-3 self-interested member replies (with realistic disagreement if interests clash) and optionally table a compromise deal.`
      : `${body.player.leaderName} opens the group chat saying: "${body.userMessage.slice(0, 700)}"\nGenerate 2-3 self-interested member replies (with realistic disagreement if interests clash) and optionally table a compromise deal.`;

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
      replies: Array<{ countryId: string; mood?: string; decision?: string; text: string }>;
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
