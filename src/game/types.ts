export type CommodityId =
  | 'semiconductors'
  | 'pharma'
  | 'it_services'
  | 'steel'
  | 'oil_gas'
  | 'grain'
  | 'textiles'
  | 'defense_tech';

export type StrategicBloc =
  | 'QUAD'
  | 'BRICS'
  | 'NATO'
  | 'SCO'
  | 'EU'
  | 'GCC'
  | 'ASEAN'
  | 'INDEPENDENT';

export type WeaponType = 'troops' | 'tanks' | 'jets' | 'navy' | 'missiles' | 'drones';

export type DefenseTechId =
  | 'INFANTRY_ARMS'
  | 'ARMOR_MBT'
  | 'TACTICAL_UAV'
  | 'FIFTH_GEN_AIR'
  | 'LONG_RANGE_MISSILES'
  | 'BLUE_WATER_NAVY'
  | 'STRATEGIC_DETERRENT';

export interface DefenseTechDef {
  id: DefenseTechId;
  name: string;
  nameHi: string;
  weaponType?: WeaponType | 'nukes';
  rpCost: number;
  moneyCostB: number;
  summary: string;
  summaryHi: string;
  requires?: DefenseTechId;
}

export type TreatyType =
  | 'TRADE_PACT'
  | 'NON_AGGRESSION'
  | 'DEFENSE_PACT'
  | 'SANCTIONS';

export interface CommodityDef {
  id: CommodityId;
  name: string;
  nameHi: string;
  unit: string;
  basePrice: number; // $M per unit
  factoryCost: number; // $B to build +1 factory tier
  jobsPerFactory: number; // index impact
  color: string;
}

export interface MarketState {
  prices: Record<CommodityId, number>;
  prevPrices: Record<CommodityId, number>;
  globalSupply: Record<CommodityId, number>; // effective market supply (raw - withheld)
  rawSupply: Record<CommodityId, number>; // raw factory production
  withheldSupply: Record<CommodityId, number>; // units hoarded/withheld by nations
  globalDemand: Record<CommodityId, number>;
  priceHistory: Record<CommodityId, number[]>;
}

export interface PriceDeal {
  id: string;
  commodity: CommodityId;
  targetPriceM: number; // agreed price per unit in $M
  partyIds: string[]; // participating nations
  label: string;
  expiresTurn: number;
  createdTurn: number;
}

export interface SalesRecord {
  id: string;
  turn: number;
  year: number;
  quarter: number;
  sellerId: string;
  buyerId: string;
  category: 'COMMODITY' | 'ARMS' | 'DEAL';
  itemName: string;
  commodity?: CommodityId;
  quantity: number;
  unitPriceM: number; // price per unit ($M)
  goodsValueB?: number; // base goods cost before tariff
  tariffDutyB?: number; // customs duty amount in $B
  totalValueB: number; // total sale amount ($B)
  tariffPct: number;
}

export type GroupPurpose = 'TRADE' | 'CARTEL' | 'DEFENSE' | 'DIPLOMACY';

export interface GroupProposedDeal {
  id: string;
  type: 'GROUP_TARIFF' | 'GROUP_PRICE_DEAL' | 'GROUP_WITHHOLD' | 'GROUP_TRADE_PACT' | 'GROUP_DEFENSE_PACT';
  title: string;
  summary: string;
  tariffPct?: number;
  commodity?: CommodityId;
  targetPriceM?: number;
  withholdPct?: number;
  relationDelta?: number;
  accepted?: boolean;
}

export interface GroupMessage {
  id: string;
  senderId: string; // 'PLAYER' country id or member country id
  senderName: string;
  senderFlag: string;
  text: string;
  timestamp: string;
  mood?: 'WARM' | 'PRAGMATIC' | 'CAUTIOUS' | 'FIRM' | 'HOSTILE';
  decision?: 'ACCEPTED' | 'COUNTER_OFFER' | 'REJECTED' | 'NEGOTIATING';
  proposedDeal?: GroupProposedDeal;
  offlineFallback?: boolean;
}

export interface CountryGroup {
  id: string;
  name: string;
  purpose: GroupPurpose;
  founderId: string;
  memberIds: string[];
  createdTurn: number;
  sharedTariffPct?: number;
  messages: GroupMessage[];
}

export interface MilitaryInventory {
  troops: number; // thousands
  tanks: number;
  jets: number;
  navy: number;
  missiles: number;
  drones: number;
  nukes: number;
  readiness: number; // 0-100
  defenseBudgetPct: number; // % of GDP
}

