import {
  ActiveWar,
  ArmsTransaction,
  BilateralRelation,
  CommodityId,
  Country,
  ElectionState,
  GameState,
  MarketState,
  NewsItem,
  ProposedDeal,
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
  relKey,
  WEAPON_CATALOG,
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
      tariff: 15,
      treaties: [],
      lastVisitTurn: null,
      visitsCount: 0,
      armsSoldFromAToB: 0,
      proxyBacked: false,
    }
  );
}

export function computeGlobalSupplyDemand(
  countries: Record<string, Country>,
  wars: ActiveWar[]
): { supply: Record<CommodityId, number>; demand: Record<CommodityId, number> } {
  const warCountries = new Set<string>();
  for (const w of wars) {
    warCountries.add(w.attackerId);
    warCountries.add(w.defenderId);
  }

  const supply = {} as Record<CommodityId, number>;
  const demand = {} as Record<CommodityId, number>;

  for (const com of COMMODITIES) {
    let s = 0;
    let d = 0;
    for (const c of Object.values(countries)) {
      const atWarPenalty = warCountries.has(c.id) && com.id !== 'defense_tech' ? 0.84 : 1;
      const warDemandBoost = warCountries.has(c.id) && (com.id === 'defense_tech' || com.id === 'oil_gas') ? 1.35 : 1;
      s += (c.economy.factories[com.id] || 0) * atWarPenalty;
      d += (c.economy.demand[com.id] || 0) * warDemandBoost;
    }
    supply[com.id] = Math.round(s);
    demand[com.id] = Math.round(d);
  }

  return { supply, demand };
}

export function createInitialMarket(
  countries: Record<string, Country>,
  wars: ActiveWar[]
): MarketState {
  const { supply, demand } = computeGlobalSupplyDemand(countries, wars);
  const prices = {} as Record<CommodityId, number>;
  const prevPrices = {} as Record<CommodityId, number>;
  const priceHistory = {} as Record<CommodityId, number[]>;

  for (const com of COMMODITIES) {
    const ratio = demand[com.id] / Math.max(1, supply[com.id]);
    const p = Number((com.basePrice * clamp(Math.pow(ratio, 0.85), 0.45, 2.2)).toFixed(1));
    prices[com.id] = p;
    prevPrices[com.id] = com.basePrice;
    priceHistory[com.id] = [
      Number((com.basePrice * 0.96).toFixed(1)),
      Number((com.basePrice * 1.02).toFixed(1)),
      Number((com.basePrice * 0.99).toFixed(1)),
      p,
    ];
  }

  return { prices, prevPrices, globalSupply: supply, globalDemand: demand, priceHistory };
}

