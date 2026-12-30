import {
  ActiveWar,
  ArmsTransaction,
  BilateralRelation,
  CommodityDef,
  CommodityId,
  Country,
  DefenseTechDef,
  DefenseTechId,
  NewsItem,
  TreatyType,
  UNResolution,
  WeaponType,
} from './types';

export const COMMODITIES: CommodityDef[] = [
  { id: 'semiconductors', name: 'Semiconductors', nameHi: 'सेमीकंडक्टर चिप्स', unit: 'wafer-units', basePrice: 120, factoryCost: 42, jobsPerFactory: 0.9, color: '#3B82F6' },
  { id: 'pharma', name: 'Pharma & Bio', nameHi: 'फार्मा और दवाइयाँ', unit: 'med-batches', basePrice: 65, factoryCost: 24, jobsPerFactory: 1.0, color: '#10B981' },
  { id: 'it_services', name: 'IT & Digital', nameHi: 'आईटी और डिजिटल सेवाएँ', unit: 'svc-blocks', basePrice: 80, factoryCost: 20, jobsPerFactory: 1.3, color: '#06B6D4' },
  { id: 'steel', name: 'Steel & Heavy Mfg', nameHi: 'स्टील और भारी उद्योग', unit: 'megatons', basePrice: 42, factoryCost: 18, jobsPerFactory: 1.4, color: '#94A3B8' },
  { id: 'oil_gas', name: 'Oil & Gas', nameHi: 'तेल और प्राकृतिक गैस', unit: 'energy-units', basePrice: 78, factoryCost: 30, jobsPerFactory: 0.8, color: '#D99B26' },
  { id: 'grain', name: 'Food & Grain', nameHi: 'अनाज और कृषि', unit: 'ag-units', basePrice: 28, factoryCost: 12, jobsPerFactory: 1.5, color: '#84CC16' },
  { id: 'textiles', name: 'Textiles & Goods', nameHi: 'कपड़ा और उपभोक्ता वस्तुएँ', unit: 'cons-lots', basePrice: 24, factoryCost: 10, jobsPerFactory: 1.8, color: '#F59E0B' },
  { id: 'defense_tech', name: 'Defense Systems', nameHi: 'रक्षा उपकरण', unit: 'sys-units', basePrice: 145, factoryCost: 48, jobsPerFactory: 0.7, color: '#EF4444' },
];

export const COMMODITY_MAP: Record<CommodityId, CommodityDef> = COMMODITIES.reduce(
  (acc, c) => {
    acc[c.id] = c;
    return acc;
  },
  {} as Record<CommodityId, CommodityDef>
);

export const WEAPON_CATALOG: Record<
  WeaponType,
  { name: string; nameHi: string; unitCostB: number; batchSize: number; powerWeight: number; upkeepM: number }
> = {
  troops: { name: 'Infantry Brigades', nameHi: 'पैदल सेना (हजार)', unitCostB: 1.8, batchSize: 15, powerWeight: 0.35, upkeepM: 12 },
  tanks: { name: 'Main Battle Tanks', nameHi: 'युद्धक टैंक', unitCostB: 3.2, batchSize: 120, powerWeight: 0.14, upkeepM: 22 },
  jets: { name: 'Fighter Squadrons', nameHi: 'लड़ाकू विमान', unitCostB: 5.5, batchSize: 18, powerWeight: 0.9, upkeepM: 48 },
  navy: { name: 'Naval Destroyers', nameHi: 'नौसेना युद्धपोत', unitCostB: 6.8, batchSize: 4, powerWeight: 2.2, upkeepM: 55 },
  missiles: { name: 'Missile Batteries', nameHi: 'मिसाइल बैटरी', unitCostB: 4.5, batchSize: 24, powerWeight: 0.85, upkeepM: 32 },
  drones: { name: 'Combat Drones (UAV)', nameHi: 'लड़ाकू ड्रोन', unitCostB: 2.1, batchSize: 45, powerWeight: 0.25, upkeepM: 14 },
};

export const DEFENSE_TECHS: DefenseTechDef[] = [
  {
    id: 'INFANTRY_ARMS',
    name: 'Modern Infantry & Rifles',
    nameHi: 'आधुनिक पैदल सेना',
    weaponType: 'troops',
    rpCost: 0,
    moneyCostB: 0,
    summary: 'Unlocks domestic infantry brigade recruitment.',
    summaryHi: 'पैदल सेना की भर्ती खोलता है।',
  },
  {
    id: 'ARMOR_MBT',
    name: 'Main Battle Tanks (MBT)',
    nameHi: 'युद्धक टैंक (MBT)',
    weaponType: 'tanks',
    rpCost: 25,
    moneyCostB: 10,
    requires: 'INFANTRY_ARMS',
    summary: 'Unlocks heavy tank production for ground wars.',
    summaryHi: 'भारी टैंक बनाने की तकनीक।',
  },
  {
    id: 'TACTICAL_UAV',
    name: 'Combat Drones (UAV)',
    nameHi: 'लड़ाकू ड्रोन (UAV)',
    weaponType: 'drones',
    rpCost: 35,
    moneyCostB: 14,
    requires: 'INFANTRY_ARMS',
    summary: 'Unlocks drone swarms for low-cost recon & strikes.',
    summaryHi: 'ड्रोन निर्माण और सटीक हमले।',
  },
  {
    id: 'FIFTH_GEN_AIR',
    name: 'Advanced Fighter Jets',
    nameHi: 'आधुनिक लड़ाकू विमान',
    weaponType: 'jets',
    rpCost: 60,
    moneyCostB: 28,
    requires: 'ARMOR_MBT',
    summary: 'Unlocks supersonic fighter squadron manufacturing.',
    summaryHi: 'लड़ाकू विमान बनाने की क्षमता।',
  },
  {
    id: 'LONG_RANGE_MISSILES',
    name: 'Long-Range Missile Defense',
    nameHi: 'मिसाइल और एयर डिफेंस',
    weaponType: 'missiles',
    rpCost: 65,
    moneyCostB: 32,
    requires: 'TACTICAL_UAV',
    summary: 'Unlocks air-defense & ballistic missile batteries.',
    summaryHi: 'लंबी दूरी की मिसाइलें।',
  },
  {
    id: 'BLUE_WATER_NAVY',
    name: 'Blue-Water Destroyers',
    nameHi: 'नौसेना युद्धपोत',
    weaponType: 'navy',
    rpCost: 70,
    moneyCostB: 36,
    requires: 'ARMOR_MBT',
    summary: 'Unlocks naval destroyer construction for blockades.',
    summaryHi: 'समुद्री नाकेबंदी हेतु युद्धपोत।',
  },
  {
    id: 'STRATEGIC_DETERRENT',
    name: 'Nuclear Deterrent Program',
    nameHi: 'परमाणु हथियार कार्यक्रम',
    weaponType: 'nukes',
    rpCost: 130,
    moneyCostB: 95,
    requires: 'LONG_RANGE_MISSILES',
    summary: 'Massive strategic deterrence (+25 warheads). May anger UN.',
    summaryHi: 'बड़ी सुरक्षा शक्ति (+25 वारहेड), UN विरोध संभव।',
  },
];

export const WEAPON_REQUIRED_TECH: Record<WeaponType, DefenseTechId> = {
  troops: 'INFANTRY_ARMS',
  tanks: 'ARMOR_MBT',
  drones: 'TACTICAL_UAV',
  jets: 'FIFTH_GEN_AIR',
  missiles: 'LONG_RANGE_MISSILES',
  navy: 'BLUE_WATER_NAVY',
};

export function getStartingTechs(id: string): DefenseTechId[] {
  const fullNoNuke: DefenseTechId[] = ['INFANTRY_ARMS', 'ARMOR_MBT', 'TACTICAL_UAV', 'FIFTH_GEN_AIR', 'LONG_RANGE_MISSILES', 'BLUE_WATER_NAVY'];
  const fullNuke: DefenseTechId[] = [...fullNoNuke, 'STRATEGIC_DETERRENT'];
  if (['USA', 'RUS', 'CHN', 'IND', 'FRA', 'GBR', 'ISR', 'PAK', 'PRK'].includes(id)) return fullNuke;
  if (['DEU', 'JPN', 'KOR', 'ITA', 'TUR', 'IRN', 'UKR', 'ESP', 'NLD', 'POL', 'BRA', 'AUS', 'CAN', 'TWN'].includes(id)) {
    return fullNoNuke;
  }
  if (['SAU', 'ARE', 'EGY', 'IDN', 'VNM', 'ZAF', 'ARG'].includes(id)) {
    return ['INFANTRY_ARMS', 'ARMOR_MBT', 'TACTICAL_UAV'];
  }
  // Developing / smaller militaries must research advanced weapons!
  return ['INFANTRY_ARMS', 'ARMOR_MBT'];
}

export function relKey(a: string, b: string): string {
  return `${a}__${b}`;
}