export interface EconomyState {
  gdp: number; // $B
  gdpGrowth: number; // % annual
  treasury: number; // $B
  debt: number; // $B
  inflation: number; // %
  happiness: number; // 0-100
  softPower: number; // 0-100
  approval: number; // 0-100
  population: number; // millions
  populationGrowthPct?: number; // annual population growth % driving rising demand
  taxRate: number; // 10-45%
  tariffRate: number; // 0-50% default import tariff
  welfarePct: number; // 1-12% of GDP
  rdPct: number; // 0.5-6% of GDP
  factories: Record<CommodityId, number>; // production capacity units produced per quarter
  demand: Record<CommodityId, number>; // domestic consumption units per quarter
  warehouse: Record<CommodityId, number>; // REAL physical sellable inventory (deducted on sale!)
  stockpiles: Record<CommodityId, number>; // Strategic Reserve Vault (locked off-market to tighten supply & boost prices)
  withholdPct: Record<CommodityId, number>; // % of new quarterly surplus routed into Strategic Reserve Vault (0-80)
  lastQuarterFlow?: Record<CommodityId, { produced: number; consumed: number; net: number; toWarehouse: number; toReserve: number }>;
}

export interface Party {
  id: string;
  name: string;
  ideology: string;
  support: number; // %
  isPlayer: boolean;
}

export interface ElectionState {
  nextElectionTurn: number; // every 16 quarters (4 years)
  termsWon: number;
  lastResultSummary: string;
  parties: Party[];
  issueSalience: {
    economy: number;
    jobs: number;
    security: number;
    happiness: number;
    prestige: number;
  };
  campaignActionsUsedThisYear: number;
}

export interface Country {
  id: string; // e.g., 'IND', 'USA', 'CHN'
  isoNumeric: string; // matches world-atlas countries-110m.json
  name: string;
  nameHi: string;
  capital: string;
  region: string;
  coords: [number, number]; // [lon, lat]
  leaderName: string;
  leaderTitle: string;
  leaderStyle: string; // concise diplomatic temperament
  accentColor: string;
  isP5: boolean;
  blocs: StrategicBloc[];
  flag: string;
  economy: EconomyState;
  military: MilitaryInventory;
  unlockedTechs: DefenseTechId[];
  researchPoints: number;
  colonyOf: string | null; // ID of overlord country if captured as a colony
  parties: Party[];
  lastGdpHistory: number[];
}

export interface TradeRoute {
  id: string;
  sellerId: string;
  buyerId: string;
  commodity: CommodityId;
  volume: number; // units per quarter
  valueB: number; // $B per quarter (calculated dynamically)
  tariffPct: number;
  isPactBoosted: boolean;
  manualContract?: boolean;
}

export interface TradeRequest {
  id: string;
  turn: number;
  direction: 'INCOMING' | 'OUTGOING';
  kind: 'BUY_FROM_PLAYER' | 'SELL_TO_PLAYER'; // incoming perspective
  partnerId: string;
  commodity: CommodityId;
  quantity: number;
  pricePerUnitM: number;
  goodsValueB?: number;
  tariffPct?: number;
  tariffDutyB?: number;
  totalValueB: number;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  note?: string;
}

export interface BilateralRelation {
  score: number; // -100 to 100
  tariff: number; // 0-50% bilateral tariff
  treaties: TreatyType[];
  lastVisitTurn: number | null;
  visitsCount: number;
  armsSoldFromAToB: number; // $B cumulative
  proxyBacked: boolean; // A secretly supplies weapons against B's enemy
}

export interface WarAttritionSnapshot {
  turn: number;
  attTroopsLost: number;
  attTanksLost: number;
  attJetsLost: number;
  attNavyLost: number;
  attGdpLostB: number;
  defTroopsLost: number;
  defTanksLost: number;
  defJetsLost: number;
  defNavyLost: number;
  defGdpLostB: number;
}

export interface ActiveWar {
  id: string;
  attackerId: string;
  defenderId: string;
  startTurn: number;
  warScore: number; // -100 (defender winning) to +100 (attacker winning)
  intensity: number; // 1-3
  attackerCasualties: number; // thousands
  defenderCasualties: number; // thousands
  backersForAttacker: string[]; // proxy weapon sponsors
  backersForDefender: string[]; // proxy weapon sponsors
  reason: string;
  lastAttrition?: WarAttritionSnapshot;
}

export interface PendingWarVictory {
  warId: string;
  defeatedId: string;
  reparationsB: number;
}

export interface ArmsTransaction {
  id: string;
  turn: number;
  sellerId: string;
  buyerId: string;
  weaponType: WeaponType;
  quantity: number;
  valueB: number;
  isCovertProxy: boolean;
}

