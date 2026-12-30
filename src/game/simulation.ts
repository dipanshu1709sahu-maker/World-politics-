import {
  ActiveWar,
  BilateralRelation,
  CommodityId,
  Country,
  CountryGroup,
  DefenseTechId,
  ElectionState,
  GameState,
  GroupMessage,
  GroupProposedDeal,
  GroupPurpose,
  MarketState,
  NewsItem,
  PriceDeal,
  ProposedDeal,
  SalesRecord,
  TradeRequest,
  TradeRoute,
  TreatyType,
  UNResolution,
  UNResolutionType,
  WeaponType,
} from './types';
import {
  COMMODITIES,
  COMMODITY_MAP,
  computeMilitaryPower,
  createInitialArmsLog,
  createInitialCountries,
  createInitialNews,
  createInitialRelations,
  createInitialResolutions,
  createInitialWars,
  DEFENSE_TECHS,
  getStartingTechs,
  relKey,
  WEAPON_CATALOG,
  WEAPON_REQUIRED_TECH,
} from './worldData';

const SAVE_KEY = 'global_mandate_save_v1';

export function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function getRelation(
  relations: Record<string, BilateralRelation>,
  a: string,
  b: string
): BilateralRelation {
  return (
    relations[relKey(a, b)] || {
      score: 0,
      tariff: 18,
      treaties: [],
      lastVisitTurn: null,
      visitsCount: 0,
      armsSoldFromAToB: 0,
      proxyBacked: false,
    }
  );
}

export function calculateTariffBreakdown(goodsValueB: number, tariffPct: number): {
  goodsValueB: number;
  tariffPct: number;
  tariffDutyB: number;
  totalWithTariffB: number;
} {
  const safeGoods = Number(Math.max(0, goodsValueB).toFixed(2));
  const safeTariff = clamp(Math.round(tariffPct), 0, 50);
  const tariffDutyB = Number((safeGoods * (safeTariff / 100)).toFixed(2));
  const totalWithTariffB = Number((safeGoods + tariffDutyB).toFixed(2));
  return { goodsValueB: safeGoods, tariffPct: safeTariff, tariffDutyB, totalWithTariffB };
}

export function computeGlobalSupplyDemand(
  countries: Record<string, Country>,
  wars: ActiveWar[]
): {
  supply: Record<CommodityId, number>;
  rawSupply: Record<CommodityId, number>;
  withheldSupply: Record<CommodityId, number>;
  demand: Record<CommodityId, number>;
} {
  const warCountries = new Set<string>();
  for (const w of wars) {
    warCountries.add(w.attackerId);
    warCountries.add(w.defenderId);
  }

  const supply = {} as Record<CommodityId, number>;
  const rawSupply = {} as Record<CommodityId, number>;
  const withheldSupply = {} as Record<CommodityId, number>;
  const demand = {} as Record<CommodityId, number>;

  for (const com of COMMODITIES) {
    let raw = 0;
    let withheld = 0;
    let d = 0;
    for (const c of Object.values(countries)) {
      const atWarPenalty = warCountries.has(c.id) && com.id !== 'defense_tech' ? 0.78 : 1;
      const warDemandBoost = warCountries.has(c.id) && (com.id === 'defense_tech' || com.id === 'oil_gas') ? 1.4 : 1;
      const prod = (c.economy.factories[com.id] || 0) * atWarPenalty;
      const domDem = (c.economy.demand[com.id] || 0) * warDemandBoost;
      const surplus = Math.max(0, prod - domDem);
      const holdRatio = clamp((c.economy.withholdPct?.[com.id] || 0) / 100, 0, 0.85);
      // Nations can hold back surplus (and major producers can also curtail part of supply)
      const heldUnits = surplus > 0 ? surplus * holdRatio : 0;

      raw += prod;
      withheld += heldUnits;
      d += domDem;
    }
    rawSupply[com.id] = Math.round(raw);
    withheldSupply[com.id] = Math.round(withheld);
    supply[com.id] = Math.max(10, Math.round(raw - withheld));
    demand[com.id] = Math.round(d);
  }

  return { supply, rawSupply, withheldSupply, demand };
}

export function computeCommodityPrice(
  basePrice: number,
  sup: number,
  dem: number,
  priceDeals: PriceDeal[] = [],
  commodity?: CommodityId
): number {
  const ratio = dem / Math.max(1, sup);
  let calc = basePrice * clamp(Math.pow(ratio, 1.1), 0.35, 2.8);
  // Active bilateral or group/cartel price deals pull global rate toward agreed target
  if (commodity && priceDeals.length > 0) {
    const active = priceDeals.filter((d) => d.commodity === commodity);
    if (active.length > 0) {
      const avgTarget = active.reduce((s, d) => s + d.targetPriceM, 0) / active.length;
      const weight = clamp(0.35 + active.length * 0.12, 0.35, 0.65);
      calc = calc * (1 - weight) + avgTarget * weight;
    }
  }
  return Number(clamp(calc, basePrice * 0.35, basePrice * 2.8).toFixed(1));
}

export function createInitialMarket(
  countries: Record<string, Country>,
  wars: ActiveWar[]
): MarketState {
  const { supply, rawSupply, withheldSupply, demand } = computeGlobalSupplyDemand(countries, wars);
  const prices = {} as Record<CommodityId, number>;
  const prevPrices = {} as Record<CommodityId, number>;
  const priceHistory = {} as Record<CommodityId, number[]>;

  for (const com of COMMODITIES) {
    const p = computeCommodityPrice(com.basePrice, supply[com.id], demand[com.id]);
    prices[com.id] = p;
    prevPrices[com.id] = com.basePrice;
    priceHistory[com.id] = [
      Number((com.basePrice * 0.96).toFixed(1)),
      Number((com.basePrice * 1.02).toFixed(1)),
      Number((com.basePrice * 0.99).toFixed(1)),
      p,
    ];
  }

  return {
    prices,
    prevPrices,
    globalSupply: supply,
    rawSupply,
    withheldSupply,
    globalDemand: demand,
    priceHistory,
  };
}

export function buildTradeRoutes(
  countries: Record<string, Country>,
  market: MarketState,
  relations: Record<string, BilateralRelation>,
  existingRoutes: TradeRoute[] = [],
  playerCountryId = ''
): TradeRoute[] {
  // Keep all player-accepted manual trade contracts intact!
  const manual = existingRoutes.filter((r) => r.manualContract);
  const routes: TradeRoute[] = manual.map((r) => {
    const rel = getRelation(relations, r.sellerId, r.buyerId);
    const val = Number(((r.volume * market.prices[r.commodity]) / 1000 * (1 - rel.tariff * 0.004)).toFixed(2));
    return { ...r, tariffPct: rel.tariff, valueB: Math.max(0.15, val) };
  });

  // Auto-simulate ONLY non-player AI-to-AI background routes so world market stays realistic
  const ids = Object.keys(countries).filter((id) => id !== playerCountryId);

  for (const com of COMMODITIES) {
    const exporters = ids
      .map((id) => ({
        id,
        surplus: (countries[id].economy.factories[com.id] || 0) - (countries[id].economy.demand[com.id] || 0),
      }))
      .filter((x) => x.surplus > 2)
      .sort((a, b) => b.surplus - a.surplus);

    const importers = ids
      .map((id) => ({
        id,
        deficit: (countries[id].economy.demand[com.id] || 0) - (countries[id].economy.factories[com.id] || 0),
      }))
      .filter((x) => x.deficit > 2)
      .sort((a, b) => b.deficit - a.deficit);

    const remainingDeficit = new Map(importers.map((i) => [i.id, i.deficit]));

    for (const exp of exporters.slice(0, 8)) {
      let rem = exp.surplus;
      const rankedBuyers = importers
        .filter((imp) => imp.id !== exp.id && (remainingDeficit.get(imp.id) || 0) > 1)
        .map((imp) => {
          const rel = getRelation(relations, exp.id, imp.id);
          const sanctioned = rel.treaties.includes('SANCTIONS');
          const pact = rel.treaties.includes('TRADE_PACT');
          const affinity = (sanctioned ? -200 : 0) + rel.score + (pact ? 35 : 0) - rel.tariff * 1.4;
          return { ...imp, rel, sanctioned, pact, affinity };
        })
        .filter((x) => !x.sanctioned)
        .sort((a, b) => b.affinity - a.affinity);

      for (const buyer of rankedBuyers.slice(0, 2)) {
        if (rem < 2) break;
        const bNeed = remainingDeficit.get(buyer.id) || 0;
        const vol = Math.min(rem, bNeed, Math.max(3, Math.round(exp.surplus * 0.45)));
        if (vol < 2) continue;
        rem -= vol;
        remainingDeficit.set(buyer.id, Math.max(0, bNeed - vol));
        const valueB = Number(((vol * market.prices[com.id]) / 1000 * (buyer.pact ? 1.15 : 1) * (1 - buyer.rel.tariff * 0.004)).toFixed(2));
        routes.push({
          id: `${exp.id}_${buyer.id}_${com.id}`,
          sellerId: exp.id,
          buyerId: buyer.id,
          commodity: com.id,
          volume: vol,
          valueB: Math.max(0.2, valueB),
          tariffPct: buyer.rel.tariff,
          isPactBoosted: buyer.pact,
        });
      }
    }
  }

  return routes.sort((a, b) => b.valueB - a.valueB);
}

export function generateIncomingTradeRequests(
  countries: Record<string, Country>,
  market: MarketState,
  relations: Record<string, BilateralRelation>,
  playerId: string,
  turn: number,
  count = 3
): TradeRequest[] {
  const p = countries[playerId];
  if (!p) return [];
  const reqs: TradeRequest[] = [];
  const partners = Object.values(countries).filter(
    (c) => c.id !== playerId && !getRelation(relations, playerId, c.id).treaties.includes('SANCTIONS')
  );
  if (partners.length === 0) return [];

  // 1. Countries asking to BUY commodities where player has REAL WAREHOUSE STOCK!
  const playerSellable = COMMODITIES.filter(
    (com) => Math.floor(p.economy.warehouse?.[com.id] || 0) >= 4
  );
  // 2. Countries offering to SELL commodities where player has deficit AND partner has REAL WAREHOUSE STOCK!
  const playerDeficits = COMMODITIES.filter(
    (com) => (p.economy.demand[com.id] || 0) >= (p.economy.factories[com.id] || 0) * 0.85
  );

  for (let i = 0; i < count; i++) {
    const wantToBuy = (i % 2 === 0 && playerSellable.length > 0) || playerDeficits.length === 0;
    if (wantToBuy && playerSellable.length > 0) {
      const com = playerSellable[Math.floor(Math.random() * playerSellable.length)];
      const buyers = partners
        .filter((c) => (c.economy.demand[com.id] || 0) > (c.economy.factories[com.id] || 0))
        .sort(() => Math.random() - 0.5);
      const partner = buyers[0] || partners[Math.floor(Math.random() * partners.length)];
      const whStock = Math.floor(p.economy.warehouse?.[com.id] || 0);
      const qty = clamp(Math.round(3 + Math.random() * Math.min(14, Math.max(3, Math.floor(whStock * 0.5)))), 3, Math.min(18, whStock));
      const priceM = Number((market.prices[com.id] * (0.94 + Math.random() * 0.14)).toFixed(1));
      const rawGoodsB = Number(Math.max(0.8, (qty * priceM) / 1000 * 1.6).toFixed(2));
      const rel = getRelation(relations, p.id, partner.id);
      const tb = calculateTariffBreakdown(rawGoodsB, rel.tariff);
      reqs.push({
        id: uid('tr'),
        turn,
        direction: 'INCOMING',
        kind: 'BUY_FROM_PLAYER',
        partnerId: partner.id,
        commodity: com.id,
        quantity: qty,
        pricePerUnitM: priceM,
        goodsValueB: tb.goodsValueB,
        tariffPct: tb.tariffPct,
        tariffDutyB: tb.tariffDutyB,
        totalValueB: tb.goodsValueB, // Exporter receives goods value; buyer pays duty to their customs
        status: 'PENDING',
        note: `${partner.name} needs ${qty} ${com.unit} of ${com.name} (tariff ${tb.tariffPct}% = $${tb.tariffDutyB}B customs).`,
      });
    } else if (playerDeficits.length > 0) {
      const com = playerDeficits[Math.floor(Math.random() * playerDeficits.length)];
      const sellers = partners
        .filter((c) => Math.floor(c.economy.warehouse?.[com.id] || 0) >= 4)
        .sort(() => Math.random() - 0.5);
      const partner = sellers[0];
      if (!partner) continue;
      const pStock = Math.floor(partner.economy.warehouse?.[com.id] || 0);
      const qty = clamp(Math.round(3 + Math.random() * Math.min(10, pStock - 2)), 3, Math.min(14, pStock));
      const priceM = Number((market.prices[com.id] * (0.92 + Math.random() * 0.1)).toFixed(1));
      const rawGoodsB = Number(Math.max(0.7, (qty * priceM) / 1000 * 1.4).toFixed(2));
      const rel = getRelation(relations, p.id, partner.id);
      const tb = calculateTariffBreakdown(rawGoodsB, rel.tariff);
      reqs.push({
        id: uid('tr'),
        turn,
        direction: 'INCOMING',
        kind: 'SELL_TO_PLAYER',
        partnerId: partner.id,
        commodity: com.id,
        quantity: qty,
        pricePerUnitM: priceM,
        goodsValueB: tb.goodsValueB,
        tariffPct: tb.tariffPct,
        tariffDutyB: tb.tariffDutyB,
        totalValueB: tb.totalWithTariffB, // Importer pays goods + tariff duty
        status: 'PENDING',
        note: `${partner.name} offers ${qty} ${com.name} from warehouse (${tb.tariffPct}% import tariff = $${tb.tariffDutyB}B).`,
      });
    }
  }
  return reqs;
}

export function computeOverallScore(state: GameState): number {
  const player = state.countries[state.playerCountryId];
  if (!player) return 0;
  const gdpRankScore = Math.min(400, (player.economy.gdp / 30000) * 400);
  const milRankScore = Math.min(250, computeMilitaryPower(player.military) / 30);
  const happinessScore = player.economy.happiness * 2;
  const softScore = player.economy.softPower * 2.5;
  const colonies = Object.values(state.countries).filter((c) => c.colonyOf === player.id).length;
  const unBonus = player.isP5 ? 200 : state.unReformProgress * 1.5;
  return Math.round(gdpRankScore + milRankScore + happinessScore + softScore + unBonus + colonies * 85);
}