export function computeMilitaryPower(m: Country['military']): number {
  const base =
    m.troops * WEAPON_CATALOG.troops.powerWeight +
    m.tanks * WEAPON_CATALOG.tanks.powerWeight +
    m.jets * WEAPON_CATALOG.jets.powerWeight +
    m.navy * WEAPON_CATALOG.navy.powerWeight +
    m.missiles * WEAPON_CATALOG.missiles.powerWeight +
    m.drones * WEAPON_CATALOG.drones.powerWeight;
  const readinessMult = 0.65 + (m.readiness / 100) * 0.55;
  const nukeBonus = m.nukes > 0 ? Math.min(450, 90 + Math.sqrt(m.nukes) * 14) : 0;
  return Math.round(base * readinessMult + nukeBonus);
}

type SeedCountry = Omit<Country, 'economy' | 'parties' | 'lastGdpHistory' | 'unlockedTechs' | 'researchPoints' | 'colonyOf'> & {
  economy: Omit<Country['economy'], 'warehouse' | 'stockpiles' | 'withholdPct' | 'lastQuarterFlow' | 'populationGrowthPct'>;
  parties?: Country['parties'];
};

function makeDefaultParties(id: string, playerName: string, rulingName: string, opp1: string, opp2: string): Country['parties'] {
  return [
    { id: `${id}_ruling`, name: rulingName, ideology: 'National Development', support: 44, isPlayer: id === playerName },
    { id: `${id}_opp1`, name: opp1, ideology: 'Social Welfare & Trade', support: 34, isPlayer: false },
    { id: `${id}_opp2`, name: opp2, ideology: 'Reform & Free Market', support: 22, isPlayer: false },
  ];
}