export type UNResolutionType =
  | 'SANCTIONS'
  | 'CEASEFIRE'
  | 'TARIFF_CUT'
  | 'CLIMATE_INDUSTRY'
  | 'NUCLEAR_FREEZE'
  | 'UNSC_REFORM';

export interface UNResolution {
  id: string;
  turnProposed: number;
  type: UNResolutionType;
  title: string;
  description: string;
  proposerId: string;
  targetId?: string;
  votes: Record<string, 'YES' | 'NO' | 'ABSTAIN'>;
  vetoedBy?: string;
  status: 'VOTING' | 'PASSED' | 'REJECTED' | 'VETOED';
}

export interface NewsItem {
  id: string;
  turn: number;
  year: number;
  quarter: number;
  category: 'ECONOMY' | 'WAR' | 'DIPLOMACY' | 'UN' | 'ELECTION' | 'ARMS' | 'TRADE' | 'RESEARCH' | 'COLONY' | 'GROUP' | 'MARKET';
  headline: string;
  detail: string;
  countryIds: string[];
}

export interface StateVisitArc {
  id: string;
  fromId: string;
  toId: string;
  turn: number;
  purpose: string;
}

export type ProposedDealType =
  | 'TRADE_PACT'
  | 'TARIFF_DEAL'
  | 'NON_AGGRESSION'
  | 'DEFENSE_PACT'
  | 'ARMS_BUY'
  | 'ARMS_SELL'
  | 'JOINT_FACTORY'
  | 'PEACE_TREATY'
  | 'AID_LOAN'
  | 'UN_VOTE_SUPPORT';

export interface ProposedDeal {
  id: string;
  type: ProposedDealType;
  title: string;
  summary: string;
  partnerId: string;
  commodity?: CommodityId;
  weaponType?: WeaponType;
  quantity?: number;
  tariffPct?: number;
  costOrValueB?: number; // positive = player receives, negative = player pays
  relationDelta?: number;
  softPowerDelta?: number;
  happinessDelta?: number;
  accepted?: boolean;
  rejected?: boolean;
}

export interface DiplomacyMessage {
  id: string;
  sender: 'player' | 'leader' | 'system';
  text: string;
  timestamp: string;
  proposedDeal?: ProposedDeal;
  mood?: 'WARM' | 'PRAGMATIC' | 'CAUTIOUS' | 'FIRM' | 'HOSTILE';
  decision?: 'ACCEPTED' | 'COUNTER_OFFER' | 'REJECTED' | 'NEGOTIATING';
  offlineFallback?: boolean;
}

export interface StateVisitSession {
  partnerId: string;
  hostLocation: string;
  startedTurn: number;
  messages: DiplomacyMessage[];
  interactionId?: string;
}

export type VictoryStatus =
  | { state: 'PLAYING' }
  | { state: 'WON'; title: string; reason: string; score: number }
  | { state: 'LOST'; title: string; reason: string; score: number };

export interface GameState {
  started: boolean;
  playerCountryId: string;
  turn: number; // starts at 1 = 2026 Q1
  year: number;
  quarter: number;
  language: 'en' | 'hi';
  soundEnabled: boolean;
  countries: Record<string, Country>;
  market: MarketState;
  priceDeals: PriceDeal[];
  tradeRoutes: TradeRoute[];
  tradeRequests: TradeRequest[];
  salesLedger: SalesRecord[];
  groups: CountryGroup[];
  relations: Record<string, BilateralRelation>; // key = `${a}__${b}`
  wars: ActiveWar[];
  pendingWarVictory: PendingWarVictory | null;
  armsLog: ArmsTransaction[];
  unResolutions: UNResolution[];
  activeResolutionId: string | null;
  unReformProgress: number; // 0-100
  election: ElectionState;
  news: NewsItem[];
  visitArcs: StateVisitArc[];
  visitSessions: Record<string, StateVisitSession>;
  victory: VictoryStatus;
  difficulty: 'REALISTIC' | 'AGGRESSIVE' | 'DIPLOMATIC';
  score: number;
  scoreHistory: number[];
  tariffDefault18Applied?: boolean;
}

export type ActiveTab =
  | 'MAP'
  | 'ECONOMY'
  | 'DEFENSE'
  | 'DIPLOMACY'
  | 'GROUPS'
  | 'UN'
  | 'ELECTION'
  | 'RANKINGS';

export type MapLayer = 'POLITICAL' | 'TRADE' | 'CONFLICT' | 'BLOCS' | 'MILITARY';