export function getGdpGrowthBreakdown(state: GameState): {
  factors: Array<{ label: string; labelHi: string; impact: number; detail: string }>;
  tips: Array<{ title: string; titleHi: string; actionTab: 'ECONOMY' | 'DEFENSE' | 'DIPLOMACY' | 'ELECTION'; actionLabel: string }>;
} {
  const p = state.countries[state.playerCountryId];
  const e = p.economy;
  const myExports = state.tradeRoutes
    .filter((r) => r.sellerId === p.id)
    .reduce((s, r) => s + r.valueB, 0);
  const atWar = state.wars.some((w) => w.attackerId === p.id || w.defenderId === p.id);
  const colonies = Object.values(state.countries).filter((c) => c.colonyOf === p.id);
  const oversupplied = COMMODITIES.filter(
    (c) => state.market.globalSupply[c.id] > state.market.globalDemand[c.id] * 1.15 && (e.factories[c.id] || 0) > 10
  );

  const exportBoost = Number(Math.min(4.2, (myExports / Math.max(100, e.gdp)) * 18).toFixed(1));
  const rdBoost = Number(((e.rdPct - 1.5) * 0.45).toFixed(1));
  const taxImpact = Number((-(e.taxRate - 22) * 0.09).toFixed(1));
  const inflationImpact = Number((-(Math.max(0, e.inflation - 3)) * 0.14).toFixed(1));
  const warImpact = atWar ? -2.2 : 0;
  const colonyBoost = Number((colonies.length * 0.6).toFixed(1));

  const factors = [
    { label: 'Export Contracts & Trade', labelHi: 'एक्सपोर्ट और व्यापार समझौते', impact: exportBoost, detail: `$${myExports.toFixed(1)}B quarterly contracts active` },
    { label: 'R&D & Innovation Spending', labelHi: 'R&D और रिसर्च बजट', impact: rdBoost, detail: `Currently ${e.rdPct.toFixed(1)}% of GDP` },
    { label: 'Corporate Tax Rate', labelHi: 'टैक्स दर का असर', impact: taxImpact, detail: `Currently ${e.taxRate}% (below 22% speeds growth)` },
    { label: 'Inflation Pressure', labelHi: 'महंगाई (Inflation) दबाव', impact: inflationImpact, detail: `Currently ${e.inflation.toFixed(1)}%` },
    { label: 'Active War Disruption', labelHi: 'युद्ध का अर्थव्यवस्था पर असर', impact: warImpact, detail: atWar ? 'Factories & supply chains damaged by active war' : 'No active wars hurting growth' },
    ...(colonyBoost > 0
      ? [{ label: 'Colony Tribute & Resources', labelHi: 'कॉलोनी से राजस्व', impact: colonyBoost, detail: `${colonies.length} captured nation(s)` }]
      : []),
  ];

  const tips: Array<{ title: string; titleHi: string; actionTab: 'ECONOMY' | 'DEFENSE' | 'DIPLOMACY' | 'ELECTION'; actionLabel: string }> = [];
  if (state.tradeRequests.some((r) => r.status === 'PENDING')) {
    tips.push({
      title: 'Accept incoming Trade Requests to earn immediate export income & GDP boost.',
      titleHi: 'आए हुए Trade Requests स्वीकार करें ताकि एक्सपोर्ट और GDP तुरंत बढ़े।',
      actionTab: 'ECONOMY',
      actionLabel: 'Open Trade Desk',
    });
  }
  if (e.taxRate > 20) {
    tips.push({
      title: `Lower Tax Rate (currently ${e.taxRate}%) toward 16–18% to attract private factory investment.`,
      titleHi: `टैक्स दर (${e.taxRate}%) को घटाकर 16–18% करें ताकि बिज़नेस तेज़ी से बढ़े।`,
      actionTab: 'ECONOMY',
      actionLabel: 'Adjust Sliders',
    });
  }
  if (oversupplied.length > 0) {
    tips.push({
      title: `Avoid overbuilding ${oversupplied[0].name} (prices falling from surplus). Build Semiconductor/Pharma/Defense factories instead.`,
      titleHi: `${oversupplied[0].name} ज़्यादा बन रहा है (रेट गिर रहा है)। Semiconductor या Pharma फैक्ट्री लगाएं।`,
      actionTab: 'ECONOMY',
      actionLabel: 'Balance Factories',
    });
  }
  if (e.rdPct < 2.8) {
    tips.push({
      title: `Raise R&D Budget (${e.rdPct.toFixed(1)}%) to boost both GDP growth and weapon research points.`,
      titleHi: `R&D बजट बढ़ाएं (${e.rdPct.toFixed(1)}%) — इससे GDP और हथियार रिसर्च दोनों तेज़ होंगे।`,
      actionTab: 'ECONOMY',
      actionLabel: 'Boost R&D',
    });
  }
  if (atWar) {
    tips.push({
      title: 'End your active war (win or sign ceasefire) to stop the -2.2% wartime GDP drag and army attrition.',
      titleHi: 'चल रहा युद्ध खत्म करें (जीतें या सीज़फायर करें) ताकि GDP और सेना को नुकसान रुके।',
      actionTab: 'DEFENSE',
      actionLabel: 'Open War Room',
    });
  }
  if (tips.length < 3) {
    tips.push({
      title: 'Sign Trade Pacts or Joint Factories during State Visit summits with USA, Japan, UAE, or EU.',
      titleHi: 'USA, Japan, UAE या EU नेताओं के साथ State Visit में Trade Pact और Joint Factory साइन करें।',
      actionTab: 'DIPLOMACY',
      actionLabel: 'Visit Leaders',
    });
  }

  return { factors, tips };
}

export function createNewGame(
  playerCountryId = 'IND',
  difficulty: GameState['difficulty'] = 'REALISTIC',
  language: 'en' | 'hi' = 'en'
): GameState {
  const countries = createInitialCountries();
  for (const c of Object.values(countries)) {
    c.parties = c.parties.map((p, idx) => ({
      ...p,
      isPlayer: c.id === playerCountryId && idx === 0,
    }));
  }

  const relations = createInitialRelations(countries);
  const wars = createInitialWars();
  const market = createInitialMarket(countries, wars);
  const tradeRoutes = buildTradeRoutes(countries, market, relations, [], playerCountryId);
  const tradeRequests = generateIncomingTradeRequests(countries, market, relations, playerCountryId, 1, 4);
  const armsLog = createInitialArmsLog();
  const unResolutions = createInitialResolutions(countries);
  const player = countries[playerCountryId] || countries.IND;

  const election: ElectionState = {
    nextElectionTurn: 16,
    termsWon: 0,
    lastResultSummary: `Inaugurated as ${player.leaderTitle} of ${player.name} (${player.parties[0].support}% coalition share).`,
    parties: player.parties.map((p) => ({ ...p })),
    issueSalience: {
      economy: 30,
      jobs: 22,
      security: 18,
      happiness: 18,
      prestige: 12,
    },
    campaignActionsUsedThisYear: 0,
  };

  const baseSales: SalesRecord[] = tradeRoutes.slice(0, 12).map((r) => ({
    id: uid('sale'),
    turn: 1,
    year: 2026,
    quarter: 1,
    sellerId: r.sellerId,
    buyerId: r.buyerId,
    category: 'COMMODITY',
    itemName: COMMODITY_MAP[r.commodity].name,
    commodity: r.commodity,
    quantity: r.volume,
    unitPriceM: market.prices[r.commodity],
    totalValueB: r.valueB,
    tariffPct: r.tariffPct,
  }));

  const initialGroups: CountryGroup[] = [
    {
      id: 'grp_brics',
      name: 'Global South & BRICS Circle',
      purpose: 'TRADE',
      founderId: 'IND',
      memberIds: Array.from(new Set([playerCountryId, 'BRA', 'RUS', 'CHN', 'ZAF', 'ARE'])).filter((id) => Boolean(countries[id])),
      createdTurn: 1,
      sharedTariffPct: 18,
      messages: [
        {
          id: uid('gm'),
          senderId: 'BRA',
          senderName: countries.BRA?.leaderName || 'Brazil',
          senderFlag: countries.BRA?.flag || '🇧🇷',
          text: 'Welcome to our economic group! We can coordinate trade, set fair tariffs, or align supply prices together.',
          timestamp: '2026 Q1',
          mood: 'WARM',
        },
      ],
    },
    {
      id: 'grp_energy',
      name: 'Strategic Energy & Tech Forum',
      purpose: 'CARTEL',
      founderId: playerCountryId,
      memberIds: Array.from(new Set([playerCountryId, 'SAU', 'ARE', 'USA', 'JPN'])).filter((id) => Boolean(countries[id])),
      createdTurn: 1,
      sharedTariffPct: 18,
      messages: [
        {
          id: uid('gm'),
          senderId: 'SAU',
          senderName: countries.SAU?.leaderName || 'Saudi Arabia',
          senderFlag: countries.SAU?.flag || '🇸🇦',
          text: 'Supply discipline keeps oil and tech prices healthy. Propose a cartel price deal or withholding quota anytime.',
          timestamp: '2026 Q1',
          mood: 'PRAGMATIC',
        },
      ],
    },
  ];

  const baseState: GameState = {
    started: true,
    playerCountryId,
    turn: 1,
    year: 2026,
    quarter: 1,
    language,
    soundEnabled: true,
    countries,
    market,
    priceDeals: [],
    tradeRoutes,
    tradeRequests,
    salesLedger: baseSales,
    groups: initialGroups,
    relations,
    wars,
    pendingWarVictory: null,
    armsLog,
    unResolutions,
    activeResolutionId: unResolutions[0]?.id ?? null,
    unReformProgress: player.isP5 ? 100 : 38,
    election,
    news: createInitialNews(),
    visitArcs: [],
    visitSessions: {},
    victory: { state: 'PLAYING' },
    difficulty,
    score: 0,
    scoreHistory: [],
    tariffDefault18Applied: true,
  };

  baseState.score = computeOverallScore(baseState);
  baseState.scoreHistory = [baseState.score];
  return baseState;
}