export function createInitialCountries(): Record<string, Country> {
  const list: SeedCountry[] = [
    {
      id: 'IND', isoNumeric: '356', name: 'India', nameHi: 'भारत', capital: 'New Delhi', region: 'South Asia',
      coords: [78.96, 22.59], leaderName: 'Narendra Modi', leaderTitle: 'Prime Minister',
      leaderStyle: 'Strategic autonomy, rapid manufacturing, multipolar diplomacy',
      accentColor: '#E07A2B', isP5: false, blocs: ['QUAD', 'BRICS', 'SCO'], flag: '🇮🇳',
      economy: {
        gdp: 4250, gdpGrowth: 6.7, treasury: 680, debt: 3400, inflation: 4.6, happiness: 64, softPower: 74, approval: 61,
        population: 1450, taxRate: 22, tariffRate: 18, welfarePct: 5.5, rdPct: 1.6,
        factories: { semiconductors: 6, pharma: 46, it_services: 58, steel: 38, oil_gas: 10, grain: 52, textiles: 48, defense_tech: 16 },
        demand: { semiconductors: 22, pharma: 24, it_services: 20, steel: 30, oil_gas: 38, grain: 42, textiles: 30, defense_tech: 22 },
      },
      military: { troops: 1455, tanks: 4614, jets: 606, navy: 150, missiles: 340, drones: 420, nukes: 180, readiness: 82, defenseBudgetPct: 2.1 },
    },
    {
      id: 'USA', isoNumeric: '840', name: 'United States', nameHi: 'अमेरिका', capital: 'Washington D.C.', region: 'North America',
      coords: [-98.57, 39.82], leaderName: 'Donald Trump', leaderTitle: 'President',
      leaderStyle: 'America First, hard tariffs, transactional defense & trade deals',
      accentColor: '#3B82F6', isP5: true, blocs: ['NATO', 'QUAD'], flag: '🇺🇸',
      economy: {
        gdp: 29200, gdpGrowth: 2.5, treasury: 1450, debt: 34000, inflation: 2.9, happiness: 69, softPower: 91, approval: 52,
        population: 342, taxRate: 24, tariffRate: 16, welfarePct: 8.5, rdPct: 3.5,
        factories: { semiconductors: 34, pharma: 52, it_services: 92, steel: 32, oil_gas: 62, grain: 64, textiles: 16, defense_tech: 76 },
        demand: { semiconductors: 44, pharma: 56, it_services: 54, steel: 38, oil_gas: 54, grain: 38, textiles: 48, defense_tech: 44 },
      },
      military: { troops: 1328, tanks: 4657, jets: 1854, navy: 440, missiles: 920, drones: 1600, nukes: 5044, readiness: 94, defenseBudgetPct: 3.4 },
    },
    {
      id: 'CHN', isoNumeric: '156', name: 'China', nameHi: 'चीन', capital: 'Beijing', region: 'East Asia',
      coords: [104.19, 35.86], leaderName: 'Xi Jinping', leaderTitle: 'President',
      leaderStyle: 'Long-term industrial dominance, infrastructure diplomacy, firm sovereignty',
      accentColor: '#DC2626', isP5: true, blocs: ['BRICS', 'SCO'], flag: '🇨🇳',
      economy: {
        gdp: 18800, gdpGrowth: 4.8, treasury: 1820, debt: 16500, inflation: 1.4, happiness: 62, softPower: 68, approval: 66,
        population: 1409, taxRate: 25, tariffRate: 14, welfarePct: 6.0, rdPct: 2.7,
        factories: { semiconductors: 28, pharma: 36, it_services: 42, steel: 86, oil_gas: 18, grain: 58, textiles: 84, defense_tech: 48 },
        demand: { semiconductors: 48, pharma: 34, it_services: 32, steel: 58, oil_gas: 56, grain: 62, textiles: 42, defense_tech: 34 },
      },
      military: { troops: 2035, tanks: 5000, jets: 1207, navy: 370, missiles: 780, drones: 1100, nukes: 550, readiness: 86, defenseBudgetPct: 1.8 },
    },
    {
      id: 'RUS', isoNumeric: '643', name: 'Russia', nameHi: 'रूस', capital: 'Moscow', region: 'Eurasia',
      coords: [95.0, 61.5], leaderName: 'Vladimir Putin', leaderTitle: 'President',
      leaderStyle: 'Realpolitik, energy & arms leverage, resilient against sanctions',
      accentColor: '#8B5CF6', isP5: true, blocs: ['BRICS', 'SCO'], flag: '🇷🇺',
      economy: {
        gdp: 2150, gdpGrowth: 2.1, treasury: 540, debt: 420, inflation: 7.4, happiness: 56, softPower: 46, approval: 63,
        population: 144, taxRate: 20, tariffRate: 15, welfarePct: 6.2, rdPct: 1.3,
        factories: { semiconductors: 3, pharma: 10, it_services: 12, steel: 32, oil_gas: 58, grain: 40, textiles: 8, defense_tech: 38 },
        demand: { semiconductors: 10, pharma: 14, it_services: 10, steel: 20, oil_gas: 22, grain: 22, textiles: 18, defense_tech: 36 },
      },
      military: { troops: 1320, tanks: 12500, jets: 809, navy: 280, missiles: 690, drones: 760, nukes: 5580, readiness: 78, defenseBudgetPct: 6.4 },
    },
    {
      id: 'PAK', isoNumeric: '586', name: 'Pakistan', nameHi: 'पाकिस्तान', capital: 'Islamabad', region: 'South Asia',
      coords: [69.34, 30.37], leaderName: 'Shehbaz Sharif', leaderTitle: 'Prime Minister',
      leaderStyle: 'Seeks external financing, defense balance, close ties with Beijing and Gulf',
      accentColor: '#16A34A', isP5: false, blocs: ['SCO'], flag: '🇵🇰',
      economy: {
        gdp: 390, gdpGrowth: 2.4, treasury: 42, debt: 270, inflation: 12.8, happiness: 44, softPower: 31, approval: 43,
        population: 245, taxRate: 18, tariffRate: 22, welfarePct: 3.2, rdPct: 0.4,
        factories: { semiconductors: 1, pharma: 6, it_services: 8, steel: 8, oil_gas: 3, grain: 22, textiles: 28, defense_tech: 6 },
        demand: { semiconductors: 5, pharma: 10, it_services: 6, steel: 11, oil_gas: 14, grain: 20, textiles: 14, defense_tech: 12 },
      },
      military: { troops: 654, tanks: 3742, jets: 387, navy: 55, missiles: 180, drones: 190, nukes: 170, readiness: 74, defenseBudgetPct: 3.8 },
    },
    {
      id: 'FRA', isoNumeric: '250', name: 'France', nameHi: 'फ्रांस', capital: 'Paris', region: 'Europe',
      coords: [2.21, 46.22], leaderName: 'Emmanuel Macron', leaderTitle: 'President',
      leaderStyle: 'European strategic autonomy, Rafale defense exports, cultural prestige',
      accentColor: '#2563EB', isP5: true, blocs: ['NATO', 'EU'], flag: '🇫🇷',
      economy: {
        gdp: 3150, gdpGrowth: 1.4, treasury: 420, debt: 3300, inflation: 2.4, happiness: 72, softPower: 85, approval: 45,
        population: 68, taxRate: 36, tariffRate: 8, welfarePct: 11.2, rdPct: 2.3,
        factories: { semiconductors: 8, pharma: 24, it_services: 24, steel: 16, oil_gas: 4, grain: 26, textiles: 14, defense_tech: 28 },
        demand: { semiconductors: 14, pharma: 18, it_services: 18, steel: 14, oil_gas: 22, grain: 16, textiles: 16, defense_tech: 14 },
      },
      military: { troops: 200, tanks: 222, jets: 250, navy: 126, missiles: 210, drones: 240, nukes: 290, readiness: 86, defenseBudgetPct: 2.1 },
    },
    {
      id: 'GBR', isoNumeric: '826', name: 'United Kingdom', nameHi: 'यूनाइटेड किंगडम', capital: 'London', region: 'Europe',
      coords: [-3.43, 55.37], leaderName: 'Keir Starmer', leaderTitle: 'Prime Minister',
      leaderStyle: 'Pragmatic trade deals, NATO anchor, financial and diplomatic soft power',
      accentColor: '#0EA5E9', isP5: true, blocs: ['NATO'], flag: '🇬🇧',
      economy: {
        gdp: 3580, gdpGrowth: 1.6, treasury: 450, debt: 3150, inflation: 2.6, happiness: 71, softPower: 86, approval: 48,
        population: 68, taxRate: 32, tariffRate: 9, welfarePct: 10.2, rdPct: 2.6,
        factories: { semiconductors: 7, pharma: 26, it_services: 34, steel: 10, oil_gas: 14, grain: 14, textiles: 10, defense_tech: 24 },
        demand: { semiconductors: 14, pharma: 20, it_services: 24, steel: 14, oil_gas: 22, grain: 16, textiles: 18, defense_tech: 14 },
      },
      military: { troops: 148, tanks: 213, jets: 159, navy: 117, missiles: 180, drones: 210, nukes: 225, readiness: 88, defenseBudgetPct: 2.3 },
    },
    {
      id: 'DEU', isoNumeric: '276', name: 'Germany', nameHi: 'जर्मनी', capital: 'Berlin', region: 'Europe',
      coords: [10.45, 51.16], leaderName: 'Friedrich Merz', leaderTitle: 'Chancellor',
      leaderStyle: 'Industrial exports, fiscal discipline, stronger European defense posture',
      accentColor: '#F59E0B', isP5: false, blocs: ['NATO', 'EU'], flag: '🇩🇪',
      economy: {
        gdp: 4650, gdpGrowth: 1.1, treasury: 620, debt: 2900, inflation: 2.2, happiness: 74, softPower: 81, approval: 51,
        population: 84, taxRate: 35, tariffRate: 8, welfarePct: 10.5, rdPct: 3.1,
        factories: { semiconductors: 14, pharma: 28, it_services: 26, steel: 32, oil_gas: 4, grain: 20, textiles: 14, defense_tech: 22 },
        demand: { semiconductors: 22, pharma: 20, it_services: 22, steel: 24, oil_gas: 30, grain: 18, textiles: 20, defense_tech: 16 },
      },
      military: { troops: 181, tanks: 295, jets: 180, navy: 64, missiles: 130, drones: 170, nukes: 0, readiness: 76, defenseBudgetPct: 2.1 },
    },
    {
      id: 'JPN', isoNumeric: '392', name: 'Japan', nameHi: 'जापान', capital: 'Tokyo', region: 'East Asia',
      coords: [138.25, 36.2], leaderName: 'Shigeru Ishiba', leaderTitle: 'Prime Minister',
      leaderStyle: 'Precision tech alliance, Indo-Pacific security, trusted capital investor',
      accentColor: '#E11D48', isP5: false, blocs: ['QUAD'], flag: '🇯🇵',
      economy: {
        gdp: 4180, gdpGrowth: 1.2, treasury: 740, debt: 9200, inflation: 2.3, happiness: 73, softPower: 84, approval: 49,
        population: 123, taxRate: 28, tariffRate: 7, welfarePct: 9.8, rdPct: 3.4,
        factories: { semiconductors: 26, pharma: 20, it_services: 26, steel: 34, oil_gas: 2, grain: 12, textiles: 12, defense_tech: 18 },
        demand: { semiconductors: 22, pharma: 18, it_services: 20, steel: 20, oil_gas: 32, grain: 20, textiles: 18, defense_tech: 14 },
      },
      military: { troops: 247, tanks: 518, jets: 308, navy: 155, missiles: 220, drones: 220, nukes: 0, readiness: 90, defenseBudgetPct: 1.6 },
    },
    {
      id: 'ISR', isoNumeric: '376', name: 'Israel', nameHi: 'इज़राइल', capital: 'Jerusalem', region: 'Middle East',
      coords: [34.85, 31.05], leaderName: 'Benjamin Netanyahu', leaderTitle: 'Prime Minister',
      leaderStyle: 'Security first, cutting-edge missile defense & drone tech exporter',
      accentColor: '#38BDF8', isP5: false, blocs: ['INDEPENDENT'], flag: '🇮🇱',
      economy: {
        gdp: 560, gdpGrowth: 2.8, treasury: 160, debt: 340, inflation: 3.2, happiness: 68, softPower: 58, approval: 46,
        population: 10, taxRate: 27, tariffRate: 8, welfarePct: 7.5, rdPct: 5.5,
        factories: { semiconductors: 14, pharma: 8, it_services: 20, steel: 4, oil_gas: 6, grain: 4, textiles: 4, defense_tech: 24 },
        demand: { semiconductors: 8, pharma: 6, it_services: 8, steel: 6, oil_gas: 10, grain: 6, textiles: 6, defense_tech: 16 },
      },
      military: { troops: 170, tanks: 1370, jets: 241, navy: 49, missiles: 290, drones: 480, nukes: 90, readiness: 95, defenseBudgetPct: 5.6 },
    },
    {
      id: 'IRN', isoNumeric: '364', name: 'Iran', nameHi: 'ईरान', capital: 'Tehran', region: 'Middle East',
      coords: [53.68, 32.42], leaderName: 'Masoud Pezeshkian', leaderTitle: 'President',
      leaderStyle: 'Regional deterrence, energy corridors, open to pragmatic sanctions relief',
      accentColor: '#059669', isP5: false, blocs: ['BRICS', 'SCO'], flag: '🇮🇷',
      economy: {
        gdp: 420, gdpGrowth: 1.9, treasury: 68, debt: 160, inflation: 28.0, happiness: 42, softPower: 35, approval: 44,
        population: 89, taxRate: 18, tariffRate: 24, welfarePct: 4.5, rdPct: 0.9,
        factories: { semiconductors: 1, pharma: 6, it_services: 6, steel: 16, oil_gas: 34, grain: 14, textiles: 10, defense_tech: 14 },
        demand: { semiconductors: 6, pharma: 10, it_services: 8, steel: 14, oil_gas: 14, grain: 16, textiles: 12, defense_tech: 12 },
      },
      military: { troops: 610, tanks: 1996, jets: 186, navy: 101, missiles: 360, drones: 540, nukes: 0, readiness: 77, defenseBudgetPct: 4.2 },
    },
    {
      id: 'UKR', isoNumeric: '804', name: 'Ukraine', nameHi: 'यूक्रेन', capital: 'Kyiv', region: 'Europe',
      coords: [31.16, 48.37], leaderName: 'Volodymyr Zelenskyy', leaderTitle: 'President',
      leaderStyle: 'Urgent defense partnerships, drone innovation, sovereignty & reconstruction',
      accentColor: '#EAB308', isP5: false, blocs: ['INDEPENDENT'], flag: '🇺🇦',
      economy: {
        gdp: 190, gdpGrowth: 2.2, treasury: 38, debt: 165, inflation: 9.8, happiness: 46, softPower: 66, approval: 60,
        population: 37, taxRate: 22, tariffRate: 10, welfarePct: 5.0, rdPct: 1.1,
        factories: { semiconductors: 1, pharma: 4, it_services: 10, steel: 12, oil_gas: 2, grain: 30, textiles: 6, defense_tech: 12 },
        demand: { semiconductors: 5, pharma: 8, it_services: 5, steel: 10, oil_gas: 12, grain: 10, textiles: 8, defense_tech: 22 },
      },
      military: { troops: 900, tanks: 1700, jets: 78, navy: 18, missiles: 160, drones: 680, nukes: 0, readiness: 86, defenseBudgetPct: 18.0 },
    },
    {
      id: 'SAU', isoNumeric: '682', name: 'Saudi Arabia', nameHi: 'सऊदी अरब', capital: 'Riyadh', region: 'Middle East',
      coords: [45.07, 23.88], leaderName: 'Mohammed bin Salman', leaderTitle: 'Crown Prince',
      leaderStyle: 'Vision 2030 diversification, oil price diplomacy, balanced East-West ties',
      accentColor: '#10B981', isP5: false, blocs: ['GCC', 'BRICS'], flag: '🇸🇦',
      economy: {
        gdp: 1180, gdpGrowth: 3.4, treasury: 820, debt: 310, inflation: 2.1, happiness: 70, softPower: 62, approval: 74,
        population: 36, taxRate: 15, tariffRate: 9, welfarePct: 8.8, rdPct: 1.2,
        factories: { semiconductors: 2, pharma: 4, it_services: 8, steel: 10, oil_gas: 66, grain: 4, textiles: 6, defense_tech: 6 },
        demand: { semiconductors: 10, pharma: 10, it_services: 12, steel: 16, oil_gas: 14, grain: 16, textiles: 14, defense_tech: 20 },
      },
      military: { troops: 257, tanks: 840, jets: 283, navy: 55, missiles: 210, drones: 190, nukes: 0, readiness: 79, defenseBudgetPct: 7.1 },
    },
    {
      id: 'ARE', isoNumeric: '784', name: 'UAE', nameHi: 'संयुक्त अरब अमीरात', capital: 'Abu Dhabi', region: 'Middle East',
      coords: [53.84, 23.42], leaderName: 'Mohamed bin Zayed', leaderTitle: 'President',
      leaderStyle: 'Global trade hub, sovereign wealth investment, fast pragmatic deals',
      accentColor: '#14B8A6', isP5: false, blocs: ['GCC', 'BRICS'], flag: '🇦🇪',
      economy: {
        gdp: 545, gdpGrowth: 4.1, treasury: 690, debt: 180, inflation: 2.4, happiness: 77, softPower: 70, approval: 78,
        population: 10, taxRate: 12, tariffRate: 5, welfarePct: 8.2, rdPct: 1.8,
        factories: { semiconductors: 3, pharma: 4, it_services: 14, steel: 8, oil_gas: 34, grain: 2, textiles: 6, defense_tech: 6 },
        demand: { semiconductors: 8, pharma: 6, it_services: 10, steel: 12, oil_gas: 8, grain: 10, textiles: 10, defense_tech: 12 },
      },
      military: { troops: 65, tanks: 440, jets: 140, navy: 42, missiles: 120, drones: 160, nukes: 0, readiness: 84, defenseBudgetPct: 4.6 },
    },
    {
      id: 'TUR', isoNumeric: '792', name: 'Turkey', nameHi: 'तुर्की', capital: 'Ankara', region: 'Eurasia',
      coords: [35.24, 38.96], leaderName: 'Recep Tayyip Erdoğan', leaderTitle: 'President',
      leaderStyle: 'Bold mediator, Bayraktar drone exporter, plays both NATO and Eurasia',
      accentColor: '#EF4444', isP5: false, blocs: ['NATO'], flag: '🇹🇷',
      economy: {
        gdp: 1320, gdpGrowth: 3.1, treasury: 145, debt: 490, inflation: 24.0, happiness: 53, softPower: 64, approval: 48,
        population: 85, taxRate: 22, tariffRate: 15, welfarePct: 6.1, rdPct: 1.4,
        factories: { semiconductors: 3, pharma: 10, it_services: 12, steel: 26, oil_gas: 4, grain: 24, textiles: 34, defense_tech: 18 },
        demand: { semiconductors: 10, pharma: 12, it_services: 10, steel: 20, oil_gas: 22, grain: 18, textiles: 16, defense_tech: 12 },
      },
      military: { troops: 355, tanks: 2231, jets: 245, navy: 186, missiles: 160, drones: 520, nukes: 0, readiness: 82, defenseBudgetPct: 2.2 },
    },
    {
      id: 'BRA', isoNumeric: '076', name: 'Brazil', nameHi: 'ब्राज़ील', capital: 'Brasília', region: 'South America',
      coords: [-51.92, -14.23], leaderName: 'Luiz Inácio Lula da Silva', leaderTitle: 'President',
      leaderStyle: 'Global South voice, agri & mineral superpower, non-aligned peace diplomacy',
      accentColor: '#22C55E', isP5: false, blocs: ['BRICS'], flag: '🇧🇷',
      economy: {
        gdp: 2350, gdpGrowth: 2.6, treasury: 280, debt: 1750, inflation: 4.3, happiness: 65, softPower: 66, approval: 54,
        population: 217, taxRate: 26, tariffRate: 14, welfarePct: 7.4, rdPct: 1.2,
        factories: { semiconductors: 3, pharma: 12, it_services: 14, steel: 26, oil_gas: 28, grain: 56, textiles: 20, defense_tech: 8 },
        demand: { semiconductors: 12, pharma: 16, it_services: 14, steel: 20, oil_gas: 20, grain: 26, textiles: 22, defense_tech: 10 },
      },
      military: { troops: 366, tanks: 469, jets: 112, navy: 112, missiles: 65, drones: 90, nukes: 0, readiness: 73, defenseBudgetPct: 1.2 },
    },
    {
      id: 'KOR', isoNumeric: '410', name: 'South Korea', nameHi: 'दक्षिण कोरिया', capital: 'Seoul', region: 'East Asia',
      coords: [127.76, 35.9], leaderName: 'Lee Jae-myung', leaderTitle: 'President',
      leaderStyle: 'Semiconductor & K-defense exporter, pragmatic trade diplomacy',
      accentColor: '#60A5FA', isP5: false, blocs: ['INDEPENDENT'], flag: '🇰🇷',
      economy: {
        gdp: 1860, gdpGrowth: 2.3, treasury: 410, debt: 920, inflation: 2.4, happiness: 66, softPower: 80, approval: 53,
        population: 52, taxRate: 25, tariffRate: 8, welfarePct: 8.1, rdPct: 4.9,
        factories: { semiconductors: 38, pharma: 12, it_services: 22, steel: 28, oil_gas: 2, grain: 6, textiles: 12, defense_tech: 22 },
        demand: { semiconductors: 20, pharma: 10, it_services: 14, steel: 18, oil_gas: 26, grain: 14, textiles: 12, defense_tech: 10 },
      },
      military: { troops: 500, tanks: 2500, jets: 400, navy: 157, missiles: 260, drones: 240, nukes: 0, readiness: 91, defenseBudgetPct: 2.8 },
    },
    {
      id: 'AUS', isoNumeric: '036', name: 'Australia', nameHi: 'ऑस्ट्रेलिया', capital: 'Canberra', region: 'Oceania',
      coords: [133.77, -25.27], leaderName: 'Anthony Albanese', leaderTitle: 'Prime Minister',
      leaderStyle: 'Critical minerals & energy supplier, Quad & AUKUS security focus',
      accentColor: '#FBBF24', isP5: false, blocs: ['QUAD'], flag: '🇦🇺',
      economy: {
        gdp: 1820, gdpGrowth: 2.2, treasury: 260, debt: 690, inflation: 2.9, happiness: 79, softPower: 77, approval: 53,
        population: 27, taxRate: 29, tariffRate: 5, welfarePct: 9.2, rdPct: 2.0,
        factories: { semiconductors: 2, pharma: 8, it_services: 14, steel: 24, oil_gas: 32, grain: 28, textiles: 4, defense_tech: 8 },
        demand: { semiconductors: 8, pharma: 8, it_services: 12, steel: 10, oil_gas: 14, grain: 8, textiles: 10, defense_tech: 12 },
      },
      military: { troops: 58, tanks: 59, jets: 104, navy: 48, missiles: 95, drones: 130, nukes: 0, readiness: 89, defenseBudgetPct: 2.0 },
    },
    {
      id: 'IDN', isoNumeric: '360', name: 'Indonesia', nameHi: 'इंडोनेशिया', capital: 'Jakarta', region: 'Southeast Asia',
      coords: [113.92, -0.78], leaderName: 'Prabowo Subianto', leaderTitle: 'President',
      leaderStyle: 'Downstream industrialization, active neutrality, rising ASEAN anchor',
      accentColor: '#F97316', isP5: false, blocs: ['ASEAN', 'BRICS'], flag: '🇮🇩',
      economy: {
        gdp: 1520, gdpGrowth: 5.1, treasury: 180, debt: 590, inflation: 2.8, happiness: 61, softPower: 52, approval: 64,
        population: 281, taxRate: 18, tariffRate: 14, welfarePct: 4.8, rdPct: 0.7,
        factories: { semiconductors: 3, pharma: 8, it_services: 10, steel: 22, oil_gas: 18, grain: 32, textiles: 34, defense_tech: 6 },
        demand: { semiconductors: 10, pharma: 14, it_services: 12, steel: 18, oil_gas: 18, grain: 28, textiles: 20, defense_tech: 10 },
      },
      military: { troops: 400, tanks: 313, jets: 108, navy: 243, missiles: 50, drones: 90, nukes: 0, readiness: 74, defenseBudgetPct: 0.9 },
    },
    {
      id: 'VNM', isoNumeric: '704', name: 'Vietnam', nameHi: 'वियतनाम', capital: 'Hanoi', region: 'Southeast Asia',
      coords: [108.27, 14.05], leaderName: 'Tô Lâm', leaderTitle: 'President',
      leaderStyle: 'Bamboo diplomacy, electronics manufacturing surge, careful China-US balance',
      accentColor: '#DC2626', isP5: false, blocs: ['ASEAN'], flag: '🇻🇳',
      economy: {
        gdp: 495, gdpGrowth: 6.4, treasury: 95, debt: 175, inflation: 3.4, happiness: 63, softPower: 48, approval: 67,
        population: 100, taxRate: 20, tariffRate: 10, welfarePct: 4.6, rdPct: 0.8,
        factories: { semiconductors: 8, pharma: 6, it_services: 12, steel: 12, oil_gas: 6, grain: 26, textiles: 42, defense_tech: 4 },
        demand: { semiconductors: 8, pharma: 8, it_services: 8, steel: 14, oil_gas: 10, grain: 16, textiles: 12, defense_tech: 8 },
      },
      military: { troops: 482, tanks: 1829, jets: 75, navy: 65, missiles: 80, drones: 110, nukes: 0, readiness: 76, defenseBudgetPct: 2.3 },
    },
    {
      id: 'BGD', isoNumeric: '050', name: 'Bangladesh', nameHi: 'बांग्लादेश', capital: 'Dhaka', region: 'South Asia',
      coords: [90.35, 23.68], leaderName: 'Muhammad Yunus', leaderTitle: 'Chief Adviser',
      leaderStyle: 'Textile exports, regional stability, development & micro-finance diplomacy',
      accentColor: '#10B981', isP5: false, blocs: ['INDEPENDENT'], flag: '🇧🇩',
      economy: {
        gdp: 465, gdpGrowth: 5.0, treasury: 36, debt: 180, inflation: 9.2, happiness: 52, softPower: 38, approval: 55,
        population: 173, taxRate: 15, tariffRate: 18, welfarePct: 3.6, rdPct: 0.4,
        factories: { semiconductors: 1, pharma: 10, it_services: 8, steel: 6, oil_gas: 3, grain: 18, textiles: 44, defense_tech: 1 },
        demand: { semiconductors: 4, pharma: 8, it_services: 6, steel: 10, oil_gas: 10, grain: 22, textiles: 12, defense_tech: 4 },
      },
      military: { troops: 163, tanks: 320, jets: 44, navy: 35, missiles: 25, drones: 35, nukes: 0, readiness: 68, defenseBudgetPct: 1.3 },
    },
    {
      id: 'LKA', isoNumeric: '144', name: 'Sri Lanka', nameHi: 'श्रीलंका', capital: 'Colombo', region: 'South Asia',
      coords: [80.77, 7.87], leaderName: 'Anura Kumara Dissanayake', leaderTitle: 'President',
      leaderStyle: 'Debt recovery, port neutrality between India and China, tourism growth',
      accentColor: '#F59E0B', isP5: false, blocs: ['INDEPENDENT'], flag: '🇱🇰',
      economy: {
        gdp: 88, gdpGrowth: 3.6, treasury: 12, debt: 64, inflation: 4.1, happiness: 55, softPower: 36, approval: 58,
        population: 22, taxRate: 18, tariffRate: 16, welfarePct: 4.5, rdPct: 0.4,
        factories: { semiconductors: 0, pharma: 2, it_services: 4, steel: 2, oil_gas: 0, grain: 8, textiles: 12, defense_tech: 0 },
        demand: { semiconductors: 2, pharma: 4, it_services: 3, steel: 4, oil_gas: 6, grain: 8, textiles: 5, defense_tech: 2 },
      },
      military: { troops: 155, tanks: 62, jets: 12, navy: 28, missiles: 10, drones: 15, nukes: 0, readiness: 62, defenseBudgetPct: 1.8 },
    },
    {
      id: 'EGY', isoNumeric: '818', name: 'Egypt', nameHi: 'मिस्र', capital: 'Cairo', region: 'Africa',
      coords: [30.8, 26.82], leaderName: 'Abdel Fattah el-Sisi', leaderTitle: 'President',
      leaderStyle: 'Suez trade security, Gulf investment, diversified defense purchases',
      accentColor: '#D97706', isP5: false, blocs: ['BRICS'], flag: '🇪🇬',
      economy: {
        gdp: 390, gdpGrowth: 3.7, treasury: 48, debt: 360, inflation: 18.0, happiness: 47, softPower: 52, approval: 50,
        population: 114, taxRate: 19, tariffRate: 16, welfarePct: 5.0, rdPct: 0.8,
        factories: { semiconductors: 1, pharma: 6, it_services: 6, steel: 10, oil_gas: 14, grain: 14, textiles: 16, defense_tech: 4 },
        demand: { semiconductors: 5, pharma: 10, it_services: 6, steel: 12, oil_gas: 14, grain: 22, textiles: 14, defense_tech: 10 },
      },
      military: { troops: 440, tanks: 4946, jets: 340, navy: 140, missiles: 160, drones: 130, nukes: 0, readiness: 76, defenseBudgetPct: 1.5 },
    },
    {
      id: 'ZAF', isoNumeric: '710', name: 'South Africa', nameHi: 'दक्षिण अफ्रीका', capital: 'Pretoria', region: 'Africa',
      coords: [22.93, -30.55], leaderName: 'Cyril Ramaphosa', leaderTitle: 'President',
      leaderStyle: 'BRICS advocate, mineral powerhouse, African multilateral leadership',
      accentColor: '#0D9488', isP5: false, blocs: ['BRICS'], flag: '🇿🇦',
      economy: {
        gdp: 415, gdpGrowth: 1.8, treasury: 52, debt: 290, inflation: 4.9, happiness: 56, softPower: 59, approval: 48,
        population: 62, taxRate: 26, tariffRate: 12, welfarePct: 7.2, rdPct: 0.8,
        factories: { semiconductors: 1, pharma: 6, it_services: 8, steel: 18, oil_gas: 4, grain: 16, textiles: 10, defense_tech: 6 },
        demand: { semiconductors: 5, pharma: 8, it_services: 8, steel: 12, oil_gas: 12, grain: 12, textiles: 10, defense_tech: 5 },
      },
      military: { troops: 72, tanks: 195, jets: 26, navy: 30, missiles: 30, drones: 45, nukes: 0, readiness: 66, defenseBudgetPct: 0.9 },
    },
    {
      id: 'ITA', isoNumeric: '380', name: 'Italy', nameHi: 'इटली', capital: 'Rome', region: 'Europe',
      coords: [12.56, 41.87], leaderName: 'Giorgia Meloni', leaderTitle: 'Prime Minister',
      leaderStyle: 'Mediterranean trade bridge, Indo-Pacific outreach, strong defense industry',
      accentColor: '#22D3EE', isP5: false, blocs: ['NATO', 'EU'], flag: '🇮🇹',
      economy: {
        gdp: 2420, gdpGrowth: 1.0, treasury: 320, debt: 3100, inflation: 2.1, happiness: 70, softPower: 78, approval: 54,
        population: 59, taxRate: 34, tariffRate: 8, welfarePct: 10.0, rdPct: 1.6,
        factories: { semiconductors: 6, pharma: 20, it_services: 14, steel: 20, oil_gas: 4, grain: 16, textiles: 28, defense_tech: 16 },
        demand: { semiconductors: 12, pharma: 14, it_services: 14, steel: 16, oil_gas: 22, grain: 14, textiles: 14, defense_tech: 10 },
      },
      military: { troops: 165, tanks: 200, jets: 185, navy: 184, missiles: 120, drones: 140, nukes: 0, readiness: 81, defenseBudgetPct: 1.6 },
    },
    {
      id: 'CAN', isoNumeric: '124', name: 'Canada', nameHi: 'कनाडा', capital: 'Ottawa', region: 'North America',
      coords: [-106.34, 56.13], leaderName: 'Mark Carney', leaderTitle: 'Prime Minister',
      leaderStyle: 'Rules-based trade, energy & grain exporter, central-bank economic discipline',
      accentColor: '#F43F5E', isP5: false, blocs: ['NATO'], flag: '🇨🇦',
      economy: {
        gdp: 2280, gdpGrowth: 1.9, treasury: 340, debt: 1650, inflation: 2.3, happiness: 78, softPower: 79, approval: 55,
        population: 41, taxRate: 30, tariffRate: 7, welfarePct: 9.8, rdPct: 2.0,
        factories: { semiconductors: 5, pharma: 12, it_services: 18, steel: 18, oil_gas: 42, grain: 36, textiles: 6, defense_tech: 8 },
        demand: { semiconductors: 10, pharma: 10, it_services: 14, steel: 12, oil_gas: 18, grain: 10, textiles: 12, defense_tech: 8 },
      },
      military: { troops: 68, tanks: 74, jets: 88, navy: 62, missiles: 45, drones: 80, nukes: 0, readiness: 80, defenseBudgetPct: 1.5 },
    },
    {
      id: 'PRK', isoNumeric: '408', name: 'North Korea', nameHi: 'उत्तर कोरिया', capital: 'Pyongyang', region: 'East Asia',
      coords: [127.51, 40.33], leaderName: 'Kim Jong Un', leaderTitle: 'Supreme Leader',
      leaderStyle: 'Nuclear deterrence, artillery & munitions deals, high bargaining brinkmanship',
      accentColor: '#991B1B', isP5: false, blocs: ['INDEPENDENT'], flag: '🇰🇵',
      economy: {
        gdp: 38, gdpGrowth: 1.0, treasury: 6, debt: 18, inflation: 14.0, happiness: 28, softPower: 14, approval: 70,
        population: 26, taxRate: 30, tariffRate: 35, welfarePct: 2.0, rdPct: 2.5,
        factories: { semiconductors: 0, pharma: 1, it_services: 1, steel: 6, oil_gas: 0, grain: 4, textiles: 4, defense_tech: 12 },
        demand: { semiconductors: 2, pharma: 4, it_services: 1, steel: 5, oil_gas: 6, grain: 8, textiles: 5, defense_tech: 10 },
      },
      military: { troops: 1280, tanks: 4300, jets: 220, navy: 350, missiles: 420, drones: 190, nukes: 50, readiness: 72, defenseBudgetPct: 22.0 },
    },
    {
      id: 'TWN', isoNumeric: '158', name: 'Taiwan', nameHi: 'ताइवान', capital: 'Taipei', region: 'East Asia',
      coords: [120.96, 23.69], leaderName: 'Lai Ching-te', leaderTitle: 'President',
      leaderStyle: 'Global semiconductor shield, democratic tech partnerships, deterrence focus',
      accentColor: '#0284C7', isP5: false, blocs: ['INDEPENDENT'], flag: '🇹🇼',
      economy: {
        gdp: 810, gdpGrowth: 3.4, treasury: 560, debt: 240, inflation: 2.0, happiness: 72, softPower: 64, approval: 54,
        population: 23, taxRate: 22, tariffRate: 6, welfarePct: 6.5, rdPct: 3.9,
        factories: { semiconductors: 56, pharma: 6, it_services: 18, steel: 10, oil_gas: 0, grain: 3, textiles: 8, defense_tech: 8 },
        demand: { semiconductors: 18, pharma: 5, it_services: 10, steel: 10, oil_gas: 16, grain: 8, textiles: 6, defense_tech: 12 },
      },
      military: { troops: 169, tanks: 1110, jets: 285, navy: 93, missiles: 230, drones: 180, nukes: 0, readiness: 86, defenseBudgetPct: 2.5 },
    },
    {
      id: 'POL', isoNumeric: '616', name: 'Poland', nameHi: 'पोलैंड', capital: 'Warsaw', region: 'Europe',
      coords: [19.14, 51.91], leaderName: 'Donald Tusk', leaderTitle: 'Prime Minister',
      leaderStyle: 'NATO eastern-flank defense buildup, EU industrial integration, energy security',
      accentColor: '#E11D48', isP5: false, blocs: ['NATO', 'EU'], flag: '🇵🇱',
      economy: {
        gdp: 910, gdpGrowth: 3.4, treasury: 120, debt: 490, inflation: 3.6, happiness: 68, softPower: 58, approval: 54,
        population: 38, taxRate: 24, tariffRate: 8, welfarePct: 8.2, rdPct: 1.6,
        factories: { semiconductors: 3, pharma: 8, it_services: 14, steel: 14, oil_gas: 2, grain: 20, textiles: 12, defense_tech: 12 },
        demand: { semiconductors: 8, pharma: 9, it_services: 10, steel: 12, oil_gas: 16, grain: 12, textiles: 10, defense_tech: 18 },
      },
      military: { troops: 216, tanks: 940, jets: 110, navy: 42, missiles: 140, drones: 180, nukes: 0, readiness: 85, defenseBudgetPct: 4.2 },
    },
    {
      id: 'MEX', isoNumeric: '484', name: 'Mexico', nameHi: 'मेक्सिको', capital: 'Mexico City', region: 'North America',
      coords: [-102.55, 23.63], leaderName: 'Claudia Sheinbaum', leaderTitle: 'President',
      leaderStyle: 'Nearshoring manufacturing boom, pragmatic US trade balance, welfare focus',
      accentColor: '#16A34A', isP5: false, blocs: ['INDEPENDENT'], flag: '🇲🇽',
      economy: {
        gdp: 1890, gdpGrowth: 2.3, treasury: 195, debt: 960, inflation: 4.1, happiness: 66, softPower: 60, approval: 64,
        population: 130, taxRate: 22, tariffRate: 11, welfarePct: 7.4, rdPct: 0.7,
        factories: { semiconductors: 6, pharma: 10, it_services: 12, steel: 22, oil_gas: 22, grain: 22, textiles: 26, defense_tech: 4 },
        demand: { semiconductors: 12, pharma: 12, it_services: 12, steel: 18, oil_gas: 18, grain: 20, textiles: 16, defense_tech: 8 },
      },
      military: { troops: 245, tanks: 0, jets: 26, navy: 140, missiles: 12, drones: 45, nukes: 0, readiness: 70, defenseBudgetPct: 0.7 },
    },
    {
      id: 'ARG', isoNumeric: '032', name: 'Argentina', nameHi: 'अर्जेंटीना', capital: 'Buenos Aires', region: 'South America',
      coords: [-63.61, -38.41], leaderName: 'Javier Milei', leaderTitle: 'President',
      leaderStyle: 'Free-market deregulation, agro & lithium exports, pro-Western alignment',
      accentColor: '#38BDF8', isP5: false, blocs: ['INDEPENDENT'], flag: '🇦🇷',
      economy: {
        gdp: 640, gdpGrowth: 3.8, treasury: 58, debt: 410, inflation: 22.0, happiness: 55, softPower: 57, approval: 51,
        population: 46, taxRate: 19, tariffRate: 12, welfarePct: 5.2, rdPct: 0.8,
        factories: { semiconductors: 1, pharma: 6, it_services: 10, steel: 8, oil_gas: 18, grain: 38, textiles: 8, defense_tech: 2 },
        demand: { semiconductors: 5, pharma: 7, it_services: 6, steel: 8, oil_gas: 10, grain: 12, textiles: 9, defense_tech: 5 },
      },
      military: { troops: 83, tanks: 231, jets: 28, navy: 48, missiles: 15, drones: 30, nukes: 0, readiness: 65, defenseBudgetPct: 0.8 },
    },
    {
      id: 'NGA', isoNumeric: '566', name: 'Nigeria', nameHi: 'नाइजीरिया', capital: 'Abuja', region: 'Africa',
      coords: [8.67, 9.08], leaderName: 'Bola Tinubu', leaderTitle: 'President',
      leaderStyle: 'West African anchor, crude oil & digital startup growth, economic reforms',
      accentColor: '#059669', isP5: false, blocs: ['INDEPENDENT'], flag: '🇳🇬',
      economy: {
        gdp: 390, gdpGrowth: 3.5, treasury: 44, debt: 165, inflation: 21.0, happiness: 48, softPower: 46, approval: 47,
        population: 228, taxRate: 16, tariffRate: 15, welfarePct: 3.8, rdPct: 0.5,
        factories: { semiconductors: 0, pharma: 4, it_services: 8, steel: 6, oil_gas: 30, grain: 20, textiles: 12, defense_tech: 1 },
        demand: { semiconductors: 4, pharma: 10, it_services: 6, steel: 10, oil_gas: 12, grain: 24, textiles: 16, defense_tech: 6 },
      },
      military: { troops: 230, tanks: 350, jets: 34, navy: 120, missiles: 20, drones: 55, nukes: 0, readiness: 68, defenseBudgetPct: 1.0 },
    },
    {
      id: 'ESP', isoNumeric: '724', name: 'Spain', nameHi: 'स्पेन', capital: 'Madrid', region: 'Europe',
      coords: [-3.74, 40.46], leaderName: 'Pedro Sánchez', leaderTitle: 'Prime Minister',
      leaderStyle: 'European green transition, Mediterranean trade diplomacy, tourism & aerospace',
      accentColor: '#F59E0B', isP5: false, blocs: ['NATO', 'EU'], flag: '🇪🇸',
      economy: {
        gdp: 1740, gdpGrowth: 2.4, treasury: 230, debt: 1720, inflation: 2.5, happiness: 73, softPower: 79, approval: 49,
        population: 48, taxRate: 31, tariffRate: 8, welfarePct: 10.2, rdPct: 1.6,
        factories: { semiconductors: 4, pharma: 14, it_services: 14, steel: 12, oil_gas: 4, grain: 18, textiles: 18, defense_tech: 12 },
        demand: { semiconductors: 10, pharma: 12, it_services: 12, steel: 12, oil_gas: 18, grain: 12, textiles: 12, defense_tech: 8 },
      },
      military: { troops: 124, tanks: 327, jets: 140, navy: 146, missiles: 70, drones: 95, nukes: 0, readiness: 80, defenseBudgetPct: 1.5 },
    },
    {
      id: 'NLD', isoNumeric: '528', name: 'Netherlands', nameHi: 'नीदरलैंड्स', capital: 'Amsterdam', region: 'Europe',
      coords: [5.29, 52.13], leaderName: 'Dick Schoof', leaderTitle: 'Prime Minister',
      leaderStyle: 'ASML lithography & port hub, disciplined EU trade advocacy',
      accentColor: '#F97316', isP5: false, blocs: ['NATO', 'EU'], flag: '🇳🇱',
      economy: {
        gdp: 1220, gdpGrowth: 1.7, treasury: 280, debt: 580, inflation: 2.4, happiness: 81, softPower: 76, approval: 52,
        population: 18, taxRate: 30, tariffRate: 7, welfarePct: 9.8, rdPct: 2.4,
        factories: { semiconductors: 26, pharma: 12, it_services: 14, steel: 8, oil_gas: 6, grain: 16, textiles: 6, defense_tech: 8 },
        demand: { semiconductors: 10, pharma: 8, it_services: 10, steel: 8, oil_gas: 14, grain: 8, textiles: 8, defense_tech: 6 },
      },
      military: { troops: 42, tanks: 18, jets: 64, navy: 56, missiles: 45, drones: 65, nukes: 0, readiness: 84, defenseBudgetPct: 2.0 },
    },
  ];

  const out: Record<string, Country> = {};
  for (const c of list) {
    let parties: Country['parties'];
    if (c.id === 'IND') {
      parties = [
        { id: 'IND_ruling', name: 'National Democratic Alliance', ideology: 'Manufacturing & Strategic Growth', support: 43, isPlayer: true },
        { id: 'IND_opp1', name: 'United Progressive Front', ideology: 'Welfare & Inclusive Economy', support: 36, isPlayer: false },
        { id: 'IND_opp2', name: 'Regional Federal Bloc', ideology: 'State Autonomy & Agri Reform', support: 21, isPlayer: false },
      ];
    } else if (c.id === 'USA') {
      parties = [
        { id: 'USA_ruling', name: 'Republican Coalition', ideology: 'Tariffs & Defense Strength', support: 48, isPlayer: false },
        { id: 'USA_opp1', name: 'Democratic Party', ideology: 'Alliances & Clean Tech', support: 46, isPlayer: false },
        { id: 'USA_opp2', name: 'Independent Reform', ideology: 'Fiscal Balance', support: 6, isPlayer: false },
      ];
    } else {
      parties = makeDefaultParties(c.id, 'IND', `${c.name} Ruling Coalition`, 'Opposition Alliance', 'Reform Movement');
    }
    const warehouse = {} as Record<CommodityId, number>;
    const stockpiles = {} as Record<CommodityId, number>;
    const withholdPct = {} as Record<CommodityId, number>;
    const lastQuarterFlow = {} as NonNullable<Country['economy']['lastQuarterFlow']>;
    for (const com of COMMODITIES) {
      const prod = c.economy.factories[com.id] || 0;
      const dem = c.economy.demand[com.id] || 0;
      const surplus = Math.max(0, prod - dem);
      // Real starting inventory in the national warehouse!
      warehouse[com.id] = surplus > 0 ? Math.max(6, Math.round(surplus * 1.5)) : Math.max(2, Math.round(prod * 0.25));
      stockpiles[com.id] = 0;
      withholdPct[com.id] = 0;
      lastQuarterFlow[com.id] = {
        produced: prod,
        consumed: dem,
        net: prod - dem,
        toWarehouse: Math.max(0, surplus),
        toReserve: 0,
      };
    }
    // Realistic initial strategic reserve vault holdings by major producers
    if (['SAU', 'RUS', 'USA', 'ARE'].includes(c.id)) {
      stockpiles.oil_gas = 28;
      withholdPct.oil_gas = c.id === 'SAU' ? 20 : 10;
    }
    if (['TWN', 'USA', 'KOR', 'CHN'].includes(c.id)) {
      stockpiles.semiconductors = 22;
      withholdPct.semiconductors = c.id === 'TWN' ? 15 : 8;
    }
    if (['IND', 'CHN', 'USA'].includes(c.id)) {
      stockpiles.pharma = 18;
    }
    if (['IND', 'BRA', 'USA', 'UKR'].includes(c.id)) {
      stockpiles.grain = 20;
    }

    const popGrowthMap: Record<string, number> = {
      NGA: 2.4, PAK: 1.9, EGY: 1.6, BGD: 1.1, IDN: 1.0, IND: 0.95, MEX: 0.9,
      ARG: 0.85, SAU: 1.3, ARE: 1.2, ISR: 1.6, VNM: 0.8, ZAF: 1.1, TUR: 0.7,
      BRA: 0.6, USA: 0.55, AUS: 1.1, CAN: 1.0, IRN: 0.75, LKA: 0.45, FRA: 0.3,
      GBR: 0.4, NLD: 0.35, ESP: 0.25, POL: 0.1, CHN: 0.05, RUS: -0.1,
      DEU: 0.05, ITA: -0.15, JPN: -0.35, KOR: -0.1, TWN: 0.05, UKR: -0.25, PRK: 0.35,
    };

    out[c.id] = {
      ...c,
      economy: {
        ...c.economy,
        tariffRate: 18, // Universal 18% default tariff
        populationGrowthPct: popGrowthMap[c.id] ?? 0.6,
        warehouse,
        stockpiles,
        withholdPct,
        lastQuarterFlow,
      },
      unlockedTechs: getStartingTechs(c.id),
      researchPoints: Math.round(c.economy.rdPct * 16),
      colonyOf: null,
      parties,
      lastGdpHistory: [
        Number((c.economy.gdp * 0.94).toFixed(0)),
        Number((c.economy.gdp * 0.965).toFixed(0)),
        Number((c.economy.gdp * 0.985).toFixed(0)),
        c.economy.gdp,
      ],
    };
  }
  return out;
}