export function buildTradeRoutes(
  countries: Record<string, Country>,
  market: MarketState,
  relations: Record<string, BilateralRelation>
): TradeRoute[] {
  const routes: TradeRoute[] = [];
  const ids = Object.keys(countries);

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

    for (const exp of exporters.slice(0, 10)) {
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

      for (const buyer of rankedBuyers.slice(0, 3)) {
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

export function computeOverallScore(state: GameState): number {
  const player = state.countries[state.playerCountryId];
  if (!player) return 0;
  const gdpRankScore = Math.min(400, (player.economy.gdp / 30000) * 400);
  const milRankScore = Math.min(250, computeMilitaryPower(player.military) / 30);
  const happinessScore = player.economy.happiness * 2;
  const softScore = player.economy.softPower * 2.5;
  const unBonus = player.isP5 ? 200 : state.unReformProgress * 1.5;
  return Math.round(gdpRankScore + milRankScore + happinessScore + softScore + unBonus);
}

export function createNewGame(
  playerCountryId = 'IND',
  difficulty: GameState['difficulty'] = 'REALISTIC',
  language: 'en' | 'hi' = 'en'
): GameState {
  const countries = createInitialCountries();
  // Mark selected country's ruling party as player
  for (const c of Object.values(countries)) {
    c.parties = c.parties.map((p, idx) => ({
      ...p,
      isPlayer: c.id === playerCountryId && idx === 0,
    }));
  }

  const relations = createInitialRelations(countries);
  const wars = createInitialWars();
  const market = createInitialMarket(countries, wars);
  const tradeRoutes = buildTradeRoutes(countries, market, relations);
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
    tradeRoutes,
    relations,
    wars,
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
      }
    }
    if (added) {
      const seedRels = createInitialRelations(parsed.countries);
      for (const [k, r] of Object.entries(seedRels)) {
        if (!parsed.relations[k]) parsed.relations[k] = r;
      }
      parsed.tradeRoutes = buildTradeRoutes(parsed.countries, parsed.market, parsed.relations);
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
  if (state.news.length > 48) {
    state.news = state.news.slice(0, 48);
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

// =========================================================================
// PLAYER ACTIONS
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

  // Recompute supply/demand price immediately so player sees oversupply effect!
  const { supply, demand } = computeGlobalSupplyDemand(next.countries, next.wars);
  next.market.globalSupply = supply;
  next.market.globalDemand = demand;
  const ratio = demand[commodity] / Math.max(1, supply[commodity]);
  const newPrice = Number((def.basePrice * clamp(Math.pow(ratio, 0.85), 0.42, 2.3)).toFixed(1));
  next.market.prices[commodity] = newPrice;
  next.tradeRoutes = buildTradeRoutes(next.countries, next.market, next.relations);

  const surplusNote =
    supply[commodity] > demand[commodity] * 1.12
      ? ` Global surplus pushed ${def.name} price down to $${newPrice}M/unit.`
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
  const { supply, demand } = computeGlobalSupplyDemand(next.countries, next.wars);
  next.market.globalSupply = supply;
  next.market.globalDemand = demand;
  const ratio = demand[commodity] / Math.max(1, supply[commodity]);
  next.market.prices[commodity] = Number((def.basePrice * clamp(Math.pow(ratio, 0.85), 0.42, 2.3)).toFixed(1));
  next.tradeRoutes = buildTradeRoutes(next.countries, next.market, next.relations);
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

export function produceWeapons(state: GameState, weaponType: WeaponType): { next: GameState; ok: boolean; msg: string } {
  const next = cloneState(state);
  const p = next.countries[next.playerCountryId];
  const spec = WEAPON_CATALOG[weaponType];
  const defDiscount = Math.max(0.75, 1 - (p.economy.factories.defense_tech || 0) * 0.005);
  const cost = Number((spec.unitCostB * defDiscount).toFixed(1));
  if (p.economy.treasury < cost) {
    return { next: state, ok: false, msg: `Need $${cost}B in treasury.` };
  }
  p.economy.treasury = Number((p.economy.treasury - cost).toFixed(1));
  p.military[weaponType] += spec.batchSize;
  p.military.readiness = clamp(p.military.readiness + 1, 30, 100);
  pushNews(
    next,
    'ARMS',
    `${p.name} Commissions +${spec.batchSize} ${spec.name}`,
    `Domestic defense production strengthened readiness at $${cost}B cost.`,
    [p.id]
  );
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
  pushNews(
    next,
    'ARMS',
    `${p.name} Signs $${price}B ${spec.name} Deal With ${seller.name}`,
    `Delivery strengthens ${p.name}'s defense inventory and bilateral bond.`,
    [p.id, sellerId]
  );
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
    p.economy.treasury = Number((p.economy.treasury - 1.2).toFixed(1)); // covert logistics cost
    p.economy.softPower = clamp(p.economy.softPower - 1.5, 5, 100);
    // Boost buyer's side if in an active war!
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

  pushNews(
    next,
    'WAR',
    `Proxy Clashes Erupt Between ${a.name} and ${b.name}`,
    `Analysts suspect foreign arms funding ignited the standoff. Global oil and defense prices react.`,
    [a.id, b.id, p.id]
  );
  return { next, ok: true, msg: `Covert proxy operation triggered conflict between ${a.name} and ${b.name}.` };
}

export function declareWar(state: GameState, targetId: string, reason = 'Strategic & border dispute'): { next: GameState; ok: boolean; msg: string } {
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

  // Remove peace treaties
  next.relations[relKey(p.id, targetId)].treaties = ['SANCTIONS'];
  next.relations[relKey(targetId, p.id)].treaties = ['SANCTIONS'];
  adjustRelation(next.relations, p.id, targetId, -80);

  // Global backlash for unprovoked war or breaking a pact
  p.economy.softPower = clamp(p.economy.softPower - (brokePact ? 18 : 10), 5, 100);
  p.economy.happiness = clamp(p.economy.happiness - 6, 5, 100);
  p.economy.approval = clamp(p.economy.approval - (brokePact ? 8 : 3), 5, 100);

  // Allies of defender dislike player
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

  next.tradeRoutes = buildTradeRoutes(next.countries, next.market, next.relations);
  pushNews(
    next,
    'WAR',
    `${p.name} Declares War on ${t.name}`,
    `${brokePact ? 'International condemnation after breaking a peace pact. ' : ''}Global markets brace for energy and defense spikes.`,
    [p.id, targetId]
  );
  return { next, ok: true, msg: `War declared against ${t.name}.${brokePact ? ' Soft power dropped sharply for breaking treaty.' : ''}` };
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
  const adv = clamp((myPow / Math.max(1, enPow)), 0.55, 1.85);
  let gain = Math.round((7 + Math.random() * 6) * adv);

  if (tactic === 'AIR_STRIKE') {
    const loss = Math.max(2, Math.round(enemy.military.jets * 0.04));
    enemy.military.jets = Math.max(0, enemy.military.jets - loss);
    p.military.jets = Math.max(0, p.military.jets - Math.max(1, Math.round(loss * 0.4)));
  } else if (tactic === 'GROUND_OFFENSIVE') {
    gain += 3;
    enemy.military.tanks = Math.max(0, enemy.military.tanks - Math.round(enemy.military.tanks * 0.05));
    p.military.tanks = Math.max(0, p.military.tanks - Math.round(p.military.tanks * 0.03));
    if (isAttacker) {
      war.attackerCasualties += 4;
      war.defenderCasualties += Math.round(5 * adv);
    } else {
      war.defenderCasualties += 4;
      war.attackerCasualties += Math.round(5 * adv);
    }
  } else if (tactic === 'NAVAL_BLOCKADE') {
    enemy.economy.gdp = Number((enemy.economy.gdp * 0.985).toFixed(0));
    enemy.economy.inflation = clamp(enemy.economy.inflation + 1.4, 1, 60);
    gain -= 2;
  } else if (tactic === 'MISSILE_BARRAGE') {
    enemy.military.missiles = Math.max(0, enemy.military.missiles - 12);
    enemy.economy.happiness = clamp(enemy.economy.happiness - 2.5, 5, 100);
    p.military.missiles = Math.max(0, p.military.missiles - 6);
  }

  war.warScore = clamp(isAttacker ? war.warScore + gain : war.warScore - gain, -100, 100);
  p.economy.happiness = clamp(p.economy.happiness - 0.8, 5, 100);

  let outcome = `${tactic.replace('_', ' ')} shifted war momentum by +${gain} points.`;
  const playerWon = (isAttacker && war.warScore >= 80) || (isDefender && war.warScore <= -80);
  if (playerWon) {
    p.economy.treasury = Number((p.economy.treasury + 65).toFixed(1));
    p.economy.softPower = clamp(p.economy.softPower + 6, 5, 100);
    p.economy.approval = clamp(p.economy.approval + 8, 5, 100);
    enemy.economy.treasury = Math.max(0, Number((enemy.economy.treasury - 45).toFixed(1)));
    enemy.economy.happiness = clamp(enemy.economy.happiness - 10, 5, 100);
    next.wars = next.wars.filter((w) => w.id !== war.id);
    outcome = `Victory! ${enemy.name} capitulated and paid $65B war reparations.`;
    pushNews(next, 'WAR', `${p.name} Wins War Against ${enemy.name}`, outcome, [p.id, enemyId]);
  } else {
    pushNews(next, 'WAR', `${p.name} Launches ${tactic.replace('_', ' ')}`, `Conflict against ${enemy.name} intensifies (War Score: ${war.warScore}).`, [p.id, enemyId]);
  }

  return { next, ok: true, msg: outcome };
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
  next.tradeRoutes = buildTradeRoutes(next.countries, next.market, next.relations);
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
      next.tradeRoutes = buildTradeRoutes(next.countries, next.market, next.relations);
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
      next.tradeRoutes = buildTradeRoutes(next.countries, next.market, next.relations);
      pushNews(next, 'DIPLOMACY', `${p.name} Imposes Economic Sanctions on ${t.name}`, `Direct trade corridors suspended pending diplomatic resolution.`, [p.id, targetId]);
      return { next, ok: true, msg: `Sanctions imposed on ${t.name}.` };
    }
    case 'LIFT_SANCTIONS': {
      rmTreaty('SANCTIONS');
      adjustRelation(next.relations, p.id, targetId, 20);
      next.tradeRoutes = buildTradeRoutes(next.countries, next.market, next.relations);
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
      next.tradeRoutes = buildTradeRoutes(next.countries, next.market, next.relations);
      return { next, ok: true, msg: `Lowered bilateral tariff with ${t.name} to ${rel.tariff}%.` };
    }
    case 'TARIFF_UP': {
      rel.tariff = Math.min(50, rel.tariff + 6);
      rev.tariff = Math.min(50, rev.tariff + 4);
      adjustRelation(next.relations, p.id, targetId, -10);
      next.tradeRoutes = buildTradeRoutes(next.countries, next.market, next.relations);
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

  // Mark deal accepted inside visitSession
  const sess = next.visitSessions[partner.id];
  if (sess) {
    sess.messages = sess.messages.map((m) =>
      m.proposedDeal?.id === deal.id
        ? { ...m, proposedDeal: { ...m.proposedDeal, accepted: true } }
        : m
    );
  }

  next.tradeRoutes = buildTradeRoutes(next.countries, next.market, next.relations);
  pushNews(next, 'DIPLOMACY', `Summit Accord Signed: ${deal.title}`, `${p.name} and ${partner.name} ratified their live diplomatic agreement.`, [p.id, partner.id]);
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

  if (yesCount > noCount && yesCount >= 10) {
    res.status = 'PASSED';
    next.activeResolutionId = null;
    if (res.type === 'TARIFF_CUT') {
      for (const rel of Object.values(next.relations)) rel.tariff = Math.max(0, rel.tariff - 4);
      next.tradeRoutes = buildTradeRoutes(next.countries, next.market, next.relations);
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

  // Immediately shift player party share slightly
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

  // 1. Update global supply/demand market & prices
  const { supply, demand } = computeGlobalSupplyDemand(next.countries, next.wars);
  next.market.prevPrices = { ...next.market.prices };
  next.market.globalSupply = supply;
  next.market.globalDemand = demand;

  for (const com of COMMODITIES) {
    const ratio = demand[com.id] / Math.max(1, supply[com.id]);
    const targetPrice = com.basePrice * clamp(Math.pow(ratio, 0.9), 0.42, 2.35);
    const noise = 0.97 + Math.random() * 0.06;
    const smooth = (next.market.prices[com.id] * 0.5 + targetPrice * 0.5) * noise;
    const pFinal = Number(clamp(smooth, com.basePrice * 0.4, com.basePrice * 2.4).toFixed(1));
    next.market.prices[com.id] = pFinal;
    next.market.priceHistory[com.id].push(pFinal);
    if (next.market.priceHistory[com.id].length > 16) next.market.priceHistory[com.id].shift();

    // Crash alert if oversupplied
    const prev = next.market.prevPrices[com.id];
    if (pFinal < prev * 0.88 && next.turn % 2 === 0) {
      pushNews(next, 'ECONOMY', `${com.name} Prices Slide on Oversupply`, `Global output (${supply[com.id]}) outpaces demand (${demand[com.id]}). Price dropped to $${pFinal}M/unit.`);
    } else if (pFinal > prev * 1.14) {
      pushNews(next, 'ECONOMY', `${com.name} Shortage Spikes Global Prices`, `Supply squeeze pushes price up to $${pFinal}M/unit.`);
    }
  }

  // 2. Rebuild dynamic trade routes
  next.tradeRoutes = buildTradeRoutes(next.countries, next.market, next.relations);
  const exportsByCountry: Record<string, number> = {};
  const tariffRevByCountry: Record<string, number> = {};
  for (const r of next.tradeRoutes) {
    exportsByCountry[r.sellerId] = (exportsByCountry[r.sellerId] || 0) + r.valueB;
    tariffRevByCountry[r.buyerId] = (tariffRevByCountry[r.buyerId] || 0) + r.valueB * (r.tariffPct / 100);
  }

  // 3. Simulate every country's economy, happiness, soft power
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

    // Net treasury delta scaled for playable pacing
    const netQ = (taxQ + tarQ + expQ * 0.45) - (welfareQ + rdQ + defQ) * 0.88 - (warSet.has(c.id) ? e.gdp * 0.008 : 0);
    e.treasury = Number(Math.max(-200, e.treasury + netQ * 0.22).toFixed(1));

    // GDP growth responds to exports, R&D, inflation, taxes, war
    const growthDelta = (expQ / Math.max(100, e.gdp)) * 8 + (e.rdPct - 1.5) * 0.25 - (e.taxRate - 22) * 0.06 - (warSet.has(c.id) ? 1.4 : 0);
    e.gdpGrowth = Number(clamp(e.gdpGrowth * 0.72 + (1.8 + growthDelta) * 0.28, -5.5, 11.5).toFixed(1));
    e.gdp = Number(Math.max(20, e.gdp * (1 + e.gdpGrowth / 400)).toFixed(0));
    c.lastGdpHistory.push(e.gdp);
    if (c.lastGdpHistory.length > 10) c.lastGdpHistory.shift();

    // Inflation
    e.inflation = Number(clamp(e.inflation + (e.tariffRate > 22 ? 0.35 : -0.1) + (warSet.has(c.id) ? 0.7 : -0.08), 1.0, 48).toFixed(1));

    // Happiness Index
    const hapTarget =
      50 +
      e.gdpGrowth * 3.1 +
      (e.welfarePct - 5) * 2.2 -
      e.inflation * 0.65 -
      (e.taxRate - 22) * 0.35 -
      (warSet.has(c.id) ? 9 : 0) +
      (e.softPower - 50) * 0.14;
    e.happiness = Number(clamp(e.happiness * 0.82 + hapTarget * 0.18, 12, 98).toFixed(1));

    // Soft Power drifts toward R&D, welfare, peace, GDP scale
    const spTarget = 40 + (c.isP5 ? 16 : 0) + e.rdPct * 4.5 + Math.log10(Math.max(10, e.gdp)) * 8 - (warSet.has(c.id) ? 10 : 0);
    e.softPower = Number(clamp(e.softPower * 0.9 + spTarget * 0.1, 10, 99).toFixed(1));

    // Approval tracks Happiness + Growth + Soft power
    const appTarget = e.happiness * 0.65 + e.gdpGrowth * 3.4 + (warSet.has(c.id) ? -4 : 3) + (e.softPower - 50) * 0.2;
    e.approval = Number(clamp(e.approval * 0.8 + appTarget * 0.2, 8, 95).toFixed(1));

    // AI slight domestic expansion
    if (c.id !== next.playerCountryId && e.treasury > 65 && Math.random() < 0.28) {
      const randCom = COMMODITIES[Math.floor(Math.random() * COMMODITIES.length)].id;
      e.factories[randCom] += 2;
      e.treasury -= COMMODITY_MAP[randCom].factoryCost * 0.5;
    }

    // Natural slight demand growth each quarter
    if (next.quarter === 1) {
      for (const com of COMMODITIES) {
        e.demand[com.id] = Number((e.demand[com.id] * (1 + Math.max(0.005, e.gdpGrowth / 220))).toFixed(1));
      }
    }
  }

  // 4. Active wars progress + Proxy superpowers arms trade
  for (let i = next.wars.length - 1; i >= 0; i--) {
    const w = next.wars[i];
    const att = next.countries[w.attackerId];
    const def = next.countries[w.defenderId];
    if (!att || !def) continue;

    const aPow = computeMilitaryPower(att.military) + w.backersForAttacker.length * 110;
    const dPow = computeMilitaryPower(def.military) + w.backersForDefender.length * 110;
    const shift = clamp(((aPow - dPow) / Math.max(100, (aPow + dPow) * 0.25)) * 7 + (Math.random() * 8 - 4), -12, 12);
    w.warScore = Number(clamp(w.warScore + shift, -100, 100).toFixed(0));
    w.attackerCasualties += Math.max(1, Math.round(1 + Math.random() * 3));
    w.defenderCasualties += Math.max(1, Math.round(1 + Math.random() * 3));

    if (Math.abs(w.warScore) >= 92 && w.attackerId !== next.playerCountryId && w.defenderId !== next.playerCountryId) {
      const winner = w.warScore > 0 ? att : def;
      const loser = w.warScore > 0 ? def : att;
      pushNews(next, 'WAR', `${winner.name} Prevails Over ${loser.name}`, `War concludes after intense fighting; reconstruction begins.`, [winner.id, loser.id]);
      next.wars.splice(i, 1);
    }
  }

  // AI superpowers occasionally sell weapons (keeping arms log dynamic!)
  if (Math.random() < 0.55) {
    const exporters = ['USA', 'RUS', 'FRA', 'CHN', 'ISR', 'KOR', 'TUR'];
    const buyers = ['SAU', 'ARE', 'EGY', 'IDN', 'VNM', 'UKR', 'PAK', 'POL', 'BRA', 'JPN'].filter((id) => next.countries[id]);
    const sellerId = exporters[Math.floor(Math.random() * exporters.length)];
    const buyerId = buyers[Math.floor(Math.random() * buyers.length)];
    if (sellerId !== buyerId && sellerId !== next.playerCountryId && buyerId !== next.playerCountryId) {
      const rel = getRelation(next.relations, sellerId, buyerId);
      if (rel.score > 15 && !rel.treaties.includes('SANCTIONS')) {
        const wTypes: WeaponType[] = ['drones', 'missiles', 'jets', 'tanks'];
        const wt = wTypes[Math.floor(Math.random() * wTypes.length)];
        const spec = WEAPON_CATALOG[wt];
        next.countries[buyerId].military[wt] += Math.round(spec.batchSize * 0.5);
        next.countries[sellerId].economy.treasury += Number((spec.unitCostB * 0.6).toFixed(1));
        next.armsLog.unshift({
          id: uid('arm'),
          turn: next.turn,
          sellerId,
          buyerId,
          weaponType: wt,
          quantity: Math.round(spec.batchSize * 0.5),
          valueB: Number((spec.unitCostB * 0.6).toFixed(1)),
          isCovertProxy: next.wars.some((w) => w.attackerId === buyerId || w.defenderId === buyerId),
        });
        if (next.armsLog.length > 35) next.armsLog = next.armsLog.slice(0, 35);
      }
    }
  }

  // 5. Update Election Polling & Resolve Scheduled Elections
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
      pushNews(next, 'ELECTION', `${player.leaderName} Wins ${next.year} General Election!`, `Ruling coalition secured ${winner.support.toFixed(1)}% of votes for a fresh 4-year mandate.`, [player.id]);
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

  // 6. Auto-spawn a fresh UN resolution occasionally if none active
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

  // 7. Compute global score & check victory / default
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
    } else if (next.score >= 1150 && player.economy.happiness >= 72 && player.economy.softPower >= 78) {
      next.victory = {
        state: 'WON',
        title: 'Global Superpower Mandate',
        reason: `${player.name} achieved historic economic strength, high citizen happiness (${player.economy.happiness.toFixed(0)}), and global diplomatic leadership (${player.economy.softPower.toFixed(0)} soft power).`,
        score: next.score,
      };
    }
  }

  // Clear old visit arcs after 2 turns
  next.visitArcs = next.visitArcs.filter((v) => next.turn - v.turn <= 2);

  return next;
}