export function saveGame(state: GameState): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function loadGame(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (!parsed || !parsed.countries || !parsed.playerCountryId) return null;
    const seedCountries = createInitialCountries();
    let added = false;
    for (const [id, c] of Object.entries(seedCountries)) {
      if (!parsed.countries[id]) {
        parsed.countries[id] = c;
        added = true;
      } else {
        if (!parsed.countries[id].unlockedTechs) parsed.countries[id].unlockedTechs = getStartingTechs(id);
        if (parsed.countries[id].researchPoints === undefined) parsed.countries[id].researchPoints = 20;
        if (parsed.countries[id].colonyOf === undefined) parsed.countries[id].colonyOf = null;
        if (!parsed.countries[id].economy.warehouse) {
          parsed.countries[id].economy.warehouse = { ...c.economy.warehouse };
        }
        if (!parsed.countries[id].economy.stockpiles) {
          parsed.countries[id].economy.stockpiles = { ...c.economy.stockpiles };
        }
        if (!parsed.countries[id].economy.withholdPct) {
          parsed.countries[id].economy.withholdPct = { ...c.economy.withholdPct };
        }
        if (!parsed.countries[id].economy.lastQuarterFlow) {
          parsed.countries[id].economy.lastQuarterFlow = { ...c.economy.lastQuarterFlow! };
        }
        if (parsed.countries[id].economy.populationGrowthPct === undefined) {
          parsed.countries[id].economy.populationGrowthPct = c.economy.populationGrowthPct ?? 0.6;
        }
      }
    }
    // One-time migration to universal 18% default tariff
    if (!parsed.tariffDefault18Applied) {
      for (const c of Object.values(parsed.countries)) {
        c.economy.tariffRate = 18;
      }
      for (const r of Object.values(parsed.relations)) {
        r.tariff = 18;
      }
      parsed.tariffDefault18Applied = true;
    }
    if (!parsed.market.rawSupply || !parsed.market.withheldSupply) {
      const sd = computeGlobalSupplyDemand(parsed.countries, parsed.wars || []);
      parsed.market.rawSupply = sd.rawSupply;
      parsed.market.withheldSupply = sd.withheldSupply;
      parsed.market.globalSupply = sd.supply;
    }
    if (!parsed.priceDeals) parsed.priceDeals = [];
    if (!parsed.salesLedger) parsed.salesLedger = [];
    if (!parsed.groups || parsed.groups.length === 0) {
      parsed.groups = [
        {
          id: 'grp_brics',
          name: 'Global South & BRICS Circle',
          purpose: 'TRADE',
          founderId: parsed.playerCountryId,
          memberIds: Array.from(new Set([parsed.playerCountryId, 'BRA', 'RUS', 'CHN', 'ZAF', 'ARE'])).filter((id) => Boolean(parsed.countries[id])),
          createdTurn: parsed.turn,
          sharedTariffPct: 18,
          messages: [],
        },
      ];
    }
    if (!parsed.tradeRequests) {
      parsed.tradeRequests = generateIncomingTradeRequests(
        parsed.countries,
        parsed.market,
        parsed.relations,
        parsed.playerCountryId,
        parsed.turn,
        3
      );
    }
    if (parsed.pendingWarVictory === undefined) parsed.pendingWarVictory = null;
    if (added) {
      const seedRels = createInitialRelations(parsed.countries);
      for (const [k, r] of Object.entries(seedRels)) {
        if (!parsed.relations[k]) parsed.relations[k] = r;
      }
      parsed.tradeRoutes = buildTradeRoutes(parsed.countries, parsed.market, parsed.relations, parsed.tradeRoutes, parsed.playerCountryId);
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearSavedGame(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}

function pushNews(
  state: GameState,
  category: NewsItem['category'],
  headline: string,
  detail: string,
  countryIds: string[] = []
): void {
  state.news.unshift({
    id: uid('news'),
    turn: state.turn,
    year: state.year,
    quarter: state.quarter,
    category,
    headline,
    detail,
    countryIds,
  });
  if (state.news.length > 52) {
    state.news = state.news.slice(0, 52);
  }
}

function cloneState(s: GameState): GameState {
  return JSON.parse(JSON.stringify(s)) as GameState;
}

function adjustRelation(
  relations: Record<string, BilateralRelation>,
  a: string,
  b: string,
  delta: number
): void {
  const k1 = relKey(a, b);
  const k2 = relKey(b, a);
  if (relations[k1]) relations[k1].score = clamp(relations[k1].score + delta, -100, 100);
  if (relations[k2]) relations[k2].score = clamp(relations[k2].score + delta, -100, 100);
}

function recordSale(
  state: GameState,
  entry: Omit<SalesRecord, 'id' | 'turn' | 'year' | 'quarter'>
): void {
  if (!state.salesLedger) state.salesLedger = [];
  state.salesLedger.unshift({
    id: uid('sale'),
    turn: state.turn,
    year: state.year,
    quarter: state.quarter,
    ...entry,
  });
  if (state.salesLedger.length > 200) {
    state.salesLedger = state.salesLedger.slice(0, 200);
  }
}

function refreshMarketSnapshot(state: GameState): void {
  const { supply, rawSupply, withheldSupply, demand } = computeGlobalSupplyDemand(state.countries, state.wars);
  state.market.rawSupply = rawSupply;
  state.market.withheldSupply = withheldSupply;
  state.market.globalSupply = supply;
  state.market.globalDemand = demand;
  for (const com of COMMODITIES) {
    state.market.prices[com.id] = computeCommodityPrice(
      com.basePrice,
      supply[com.id],
      demand[com.id],
      state.priceDeals || [],
      com.id
    );
  }
  state.tradeRoutes = buildTradeRoutes(
    state.countries,
    state.market,
    state.relations,
    state.tradeRoutes,
    state.playerCountryId
  );
}

// =========================================================================
// SUPPLY STOCKPILING, CARTEL PRICE DEALS & CUSTOM GROUPS
// =========================================================================

export function setWithholdPct(
  state: GameState,
  commodity: CommodityId,
  pct: number
): { next: GameState; ok: boolean; msg: string } {
  const next = cloneState(state);
  const p = next.countries[next.playerCountryId];
  const com = COMMODITY_MAP[commodity];
  const clamped = clamp(Math.round(pct), 0, 80);
  p.economy.withholdPct[commodity] = clamped;

  refreshMarketSnapshot(next);
  const newPrice = next.market.prices[commodity];
  if (clamped >= 40) {
    pushNews(
      next,
      'MARKET',
      `${p.name} Holds Back ${clamped}% of ${com.name} Exports`,
      `Tighter supply lifts global ${com.name} price to $${newPrice}M/unit.`,
      [p.id]
    );
  }
  return {
    next,
    ok: true,
    msg:
      clamped > 0
        ? `Strategic Reserve Lock set to ${clamped}% for ${com.name}. New quarterly surplus will be locked off-market (rate now $${newPrice}M/unit).`
        : `Reserve Lock turned off for ${com.name}. Full quarterly surplus goes straight to sellable warehouse ($${newPrice}M/unit).`,
  };
}

export function moveReserveToWarehouse(
  state: GameState,
  commodity: CommodityId
): { next: GameState; ok: boolean; msg: string } {
  const next = cloneState(state);
  const p = next.countries[next.playerCountryId];
  const com = COMMODITY_MAP[commodity];
  const locked = Math.floor(p.economy.stockpiles[commodity] || 0);
  if (locked < 1) {
    return { next: state, ok: false, msg: `Strategic Reserve Vault has 0 ${com.name} units to unlock.` };
  }
  const moveQty = Math.max(1, Math.round(locked * 0.5));
  p.economy.stockpiles[commodity] = Math.max(0, locked - moveQty);
  p.economy.warehouse[commodity] = Math.min(999, Math.floor(p.economy.warehouse[commodity] || 0) + moveQty);
  p.economy.withholdPct[commodity] = 0;
  refreshMarketSnapshot(next);
  return {
    next,
    ok: true,
    msg: `Unlocked ${moveQty} ${com.name} from Strategic Reserve into your Warehouse (ready to sell!).`,
  };
}

export function releaseStockpile(
  state: GameState,
  commodity: CommodityId
): { next: GameState; ok: boolean; msg: string } {
  const next = cloneState(state);
  const p = next.countries[next.playerCountryId];
  const com = COMMODITY_MAP[commodity];
  const reserve = Math.floor(p.economy.stockpiles[commodity] || 0);
  if (reserve < 2) {
    return { next: state, ok: false, msg: `No ${com.name} reserve in Strategic Vault to sell yet.` };
  }
  const sellUnits = Math.max(2, Math.round(reserve * 0.5));
  const priceM = next.market.prices[commodity];
  const revenueB = Number(Math.max(0.8, (sellUnits * priceM) / 1000 * 1.4).toFixed(2));
  p.economy.stockpiles[commodity] = Math.max(0, reserve - sellUnits);
  p.economy.treasury = Number((p.economy.treasury + revenueB).toFixed(1));
  p.economy.withholdPct[commodity] = 0;

  // Release eases price slightly
  next.market.prices[commodity] = Number(
    clamp(priceM * 0.92, com.basePrice * 0.35, com.basePrice * 2.8).toFixed(1)
  );
  recordSale(next, {
    sellerId: p.id,
    buyerId: 'MARKET',
    category: 'COMMODITY',
    itemName: `${com.name} (Reserve Release)`,
    commodity,
    quantity: sellUnits,
    unitPriceM: priceM,
    goodsValueB: revenueB,
    tariffDutyB: 0,
    totalValueB: revenueB,
    tariffPct: 0,
  });
  pushNews(
    next,
    'MARKET',
    `${p.name} Releases ${sellUnits} ${com.name} From Strategic Reserve`,
    `Cash earned: +$${revenueB}B. Global rate eased to $${next.market.prices[commodity]}M/unit.`,
    [p.id]
  );
  return {
    next,
    ok: true,
    msg: `Sold ${sellUnits} ${com.name} from Reserve Vault (+$${revenueB}B). Global price eased to $${next.market.prices[commodity]}M.`,
  };
}

export function proposePriceDeal(
  state: GameState,
  partnerId: string,
  commodity: CommodityId,
  targetPriceM: number,
  customLabel?: string
): { next: GameState; ok: boolean; msg: string } {
  const next = cloneState(state);
  const p = next.countries[next.playerCountryId];
  const partner = next.countries[partnerId];
  if (!partner || partner.id === p.id) return { next: state, ok: false, msg: 'Select another nation.' };
  const rel = getRelation(next.relations, p.id, partner.id);
  if (rel.score < -30) {
    return { next: state, ok: false, msg: `${partner.name} declined price coordination due to low bond (${rel.score}).` };
  }
  const com = COMMODITY_MAP[commodity];
  const safeTarget = Number(clamp(targetPriceM, com.basePrice * 0.45, com.basePrice * 2.5).toFixed(1));
  if (!next.priceDeals) next.priceDeals = [];
  next.priceDeals.unshift({
    id: uid('pdeal'),
    commodity,
    targetPriceM: safeTarget,
    partyIds: [p.id, partner.id],
    label: customLabel || `${p.id}–${partner.id} ${com.name} Price Accord`,
    createdTurn: next.turn,
    expiresTurn: next.turn + 8,
  });
  next.priceDeals = next.priceDeals.slice(0, 14);
  refreshMarketSnapshot(next);
  adjustRelation(next.relations, p.id, partner.id, 6);

  pushNews(
    next,
    'MARKET',
    `${p.name} & ${partner.name} Sign ${com.name} Price Deal ($${safeTarget}M)`,
    `Bilateral pricing accord shifts global market price to $${next.market.prices[commodity]}M/unit for 8 quarters.`,
    [p.id, partner.id]
  );
  return {
    next,
    ok: true,
    msg: `Price deal signed! ${com.name} shifted toward $${safeTarget}M (now $${next.market.prices[commodity]}M/unit).`,
  };
}

export function createGroup(
  state: GameState,
  name: string,
  purpose: GroupPurpose,
  memberIds: string[]
): { next: GameState; ok: boolean; msg: string; groupId?: string } {
  const cleanName = name.trim();
  if (cleanName.length < 2) return { next: state, ok: false, msg: 'Enter a group name (min 2 chars).' };
  const next = cloneState(state);
  const p = next.countries[next.playerCountryId];
  const members = Array.from(new Set([p.id, ...memberIds.filter((id) => Boolean(next.countries[id]))]));
  if (members.length < 2) {
    return { next: state, ok: false, msg: 'Select at least 1 other country to form a group.' };
  }
  const group: CountryGroup = {
    id: uid('grp'),
    name: cleanName.slice(0, 48),
    purpose,
    founderId: p.id,
    memberIds: members,
    createdTurn: next.turn,
    sharedTariffPct: 18,
    messages: [
      {
        id: uid('gm'),
        senderId: members[1],
        senderName: next.countries[members[1]].leaderName,
        senderFlag: next.countries[members[1]].flag,
        text: `Glad to join "${cleanName}". Let's coordinate our ${purpose.toLowerCase()} policy, tariffs, or supply pricing here.`,
        timestamp: `${next.year} Q${next.quarter}`,
        mood: 'WARM',
      },
    ],
  };
  if (!next.groups) next.groups = [];
  next.groups.unshift(group);
  for (const mId of members) {
    if (mId !== p.id) adjustRelation(next.relations, p.id, mId, 4);
  }
  pushNews(
    next,
    'GROUP',
    `${p.name} Forms New Group: "${group.name}"`,
    `Founding members: ${members.map((id) => next.countries[id]?.name).join(', ')}.`,
    members
  );
  return { next, ok: true, msg: `Created group "${group.name}" with ${members.length} nations.`, groupId: group.id };
}

export function updateGroupMembers(
  state: GameState,
  groupId: string,
  memberIds: string[]
): GameState {
  const next = cloneState(state);
  const grp = next.groups.find((g) => g.id === groupId);
  if (!grp) return state;
  grp.memberIds = Array.from(new Set([next.playerCountryId, ...memberIds.filter((id) => Boolean(next.countries[id]))]));
  return next;
}

export function deleteGroup(state: GameState, groupId: string): GameState {
  const next = cloneState(state);
  next.groups = next.groups.filter((g) => g.id !== groupId);
  return next;
}

export function appendGroupMessage(state: GameState, groupId: string, msg: GroupMessage): GameState {
  const next = cloneState(state);
  const grp = next.groups.find((g) => g.id === groupId);
  if (!grp) return state;
  grp.messages.push(msg);
  if (grp.messages.length > 60) grp.messages = grp.messages.slice(-60);
  return next;
}

export function applyGroupDeal(
  state: GameState,
  groupId: string,
  deal: GroupProposedDeal
): { next: GameState; ok: boolean; msg: string } {
  const next = cloneState(state);
  const grp = next.groups.find((g) => g.id === groupId);
  if (!grp) return { next: state, ok: false, msg: 'Group not found.' };
  const p = next.countries[next.playerCountryId];
  const others = grp.memberIds.filter((id) => id !== p.id && next.countries[id]);

  if (deal.type === 'GROUP_TARIFF' && deal.tariffPct !== undefined) {
    const t = clamp(Math.round(deal.tariffPct), 0, 50);
    grp.sharedTariffPct = t;
    for (const a of grp.memberIds) {
      for (const b of grp.memberIds) {
        if (a === b) continue;
        const r = next.relations[relKey(a, b)];
        if (r) r.tariff = t;
      }
    }
    pushNews(next, 'GROUP', `${grp.name} Sets Shared Tariff at ${t}%`, `All ${grp.memberIds.length} member nations adopt a ${t}% internal tariff.`, grp.memberIds);
  } else if (deal.type === 'GROUP_PRICE_DEAL' && deal.commodity && deal.targetPriceM !== undefined) {
    const com = COMMODITY_MAP[deal.commodity];
    const safeTarget = Number(clamp(deal.targetPriceM, com.basePrice * 0.45, com.basePrice * 2.5).toFixed(1));
    if (!next.priceDeals) next.priceDeals = [];
    next.priceDeals.unshift({
      id: uid('pdeal'),
      commodity: deal.commodity,
      targetPriceM: safeTarget,
      partyIds: [...grp.memberIds],
      label: `${grp.name} ${com.name} Cartel ($${safeTarget}M)`,
      createdTurn: next.turn,
      expiresTurn: next.turn + 10,
    });
    refreshMarketSnapshot(next);
    pushNews(next, 'MARKET', `${grp.name} Fixes ${com.name} Target Price at $${safeTarget}M`, `Global rate moved to $${next.market.prices[deal.commodity]}M/unit.`, grp.memberIds);
  } else if (deal.type === 'GROUP_WITHHOLD' && deal.commodity && deal.withholdPct !== undefined) {
    const hold = clamp(Math.round(deal.withholdPct), 0, 75);
    for (const id of grp.memberIds) {
      const c = next.countries[id];
      if (c) c.economy.withholdPct[deal.commodity] = hold;
    }
    refreshMarketSnapshot(next);
    pushNews(next, 'MARKET', `${grp.name} Withholds ${hold}% of ${COMMODITY_MAP[deal.commodity].name} Supply`, `Coordinated stockpiling pushes price to $${next.market.prices[deal.commodity]}M/unit.`, grp.memberIds);
  } else if (deal.type === 'GROUP_TRADE_PACT') {
    for (const a of grp.memberIds) {
      for (const b of grp.memberIds) {
        if (a === b) continue;
        const r = next.relations[relKey(a, b)];
        if (r && !r.treaties.includes('TRADE_PACT')) r.treaties.push('TRADE_PACT');
      }
    }
    pushNews(next, 'GROUP', `${grp.name} Signs Group Free-Trade Accord`, `All members deepen commercial cooperation.`, grp.memberIds);
  } else if (deal.type === 'GROUP_DEFENSE_PACT') {
    for (const a of grp.memberIds) {
      for (const b of grp.memberIds) {
        if (a === b) continue;
        const r = next.relations[relKey(a, b)];
        if (r && !r.treaties.includes('DEFENSE_PACT')) r.treaties.push('DEFENSE_PACT');
      }
    }
    pushNews(next, 'GROUP', `${grp.name} Ratifies Mutual Defense Pact`, `Joint deterrence pact binds ${grp.memberIds.length} member nations.`, grp.memberIds);
  }

  for (const id of others) {
    adjustRelation(next.relations, p.id, id, deal.relationDelta || 8);
  }
  grp.messages = grp.messages.map((m) =>
    m.proposedDeal?.id === deal.id
      ? { ...m, proposedDeal: { ...m.proposedDeal, accepted: true } }
      : m
  );
  next.tradeRoutes = buildTradeRoutes(next.countries, next.market, next.relations, next.tradeRoutes, next.playerCountryId);
  return { next, ok: true, msg: `Ratified group agreement: ${deal.title}` };
}

// =========================================================================
// MANUAL TRADE REQUESTS
// =========================================================================

export function acceptTradeRequest(state: GameState, requestId: string): { next: GameState; ok: boolean; msg: string } {
  const next = cloneState(state);
  const req = next.tradeRequests.find((r) => r.id === requestId && r.status === 'PENDING');
  if (!req) return { next: state, ok: false, msg: 'Trade request not found or already handled.' };
  const p = next.countries[next.playerCountryId];
  const partner = next.countries[req.partnerId];
  if (!partner) return { next: state, ok: false, msg: 'Partner not found.' };
  const com = COMMODITY_MAP[req.commodity];
  const relUsed = getRelation(next.relations, p.id, partner.id);
  const baseGoodsB = req.goodsValueB ?? req.totalValueB;
  const tb = calculateTariffBreakdown(baseGoodsB, req.tariffPct ?? relUsed.tariff);

  if (req.kind === 'BUY_FROM_PLAYER') {
    const whAvail = Math.floor(p.economy.warehouse?.[req.commodity] || 0);
    if (whAvail < req.quantity) {
      return {
        next: state,
        ok: false,
        msg: `Warehouse only has ${whAvail} ${com.name} (need ${req.quantity}). Wait for next quarter production or unlock Strategic Reserve!`,
      };
    }
    // REAL WAREHOUSE DEDUCTION — cannot sell the same stock twice!
    p.economy.warehouse[req.commodity] = Math.max(0, whAvail - req.quantity);
    partner.economy.warehouse[req.commodity] = Math.min(999, Math.floor(partner.economy.warehouse?.[req.commodity] || 0) + req.quantity);
    p.economy.treasury = Number((p.economy.treasury + tb.goodsValueB).toFixed(1));
    partner.economy.treasury = Math.max(0, Number((partner.economy.treasury - tb.goodsValueB).toFixed(1)));
    next.tradeRoutes.unshift({
      id: uid('contract'),
      sellerId: p.id,
      buyerId: partner.id,
      commodity: req.commodity,
      volume: req.quantity,
      valueB: tb.goodsValueB,
      tariffPct: tb.tariffPct,
      isPactBoosted: relUsed.treaties.includes('TRADE_PACT'),
      manualContract: true,
    });
  } else {
    const partnerWh = Math.floor(partner.economy.warehouse?.[req.commodity] || 0);
    if (partnerWh < req.quantity) {
      return { next: state, ok: false, msg: `${partner.name}'s warehouse ran out of ${com.name} (only ${partnerWh} left).` };
    }
    if (p.economy.treasury < tb.totalWithTariffB) {
      return { next: state, ok: false, msg: `Need $${tb.totalWithTariffB}B (goods $${tb.goodsValueB}B + ${tb.tariffPct}% tariff $${tb.tariffDutyB}B).` };
    }
    // Deduct from seller warehouse, add to player warehouse!
    partner.economy.warehouse[req.commodity] = Math.max(0, partnerWh - req.quantity);
    p.economy.warehouse[req.commodity] = Math.min(999, Math.floor(p.economy.warehouse?.[req.commodity] || 0) + req.quantity);
    // Player pays goods to seller; tariff duty goes into player's customs treasury (net cost = goods, shown transparently)
    p.economy.treasury = Number((p.economy.treasury - tb.goodsValueB).toFixed(1));
    partner.economy.treasury = Number((partner.economy.treasury + tb.goodsValueB).toFixed(1));
    p.economy.happiness = clamp(Number((p.economy.happiness + 0.6).toFixed(1)), 5, 100);
    next.tradeRoutes.unshift({
      id: uid('contract'),
      sellerId: partner.id,
      buyerId: p.id,
      commodity: req.commodity,
      volume: req.quantity,
      valueB: tb.goodsValueB,
      tariffPct: tb.tariffPct,
      isPactBoosted: relUsed.treaties.includes('TRADE_PACT'),
      manualContract: true,
    });
  }

  req.status = 'ACCEPTED';
  recordSale(next, {
    sellerId: req.kind === 'BUY_FROM_PLAYER' ? p.id : partner.id,
    buyerId: req.kind === 'BUY_FROM_PLAYER' ? partner.id : p.id,
    category: 'COMMODITY',
    itemName: com.name,
    commodity: req.commodity,
    quantity: req.quantity,
    unitPriceM: req.pricePerUnitM,
    goodsValueB: tb.goodsValueB,
    tariffDutyB: tb.tariffDutyB,
    totalValueB: req.kind === 'BUY_FROM_PLAYER' ? tb.goodsValueB : tb.totalWithTariffB,
    tariffPct: tb.tariffPct,
  });
  adjustRelation(next.relations, p.id, partner.id, 5);
  pushNews(
    next,
    'TRADE',
    req.kind === 'BUY_FROM_PLAYER'
      ? `${p.name} Exports ${req.quantity} ${com.name} to ${partner.name}`
      : `${p.name} Imports ${req.quantity} ${com.name} from ${partner.name}`,
    `Goods $${tb.goodsValueB}B · Tariff ${tb.tariffPct}% ($${tb.tariffDutyB}B customs). Warehouse updated!`,
    [p.id, partner.id]
  );
  return {
    next,
    ok: true,
    msg:
      req.kind === 'BUY_FROM_PLAYER'
        ? `Sold ${req.quantity} ${com.name} from Warehouse (+$${tb.goodsValueB}B). Buyer pays $${tb.tariffDutyB}B (${tb.tariffPct}%) duty. Stock left: ${p.economy.warehouse[req.commodity]}.`
        : `Imported +${req.quantity} ${com.name} to Warehouse. Paid $${tb.goodsValueB}B (Tariff ${tb.tariffPct}% = $${tb.tariffDutyB}B collected in customs).`,
  };
}

export function rejectTradeRequest(state: GameState, requestId: string): GameState {
  const next = cloneState(state);
  const req = next.tradeRequests.find((r) => r.id === requestId && r.status === 'PENDING');
  if (req) req.status = 'REJECTED';
  return next;
}

export function sendManualTradeRequest(
  state: GameState,
  partnerId: string,
  commodity: CommodityId,
  mode: 'SELL' | 'BUY',
  quantity: number
): { next: GameState; ok: boolean; msg: string } {
  const next = cloneState(state);
  const p = next.countries[next.playerCountryId];
  const partner = next.countries[partnerId];
  if (!partner || partner.id === p.id) return { next: state, ok: false, msg: 'Choose another country.' };
  const com = COMMODITY_MAP[commodity];
  const rel = getRelation(next.relations, p.id, partner.id);
  if (rel.treaties.includes('SANCTIONS')) {
    return { next: state, ok: false, msg: `Cannot trade with ${partner.name} under active sanctions.` };
  }

  const priceM = next.market.prices[commodity];
  const rawGoodsB = Number(Math.max(0.6, (quantity * priceM) / 1000 * 1.5).toFixed(2));
  const tb = calculateTariffBreakdown(rawGoodsB, rel.tariff);

  if (mode === 'SELL') {
    const whAvail = Math.floor(p.economy.warehouse?.[commodity] || 0);
    if (whAvail < quantity) {
      return {
        next: state,
        ok: false,
        msg: `Warehouse only holds ${whAvail} ${com.name} (trying to sell ${quantity}). Wait for next quarter production or unlock Reserve Vault!`,
      };
    }
    const acceptChance = 55 + rel.score * 0.5 - rel.tariff * 0.9 + (partner.economy.demand[commodity] > partner.economy.factories[commodity] ? 25 : -22);
    if (acceptChance < 30) {
      return {
        next: state,
        ok: false,
        msg: `${partner.name} declined to buy ${com.name} (high ${tb.tariffPct}% tariff = $${tb.tariffDutyB}B duty, low bond, or enough stock).`,
      };
    }
    // REAL DEDUCTION from seller warehouse -> credit buyer warehouse!
    p.economy.warehouse[commodity] = Math.max(0, whAvail - quantity);
    partner.economy.warehouse[commodity] = Math.min(999, Math.floor(partner.economy.warehouse?.[commodity] || 0) + quantity);
    p.economy.treasury = Number((p.economy.treasury + tb.goodsValueB).toFixed(1));
    partner.economy.treasury = Math.max(0, Number((partner.economy.treasury - tb.goodsValueB).toFixed(1)));
    next.tradeRoutes.unshift({
      id: uid('contract'),
      sellerId: p.id,
      buyerId: partner.id,
      commodity,
      volume: quantity,
      valueB: tb.goodsValueB,
      tariffPct: tb.tariffPct,
      isPactBoosted: rel.treaties.includes('TRADE_PACT'),
      manualContract: true,
    });
    adjustRelation(next.relations, p.id, partner.id, 4);
    recordSale(next, {
      sellerId: p.id,
      buyerId: partner.id,
      category: 'COMMODITY',
      itemName: com.name,
      commodity,
      quantity,
      unitPriceM: priceM,
      goodsValueB: tb.goodsValueB,
      tariffDutyB: tb.tariffDutyB,
      totalValueB: tb.goodsValueB,
      tariffPct: tb.tariffPct,
    });
    pushNews(next, 'TRADE', `${p.name} Exports ${quantity} ${com.name} to ${partner.name}`, `Goods $${tb.goodsValueB}B · Tariff ${tb.tariffPct}% ($${tb.tariffDutyB}B). Remaining stock: ${p.economy.warehouse[commodity]}.`, [p.id, partner.id]);
    return {
      next,
      ok: true,
      msg: `Sold ${quantity} ${com.name} (+$${tb.goodsValueB}B). Tariff ${tb.tariffPct}% = $${tb.tariffDutyB}B. Left in Warehouse: ${p.economy.warehouse[commodity]}.`,
    };
  } else {
    const partnerWh = Math.floor(partner.economy.warehouse?.[commodity] || 0);
    if (partnerWh < quantity) {
      return {
        next: state,
        ok: false,
        msg: `${partner.name}'s warehouse only has ${partnerWh} ${com.name} available (need ${quantity}).`,
      };
    }
    if (p.economy.treasury < tb.totalWithTariffB) {
      return {
        next: state,
        ok: false,
        msg: `Need $${tb.totalWithTariffB}B (goods $${tb.goodsValueB}B + ${tb.tariffPct}% tariff $${tb.tariffDutyB}B).`,
      };
    }
    if (rel.score < -35) {
      return { next: state, ok: false, msg: `${partner.name} refuses to sell ${com.name} due to hostile relations (${rel.score}).` };
    }
    // REAL DEDUCTION from seller warehouse -> credit player warehouse!
    partner.economy.warehouse[commodity] = Math.max(0, partnerWh - quantity);
    p.economy.warehouse[commodity] = Math.min(999, Math.floor(p.economy.warehouse?.[commodity] || 0) + quantity);
    p.economy.treasury = Number((p.economy.treasury - tb.goodsValueB).toFixed(1));
    partner.economy.treasury = Number((partner.economy.treasury + tb.goodsValueB).toFixed(1));
    p.economy.happiness = clamp(Number((p.economy.happiness + 0.5).toFixed(1)), 5, 100);
    next.tradeRoutes.unshift({
      id: uid('contract'),
      sellerId: partner.id,
      buyerId: p.id,
      commodity,
      volume: quantity,
      valueB: tb.goodsValueB,
      tariffPct: tb.tariffPct,
      isPactBoosted: rel.treaties.includes('TRADE_PACT'),
      manualContract: true,
    });
    adjustRelation(next.relations, p.id, partner.id, 4);
    recordSale(next, {
      sellerId: partner.id,
      buyerId: p.id,
      category: 'COMMODITY',
      itemName: com.name,
      commodity,
      quantity,
      unitPriceM: priceM,
      goodsValueB: tb.goodsValueB,
      tariffDutyB: tb.tariffDutyB,
      totalValueB: tb.totalWithTariffB,
      tariffPct: tb.tariffPct,
    });
    pushNews(next, 'TRADE', `${p.name} Buys ${quantity} ${com.name} From ${partner.name}`, `Goods $${tb.goodsValueB}B · Import Tariff ${tb.tariffPct}% ($${tb.tariffDutyB}B customs).`, [p.id, partner.id]);
    return {
      next,
      ok: true,
      msg: `Bought +${quantity} ${com.name} into Warehouse! Goods: $${tb.goodsValueB}B · Tariff ${tb.tariffPct}% ($${tb.tariffDutyB}B customs).`,
    };
  }
}

// =========================================================================
// FACTORIES, POLICY & DEFENSE R&D
// =========================================================================

export function buildFactory(state: GameState, commodity: CommodityId): { next: GameState; ok: boolean; msg: string } {
  const next = cloneState(state);
  const p = next.countries[next.playerCountryId];
  const def = COMMODITY_MAP[commodity];
  if (p.economy.treasury < def.factoryCost) {
    return { next: state, ok: false, msg: `Insufficient treasury. Need $${def.factoryCost}B.` };
  }
  p.economy.treasury = Number((p.economy.treasury - def.factoryCost).toFixed(1));
  p.economy.factories[commodity] = (p.economy.factories[commodity] || 0) + 4;
  p.economy.gdp = Number((p.economy.gdp + def.factoryCost * 0.9).toFixed(0));
  p.economy.happiness = clamp(Number((p.economy.happiness + def.jobsPerFactory * 0.8).toFixed(1)), 5, 100);
  p.economy.approval = clamp(Number((p.economy.approval + 0.9).toFixed(1)), 5, 100);

  const { supply, rawSupply, withheldSupply, demand } = computeGlobalSupplyDemand(next.countries, next.wars);
  next.market.rawSupply = rawSupply;
  next.market.withheldSupply = withheldSupply;
  next.market.globalSupply = supply;
  next.market.globalDemand = demand;
  const newPrice = computeCommodityPrice(def.basePrice, supply[commodity], demand[commodity], next.priceDeals || [], commodity);
  next.market.prices[commodity] = newPrice;
  next.tradeRoutes = buildTradeRoutes(next.countries, next.market, next.relations, next.tradeRoutes, next.playerCountryId);

  const surplusNote =
    supply[commodity] > demand[commodity] * 1.1
      ? ` Oversupply pushed ${def.name} rate down to $${newPrice}M/unit.`
      : '';
  pushNews(
    next,
    'ECONOMY',
    `${p.name} Expands ${def.name} Industrial Capacity`,
    `New manufacturing units came online ($${def.factoryCost}B invested).${surplusNote}`,
    [p.id]
  );
  return { next, ok: true, msg: `Built +4 ${def.name} factory capacity.${surplusNote}` };
}

export function downsizeFactory(state: GameState, commodity: CommodityId): { next: GameState; ok: boolean; msg: string } {
  const next = cloneState(state);
  const p = next.countries[next.playerCountryId];
  const def = COMMODITY_MAP[commodity];
  if ((p.economy.factories[commodity] || 0) < 4) {
    return { next: state, ok: false, msg: `Not enough ${def.name} capacity to scale down.` };
  }
  p.economy.factories[commodity] -= 4;
  p.economy.treasury = Number((p.economy.treasury + def.factoryCost * 0.45).toFixed(1));
  p.economy.happiness = clamp(Number((p.economy.happiness - 0.6).toFixed(1)), 5, 100);
  const { supply, rawSupply, withheldSupply, demand } = computeGlobalSupplyDemand(next.countries, next.wars);
  next.market.rawSupply = rawSupply;
  next.market.withheldSupply = withheldSupply;
  next.market.globalSupply = supply;
  next.market.globalDemand = demand;
  next.market.prices[commodity] = computeCommodityPrice(def.basePrice, supply[commodity], demand[commodity], next.priceDeals || [], commodity);
  next.tradeRoutes = buildTradeRoutes(next.countries, next.market, next.relations, next.tradeRoutes, next.playerCountryId);
  return { next, ok: true, msg: `Scaled down ${def.name} output to protect prices (+$${(def.factoryCost * 0.45).toFixed(1)}B reclaimed).` };
}

export function updatePolicySliders(
  state: GameState,
  patch: Partial<Pick<Country['economy'], 'taxRate' | 'tariffRate' | 'welfarePct' | 'rdPct'>> & { defenseBudgetPct?: number }
): GameState {
  const next = cloneState(state);
  const p = next.countries[next.playerCountryId];
  if (patch.taxRate !== undefined) p.economy.taxRate = clamp(patch.taxRate, 10, 45);
  if (patch.tariffRate !== undefined) p.economy.tariffRate = clamp(patch.tariffRate, 0, 50);
  if (patch.welfarePct !== undefined) p.economy.welfarePct = clamp(patch.welfarePct, 1, 14);
  if (patch.rdPct !== undefined) p.economy.rdPct = clamp(patch.rdPct, 0.5, 6);
  if (patch.defenseBudgetPct !== undefined) p.military.defenseBudgetPct = clamp(patch.defenseBudgetPct, 0.8, 12);
  return next;
}

export function researchDefenseTech(state: GameState, techId: DefenseTechId): { next: GameState; ok: boolean; msg: string } {
  const next = cloneState(state);
  const p = next.countries[next.playerCountryId];
  const def = DEFENSE_TECHS.find((t) => t.id === techId);
  if (!def) return { next: state, ok: false, msg: 'Unknown defense tech.' };
  if (p.unlockedTechs.includes(techId)) return { next: state, ok: false, msg: `${def.name} already unlocked.` };
  if (def.requires && !p.unlockedTechs.includes(def.requires)) {
    const reqName = DEFENSE_TECHS.find((t) => t.id === def.requires)?.name || def.requires;
    return { next: state, ok: false, msg: `Research ${reqName} first.` };
  }
  if (p.researchPoints < def.rpCost) {
    return { next: state, ok: false, msg: `Need ${def.rpCost} R&D Points (have ${p.researchPoints}). Raise R&D budget or advance quarters.` };
  }
  if (p.economy.treasury < def.moneyCostB) {
    return { next: state, ok: false, msg: `Need $${def.moneyCostB}B in treasury.` };
  }

  p.researchPoints -= def.rpCost;
  p.economy.treasury = Number((p.economy.treasury - def.moneyCostB).toFixed(1));
  p.unlockedTechs.push(techId);
  p.military.readiness = clamp(p.military.readiness + 3, 30, 100);

  if (techId === 'STRATEGIC_DETERRENT') {
    p.military.nukes += 25;
    p.economy.softPower = clamp(p.economy.softPower - 8, 5, 100);
    for (const c of Object.values(next.countries)) {
      if (c.isP5 && c.id !== p.id) adjustRelation(next.relations, p.id, c.id, -15);
    }
    pushNews(next, 'RESEARCH', `${p.name} Completes Strategic Nuclear Program!`, `Global powers express concern as ${p.name} unveils 25 warheads.`, [p.id]);
  } else {
    pushNews(next, 'RESEARCH', `${p.name} Unlocks ${def.name} Technology`, `Domestic factories can now build advanced ${def.name}.`, [p.id]);
  }

  return { next, ok: true, msg: `Unlocked ${def.name}! You can now manufacture it domestically.` };
}

export function produceWeapons(state: GameState, weaponType: WeaponType): { next: GameState; ok: boolean; msg: string } {
  const next = cloneState(state);
  const p = next.countries[next.playerCountryId];
  const reqTech = WEAPON_REQUIRED_TECH[weaponType];
  if (!p.unlockedTechs.includes(reqTech)) {
    const techDef = DEFENSE_TECHS.find((t) => t.id === reqTech);
    return { next: state, ok: false, msg: `Locked! Research "${techDef?.name}" in the Defense R&D Lab first (or buy from an ally).` };
  }
  const spec = WEAPON_CATALOG[weaponType];
  const defDiscount = Math.max(0.75, 1 - (p.economy.factories.defense_tech || 0) * 0.005);
  const cost = Number((spec.unitCostB * defDiscount).toFixed(1));
  if (p.economy.treasury < cost) {
    return { next: state, ok: false, msg: `Need $${cost}B in treasury.` };
  }
  p.economy.treasury = Number((p.economy.treasury - cost).toFixed(1));
  p.military[weaponType] += spec.batchSize;
  p.military.readiness = clamp(p.military.readiness + 1, 30, 100);
  pushNews(next, 'ARMS', `${p.name} Commissions +${spec.batchSize} ${spec.name}`, `Domestic defense production strengthened readiness at $${cost}B cost.`, [p.id]);
  return { next, ok: true, msg: `Produced +${spec.batchSize} ${spec.name} ($${cost}B).` };
}

export function buyWeaponsFrom(
  state: GameState,
  sellerId: string,
  weaponType: WeaponType
): { next: GameState; ok: boolean; msg: string } {
  const next = cloneState(state);
  const p = next.countries[next.playerCountryId];
  const seller = next.countries[sellerId];
  if (!seller || seller.id === p.id) return { next: state, ok: false, msg: 'Invalid supplier.' };
  const reqTech = WEAPON_REQUIRED_TECH[weaponType];
  if (!seller.unlockedTechs.includes(reqTech)) {
    return { next: state, ok: false, msg: `${seller.name} has not researched ${WEAPON_CATALOG[weaponType].name} yet.` };
  }
  const rel = getRelation(next.relations, p.id, sellerId);
  if (rel.treaties.includes('SANCTIONS') || rel.score < -35) {
    return { next: state, ok: false, msg: `${seller.name} refuses arms sales due to hostile ties/sanctions.` };
  }
  const spec = WEAPON_CATALOG[weaponType];
  const price = Number((spec.unitCostB * 1.12).toFixed(1));
  if (p.economy.treasury < price) return { next: state, ok: false, msg: `Need $${price}B to purchase.` };

  p.economy.treasury = Number((p.economy.treasury - price).toFixed(1));
  seller.economy.treasury = Number((seller.economy.treasury + price).toFixed(1));
  p.military[weaponType] += spec.batchSize;
  p.military.readiness = clamp(p.military.readiness + 2, 30, 100);
  adjustRelation(next.relations, p.id, sellerId, 6);
  next.relations[relKey(sellerId, p.id)].armsSoldFromAToB += price;

  next.armsLog.unshift({
    id: uid('arm'),
    turn: next.turn,
    sellerId,
    buyerId: p.id,
    weaponType,
    quantity: spec.batchSize,
    valueB: price,
    isCovertProxy: false,
  });
  recordSale(next, {
    sellerId,
    buyerId: p.id,
    category: 'ARMS',
    itemName: spec.name,
    quantity: spec.batchSize,
    unitPriceM: Number(((price * 1000) / spec.batchSize).toFixed(1)),
    totalValueB: price,
    tariffPct: rel.tariff,
  });
  pushNews(next, 'ARMS', `${p.name} Signs $${price}B ${spec.name} Deal With ${seller.name}`, `Delivery strengthens ${p.name}'s defense inventory and bilateral bond.`, [p.id, sellerId]);
  return { next, ok: true, msg: `Purchased +${spec.batchSize} ${spec.name} from ${seller.name} ($${price}B).` };
}

export function sellWeaponsTo(
  state: GameState,
  buyerId: string,
  weaponType: WeaponType,
  isCovertProxy = false
): { next: GameState; ok: boolean; msg: string } {
  const next = cloneState(state);
  const p = next.countries[next.playerCountryId];
  const buyer = next.countries[buyerId];
  if (!buyer || buyer.id === p.id) return { next: state, ok: false, msg: 'Invalid buyer.' };
  const spec = WEAPON_CATALOG[weaponType];
  if (p.military[weaponType] < spec.batchSize) {
    return { next: state, ok: false, msg: `Need at least ${spec.batchSize} ${spec.name} in stockpile to export.` };
  }
  const price = Number((spec.unitCostB * (isCovertProxy ? 0.6 : 1.25)).toFixed(1));
  if (!isCovertProxy && buyer.economy.treasury < price) {
    return { next: state, ok: false, msg: `${buyer.name} lacks $${price}B to pay for this arms package.` };
  }

  p.military[weaponType] -= spec.batchSize;
  buyer.military[weaponType] += spec.batchSize;
  if (isCovertProxy) {
    p.economy.treasury = Number((p.economy.treasury - 1.2).toFixed(1));
    p.economy.softPower = clamp(p.economy.softPower - 1.5, 5, 100);
    for (const w of next.wars) {
      if (w.attackerId === buyerId && !w.backersForAttacker.includes(p.id)) {
        w.backersForAttacker.push(p.id);
        w.warScore = clamp(w.warScore + 6, -100, 100);
        adjustRelation(next.relations, p.id, w.defenderId, -18);
      } else if (w.defenderId === buyerId && !w.backersForDefender.includes(p.id)) {
        w.backersForDefender.push(p.id);
        w.warScore = clamp(w.warScore - 6, -100, 100);
        adjustRelation(next.relations, p.id, w.attackerId, -18);
      }
    }
    next.relations[relKey(p.id, buyerId)].proxyBacked = true;
    adjustRelation(next.relations, p.id, buyerId, 14);
  } else {
    p.economy.treasury = Number((p.economy.treasury + price).toFixed(1));
    buyer.economy.treasury = Number((buyer.economy.treasury - price).toFixed(1));
    adjustRelation(next.relations, p.id, buyerId, 9);
    next.relations[relKey(p.id, buyerId)].armsSoldFromAToB += price;
  }

  next.armsLog.unshift({
    id: uid('arm'),
    turn: next.turn,
    sellerId: p.id,
    buyerId,
    weaponType,
    quantity: spec.batchSize,
    valueB: isCovertProxy ? 0 : price,
    isCovertProxy,
  });
  if (!isCovertProxy) {
    recordSale(next, {
      sellerId: p.id,
      buyerId,
      category: 'ARMS',
      itemName: spec.name,
      quantity: spec.batchSize,
      unitPriceM: Number(((price * 1000) / spec.batchSize).toFixed(1)),
      totalValueB: price,
      tariffPct: getRelation(next.relations, p.id, buyerId).tariff,
    });
  }

  pushNews(
    next,
    'ARMS',
    isCovertProxy
      ? `${p.name} Quietly Supplies ${spec.name} to ${buyer.name}`
      : `${p.name} Exports $${price}B in ${spec.name} to ${buyer.name}`,
    isCovertProxy
      ? `Proxy weapons shipment alters the regional military balance.`
      : `Major defense export generates treasury income and diplomatic leverage.`,
    [p.id, buyerId]
  );

  return {
    next,
    ok: true,
    msg: isCovertProxy
      ? `Covertly armed ${buyer.name} with +${spec.batchSize} ${spec.name}.`
      : `Exported +${spec.batchSize} ${spec.name} to ${buyer.name} (+$${price}B).`,
  };
}

export function triggerProxyConflict(
  state: GameState,
  instigatedId: string,
  targetId: string
): { next: GameState; ok: boolean; msg: string } {
  const next = cloneState(state);
  const p = next.countries[next.playerCountryId];
  const a = next.countries[instigatedId];
  const b = next.countries[targetId];
  if (!a || !b || a.id === b.id || a.id === p.id || b.id === p.id) {
    return { next: state, ok: false, msg: 'Choose two other nations for proxy escalation.' };
  }
  const already = next.wars.some(
    (w) => (w.attackerId === instigatedId && w.defenderId === targetId) || (w.attackerId === targetId && w.defenderId === instigatedId)
  );
  if (already) return { next: state, ok: false, msg: 'Those nations are already at war.' };
  if (p.economy.treasury < 18) return { next: state, ok: false, msg: 'Need $18B for covert funding & arms package.' };

  p.economy.treasury = Number((p.economy.treasury - 18).toFixed(1));
  p.economy.softPower = clamp(p.economy.softPower - 4, 5, 100);
  adjustRelation(next.relations, instigatedId, targetId, -55);
  adjustRelation(next.relations, p.id, targetId, -22);
  adjustRelation(next.relations, p.id, instigatedId, 12);

  next.wars.push({
    id: uid('war'),
    attackerId: instigatedId,
    defenderId: targetId,
    startTurn: next.turn,
    warScore: 5,
    intensity: 1,
    attackerCasualties: 1,
    defenderCasualties: 1,
    backersForAttacker: [p.id],
    backersForDefender: [],
    reason: 'Covertly stoked border & arms rivalry',
  });

  pushNews(next, 'WAR', `Proxy Clashes Erupt Between ${a.name} and ${b.name}`, `Analysts suspect foreign arms funding ignited the standoff.`, [a.id, b.id, p.id]);
  return { next, ok: true, msg: `Covert proxy operation triggered conflict between ${a.name} and ${b.name}.` };
}

export function declareWar(state: GameState, targetId: string, reason = 'Strategic & territorial dispute'): { next: GameState; ok: boolean; msg: string } {
  const next = cloneState(state);
  const p = next.countries[next.playerCountryId];
  const t = next.countries[targetId];
  if (!t || t.id === p.id) return { next: state, ok: false, msg: 'Invalid target.' };
  const exists = next.wars.some(
    (w) => (w.attackerId === p.id && w.defenderId === targetId) || (w.attackerId === targetId && w.defenderId === p.id)
  );
  if (exists) return { next: state, ok: false, msg: `Already at war with ${t.name}.` };

  const rel = getRelation(next.relations, p.id, targetId);
  const brokePact = rel.treaties.includes('NON_AGGRESSION') || rel.treaties.includes('DEFENSE_PACT');

  next.relations[relKey(p.id, targetId)].treaties = ['SANCTIONS'];
  next.relations[relKey(targetId, p.id)].treaties = ['SANCTIONS'];
  adjustRelation(next.relations, p.id, targetId, -80);

  p.economy.softPower = clamp(p.economy.softPower - (brokePact ? 18 : 10), 5, 100);
  p.economy.happiness = clamp(p.economy.happiness - 6, 5, 100);
  p.economy.approval = clamp(p.economy.approval - (brokePact ? 8 : 3), 5, 100);

  for (const id of Object.keys(next.countries)) {
    if (id === p.id || id === targetId) continue;
    const tr = getRelation(next.relations, id, targetId);
    if (tr.treaties.includes('DEFENSE_PACT') || tr.score > 65) {
      adjustRelation(next.relations, p.id, id, -18);
    }
  }

  next.wars.push({
    id: uid('war'),
    attackerId: p.id,
    defenderId: targetId,
    startTurn: next.turn,
    warScore: 0,
    intensity: 2,
    attackerCasualties: 0,
    defenderCasualties: 0,
    backersForAttacker: [],
    backersForDefender: [],
    reason,
  });

  next.tradeRoutes = buildTradeRoutes(next.countries, next.market, next.relations, next.tradeRoutes, next.playerCountryId);
  pushNews(next, 'WAR', `${p.name} Declares War on ${t.name}`, `${brokePact ? 'International condemnation after breaking a peace pact. ' : ''}Both economies brace for war attrition.`, [p.id, targetId]);
  return { next, ok: true, msg: `War declared against ${t.name}.${brokePact ? ' Soft power dropped sharply for breaking treaty.' : ''}` };
}

function applyAttritionBetween(
  war: ActiveWar,
  att: Country,
  def: Country,
  turn: number,
  scale = 1
): void {
  const aPow = computeMilitaryPower(att.military);
  const dPow = computeMilitaryPower(def.military);
  const aRatio = clamp(dPow / Math.max(100, aPow), 0.45, 1.8) * scale;
  const dRatio = clamp(aPow / Math.max(100, dPow), 0.45, 1.8) * scale;

  const attTroopsLost = Math.max(1, Math.round(att.military.troops * 0.015 * aRatio));
  const attTanksLost = Math.max(0, Math.round(att.military.tanks * 0.025 * aRatio));
  const attJetsLost = Math.max(0, Math.round(att.military.jets * 0.02 * aRatio));
  const attNavyLost = Math.max(0, Math.round(att.military.navy * 0.012 * aRatio));
  const attGdpLostB = Number((att.economy.gdp * 0.008 * aRatio).toFixed(1));

  const defTroopsLost = Math.max(1, Math.round(def.military.troops * 0.015 * dRatio));
  const defTanksLost = Math.max(0, Math.round(def.military.tanks * 0.025 * dRatio));
  const defJetsLost = Math.max(0, Math.round(def.military.jets * 0.02 * dRatio));
  const defNavyLost = Math.max(0, Math.round(def.military.navy * 0.012 * dRatio));
  const defGdpLostB = Number((def.economy.gdp * 0.008 * dRatio).toFixed(1));

  att.military.troops = Math.max(5, att.military.troops - attTroopsLost);
  att.military.tanks = Math.max(0, att.military.tanks - attTanksLost);
  att.military.jets = Math.max(0, att.military.jets - attJetsLost);
  att.military.navy = Math.max(0, att.military.navy - attNavyLost);
  att.military.missiles = Math.max(0, att.military.missiles - Math.round(2 * aRatio));
  att.military.drones = Math.max(0, att.military.drones - Math.round(6 * aRatio));
  att.economy.gdp = Math.max(20, Math.round(att.economy.gdp - attGdpLostB));
  att.economy.treasury = Number((att.economy.treasury - Math.max(2, attGdpLostB * 0.35)).toFixed(1));
  att.economy.inflation = clamp(Number((att.economy.inflation + 0.6).toFixed(1)), 1, 60);
  att.economy.happiness = clamp(Number((att.economy.happiness - 1.4).toFixed(1)), 5, 100);

  def.military.troops = Math.max(5, def.military.troops - defTroopsLost);
  def.military.tanks = Math.max(0, def.military.tanks - defTanksLost);
  def.military.jets = Math.max(0, def.military.jets - defJetsLost);
  def.military.navy = Math.max(0, def.military.navy - defNavyLost);
  def.military.missiles = Math.max(0, def.military.missiles - Math.round(2 * dRatio));
  def.military.drones = Math.max(0, def.military.drones - Math.round(6 * dRatio));
  def.economy.gdp = Math.max(20, Math.round(def.economy.gdp - defGdpLostB));
  def.economy.treasury = Number((def.economy.treasury - Math.max(2, defGdpLostB * 0.35)).toFixed(1));
  def.economy.inflation = clamp(Number((def.economy.inflation + 0.6).toFixed(1)), 1, 60);
  def.economy.happiness = clamp(Number((def.economy.happiness - 1.4).toFixed(1)), 5, 100);

  war.attackerCasualties += attTroopsLost;
  war.defenderCasualties += defTroopsLost;
  war.lastAttrition = {
    turn,
    attTroopsLost,
    attTanksLost,
    attJetsLost,
    attNavyLost,
    attGdpLostB,
    defTroopsLost,
    defTanksLost,
    defJetsLost,
    defNavyLost,
    defGdpLostB,
  };
}

export function executeWarTactic(
  state: GameState,
  warId: string,
  tactic: 'AIR_STRIKE' | 'GROUND_OFFENSIVE' | 'NAVAL_BLOCKADE' | 'MISSILE_BARRAGE'
): { next: GameState; ok: boolean; msg: string } {
  const next = cloneState(state);
  const p = next.countries[next.playerCountryId];
  const war = next.wars.find((w) => w.id === warId);
  if (!war) return { next: state, ok: false, msg: 'War not found.' };
  const isAttacker = war.attackerId === p.id;
  const isDefender = war.defenderId === p.id;
  if (!isAttacker && !isDefender) return { next: state, ok: false, msg: 'You are not a belligerent in this war.' };
  const enemyId = isAttacker ? war.defenderId : war.attackerId;
  const enemy = next.countries[enemyId];

  const cost = tactic === 'NAVAL_BLOCKADE' ? 6 : tactic === 'MISSILE_BARRAGE' ? 9 : 7;
  if (p.economy.treasury < cost) return { next: state, ok: false, msg: `Need $${cost}B to run this operation.` };
  p.economy.treasury = Number((p.economy.treasury - cost).toFixed(1));

  const myPow = computeMilitaryPower(p.military);
  const enPow = computeMilitaryPower(enemy.military);
  const adv = clamp(myPow / Math.max(1, enPow), 0.55, 1.9);
  let gain = Math.round((8 + Math.random() * 7) * adv);

  if (tactic === 'AIR_STRIKE') {
    enemy.military.jets = Math.max(0, enemy.military.jets - Math.max(2, Math.round(enemy.military.jets * 0.05)));
    p.military.jets = Math.max(0, p.military.jets - Math.max(1, Math.round(p.military.jets * 0.015)));
  } else if (tactic === 'GROUND_OFFENSIVE') {
    gain += 4;
    enemy.military.tanks = Math.max(0, enemy.military.tanks - Math.round(enemy.military.tanks * 0.06));
    enemy.military.troops = Math.max(5, enemy.military.troops - Math.round(enemy.military.troops * 0.025));
    p.military.tanks = Math.max(0, p.military.tanks - Math.round(p.military.tanks * 0.03));
  } else if (tactic === 'NAVAL_BLOCKADE') {
    enemy.economy.gdp = Number((enemy.economy.gdp * 0.975).toFixed(0));
    enemy.economy.inflation = clamp(enemy.economy.inflation + 1.8, 1, 60);
    enemy.military.navy = Math.max(0, enemy.military.navy - Math.max(1, Math.round(enemy.military.navy * 0.04)));
  } else if (tactic === 'MISSILE_BARRAGE') {
    enemy.military.missiles = Math.max(0, enemy.military.missiles - 14);
    enemy.economy.happiness = clamp(enemy.economy.happiness - 3, 5, 100);
    p.military.missiles = Math.max(0, p.military.missiles - 6);
  }

  applyAttritionBetween(war, next.countries[war.attackerId], next.countries[war.defenderId], next.turn, 0.7);
  war.warScore = clamp(isAttacker ? war.warScore + gain : war.warScore - gain, -100, 100);

  let outcome = `${tactic.replace('_', ' ')} shifted war momentum by +${gain} points. Both armies & economies took losses.`;
  const playerWon = (isAttacker && war.warScore >= 75) || (isDefender && war.warScore <= -75);
  if (playerWon) {
    const reparationsB = Math.round(Math.max(55, Math.min(240, enemy.economy.gdp * 0.09)));
    next.pendingWarVictory = {
      warId: war.id,
      defeatedId: enemy.id,
      reparationsB,
    };
    outcome = `Victory over ${enemy.name}! Choose your peace & capture terms.`;
    pushNews(next, 'WAR', `${p.name} Defeats ${enemy.name}!`, `Peace negotiations open — capture as colony or demand $${reparationsB}B reparations.`, [p.id, enemyId]);
  } else {
    pushNews(next, 'WAR', `${p.name} Launches ${tactic.replace('_', ' ')}`, `War against ${enemy.name} intensifies (Score: ${war.warScore}). Heavy attrition reported.`, [p.id, enemyId]);
  }

  return { next, ok: true, msg: outcome };
}

export function resolveWarVictory(
  state: GameState,
  choice: 'COLONY' | 'REPARATIONS' | 'FRIENDLY_REGIME'
): { next: GameState; ok: boolean; msg: string } {
  const next = cloneState(state);
  const pv = next.pendingWarVictory;
  if (!pv) return { next: state, ok: false, msg: 'No pending war victory.' };
  const p = next.countries[next.playerCountryId];
  const defeated = next.countries[pv.defeatedId];
  if (!defeated) {
    next.pendingWarVictory = null;
    return { next, ok: false, msg: 'Country not found.' };
  }

  next.wars = next.wars.filter((w) => w.id !== pv.warId);
  next.pendingWarVictory = null;

  if (choice === 'COLONY') {
    defeated.colonyOf = p.id;
    p.economy.approval = clamp(p.economy.approval + 10, 5, 100);
    p.economy.softPower = clamp(p.economy.softPower - 9, 5, 100);
    p.economy.treasury = Number((p.economy.treasury + pv.reparationsB * 0.4).toFixed(1));
    // Priority relation inside empire
    next.relations[relKey(p.id, defeated.id)].score = 45;
    next.relations[relKey(defeated.id, p.id)].score = 45;
    next.relations[relKey(p.id, defeated.id)].tariff = 2;
    next.relations[relKey(defeated.id, p.id)].tariff = 2;
    next.relations[relKey(p.id, defeated.id)].treaties = ['TRADE_PACT', 'NON_AGGRESSION', 'DEFENSE_PACT'];
    next.relations[relKey(defeated.id, p.id)].treaties = ['TRADE_PACT', 'NON_AGGRESSION', 'DEFENSE_PACT'];
    // Slight global unease
    for (const c of Object.values(next.countries)) {
      if (c.id !== p.id && c.id !== defeated.id && c.isP5) adjustRelation(next.relations, p.id, c.id, -8);
    }
    pushNews(next, 'COLONY', `${p.name} Captures ${defeated.name} as a Colony!`, `${defeated.name} now pays quarterly tribute and grants priority trade access.`, [p.id, defeated.id]);
    return { next, ok: true, msg: `${defeated.name} captured as your Colony! You now collect quarterly tribute.` };
  }

  if (choice === 'REPARATIONS') {
    p.economy.treasury = Number((p.economy.treasury + pv.reparationsB).toFixed(1));
    defeated.economy.treasury = Math.max(0, Number((defeated.economy.treasury - pv.reparationsB * 0.7).toFixed(1)));
    defeated.military.readiness = Math.max(35, defeated.military.readiness - 20);
    p.economy.approval = clamp(p.economy.approval + 7, 5, 100);
    pushNews(next, 'WAR', `${defeated.name} Pays $${pv.reparationsB}B Reparations to ${p.name}`, `War ends with heavy financial settlement.`, [p.id, defeated.id]);
    return { next, ok: true, msg: `Collected $${pv.reparationsB}B war reparations from ${defeated.name}.` };
  }

  // FRIENDLY_REGIME
  p.economy.softPower = clamp(p.economy.softPower + 8, 5, 100);
  p.economy.happiness = clamp(p.economy.happiness + 4, 5, 100);
  next.relations[relKey(p.id, defeated.id)].score = 70;
  next.relations[relKey(defeated.id, p.id)].score = 70;
  next.relations[relKey(p.id, defeated.id)].treaties = ['TRADE_PACT', 'NON_AGGRESSION'];
  next.relations[relKey(defeated.id, p.id)].treaties = ['TRADE_PACT', 'NON_AGGRESSION'];
  pushNews(next, 'DIPLOMACY', `${p.name} Restores Friendly Government in ${defeated.name}`, `International praise boosts ${p.name}'s soft power.`, [p.id, defeated.id]);
  return { next, ok: true, msg: `Installed friendly government in ${defeated.name} (+8 Soft Power, +70 Bond).` };
}

export function releaseColony(state: GameState, colonyId: string): { next: GameState; ok: boolean; msg: string } {
  const next = cloneState(state);
  const p = next.countries[next.playerCountryId];
  const col = next.countries[colonyId];
  if (!col || col.colonyOf !== p.id) return { next: state, ok: false, msg: 'Not your colony.' };
  col.colonyOf = null;
  p.economy.softPower = clamp(p.economy.softPower + 10, 5, 100);
  p.economy.happiness = clamp(p.economy.happiness + 3, 5, 100);
  adjustRelation(next.relations, p.id, colonyId, 25);
  pushNews(next, 'COLONY', `${p.name} Grants Full Sovereignty to ${col.name}`, `Peaceful decolonization raises global soft power.`, [p.id, colonyId]);
  return { next, ok: true, msg: `Released ${col.name} (+10 Soft Power, +3 Happiness).` };
}

export function proposePeaceTreaty(state: GameState, warId: string): { next: GameState; ok: boolean; msg: string } {
  const next = cloneState(state);
  const p = next.countries[next.playerCountryId];
  const war = next.wars.find((w) => w.id === warId);
  if (!war) return { next: state, ok: false, msg: 'War not found.' };
  const otherId = war.attackerId === p.id ? war.defenderId : war.attackerId;
  const other = next.countries[otherId];
  next.wars = next.wars.filter((w) => w.id !== war.id);
  const k1 = relKey(p.id, otherId);
  const k2 = relKey(otherId, p.id);
  if (next.relations[k1]) {
    next.relations[k1].treaties = ['NON_AGGRESSION'];
    next.relations[k1].score = clamp(next.relations[k1].score + 32, -100, 100);
  }
  if (next.relations[k2]) {
    next.relations[k2].treaties = ['NON_AGGRESSION'];
    next.relations[k2].score = clamp(next.relations[k2].score + 32, -100, 100);
  }
  p.economy.happiness = clamp(p.economy.happiness + 4, 5, 100);
  p.economy.softPower = clamp(p.economy.softPower + 5, 5, 100);
  other.economy.happiness = clamp(other.economy.happiness + 4, 5, 100);
  next.tradeRoutes = buildTradeRoutes(next.countries, next.market, next.relations, next.tradeRoutes, next.playerCountryId);
  pushNews(next, 'DIPLOMACY', `Ceasefire & Peace Treaty Signed: ${p.name} and ${other.name}`, `War ends with a formal non-aggression accord; markets stabilize.`, [p.id, otherId]);
  return { next, ok: true, msg: `Peace treaty signed with ${other.name}.` };
}

export function performQuickDiplomacy(
  state: GameState,
  targetId: string,
  action: 'TRADE_PACT' | 'NON_AGGRESSION' | 'DEFENSE_PACT' | 'SANCTIONS' | 'LIFT_SANCTIONS' | 'AID' | 'TARIFF_DOWN' | 'TARIFF_UP'
): { next: GameState; ok: boolean; msg: string } {
  const next = cloneState(state);
  const p = next.countries[next.playerCountryId];
  const t = next.countries[targetId];
  if (!t || t.id === p.id) return { next: state, ok: false, msg: 'Invalid partner.' };
  const k1 = relKey(p.id, targetId);
  const k2 = relKey(targetId, p.id);
  const rel = next.relations[k1];
  const rev = next.relations[k2];

  const addTreaty = (tr: TreatyType) => {
    if (!rel.treaties.includes(tr)) rel.treaties.push(tr);
    if (!rev.treaties.includes(tr)) rev.treaties.push(tr);
  };
  const rmTreaty = (tr: TreatyType) => {
    rel.treaties = rel.treaties.filter((x) => x !== tr);
    rev.treaties = rev.treaties.filter((x) => x !== tr);
  };

  switch (action) {
    case 'TRADE_PACT': {
      if (rel.score < -15) return { next: state, ok: false, msg: `${t.name} declines Trade Pact (relation too low — try a State Visit talk first!).` };
      addTreaty('TRADE_PACT');
      rel.tariff = Math.max(4, rel.tariff - 5);
      rev.tariff = Math.max(4, rev.tariff - 5);
      adjustRelation(next.relations, p.id, targetId, 12);
      p.economy.softPower = clamp(p.economy.softPower + 1.5, 5, 100);
      next.tradeRoutes = buildTradeRoutes(next.countries, next.market, next.relations, next.tradeRoutes, next.playerCountryId);
      pushNews(next, 'DIPLOMACY', `${p.name} & ${t.name} Sign Bilateral Trade Pact`, `Mutual tariffs reduced to ${rel.tariff}%.`, [p.id, targetId]);
      return { next, ok: true, msg: `Trade Pact signed with ${t.name} (tariff now ${rel.tariff}%).` };
    }
    case 'NON_AGGRESSION': {
      if (rel.score < -25) return { next: state, ok: false, msg: `${t.name} refuses a Non-Aggression Pact right now.` };
      addTreaty('NON_AGGRESSION');
      adjustRelation(next.relations, p.id, targetId, 15);
      p.economy.softPower = clamp(p.economy.softPower + 2, 5, 100);
      p.economy.happiness = clamp(p.economy.happiness + 1, 5, 100);
      pushNews(next, 'DIPLOMACY', `Non-Aggression Pact: ${p.name} & ${t.name}`, `Both nations pledge mutual peace and conflict avoidance.`, [p.id, targetId]);
      return { next, ok: true, msg: `Non-Aggression Pact signed with ${t.name}.` };
    }
    case 'DEFENSE_PACT': {
      if (rel.score < 50) return { next: state, ok: false, msg: `Need +50 relation with ${t.name} for a Mutual Defense Pact.` };
      addTreaty('DEFENSE_PACT');
      adjustRelation(next.relations, p.id, targetId, 18);
      pushNews(next, 'DIPLOMACY', `Mutual Defense Treaty: ${p.name} & ${t.name}`, `New strategic security guarantee reshapes regional deterrence.`, [p.id, targetId]);
      return { next, ok: true, msg: `Mutual Defense Pact ratified with ${t.name}.` };
    }
    case 'SANCTIONS': {
      addTreaty('SANCTIONS');
      rmTreaty('TRADE_PACT');
      adjustRelation(next.relations, p.id, targetId, -35);
      t.economy.inflation = clamp(t.economy.inflation + 1.5, 1, 60);
      next.tradeRoutes = next.tradeRoutes.filter((r) => !(r.sellerId === p.id && r.buyerId === targetId) && !(r.sellerId === targetId && r.buyerId === p.id));
      pushNews(next, 'DIPLOMACY', `${p.name} Imposes Economic Sanctions on ${t.name}`, `Direct trade corridors suspended pending diplomatic resolution.`, [p.id, targetId]);
      return { next, ok: true, msg: `Sanctions imposed on ${t.name}.` };
    }
    case 'LIFT_SANCTIONS': {
      rmTreaty('SANCTIONS');
      adjustRelation(next.relations, p.id, targetId, 20);
      return { next, ok: true, msg: `Sanctions lifted on ${t.name}.` };
    }
    case 'AID': {
      if (p.economy.treasury < 12) return { next: state, ok: false, msg: 'Need $12B in treasury for foreign aid package.' };
      p.economy.treasury = Number((p.economy.treasury - 12).toFixed(1));
      t.economy.treasury = Number((t.economy.treasury + 12).toFixed(1));
      p.economy.softPower = clamp(p.economy.softPower + 3.5, 5, 100);
      adjustRelation(next.relations, p.id, targetId, 22);
      pushNews(next, 'DIPLOMACY', `${p.name} Sends $12B Humanitarian & Pharma Aid to ${t.name}`, `Soft power and regional goodwill rise sharply.`, [p.id, targetId]);
      return { next, ok: true, msg: `Sent $12B aid package to ${t.name} (+3.5 Soft Power, +22 Relation).` };
    }
    case 'TARIFF_DOWN': {
      rel.tariff = Math.max(0, rel.tariff - 5);
      rev.tariff = Math.max(0, rev.tariff - 3);
      adjustRelation(next.relations, p.id, targetId, 7);
      return { next, ok: true, msg: `Lowered bilateral tariff with ${t.name} to ${rel.tariff}%.` };
    }
    case 'TARIFF_UP': {
      rel.tariff = Math.min(50, rel.tariff + 6);
      rev.tariff = Math.min(50, rev.tariff + 4);
      adjustRelation(next.relations, p.id, targetId, -10);
      return { next, ok: true, msg: `Raised bilateral tariff on ${t.name} to ${rel.tariff}% (relation -10).` };
    }
  }
}

export function applySignedDeal(state: GameState, deal: ProposedDeal): { next: GameState; ok: boolean; msg: string } {
  const next = cloneState(state);
  const p = next.countries[next.playerCountryId];
  const partner = next.countries[deal.partnerId];
  if (!partner) return { next: state, ok: false, msg: 'Partner not found.' };

  const k1 = relKey(p.id, partner.id);
  const k2 = relKey(partner.id, p.id);
  const rel = next.relations[k1];
  const rev = next.relations[k2];

  const cash = deal.costOrValueB || 0;
  if (cash < 0 && p.economy.treasury < Math.abs(cash)) {
    return { next: state, ok: false, msg: `Need $${Math.abs(cash).toFixed(1)}B in treasury to ratify this deal.` };
  }

  p.economy.treasury = Number((p.economy.treasury + cash).toFixed(1));
  partner.economy.treasury = Math.max(0, Number((partner.economy.treasury - cash).toFixed(1)));

  if (deal.relationDelta) adjustRelation(next.relations, p.id, partner.id, deal.relationDelta);
  if (deal.softPowerDelta) p.economy.softPower = clamp(p.economy.softPower + deal.softPowerDelta, 5, 100);
  if (deal.happinessDelta) p.economy.happiness = clamp(p.economy.happiness + deal.happinessDelta, 5, 100);

  switch (deal.type) {
    case 'TRADE_PACT':
      if (!rel.treaties.includes('TRADE_PACT')) rel.treaties.push('TRADE_PACT');
      if (!rev.treaties.includes('TRADE_PACT')) rev.treaties.push('TRADE_PACT');
      if (deal.tariffPct !== undefined) {
        rel.tariff = clamp(deal.tariffPct, 0, 50);
        rev.tariff = clamp(deal.tariffPct, 0, 50);
      }
      break;
    case 'TARIFF_DEAL':
      if (deal.tariffPct !== undefined) {
        rel.tariff = clamp(deal.tariffPct, 0, 50);
        rev.tariff = clamp(deal.tariffPct, 0, 50);
      }
      break;
    case 'NON_AGGRESSION':
      if (!rel.treaties.includes('NON_AGGRESSION')) rel.treaties.push('NON_AGGRESSION');
      if (!rev.treaties.includes('NON_AGGRESSION')) rev.treaties.push('NON_AGGRESSION');
      break;
    case 'DEFENSE_PACT':
      if (!rel.treaties.includes('DEFENSE_PACT')) rel.treaties.push('DEFENSE_PACT');
      if (!rev.treaties.includes('DEFENSE_PACT')) rev.treaties.push('DEFENSE_PACT');
      break;
    case 'ARMS_BUY': {
      const wt: WeaponType = deal.weaponType || 'jets';
      const qty = deal.quantity || WEAPON_CATALOG[wt].batchSize;
      p.military[wt] += qty;
      p.military.readiness = clamp(p.military.readiness + 2, 30, 100);
      rev.armsSoldFromAToB += Math.abs(cash);
      next.armsLog.unshift({
        id: uid('arm'),
        turn: next.turn,
        sellerId: partner.id,
        buyerId: p.id,
        weaponType: wt,
        quantity: qty,
        valueB: Math.abs(cash),
        isCovertProxy: false,
      });
      recordSale(next, {
        sellerId: partner.id,
        buyerId: p.id,
        category: 'ARMS',
        itemName: WEAPON_CATALOG[wt].name,
        quantity: qty,
        unitPriceM: Number(((Math.abs(cash) * 1000) / Math.max(1, qty)).toFixed(1)),
        totalValueB: Math.abs(cash),
        tariffPct: rel.tariff,
      });
      break;
    }
    case 'ARMS_SELL': {
      const wt: WeaponType = deal.weaponType || 'missiles';
      const qty = deal.quantity || WEAPON_CATALOG[wt].batchSize;
      p.military[wt] = Math.max(0, p.military[wt] - qty);
      partner.military[wt] += qty;
      rel.armsSoldFromAToB += Math.abs(cash);
      next.armsLog.unshift({
        id: uid('arm'),
        turn: next.turn,
        sellerId: p.id,
        buyerId: partner.id,
        weaponType: wt,
        quantity: qty,
        valueB: Math.abs(cash),
        isCovertProxy: false,
      });
      recordSale(next, {
        sellerId: p.id,
        buyerId: partner.id,
        category: 'ARMS',
        itemName: WEAPON_CATALOG[wt].name,
        quantity: qty,
        unitPriceM: Number(((Math.abs(cash) * 1000) / Math.max(1, qty)).toFixed(1)),
        totalValueB: Math.abs(cash),
        tariffPct: rel.tariff,
      });
      break;
    }
    case 'JOINT_FACTORY': {
      const com: CommodityId = deal.commodity || 'semiconductors';
      p.economy.factories[com] = (p.economy.factories[com] || 0) + 3;
      partner.economy.factories[com] = (partner.economy.factories[com] || 0) + 2;
      break;
    }
    case 'PEACE_TREATY':
      next.wars = next.wars.filter(
        (w) => !((w.attackerId === p.id && w.defenderId === partner.id) || (w.attackerId === partner.id && w.defenderId === p.id))
      );
      if (!rel.treaties.includes('NON_AGGRESSION')) rel.treaties.push('NON_AGGRESSION');
      if (!rev.treaties.includes('NON_AGGRESSION')) rev.treaties.push('NON_AGGRESSION');
      break;
    case 'UN_VOTE_SUPPORT':
      next.unReformProgress = clamp(next.unReformProgress + 8, 0, 100);
      if (next.activeResolutionId) {
        const res = next.unResolutions.find((r) => r.id === next.activeResolutionId && r.status === 'VOTING');
        if (res) res.votes[partner.id] = 'YES';
      }
      break;
    case 'AID_LOAN':
      p.economy.softPower = clamp(p.economy.softPower + 3, 5, 100);
      break;
  }

  const sess = next.visitSessions[partner.id];
  if (sess) {
    sess.messages = sess.messages.map((m) =>
      m.proposedDeal?.id === deal.id
        ? { ...m, proposedDeal: { ...m.proposedDeal, accepted: true } }
        : m
    );
  }

  next.tradeRoutes = buildTradeRoutes(next.countries, next.market, next.relations, next.tradeRoutes, next.playerCountryId);
  pushNews(next, 'DIPLOMACY', `Summit Accord Signed: ${deal.title}`, `${p.name} and ${partner.name} ratified their agreement.`, [p.id, partner.id]);
  return { next, ok: true, msg: `Ratified: ${deal.title}` };
}

export function castUNVote(state: GameState, resolutionId: string, vote: 'YES' | 'NO' | 'ABSTAIN'): GameState {
  const next = cloneState(state);
  const res = next.unResolutions.find((r) => r.id === resolutionId);
  if (!res || res.status !== 'VOTING') return next;
  res.votes[next.playerCountryId] = vote;
  return next;
}

export function lobbyUNResolution(state: GameState, resolutionId: string): { next: GameState; ok: boolean; msg: string } {
  const next = cloneState(state);
  const p = next.countries[next.playerCountryId];
  const res = next.unResolutions.find((r) => r.id === resolutionId && r.status === 'VOTING');
  if (!res) return { next: state, ok: false, msg: 'Resolution is not active for voting.' };
  if (p.economy.treasury < 10) return { next: state, ok: false, msg: 'Need $10B for diplomatic lobbying.' };

  p.economy.treasury = Number((p.economy.treasury - 10).toFixed(1));
  const swayPower = 3 + Math.floor(p.economy.softPower / 22);
  let flipped = 0;
  for (const id of Object.keys(next.countries)) {
    if (flipped >= swayPower || id === p.id) continue;
    if (res.votes[id] !== 'YES' && getRelation(next.relations, p.id, id).score >= 10) {
      res.votes[id] = 'YES';
      flipped++;
    }
  }
  p.economy.softPower = clamp(p.economy.softPower + 1.5, 5, 100);
  return { next, ok: true, msg: `Diplomatic lobbying swayed ${flipped} nations toward YES.` };
}

export function proposeUNResolution(
  state: GameState,
  type: UNResolutionType,
  targetId?: string
): { next: GameState; ok: boolean; msg: string } {
  const next = cloneState(state);
  const p = next.countries[next.playerCountryId];
  const target = targetId ? next.countries[targetId] : undefined;
  const active = next.unResolutions.find((r) => r.status === 'VOTING');
  if (active) return { next: state, ok: false, msg: 'Resolve the current UN Assembly vote first.' };

  let title = '';
  let description = '';
  switch (type) {
    case 'SANCTIONS':
      title = `UN Arms & Trade Embargo on ${target?.name || 'Aggressor'}`;
      description = `Restricts global arms transfers and imposes diplomatic penalties on ${target?.name || 'target nation'}.`;
      break;
    case 'CEASEFIRE':
      title = `UN Peacekeeping Ceasefire Mandate`;
      description = `Calls for an immediate halt to active regional hostilities and opens peace talks.`;
      break;
    case 'TARIFF_CUT':
      title = `Global Supply-Chain Tariff Reduction`;
      description = `Cuts average import tariffs worldwide by 4% to lower inflation and boost exports.`;
      break;
    case 'CLIMATE_INDUSTRY':
      title = `Clean Industrial Modernization Fund`;
      description = `Provides +2% Happiness and +1% GDP growth incentive for non-war economies.`;
      break;
    case 'NUCLEAR_FREEZE':
      title = `Strategic Nuclear Non-Proliferation Freeze`;
      description = `Commits signatories to halt new warhead stockpiling and boosts soft power.`;
      break;
    case 'UNSC_REFORM':
      title = `Security Council Permanent Seat Expansion (${p.name})`;
      description = `Proposes adding ${p.name} as a permanent UNSC member with veto authority.`;
      break;
  }

  const votes: Record<string, 'YES' | 'NO' | 'ABSTAIN'> = {};
  for (const id of Object.keys(next.countries)) {
    if (id === p.id) {
      votes[id] = 'YES';
      continue;
    }
    const rel = getRelation(next.relations, id, p.id).score;
    const score = rel + (p.economy.softPower - 50) * 0.6 + (type === 'UNSC_REFORM' && next.countries[id].isP5 ? -28 : 0);
    if (type === 'SANCTIONS' && id === targetId) votes[id] = 'NO';
    else if (score > 24) votes[id] = 'YES';
    else if (score < -18) votes[id] = 'NO';
    else votes[id] = 'ABSTAIN';
  }

  const newRes: UNResolution = {
    id: uid('res'),
    turnProposed: next.turn,
    type,
    title,
    description,
    proposerId: p.id,
    targetId,
    votes,
    status: 'VOTING',
  };
  next.unResolutions.unshift(newRes);
  next.activeResolutionId = newRes.id;
  pushNews(next, 'UN', `${p.name} Tables UN Resolution: ${title}`, description, targetId ? [p.id, targetId] : [p.id]);
  return { next, ok: true, msg: `Proposed "${title}" at the UN General Assembly.` };
}

export function resolveActiveUNVote(state: GameState): { next: GameState; ok: boolean; msg: string } {
  const next = cloneState(state);
  const res = next.unResolutions.find((r) => r.status === 'VOTING');
  if (!res) return { next: state, ok: false, msg: 'No active vote.' };
  const p = next.countries[next.playerCountryId];

  const yesCount = Object.values(res.votes).filter((v) => v === 'YES').length;
  const noCount = Object.values(res.votes).filter((v) => v === 'NO').length;
  const vetoingP5 = Object.entries(res.votes).find(([id, v]) => v === 'NO' && next.countries[id]?.isP5)?.[0];

  if (res.type === 'UNSC_REFORM' && vetoingP5 && next.unReformProgress < 80) {
    res.status = 'VETOED';
    res.vetoedBy = vetoingP5;
    next.activeResolutionId = null;
    pushNews(next, 'UN', `UNSC Reform Vetoed by ${next.countries[vetoingP5].name}`, `Build stronger P5 relations & soft power to overcome the veto.`, [p.id, vetoingP5]);
    return { next, ok: true, msg: `Vetoed by ${next.countries[vetoingP5].name}. Keep lobbying P5 leaders!` };
  }

  if (yesCount > noCount && yesCount >= 12) {
    res.status = 'PASSED';
    next.activeResolutionId = null;
    if (res.type === 'TARIFF_CUT') {
      for (const rel of Object.values(next.relations)) rel.tariff = Math.max(0, rel.tariff - 4);
      next.tradeRoutes = buildTradeRoutes(next.countries, next.market, next.relations, next.tradeRoutes, next.playerCountryId);
    } else if (res.type === 'CEASEFIRE' && next.wars.length > 0) {
      const ended = next.wars.pop();
      if (ended) pushNews(next, 'DIPLOMACY', `UN Ceasefire Halts ${next.countries[ended.attackerId].name}–${next.countries[ended.defenderId].name} War`, 'Peacekeeping corridor deployed.', [ended.attackerId, ended.defenderId]);
    } else if (res.type === 'SANCTIONS' && res.targetId) {
      const t = next.countries[res.targetId];
      if (t) {
        t.economy.inflation = clamp(t.economy.inflation + 4, 1, 60);
        t.economy.treasury = Math.max(0, t.economy.treasury - 20);
      }
    } else if (res.type === 'CLIMATE_INDUSTRY') {
      for (const c of Object.values(next.countries)) c.economy.happiness = clamp(c.economy.happiness + 1.8, 5, 100);
    } else if (res.type === 'UNSC_REFORM') {
      p.isP5 = true;
      next.unReformProgress = 100;
      p.economy.softPower = clamp(p.economy.softPower + 12, 5, 100);
      p.economy.approval = clamp(p.economy.approval + 10, 5, 100);
    } else if (res.type === 'NUCLEAR_FREEZE') {
      p.economy.softPower = clamp(p.economy.softPower + 5, 5, 100);
    }
    pushNews(next, 'UN', `UN Passes: ${res.title} (${yesCount}–${noCount})`, res.description, [p.id]);
    return { next, ok: true, msg: `PASSED (${yesCount} Yes / ${noCount} No): ${res.title}` };
  }

  res.status = 'REJECTED';
  next.activeResolutionId = null;
  pushNews(next, 'UN', `UN Rejects: ${res.title} (${yesCount}–${noCount})`, 'Resolution failed to secure majority backing.', [p.id]);
  return { next, ok: true, msg: `REJECTED (${yesCount} Yes / ${noCount} No).` };
}

export function runCampaignAction(
  state: GameState,
  type: 'RALLY' | 'STIMULUS' | 'TAX_RELIEF' | 'WELFARE_PUSH' | 'SOFT_POWER_EXPO' | 'DEFENSE_PARADE'
): { next: GameState; ok: boolean; msg: string } {
  const next = cloneState(state);
  const p = next.countries[next.playerCountryId];
  if (next.election.campaignActionsUsedThisYear >= 3) {
    return { next: state, ok: false, msg: 'All 3 campaign/policy initiatives used this year. Advance quarters to reset.' };
  }

  let cost = 0;
  let appBoost = 0;
  let hapBoost = 0;
  let softBoost = 0;
  let label = '';

  switch (type) {
    case 'RALLY': cost = 5; appBoost = 3.5; label = 'National Outreach Rally'; break;
    case 'STIMULUS': cost = 22; appBoost = 6.0; hapBoost = 3.5; label = 'Infrastructure & Jobs Stimulus'; break;
    case 'TAX_RELIEF': cost = 15; appBoost = 5.0; hapBoost = 4.0; p.economy.taxRate = Math.max(12, p.economy.taxRate - 1); label = 'Middle-Class Tax Relief'; break;
    case 'WELFARE_PUSH': cost = 18; appBoost = 5.2; hapBoost = 5.0; label = 'Healthcare & Grain Welfare Expansion'; break;
    case 'SOFT_POWER_EXPO': cost = 10; appBoost = 2.8; softBoost = 5.5; label = 'Global Cultural & Tech Summit'; break;
    case 'DEFENSE_PARADE': cost = 12; appBoost = 4.2; p.military.readiness = clamp(p.military.readiness + 3, 30, 100); label = 'Indigenous Defense Readiness Showcase'; break;
  }

  if (p.economy.treasury < cost) return { next: state, ok: false, msg: `Need $${cost}B in treasury.` };
  p.economy.treasury = Number((p.economy.treasury - cost).toFixed(1));
  p.economy.approval = clamp(Number((p.economy.approval + appBoost).toFixed(1)), 5, 100);
  p.economy.happiness = clamp(Number((p.economy.happiness + hapBoost).toFixed(1)), 5, 100);
  p.economy.softPower = clamp(Number((p.economy.softPower + softBoost).toFixed(1)), 5, 100);
  next.election.campaignActionsUsedThisYear += 1;

  next.election.parties = next.election.parties.map((pt) =>
    pt.isPlayer ? { ...pt, support: clamp(Number((pt.support + appBoost * 0.7).toFixed(1)), 8, 72) } : pt
  );
  normalizePartyShares(next.election.parties);

  pushNews(next, 'ELECTION', `${p.name} Launches ${label}`, `Public approval rises to ${p.economy.approval.toFixed(0)}%.`, [p.id]);
  return { next, ok: true, msg: `${label} completed (+${appBoost}% approval).` };
}

function normalizePartyShares(parties: ElectionState['parties']): void {
  const sum = parties.reduce((s, p) => s + p.support, 0) || 1;
  let acc = 0;
  for (let i = 0; i < parties.length; i++) {
    if (i === parties.length - 1) {
      parties[i].support = Number((100 - acc).toFixed(1));
    } else {
      parties[i].support = Number(((parties[i].support / sum) * 100).toFixed(1));
      acc += parties[i].support;
    }
  }
}

// =========================================================================
// MAIN TURN ENGINE (ADVANCE 1 QUARTER)
// =========================================================================

export function advanceTurn(state: GameState): GameState {
  if (state.victory.state !== 'PLAYING') return state;
  const next = cloneState(state);

  next.turn += 1;
  next.quarter += 1;
  if (next.quarter > 4) {
    next.quarter = 1;
    next.year += 1;
    next.election.campaignActionsUsedThisYear = 0;
  }

  // 1. Prune expired price deals & run REAL quarterly factory production into Warehouse + Strategic Reserve Vault
  next.priceDeals = (next.priceDeals || []).filter((d) => d.expiresTurn >= next.turn);
  const activeWarCountries = new Set<string>();
  for (const w of next.wars) {
    activeWarCountries.add(w.attackerId);
    activeWarCountries.add(w.defenderId);
  }
  for (const c of Object.values(next.countries)) {
    const atWar = activeWarCountries.has(c.id);
    if (!c.economy.warehouse) c.economy.warehouse = {} as Record<CommodityId, number>;
    if (!c.economy.stockpiles) c.economy.stockpiles = {} as Record<CommodityId, number>;
    if (!c.economy.lastQuarterFlow) c.economy.lastQuarterFlow = {} as NonNullable<Country['economy']['lastQuarterFlow']>;

    for (const com of COMMODITIES) {
      const produced = Math.round((c.economy.factories[com.id] || 0) * (atWar && com.id !== 'defense_tech' ? 0.78 : 1));
      const consumed = Math.round((c.economy.demand[com.id] || 0) * (atWar && (com.id === 'defense_tech' || com.id === 'oil_gas') ? 1.35 : 1));
      const net = produced - consumed;
      const holdPct = clamp(c.economy.withholdPct?.[com.id] || 0, 0, 80);

      let toWarehouse = 0;
      let toReserve = 0;
      if (net > 0) {
        toReserve = Math.round(net * (holdPct / 100));
        toWarehouse = net - toReserve;
        c.economy.warehouse[com.id] = Math.min(999, Math.floor(c.economy.warehouse[com.id] || 0) + toWarehouse);
        c.economy.stockpiles[com.id] = Math.min(999, Math.floor(c.economy.stockpiles[com.id] || 0) + toReserve);
      } else if (net < 0) {
        // Domestic shortfall pulls from warehouse stock
        c.economy.warehouse[com.id] = Math.max(0, Math.floor(c.economy.warehouse[com.id] || 0) + net);
      }
      c.economy.lastQuarterFlow[com.id] = { produced, consumed, net, toWarehouse, toReserve };

      // Major AI producers lock surplus into reserve vault when rates dip low, and release when prices spike!
      if (c.id !== next.playerCountryId && net >= 12) {
        const curPrice = next.market.prices[com.id];
        if (curPrice < com.basePrice * 0.88 && holdPct < 45 && Math.random() < 0.25) {
          c.economy.withholdPct[com.id] = Math.min(50, holdPct + 15);
          pushNews(
            next,
            'MARKET',
            `${c.name} Locks ${c.economy.withholdPct[com.id]}% of ${com.name} in Reserve`,
            `${c.name} withholds surplus to lift falling global ${com.name} prices.`,
            [c.id]
          );
        } else if (curPrice > com.basePrice * 1.4 && holdPct > 0 && Math.random() < 0.3) {
          c.economy.withholdPct[com.id] = Math.max(0, holdPct - 15);
        }
      }
    }
  }

  // 2. Update global supply/demand market & prices (incorporates withholding & price deals!)
  const { supply, rawSupply, withheldSupply, demand } = computeGlobalSupplyDemand(next.countries, next.wars);
  next.market.prevPrices = { ...next.market.prices };
  next.market.rawSupply = rawSupply;
  next.market.withheldSupply = withheldSupply;
  next.market.globalSupply = supply;
  next.market.globalDemand = demand;

  for (const com of COMMODITIES) {
    const targetPrice = computeCommodityPrice(
      com.basePrice,
      supply[com.id],
      demand[com.id],
      next.priceDeals,
      com.id
    );
    const noise = 0.97 + Math.random() * 0.06;
    const smooth = (next.market.prices[com.id] * 0.45 + targetPrice * 0.55) * noise;
    const pFinal = Number(clamp(smooth, com.basePrice * 0.35, com.basePrice * 2.8).toFixed(1));
    next.market.prices[com.id] = pFinal;
    next.market.priceHistory[com.id].push(pFinal);
    if (next.market.priceHistory[com.id].length > 16) next.market.priceHistory[com.id].shift();

    const prev = next.market.prevPrices[com.id];
    if (pFinal < prev * 0.89 && next.turn % 2 === 0) {
      pushNews(next, 'ECONOMY', `${com.name} Rate Falls on Surplus`, `Effective supply (${supply[com.id]}) > demand (${demand[com.id]}). Rate dropped to $${pFinal}M/unit.`);
    } else if (pFinal > prev * 1.13) {
      pushNews(
        next,
        'MARKET',
        `${com.name} Price Spikes to $${pFinal}M/unit`,
        withheldSupply[com.id] > 8
          ? `${withheldSupply[com.id]} units hoarded/withheld by producers tightened global supply.`
          : `Demand squeeze lifts global rate.`,
      );
    }
  }

  // 3. Keep player manual contracts & update AI-to-AI routes + log top sales into Sales Ledger
  next.tradeRoutes = buildTradeRoutes(next.countries, next.market, next.relations, next.tradeRoutes, next.playerCountryId);
  for (const r of next.tradeRoutes.slice(0, 6)) {
    recordSale(next, {
      sellerId: r.sellerId,
      buyerId: r.buyerId,
      category: 'COMMODITY',
      itemName: COMMODITY_MAP[r.commodity].name,
      commodity: r.commodity,
      quantity: r.volume,
      unitPriceM: next.market.prices[r.commodity],
      totalValueB: r.valueB,
      tariffPct: r.tariffPct,
    });
  }

  // Spawn 2–3 new incoming Trade Requests for the player each quarter!
  const activePending = next.tradeRequests.filter((r) => r.status === 'PENDING');
  if (activePending.length < 5) {
    const freshReqs = generateIncomingTradeRequests(
      next.countries,
      next.market,
      next.relations,
      next.playerCountryId,
      next.turn,
      2
    );
    next.tradeRequests = [...freshReqs, ...next.tradeRequests].slice(0, 20);
  }

  const exportsByCountry: Record<string, number> = {};
  const tariffRevByCountry: Record<string, number> = {};
  for (const r of next.tradeRoutes) {
    exportsByCountry[r.sellerId] = (exportsByCountry[r.sellerId] || 0) + r.valueB;
    tariffRevByCountry[r.buyerId] = (tariffRevByCountry[r.buyerId] || 0) + r.valueB * (r.tariffPct / 100);
  }

  // 3. Simulate every country's economy, R&D points, happiness, soft power
  const warSet = new Set<string>();
  for (const w of next.wars) {
    warSet.add(w.attackerId);
    warSet.add(w.defenderId);
  }

  for (const c of Object.values(next.countries)) {
    const e = c.economy;
    const expQ = exportsByCountry[c.id] || 0;
    const tarQ = tariffRevByCountry[c.id] || 0;
    const taxQ = (e.gdp * 0.25) * (e.taxRate / 100);
    const welfareQ = (e.gdp * 0.25) * (e.welfarePct / 100);
    const rdQ = (e.gdp * 0.25) * (e.rdPct / 100);
    const defQ = (e.gdp * 0.25) * (c.military.defenseBudgetPct / 100);

    // Earn Research Points each quarter based on R&D budget!
    c.researchPoints += Math.max(4, Math.round(e.rdPct * 6));

    // Colony tribute flow (1.2% of colony GDP per quarter to overlord!)
    let colonyIncome = 0;
    for (const other of Object.values(next.countries)) {
      if (other.colonyOf === c.id) {
        const trib = Math.max(1.5, Number((other.economy.gdp * 0.008).toFixed(1)));
        colonyIncome += trib;
        other.economy.treasury = Math.max(0, Number((other.economy.treasury - trib * 0.5).toFixed(1)));
      }
    }

    const netQ = (taxQ + tarQ + expQ * 0.45 + colonyIncome) - (welfareQ + rdQ + defQ) * 0.88;
    e.treasury = Number(Math.max(-200, e.treasury + netQ * 0.22).toFixed(1));

    const growthDelta = (expQ / Math.max(100, e.gdp)) * 11 + (e.rdPct - 1.5) * 0.32 - (e.taxRate - 22) * 0.07 - (warSet.has(c.id) ? 2.2 : 0);
    e.gdpGrowth = Number(clamp(e.gdpGrowth * 0.72 + (1.8 + growthDelta) * 0.28, -6.5, 12.0).toFixed(1));
    e.gdp = Number(Math.max(20, e.gdp * (1 + e.gdpGrowth / 400)).toFixed(0));
    c.lastGdpHistory.push(e.gdp);
    if (c.lastGdpHistory.length > 10) c.lastGdpHistory.shift();

    e.inflation = Number(clamp(e.inflation + (e.tariffRate > 22 ? 0.35 : -0.1) + (warSet.has(c.id) ? 0.75 : -0.08), 1.0, 50).toFixed(1));

    const hapTarget =
      50 +
      e.gdpGrowth * 3.1 +
      (e.welfarePct - 5) * 2.2 -
      e.inflation * 0.65 -
      (e.taxRate - 22) * 0.35 -
      (warSet.has(c.id) ? 10 : 0) +
      (e.softPower - 50) * 0.14;
    e.happiness = Number(clamp(e.happiness * 0.82 + hapTarget * 0.18, 12, 98).toFixed(1));

    const spTarget = 40 + (c.isP5 ? 16 : 0) + e.rdPct * 4.5 + Math.log10(Math.max(10, e.gdp)) * 8 - (warSet.has(c.id) ? 10 : 0);
    e.softPower = Number(clamp(e.softPower * 0.9 + spTarget * 0.1, 10, 99).toFixed(1));

    const appTarget = e.happiness * 0.65 + e.gdpGrowth * 3.4 + (warSet.has(c.id) ? -4 : 3) + (e.softPower - 50) * 0.2;
    e.approval = Number(clamp(e.approval * 0.8 + appTarget * 0.2, 8, 95).toFixed(1));

    if (c.id !== next.playerCountryId && e.treasury > 65 && Math.random() < 0.28) {
      const randCom = COMMODITIES[Math.floor(Math.random() * COMMODITIES.length)].id;
      e.factories[randCom] += 2;
      e.treasury -= COMMODITY_MAP[randCom].factoryCost * 0.5;
    }

    // REAL Population Growth -> Drives rising domestic DEMAND every single quarter!
    const popRate = e.populationGrowthPct ?? 0.6;
    const popFactor = 1 + popRate / 400; // quarterly compound population change
    e.population = Number(Math.max(1, e.population * popFactor).toFixed(2));
    const popDemandPush = Math.max(0, popRate * 0.8) / 400;
    const gdpDemandPush = Math.max(0, e.gdpGrowth * 0.35) / 400;
    for (const com of COMMODITIES) {
      // Essential goods (grain, oil_gas, pharma, textiles) scale faster with population
      const essentialMult = ['grain', 'oil_gas', 'pharma', 'textiles'].includes(com.id) ? 1.35 : 0.9;
      const dGrowth = 1 + Math.max(0.0005, (popDemandPush * essentialMult) + gdpDemandPush);
      e.demand[com.id] = Number(Math.min(450, (e.demand[com.id] || 1) * dGrowth).toFixed(1));
    }
  }

  // 4. REAL WAR ATTRITION (Army, Tanks, Jets, Navy, Missiles, Drones, GDP!)
  for (let i = next.wars.length - 1; i >= 0; i--) {
    const w = next.wars[i];
    const att = next.countries[w.attackerId];
    const def = next.countries[w.defenderId];
    if (!att || !def) continue;

    applyAttritionBetween(w, att, def, next.turn, 1.0);

    const aPow = computeMilitaryPower(att.military) + w.backersForAttacker.length * 110;
    const dPow = computeMilitaryPower(def.military) + w.backersForDefender.length * 110;
    const shift = clamp(((aPow - dPow) / Math.max(100, (aPow + dPow) * 0.25)) * 7 + (Math.random() * 8 - 4), -12, 12);
    w.warScore = Number(clamp(w.warScore + shift, -100, 100).toFixed(0));

    if (Math.abs(w.warScore) >= 92 && w.attackerId !== next.playerCountryId && w.defenderId !== next.playerCountryId) {
      const winner = w.warScore > 0 ? att : def;
      const loser = w.warScore > 0 ? def : att;
      pushNews(next, 'WAR', `${winner.name} Prevails Over ${loser.name}`, `War concludes after heavy losses to both armies & economies.`, [winner.id, loser.id]);
      next.wars.splice(i, 1);
    } else if (w.lastAttrition) {
      pushNews(
        next,
        'WAR',
        `War Attrition: ${att.name} vs ${def.name}`,
        `${att.id}: -${w.lastAttrition.attTroopsLost}k troops, -${w.lastAttrition.attTanksLost} tanks, -$${w.lastAttrition.attGdpLostB}B GDP · ${def.id}: -${w.lastAttrition.defTroopsLost}k troops, -${w.lastAttrition.defTanksLost} tanks, -$${w.lastAttrition.defGdpLostB}B GDP.`,
        [att.id, def.id]
      );
    }
  }

  // 5. Elections
  const player = next.countries[next.playerCountryId];
  const pollTarget = clamp(player.economy.approval * 0.78 + (Math.random() * 4 - 2), 18, 70);
  next.election.parties = next.election.parties.map((pt, idx) => {
    if (pt.isPlayer) return { ...pt, support: Number((pt.support * 0.7 + pollTarget * 0.3).toFixed(1)) };
    const rest = 100 - pollTarget;
    return { ...pt, support: Number((idx === 1 ? rest * 0.62 : rest * 0.38).toFixed(1)) };
  });
  normalizePartyShares(next.election.parties);

  if (next.turn >= next.election.nextElectionTurn) {
    const sorted = [...next.election.parties].sort((a, b) => b.support - a.support);
    const winner = sorted[0];
    if (winner.isPlayer) {
      next.election.termsWon += 1;
      next.election.nextElectionTurn = next.turn + 16;
      next.election.lastResultSummary = `${next.year} Election Victory: Won ${winner.support.toFixed(1)}% mandate.`;
      player.economy.happiness = clamp(player.economy.happiness + 4, 5, 100);
      player.economy.softPower = clamp(player.economy.softPower + 3, 5, 100);
      pushNews(next, 'ELECTION', `${player.leaderName} Wins ${next.year} General Election!`, `Ruling coalition secured ${winner.support.toFixed(1)}% of votes.`, [player.id]);
    } else {
      next.election.lastResultSummary = `${next.year} Election Defeat: ${winner.name} won ${winner.support.toFixed(1)}%.`;
      next.victory = {
        state: 'LOST',
        title: 'Election Defeat',
        reason: `${winner.name} won the ${next.year} General Election with ${winner.support.toFixed(1)}% vs your ${sorted.find((x) => x.isPlayer)?.support.toFixed(1)}%.`,
        score: computeOverallScore(next),
      };
      pushNews(next, 'ELECTION', `Opposition Wins ${next.year} General Election`, `${winner.name} takes power after mandate shift.`, [player.id]);
    }
  }

  // 6. Auto UN resolution
  if (!next.activeResolutionId && next.turn % 4 === 0) {
    const pool: UNResolutionType[] = ['TARIFF_CUT', 'CLIMATE_INDUSTRY', 'CEASEFIRE', 'NUCLEAR_FREEZE'];
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const proposer = ['IND', 'USA', 'FRA', 'BRA', 'JPN', 'DEU'][Math.floor(Math.random() * 6)];
    const resVotes: Record<string, 'YES' | 'NO' | 'ABSTAIN'> = {};
    for (const id of Object.keys(next.countries)) {
      resVotes[id] = Math.random() < 0.55 ? 'YES' : Math.random() < 0.5 ? 'ABSTAIN' : 'NO';
    }
    const autoRes: UNResolution = {
      id: uid('res'),
      turnProposed: next.turn,
      type: pick,
      title:
        pick === 'TARIFF_CUT'
          ? 'UN Trade Tariff Reduction Framework'
          : pick === 'CLIMATE_INDUSTRY'
            ? 'Global Clean Factory & Happiness Pact'
            : pick === 'CEASEFIRE'
              ? 'Emergency Regional Ceasefire Resolution'
              : 'Strategic Nuclear Stability Accord',
      description: `Tabled by ${next.countries[proposer].name} for General Assembly consideration.`,
      proposerId: proposer,
      votes: resVotes,
      status: 'VOTING',
    };
    next.unResolutions.unshift(autoRes);
    next.activeResolutionId = autoRes.id;
  }

  // 7. Score & Victory
  next.score = computeOverallScore(next);
  next.scoreHistory.push(next.score);
  if (next.scoreHistory.length > 24) next.scoreHistory.shift();

  if (next.victory.state === 'PLAYING') {
    if (player.economy.treasury <= -150) {
      next.victory = {
        state: 'LOST',
        title: 'Sovereign Debt Default',
        reason: 'National treasury collapsed below -$150B, triggering IMF bailout and cabinet resignation.',
        score: next.score,
      };
    } else if (next.score >= 1200 && player.economy.happiness >= 72 && player.economy.softPower >= 78) {
      next.victory = {
        state: 'WON',
        title: 'Global Superpower Mandate',
        reason: `${player.name} achieved historic economic strength, citizen happiness (${player.economy.happiness.toFixed(0)}), and global leadership (${player.economy.softPower.toFixed(0)} soft power).`,
        score: next.score,
      };
    }
  }

  next.visitArcs = next.visitArcs.filter((v) => next.turn - v.turn <= 2);
  return next;
}