export function createInitialRelations(countries: Record<string, Country>): Record<string, BilateralRelation> {
  const ids = Object.keys(countries);
  const rels: Record<string, BilateralRelation> = {};

  for (const a of ids) {
    for (const b of ids) {
      if (a === b) continue;
      let score = 15;
      const treaties: TreatyType[] = [];
      const ca = countries[a];
      const cb = countries[b];
      const sharedBlocs = ca.blocs.filter((bl) => bl !== 'INDEPENDENT' && cb.blocs.includes(bl));
      score += sharedBlocs.length * 16;

      if (sharedBlocs.includes('NATO') || sharedBlocs.includes('EU')) {
        treaties.push('TRADE_PACT', 'DEFENSE_PACT');
      } else if (sharedBlocs.includes('QUAD') || sharedBlocs.includes('GCC')) {
        treaties.push('TRADE_PACT');
      }

      rels[relKey(a, b)] = {
        score: Math.max(-100, Math.min(100, score)),
        tariff: 18, // Universal 18% starting tariff for all pairs
        treaties: Array.from(new Set(treaties)),
        lastVisitTurn: null,
        visitsCount: 0,
        armsSoldFromAToB: 0,
        proxyBacked: false,
      };
    }
  }

  const setPair = (
    a: string,
    b: string,
    score: number,
    treaties: TreatyType[] = [],
    _ignoredTariff?: number,
    armsAB = 0
  ) => {
    const ab = rels[relKey(a, b)];
    const ba = rels[relKey(b, a)];
    if (!ab || !ba) return;
    ab.score = score;
    ba.score = score;
    ab.treaties = Array.from(new Set(treaties));
    ba.treaties = Array.from(new Set(treaties));
    // Default tariff starts universally at 18% and changes only through negotiations/deals!
    ab.tariff = 18;
    ba.tariff = 18;
    if (armsAB > 0) ab.armsSoldFromAToB = armsAB;
  };

  // Real-world 2026 geopolitical alignments
  setPair('IND', 'USA', 62, ['TRADE_PACT'], 12, 0);
  setPair('USA', 'IND', 62, ['TRADE_PACT'], 12, 18);
  setPair('IND', 'RUS', 70, ['TRADE_PACT', 'NON_AGGRESSION'], 8, 0);
  setPair('RUS', 'IND', 70, ['TRADE_PACT', 'NON_AGGRESSION'], 8, 34);
  setPair('IND', 'FRA', 74, ['TRADE_PACT', 'NON_AGGRESSION'], 9, 0);
  setPair('FRA', 'IND', 74, ['TRADE_PACT', 'NON_AGGRESSION'], 9, 22);
  setPair('IND', 'ISR', 64, ['TRADE_PACT'], 7, 0);
  setPair('ISR', 'IND', 64, ['TRADE_PACT'], 7, 11);
  setPair('IND', 'JPN', 76, ['TRADE_PACT'], 6);
  setPair('IND', 'AUS', 70, ['TRADE_PACT'], 6);
  setPair('IND', 'ARE', 75, ['TRADE_PACT', 'NON_AGGRESSION'], 5);
  setPair('IND', 'SAU', 58, ['TRADE_PACT'], 9);
  setPair('IND', 'CHN', -22, [], 22);
  setPair('IND', 'PAK', -72, [], 38);
  setPair('IND', 'LKA', 55, ['TRADE_PACT'], 8);
  setPair('IND', 'BGD', 42, ['TRADE_PACT'], 11);
  setPair('IND', 'VNM', 66, ['TRADE_PACT', 'NON_AGGRESSION'], 7);
  setPair('IND', 'BRA', 62, ['TRADE_PACT'], 10);
  setPair('IND', 'ZAF', 60, ['TRADE_PACT'], 10);
  setPair('IND', 'GBR', 60, ['TRADE_PACT'], 10);
  setPair('IND', 'DEU', 62, ['TRADE_PACT'], 9);
  setPair('IND', 'TUR', -10, [], 18);
  setPair('IND', 'IRN', 36, [], 15);
  setPair('IND', 'UKR', 30, [], 14);
  setPair('IND', 'KOR', 64, ['TRADE_PACT'], 7);
  setPair('IND', 'TWN', 45, [], 10);
  setPair('IND', 'IDN', 60, ['TRADE_PACT'], 9);
  setPair('IND', 'POL', 54, ['TRADE_PACT'], 9);
  setPair('IND', 'MEX', 50, [], 12);
  setPair('IND', 'ARG', 58, ['TRADE_PACT'], 10);
  setPair('IND', 'NGA', 62, ['TRADE_PACT'], 10);
  setPair('IND', 'ESP', 56, ['TRADE_PACT'], 9);
  setPair('IND', 'NLD', 64, ['TRADE_PACT'], 7);
  setPair('USA', 'MEX', 56, ['TRADE_PACT'], 14);
  setPair('USA', 'ARG', 66, ['TRADE_PACT'], 9);
  setPair('USA', 'POL', 78, ['DEFENSE_PACT', 'TRADE_PACT'], 6, 16);
  setPair('POL', 'UKR', 72, ['NON_AGGRESSION'], 5);
  setPair('POL', 'RUS', -82, ['SANCTIONS'], 45);

  // Global rivalries & blocs
  setPair('USA', 'CHN', -48, [], 32);
  setPair('USA', 'RUS', -78, ['SANCTIONS'], 42);
  setPair('USA', 'IRN', -82, ['SANCTIONS'], 45);
  setPair('USA', 'PRK', -90, ['SANCTIONS'], 50);
  setPair('USA', 'ISR', 82, ['DEFENSE_PACT', 'TRADE_PACT'], 4, 28);
  setPair('USA', 'UKR', 72, ['NON_AGGRESSION'], 6, 36);
  setPair('USA', 'TWN', 74, ['TRADE_PACT'], 5, 16);
  setPair('USA', 'KOR', 78, ['DEFENSE_PACT', 'TRADE_PACT'], 5, 14);
  setPair('USA', 'JPN', 82, ['DEFENSE_PACT', 'TRADE_PACT'], 5, 19);
  setPair('USA', 'SAU', 52, [], 8, 22);
  setPair('CHN', 'PAK', 82, ['DEFENSE_PACT', 'TRADE_PACT'], 4, 18);
  setPair('CHN', 'RUS', 72, ['TRADE_PACT', 'NON_AGGRESSION'], 6, 12);
  setPair('CHN', 'TWN', -84, [], 28);
  setPair('CHN', 'PRK', 68, ['DEFENSE_PACT'], 6);
  setPair('CHN', 'IRN', 58, ['TRADE_PACT'], 8);
  setPair('RUS', 'UKR', -98, ['SANCTIONS'], 50);
  setPair('RUS', 'PRK', 66, ['DEFENSE_PACT'], 5, 8);
  setPair('RUS', 'IRN', 62, ['TRADE_PACT'], 7, 10);
  setPair('ISR', 'IRN', -92, ['SANCTIONS'], 50);
  setPair('SAU', 'IRN', 12, ['NON_AGGRESSION'], 18);
  setPair('TUR', 'PAK', 64, ['TRADE_PACT'], 8, 5);
  setPair('TUR', 'ISR', -45, [], 26);

  return rels;
}

export function createInitialWars(): ActiveWar[] {
  return [
    {
      id: 'war_rus_ukr',
      attackerId: 'RUS',
      defenderId: 'UKR',
      startTurn: -14,
      warScore: 14,
      intensity: 2,
      attackerCasualties: 145,
      defenderCasualties: 92,
      backersForAttacker: ['PRK', 'IRN'],
      backersForDefender: ['USA', 'GBR', 'FRA', 'DEU'],
      reason: 'Territorial sovereignty & NATO expansion dispute',
    },
    {
      id: 'war_isr_irn',
      attackerId: 'ISR',
      defenderId: 'IRN',
      startTurn: -4,
      warScore: 8,
      intensity: 1,
      attackerCasualties: 6,
      defenderCasualties: 18,
      backersForAttacker: ['USA'],
      backersForDefender: ['RUS'],
      reason: 'Regional missile & nuclear deterrence crisis',
    },
  ];
}

export function createInitialArmsLog(): ArmsTransaction[] {
  return [
    { id: 'arm_1', turn: 0, sellerId: 'RUS', buyerId: 'IND', weaponType: 'missiles', quantity: 24, valueB: 4.5, isCovertProxy: false },
    { id: 'arm_2', turn: 0, sellerId: 'FRA', buyerId: 'IND', weaponType: 'jets', quantity: 18, valueB: 5.5, isCovertProxy: false },
    { id: 'arm_3', turn: 0, sellerId: 'USA', buyerId: 'UKR', weaponType: 'missiles', quantity: 48, valueB: 9.0, isCovertProxy: true },
    { id: 'arm_4', turn: 0, sellerId: 'CHN', buyerId: 'PAK', weaponType: 'jets', quantity: 18, valueB: 5.5, isCovertProxy: false },
    { id: 'arm_5', turn: 0, sellerId: 'USA', buyerId: 'SAU', weaponType: 'jets', quantity: 36, valueB: 11.0, isCovertProxy: false },
    { id: 'arm_6', turn: 0, sellerId: 'PRK', buyerId: 'RUS', weaponType: 'drones', quantity: 90, valueB: 4.2, isCovertProxy: true },
  ];
}

export function createInitialResolutions(countries: Record<string, Country>): UNResolution[] {
  const votes: Record<string, 'YES' | 'NO' | 'ABSTAIN'> = {};
  for (const id of Object.keys(countries)) {
    if (['USA', 'GBR', 'FRA', 'DEU', 'JPN', 'AUS', 'UKR', 'ITA', 'CAN'].includes(id)) votes[id] = 'YES';
    else if (['RUS', 'CHN', 'IRN', 'PRK'].includes(id)) votes[id] = 'NO';
    else votes[id] = 'ABSTAIN';
  }
  return [
    {
      id: 'res_2026_1',
      turnProposed: 1,
      type: 'TARIFF_CUT',
      title: 'Global Supply-Chain Tariff Ceiling Accord',
      description: 'Proposes lowering bilateral import tariffs by 4% globally to stabilize semiconductor, grain, and pharma prices.',
      proposerId: 'IND',
      votes,
      status: 'VOTING',
    },
  ];
}

export function createInitialNews(): NewsItem[] {
  return [
    {
      id: 'n_1',
      turn: 1,
      year: 2026,
      quarter: 1,
      category: 'ECONOMY',
      headline: 'Global Steel & Textile Oversupply Pressures Prices',
      detail: 'Heavy manufacturing output from China and South Asia is pushing down global commodity margins.',
      countryIds: ['CHN', 'IND', 'VNM'],
    },
    {
      id: 'n_2',
      turn: 1,
      year: 2026,
      quarter: 1,
      category: 'WAR',
      headline: 'Proxy Arms Flows Sustain Active Regional Conflicts',
      detail: 'Major powers continue supplying missile batteries and combat drones to aligned states in Eastern Europe and the Middle East.',
      countryIds: ['USA', 'RUS', 'UKR', 'ISR', 'IRN'],
    },
    {
      id: 'n_3',
      turn: 1,
      year: 2026,
      quarter: 1,
      category: 'DIPLOMACY',
      headline: 'UN Assembly Opens Tariff & Security Council Reform Session',
      detail: 'New Delhi leads calls for fairer global trade tariffs and permanent representation in the Security Council.',
      countryIds: ['IND', 'BRA', 'JPN', 'DEU'],
    },
  ];
}
