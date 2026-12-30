import React, { useMemo, useState } from 'react';
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import {
  AlertTriangle,
  Archive,
  ArrowLeftRight,
  Check,
  Factory,
  Handshake,
  Lock,
  Minus,
  Package,
  Plus,
  Receipt,
  Search,
  Send,
  Ship,
  TrendingDown,
  TrendingUp,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import { CommodityId, Country, GameState } from '../game/types';
import { COMMODITIES, COMMODITY_MAP } from '../game/worldData';
import { calculateTariffBreakdown, getRelation } from '../game/simulation';
import { InfoButton } from './InfoButton';

interface EconomyPanelProps {
  state: GameState;
  onBuildFactory: (commodity: CommodityId) => void;
  onDownsizeFactory: (commodity: CommodityId) => void;
  onUpdatePolicy: (
    patch: Partial<Pick<Country['economy'], 'taxRate' | 'tariffRate' | 'welfarePct' | 'rdPct'>> & { defenseBudgetPct?: number }
  ) => void;
  onAcceptTrade: (requestId: string) => void;
  onRejectTrade: (requestId: string) => void;
  onSendManualTrade: (partnerId: string, commodity: CommodityId, mode: 'SELL' | 'BUY', quantity: number) => void;
  onSetWithholdPct: (commodity: CommodityId, pct: number) => void;
  onMoveReserveToWarehouse: (commodity: CommodityId) => void;
  onReleaseStockpile: (commodity: CommodityId) => void;
  onProposePriceDeal: (partnerId: string, commodity: CommodityId, targetPriceM: number) => void;
  onOpenGdpBreakdown: () => void;
  onOpenSummitWith?: (partnerId: string) => void;
}

export const EconomyPanel: React.FC<EconomyPanelProps> = ({
  state,
  onBuildFactory,
  onDownsizeFactory,
  onUpdatePolicy,
  onAcceptTrade,
  onRejectTrade,
  onSendManualTrade,
  onSetWithholdPct,
  onMoveReserveToWarehouse,
  onReleaseStockpile,
  onProposePriceDeal,
  onOpenGdpBreakdown,
  onOpenSummitWith,
}) => {
  const player = state.countries[state.playerCountryId];
  const others = useMemo(
    () => Object.values(state.countries).filter((c) => c.id !== player.id),
    [state.countries, player.id]
  );

  const [selectedCom, setSelectedCom] = useState<CommodityId>('semiconductors');
  const [routeFilter, setRouteFilter] = useState<'MINE' | 'ALL'>('MINE');
  const [routeSearch, setRouteSearch] = useState('');

  const [offerPartnerId, setOfferPartnerId] = useState(others[0]?.id || 'USA');
  const [offerCom, setOfferCom] = useState<CommodityId>('pharma');
  const [offerMode, setOfferMode] = useState<'SELL' | 'BUY'>('SELL');
  const [offerQty, setOfferQty] = useState<number>(6);

  const [dealPartnerId, setDealPartnerId] = useState(player.id === 'SAU' ? 'USA' : 'SAU');
  const [dealCom, setDealCom] = useState<CommodityId>('oil_gas');
  const [dealPrice, setDealPrice] = useState<number>(Math.round(state.market.prices.oil_gas * 1.2));

  const [salesFilter, setSalesFilter] = useState<'ALL' | 'MY_SALES' | 'MY_BUYS' | 'COMMODITY' | 'ARMS'>('ALL');
  const [salesCountry, setSalesCountry] = useState<string>('ALL');
  const [salesSearch, setSalesSearch] = useState('');

  const chartData = useMemo(() => {
    const hist = state.market.priceHistory[selectedCom] || [];
    return hist.map((price, idx) => ({
      period: `Q${idx + 1}`,
      price,
    }));
  }, [state.market.priceHistory, selectedCom]);

  const pendingRequests = useMemo(
    () => state.tradeRequests.filter((r) => r.status === 'PENDING'),
    [state.tradeRequests]
  );

  const filteredRoutes = useMemo(() => {
    const q = routeSearch.trim().toLowerCase();
    return state.tradeRoutes
      .filter((r) => (routeFilter === 'MINE' ? r.sellerId === player.id || r.buyerId === player.id : true))
      .filter((r) => {
        if (!q) return true;
        const s = state.countries[r.sellerId]?.name.toLowerCase() || '';
        const b = state.countries[r.buyerId]?.name.toLowerCase() || '';
        const c = COMMODITY_MAP[r.commodity].name.toLowerCase();
        return s.includes(q) || b.includes(q) || c.includes(q);
      })
      .slice(0, 40);
  }, [state.tradeRoutes, state.countries, player.id, routeFilter, routeSearch]);

  const allSales = state.salesLedger || [];
  const salesSummary = useMemo(() => {
    let totalVolume = 0;
    let totalDuties = 0;
    let playerEarned = 0;
    let playerSpent = 0;
    for (const s of allSales) {
      totalVolume += s.totalValueB;
      totalDuties += s.tariffDutyB ?? Number((s.totalValueB * (s.tariffPct / (100 + s.tariffPct))).toFixed(2));
      if (s.sellerId === player.id) playerEarned += s.totalValueB;
      if (s.buyerId === player.id) playerSpent += s.totalValueB;
    }
    return { totalVolume, totalDuties, playerEarned, playerSpent, count: allSales.length };
  }, [allSales, player.id]);

  const filteredSales = useMemo(() => {
    const q = salesSearch.trim().toLowerCase();
    return allSales
      .filter((s) => {
        if (salesFilter === 'MY_SALES') return s.sellerId === player.id;
        if (salesFilter === 'MY_BUYS') return s.buyerId === player.id;
        if (salesFilter === 'COMMODITY') return s.category === 'COMMODITY';
        if (salesFilter === 'ARMS') return s.category === 'ARMS';
        return true;
      })
      .filter((s) => (salesCountry === 'ALL' ? true : s.sellerId === salesCountry || s.buyerId === salesCountry))
      .filter((s) => {
        if (!q) return true;
        const sn = state.countries[s.sellerId]?.name.toLowerCase() || '';
        const bn = state.countries[s.buyerId]?.name.toLowerCase() || '';
        return sn.includes(q) || bn.includes(q) || s.itemName.toLowerCase().includes(q);
      })
      .slice(0, 80);
  }, [allSales, salesFilter, salesCountry, salesSearch, player.id, state.countries]);

  const tariffPartners = useMemo(() => {
    return others
      .map((o) => {
        const rel = getRelation(state.relations, player.id, o.id);
        return { country: o, tariff: rel.tariff, bond: rel.score, treaties: rel.treaties };
      })
      .sort((a, b) => b.country.economy.gdp - a.country.economy.gdp)
      .slice(0, 10);
  }, [others, state.relations, player.id]);

  const totalWarehouseUnits = useMemo(
    () => COMMODITIES.reduce((sum, c) => sum + Math.floor(player.economy.warehouse?.[c.id] || 0), 0),
    [player.economy.warehouse]
  );
  const totalReserveUnits = useMemo(
    () => COMMODITIES.reduce((sum, c) => sum + Math.floor(player.economy.stockpiles?.[c.id] || 0), 0),
    [player.economy.stockpiles]
  );

  const isHi = state.language === 'hi';
  const activeDef = COMMODITY_MAP[selectedCom];
  const activeSup = state.market.globalSupply[selectedCom];
  const activeRaw = state.market.rawSupply?.[selectedCom] ?? activeSup;
  const activeHeld = state.market.withheldSupply?.[selectedCom] ?? 0;
  const activeDem = state.market.globalDemand[selectedCom];

  const offerPartner = state.countries[offerPartnerId];
  const offerRel = getRelation(state.relations, player.id, offerPartnerId);
  const myOfferWarehouse = Math.floor(player.economy.warehouse?.[offerCom] || 0);
  const partnerOfferWarehouse = offerPartner ? Math.floor(offerPartner.economy.warehouse?.[offerCom] || 0) : 0;
  const offerGoodsValueB = Number(Math.max(0.6, ((offerQty * state.market.prices[offerCom]) / 1000) * 1.5).toFixed(2));
  const offerTariff = calculateTariffBreakdown(offerGoodsValueB, offerRel.tariff);
  const tariffExample100 = calculateTariffBreakdown(100, player.economy.tariffRate);

  const popGrowth = player.economy.populationGrowthPct ?? 0.9;

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-5 space-y-5">
      {/* Cinematic Port Banner */}
      <div className="relative rounded-lg border border-[#23324A] overflow-hidden">
        <img
          src="/src/assets/images/warehouse_trade_port_1798598378834.jpg"
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-32 pointer-events-none"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B1220]/96 via-[#0B1220]/84 to-[#0B1220]/92 pointer-events-none" />
        <div className="relative p-4 sm:p-5 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-xl">
            <div className="text-[11px] font-mono-num uppercase tracking-wider text-[#D99B26]">
              Trade Ministry · Real Warehouse &amp; Customs Hub
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#F8FAFC] flex items-center gap-2 mt-0.5">
              <span>{isHi ? 'गोदाम, फैक्ट्री, टैरिफ और बिक्री रिकॉर्ड' : 'Warehouse, Factories, Tariffs & Ledger'}</span>
              <InfoButton topic="warehouse" language={state.language} />
            </h2>
            <p className="text-xs text-[#CBD5E1] mt-1 leading-relaxed">
              {isHi
                ? 'हर बिक्री असली Warehouse से घटती है। Reserve Lock (Hold %) अगली तिमाही का सरप्लस लॉक करके कीमत बढ़ाता है। जनसंख्या बढ़ने से मांग बढ़ती है।'
                : 'Every sale deducts real units from your Warehouse. Reserve Lock (Hold %) holds new surplus off-market to boost global prices. Rising population increases demand each quarter.'}
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-5 font-mono-num text-xs bg-[#0B1220]/76 border border-[#2A3C58]/70 px-3.5 py-2.5 rounded-md">
            <div>
              <div className="text-[#91A0B8] flex items-center gap-1">
                <span>Warehouse</span>
                <InfoButton topic="warehouse" language={state.language} />
              </div>
              <div className="text-base font-semibold text-[#34D399]">{totalWarehouseUnits} u</div>
              <div className="text-[10px] text-[#FBBF24]">Vault: {totalReserveUnits} u</div>
            </div>
            <div>
              <div className="text-[#91A0B8] flex items-center gap-1">
                <Users className="w-3 h-3 text-[#60A5FA]" />
                <span>Population</span>
              </div>
              <div className="text-base font-semibold text-[#F8FAFC]">{Math.round(player.economy.population)}M</div>
              <div className="text-[10px] text-[#60A5FA]">+{popGrowth.toFixed(1)}%/yr Dem↑</div>
            </div>
            <button
              type="button"
              onClick={onOpenGdpBreakdown}
              className="text-left hover:bg-[#192740]/80 px-2 py-0.5 rounded transition-colors cursor-pointer"
            >
              <div className="text-[#91A0B8] flex items-center gap-1">
                <span>GDP Growth</span>
                <InfoButton topic="gdp" language={state.language} />
              </div>
              <div className={`text-base font-semibold ${player.economy.gdpGrowth >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'}`}>
                {player.economy.gdpGrowth >= 0 ? '+' : ''}
                {player.economy.gdpGrowth}%
              </div>
              <div className="text-[10px] text-[#60A5FA] underline">Tips</div>
            </button>
            <div>
              <div className="text-[#91A0B8]">Treasury</div>
              <div className={`text-base font-semibold ${player.economy.treasury >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'}`}>
                ${player.economy.treasury.toFixed(1)}B
              </div>
              <div className="text-[10px] text-[#FBBF24]">Infl {player.economy.inflation.toFixed(1)}%</div>
            </div>
          </div>
        </div>
      </div>

      {/* MANUAL TRADE REQUESTS + SEND OFFER (with Live Tariff Receipt Breakdown) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 bg-[#121B2B] border border-[#23324A] rounded-lg p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
              <ArrowLeftRight className="w-4 h-4 text-[#E07A2B]" />
              <span>
                {isHi ? `आए हुए व्यापार अनुरोध (${pendingRequests.length})` : `Incoming Trade Requests (${pendingRequests.length})`}
              </span>
              <InfoButton topic="tradeRequests" language={state.language} />
            </h3>
            <span className="text-[11px] text-[#91A0B8]">Live Tariff &amp; Stock Check</span>
          </div>

          {pendingRequests.length === 0 ? (
            <div className="text-xs text-[#91A0B8] py-5 px-3 bg-[#0E1625] border border-[#1E2C42] rounded-md">
              {isHi
                ? 'अभी कोई नया ट्रेड अनुरोध नहीं है। "Next Quarter" दबाएं या दाईं ओर से खुद ऑफर भेजें।'
                : 'No pending incoming requests right now. Advance a quarter or send your own manual offer.'}
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
              {pendingRequests.map((req) => {
                const partner = state.countries[req.partnerId];
                const com = COMMODITY_MAP[req.commodity];
                const isSellToThem = req.kind === 'BUY_FROM_PLAYER';
                const myStock = Math.floor(player.economy.warehouse?.[req.commodity] || 0);
                const shortStock = isSellToThem && myStock < req.quantity;
                const relTariff = req.tariffPct ?? getRelation(state.relations, player.id, req.partnerId).tariff;
                const calc = calculateTariffBreakdown(req.goodsValueB ?? req.totalValueB, relTariff);

                return (
                  <div
                    key={req.id}
                    className={`p-3 bg-[#0E1625] border rounded-md space-y-2 ${
                      shortStock ? 'border-[#7F1D1D]/80' : 'border-[#263854]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#F8FAFC] flex flex-wrap items-center gap-1.5">
                          <span>{partner?.flag} {partner?.name}</span>
                          <span className={isSellToThem ? 'text-[#34D399]' : 'text-[#60A5FA]'}>
                            {isSellToThem ? 'wants to BUY from Warehouse' : 'offers to SELL to Warehouse'}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#CBD5E1] mt-0.5 font-mono-num">
                          {req.quantity} {isHi ? com.nameHi : com.name} @ ${req.pricePerUnitM.toFixed(1)}M/u
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onAcceptTrade(req.id)}
                          disabled={shortStock}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#16A34A] hover:bg-[#15803D] disabled:bg-[#1E2C42] disabled:text-[#6B7C96] text-white text-xs font-semibold rounded cursor-pointer disabled:cursor-not-allowed"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Accept</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRejectTrade(req.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#1E2C42] hover:bg-[#2A3C58] text-[#CBD5E1] text-xs font-medium rounded cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </div>
                    </div>

                    {/* Tariff Receipt */}
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#1C2A40] text-[11px] font-mono-num">
                      <div>
                        <span className="text-[#91A0B8] block text-[10px]">Goods Value</span>
                        <span className="text-[#E8EDF4]">${calc.goodsValueB.toFixed(2)}B</span>
                      </div>
                      <div>
                        <span className="text-[#91A0B8] block text-[10px]">Tariff ({calc.tariffPct}%)</span>
                        <span className="text-[#FBBF24]">${calc.tariffDutyB.toFixed(2)}B duty</span>
                      </div>
                      <div className="text-right">
                        <span className="text-[#91A0B8] block text-[10px]">Net Total</span>
                        <span className={`font-semibold ${isSellToThem ? 'text-[#34D399]' : 'text-[#60A5FA]'}`}>
                          {isSellToThem ? '+' : '-'}${calc.totalWithTariffB.toFixed(2)}B
                        </span>
                      </div>
                    </div>

                    {isSellToThem && (
                      <div className={`text-[10.5px] flex items-center gap-1.5 ${shortStock ? 'text-[#F87171]' : 'text-[#34D399]'}`}>
                        {shortStock ? <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> : <Package className="w-3.5 h-3.5 shrink-0" />}
                        <span>
                          Your Warehouse: <b className="font-mono-num">{myStock} u</b>
                          {shortStock
                            ? ` — Not enough stock to sell ${req.quantity} u! Unlock Reserve or wait for Next Quarter.`
                            : ` → ${myStock - req.quantity} u left after sale`}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="xl:col-span-5 bg-[#121B2B] border border-[#23324A] rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
              <Send className="w-4 h-4 text-[#60A5FA]" />
              <span>{isHi ? 'मैनुअल ट्रेड ऑफर भेजें' : 'Send Manual Trade Offer'}</span>
            </h3>
            <div className="flex items-center gap-1 p-0.5 bg-[#0B1220] border border-[#23324A] rounded text-[11px]">
              <button
                type="button"
                onClick={() => setOfferMode('SELL')}
                className={`px-2.5 py-1 rounded cursor-pointer ${offerMode === 'SELL' ? 'bg-[#16A34A] text-white font-semibold' : 'text-[#91A0B8]'}`}
              >
                Sell
              </button>
              <button
                type="button"
                onClick={() => setOfferMode('BUY')}
                className={`px-2.5 py-1 rounded cursor-pointer ${offerMode === 'BUY' ? 'bg-[#2563EB] text-white font-semibold' : 'text-[#91A0B8]'}`}
              >
                Buy
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <select
              value={offerPartnerId}
              onChange={(e) => setOfferPartnerId(e.target.value)}
              className="px-2.5 py-2 bg-[#0B1220] border border-[#23324A] rounded text-[#E8EDF4]"
            >
              {others.map((o) => (
                <option key={o.id} value={o.id}>{o.flag} {o.name}</option>
              ))}
            </select>
            <select
              value={offerCom}
              onChange={(e) => setOfferCom(e.target.value as CommodityId)}
              className="px-2.5 py-2 bg-[#0B1220] border border-[#23324A] rounded text-[#E8EDF4]"
            >
              {COMMODITIES.map((c) => (
                <option key={c.id} value={c.id}>{isHi ? c.nameHi : c.name}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="text-[#91A0B8] whitespace-nowrap">Qty:</span>
            <input
              type="range"
              min={2}
              max={20}
              value={offerQty}
              onChange={(e) => setOfferQty(Number(e.target.value))}
              className="flex-1 accent-[#E07A2B] cursor-pointer"
            />
            <span className="font-mono-num text-[#F8FAFC] w-12 text-right">{offerQty} u</span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px] bg-[#0E1625] border border-[#1E2C42] rounded p-2.5 font-mono-num">
            <div>
              <span className="text-[#91A0B8] block">Your Warehouse:</span>
              <span className={myOfferWarehouse >= offerQty ? 'text-[#34D399]' : 'text-[#F87171]'}>
                {myOfferWarehouse} units
              </span>
            </div>
            <div>
              <span className="text-[#91A0B8] block">{offerPartner?.id} Warehouse:</span>
              <span className={partnerOfferWarehouse >= offerQty ? 'text-[#34D399]' : 'text-[#FBBF24]'}>
                {partnerOfferWarehouse} units
              </span>
            </div>
          </div>

          {/* Live Offer Tariff Receipt */}
          <div className="p-2.5 bg-[#0B1220] border border-[#23324A] rounded text-[11px] font-mono-num space-y-1">
            <div className="flex items-center justify-between text-[#D99B26] font-sans text-[10px] font-medium">
              <span>Tariff Receipt ({offerPartner?.id} · {offerTariff.tariffPct}%)</span>
              <InfoButton topic="tariff" language={state.language} />
            </div>
            <div className="flex justify-between text-[#CBD5E1]">
              <span>Goods Value</span>
              <span>${offerTariff.goodsValueB.toFixed(2)}B</span>
            </div>
            <div className="flex justify-between text-[#FBBF24]">
              <span>Customs Duty ({offerTariff.tariffPct}%)</span>
              <span>${offerTariff.tariffDutyB.toFixed(2)}B</span>
            </div>
            <div className="flex justify-between text-[#F8FAFC] font-semibold border-t border-[#1C2A40] pt-1">
              <span>{offerMode === 'SELL' ? 'Buyer Pays Total' : 'You Pay Total'}</span>
              <span>${offerTariff.totalWithTariffB.toFixed(2)}B</span>
            </div>
          </div>

          {offerMode === 'SELL' && myOfferWarehouse < offerQty && (
            <div className="text-[11px] text-[#F87171] flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Only {myOfferWarehouse} u in Warehouse! Lower Qty, unlock Reserve, or wait Next Quarter.</span>
            </div>
          )}

          <button
            type="button"
            disabled={(offerMode === 'SELL' && myOfferWarehouse < offerQty) || (offerMode === 'BUY' && partnerOfferWarehouse < offerQty)}
            onClick={() => onSendManualTrade(offerPartnerId, offerCom, offerMode, offerQty)}
            className={`w-full py-2.5 text-xs font-semibold rounded cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
              offerMode === 'SELL' ? 'bg-[#E07A2B] hover:bg-[#EB883B] text-[#0B1220]' : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
            }`}
          >
            {offerMode === 'SELL'
              ? `Sell ${offerQty} u (+$${offerGoodsValueB.toFixed(2)}B goods)`
              : `Buy ${offerQty} u (-$${offerTariff.totalWithTariffB.toFixed(2)}B incl. tariff)`}
          </button>
        </div>
      </div>

      {/* Detailed Factories, Warehouse & Strategic Reserve Vault Grid */}
      <div className="bg-[#121B2B] border border-[#23324A] rounded-lg overflow-hidden">
        <div className="relative px-4 py-3.5 border-b border-[#23324A] flex flex-wrap items-center justify-between gap-2 overflow-hidden">
          <img
            src="/src/assets/images/factory_chip_foundry_1798598380865.jpg"
            alt=""
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-22 pointer-events-none"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B1220]/96 via-[#0B1220]/84 to-[#0B1220]/92 pointer-events-none" />
          <div className="relative">
            <div className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
              <Factory className="w-4 h-4 text-[#D99B26]" />
              <span>{isHi ? 'फैक्ट्री, असली गोदाम (Warehouse) और रिज़र्व लॉक' : 'Factories, Warehouse Inventory & Reserve Vault'}</span>
              <InfoButton topic="factories" language={state.language} />
              <InfoButton topic="stockpile" language={state.language} />
            </div>
            <div className="text-[11px] text-[#CBD5E1] mt-0.5">
              {isHi
                ? 'उत्पादन − घरेलू खपत = नया सरप्लस → Hold % के अनुसार Warehouse (बेचने हेतु) और Reserve Vault (लॉक) में जाता है।'
                : 'Produced/Q − Domestic Use/Q = Net Surplus → split by Lock % into Sellable Warehouse vs Off-Market Reserve Vault.'}
            </div>
          </div>
          <span className="relative text-[11px] font-mono-num text-[#FBBF24]">
            Pop +{popGrowth.toFixed(1)}%/yr raises Use/Q
          </span>
        </div>

        <div className="p-3.5 grid grid-cols-1 md:grid-cols-2 gap-3">
          {COMMODITIES.map((com) => {
            const price = state.market.prices[com.id];
            const prev = state.market.prevPrices[com.id] || price;
            const deltaPct = ((price - prev) / Math.max(0.1, prev)) * 100;
            const myOut = Math.round(player.economy.factories[com.id] || 0);
            const myDem = Math.round(player.economy.demand[com.id] || 0);
            const netFlow = myOut - myDem;
            const wh = Math.floor(player.economy.warehouse?.[com.id] || 0);
            const reserve = Math.floor(player.economy.stockpiles?.[com.id] || 0);
            const holdPct = player.economy.withholdPct?.[com.id] || 0;
            const flow = player.economy.lastQuarterFlow?.[com.id];
            const active = selectedCom === com.id;
            const sup = state.market.globalSupply[com.id];
            const dem = state.market.globalDemand[com.id];
            const ratio = sup / Math.max(1, dem);

            return (
              <div
                key={com.id}
                onClick={() => setSelectedCom(com.id)}
                className={`p-3.5 rounded-lg border transition-colors cursor-pointer space-y-2.5 ${
                  active
                    ? 'bg-[#17253B] border-[#E07A2B]/80'
                    : 'bg-[#0E1625] border-[#23324A] hover:border-[#354969]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: com.color }}
                      />
                      <span className="text-sm font-semibold text-[#F8FAFC] truncate">
                        {isHi ? com.nameHi : com.name}
                      </span>
                    </div>
                    <div className="text-[10.5px] text-[#91A0B8] mt-0.5 font-mono-num">
                      Global: {sup} S / {dem} D ·{' '}
                      <span className={ratio > 1.08 ? 'text-[#F87171]' : ratio < 0.94 ? 'text-[#34D399]' : 'text-[#91A0B8]'}>
                        {ratio > 1.08 ? 'Oversupply ↓' : ratio < 0.94 ? 'Scarce ↑' : 'Balanced'}
                      </span>
                    </div>
                  </div>
                  <div className="text-right font-mono-num shrink-0">
                    <div className="text-sm font-semibold text-[#F8FAFC]">${price.toFixed(1)}M</div>
                    <div className={`text-[10.5px] inline-flex items-center gap-0.5 ${deltaPct >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'}`}>
                      {deltaPct >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                      {deltaPct >= 0 ? '+' : ''}
                      {deltaPct.toFixed(1)}%
                    </div>
                  </div>
                </div>

                {/* Production / Demand / Net Flow Row */}
                <div className="grid grid-cols-3 gap-2 text-[11px] font-mono-num bg-[#0B1220] border border-[#1C2A40] rounded p-2">
                  <div>
                    <span className="text-[#91A0B8] block text-[10px] font-sans">Produced / Q</span>
                    <span className="text-[#F8FAFC] font-semibold">{myOut} u</span>
                  </div>
                  <div>
                    <span className="text-[#91A0B8] block text-[10px] font-sans">Domestic Use</span>
                    <span className="text-[#CBD5E1] font-semibold">{myDem} u</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[#91A0B8] block text-[10px] font-sans">Net Flow / Q</span>
                    <span className={`font-semibold ${netFlow > 0 ? 'text-[#34D399]' : netFlow < 0 ? 'text-[#F87171]' : 'text-[#91A0B8]'}`}>
                      {netFlow > 0 ? `+${netFlow}` : netFlow} u
                    </span>
                  </div>
                </div>

                {/* Real Warehouse vs Locked Reserve Split */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2 rounded bg-[#0C211B]/60 border border-[#16A34A]/45">
                    <div className="text-[10px] text-[#86EFAC] flex items-center gap-1">
                      <Package className="w-3 h-3" />
                      <span>Warehouse (Sellable)</span>
                    </div>
                    <div className="font-mono-num text-base font-bold text-[#34D399] mt-0.5">{wh} u</div>
                    {flow && flow.toWarehouse > 0 && (
                      <div className="text-[10px] font-mono-num text-[#86EFAC]/80">Last Q: +{flow.toWarehouse} u</div>
                    )}
                  </div>

                  <div className="p-2 rounded bg-[#1E190C]/75 border border-[#D99B26]/45">
                    <div className="text-[10px] text-[#FDE68A] flex items-center gap-1">
                      <Lock className="w-3 h-3" />
                      <span>Reserve Vault (Locked)</span>
                    </div>
                    <div className="font-mono-num text-base font-bold text-[#FBBF24] mt-0.5">{reserve} u</div>
                    {flow && flow.toReserve > 0 && (
                      <div className="text-[10px] font-mono-num text-[#FDE68A]/80">Last Q: +{flow.toReserve} u</div>
                    )}
                  </div>
                </div>

                {/* Controls Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <select
                      value={holdPct}
                      onChange={(e) => onSetWithholdPct(com.id, Number(e.target.value))}
                      className="px-2 py-1 text-[10.5px] font-mono-num bg-[#0B1220] border border-[#2A3C58] rounded text-[#FBBF24] cursor-pointer"
                      title="Lock % of new quarterly surplus into Strategic Reserve to boost global price"
                    >
                      <option value={0}>Lock 0%</option>
                      <option value={25}>Lock 25%</option>
                      <option value={50}>Lock 50%</option>
                      <option value={75}>Lock 75%</option>
                    </select>
                    {reserve >= 1 && (
                      <button
                        type="button"
                        onClick={() => onMoveReserveToWarehouse(com.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#1B3455] hover:bg-[#24456E] text-[10.5px] text-[#BFDBFE] font-medium cursor-pointer"
                        title="Move 50% of locked Reserve back into sellable Warehouse"
                      >
                        <Unlock className="w-3 h-3" />
                        <span>Unlock</span>
                      </button>
                    )}
                    {reserve >= 2 && (
                      <button
                        type="button"
                        onClick={() => onReleaseStockpile(com.id)}
                        className="px-2 py-1 rounded bg-[#2B220F] hover:bg-[#3B2F15] border border-[#D99B26]/60 text-[10.5px] text-[#FBBF24] font-medium cursor-pointer"
                        title="Sell 50% of locked Reserve directly on global market for cash"
                      >
                        Sell Reserve
                      </button>
                    )}
                  </div>

                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onDownsizeFactory(com.id)}
                      className="p-1.5 rounded bg-[#182438] hover:bg-[#243652] border border-[#2A3C58] text-[#CBD5E1] cursor-pointer"
                      title="Scale down factory -4"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onBuildFactory(com.id)}
                      className="inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded bg-[#E07A2B] hover:bg-[#EB883B] text-[#0B1220] text-[11px] font-semibold cursor-pointer font-mono-num"
                      title={`Build +4 factory for $${com.factoryCost}B`}
                    >
                      <Plus className="w-3 h-3" />
                      <span>+4 (${com.factoryCost}B)</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Price Chart + Bilateral Price Deal + Policy Sliders */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7 space-y-4">
          <div className="bg-[#121B2B] border border-[#23324A] rounded-lg p-4">
            <div className="flex items-center justify-between mb-2">
              <div>
                <div className="text-sm font-semibold text-[#F8FAFC]">
                  {isHi ? activeDef.nameHi : activeDef.name} Price Trend
                </div>
                <div className="text-[11px] text-[#91A0B8] font-mono-num">
                  Raw {activeRaw} − Held {activeHeld} = Market {activeSup} · Dem {activeDem}
                </div>
              </div>
              <div className="font-mono-num text-lg font-semibold text-[#D99B26]">
                ${state.market.prices[selectedCom].toFixed(1)}M
              </div>
            </div>
            <div className="h-[190px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1F2E44" />
                  <XAxis dataKey="period" tick={{ fill: '#91A0B8', fontSize: 11 }} stroke="#23324A" />
                  <YAxis tick={{ fill: '#91A0B8', fontSize: 11 }} stroke="#23324A" domain={['auto', 'auto']} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      border: '1px solid #2D3F5C',
                      borderRadius: '6px',
                      fontSize: '12px',
                      color: '#F8FAFC',
                    }}
                  />
                  <Line type="monotone" dataKey="price" stroke={activeDef.color} strokeWidth={2.4} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Dedicated Customs & Tariff Center */}
          <div className="bg-[#121B2B] border border-[#23324A] rounded-lg overflow-hidden">
            <div className="relative px-4 py-3.5 border-b border-[#23324A] overflow-hidden">
              <img
                src="/src/assets/images/tariff_customs_ship_1798598379695.jpg"
                alt=""
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-28 pointer-events-none"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0B1220]/96 via-[#0B1220]/84 to-[#0B1220]/92 pointer-events-none" />
              <div className="relative flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
                    <Ship className="w-4 h-4 text-[#D99B26]" />
                    <span>{isHi ? 'कस्टम्स और टैरिफ सेंटर (18% डिफ़ॉल्ट)' : 'Customs & Tariff Center (18% Default)'}</span>
                    <InfoButton topic="tariff" language={state.language} />
                  </h3>
                  <p className="text-[11px] text-[#CBD5E1] mt-1 leading-relaxed max-w-xl">
                    {isHi
                      ? `टैरिफ विदेशी सामान पर कस्टम्स टैक्स है। उदाहरण: $100B इम्पोर्ट @ ${tariffExample100.tariffPct}% → सामान $100B + शुल्क $${tariffExample100.tariffDutyB}B = कुल $${tariffExample100.totalWithTariffB}B।`
                      : `A tariff is an import customs tax. Example: $100B import @ ${tariffExample100.tariffPct}% → Goods $100B + Duty $${tariffExample100.tariffDutyB}B = Total $${tariffExample100.totalWithTariffB}B.`}
                  </p>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto max-h-[210px]">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-[#0F1726]">
                  <tr className="text-left text-[#91A0B8] border-b border-[#1E2C42]">
                    <th className="py-2 px-3 font-medium">Partner Nation</th>
                    <th className="py-2 px-2.5 font-medium text-right">Bond</th>
                    <th className="py-2 px-2.5 font-medium text-right">Tariff %</th>
                    <th className="py-2 px-2.5 font-medium text-right">Duty / $100B</th>
                    <th className="py-2 px-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {tariffPartners.map(({ country, tariff, bond }) => {
                    const duty100 = calculateTariffBreakdown(100, tariff).tariffDutyB;
                    return (
                      <tr key={country.id} className="border-b border-[#1B283C] hover:bg-[#172336]">
                        <td className="py-2 px-3 text-[#F8FAFC] whitespace-nowrap">{country.flag} {country.name}</td>
                        <td className={`py-2 px-2.5 text-right font-mono-num ${bond >= 20 ? 'text-[#34D399]' : bond < -10 ? 'text-[#F87171]' : 'text-[#FBBF24]'}`}>
                          {bond > 0 ? `+${bond}` : bond}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono-num font-semibold text-[#FBBF24]">{tariff}%</td>
                        <td className="py-2 px-2.5 text-right font-mono-num text-[#CBD5E1]">${duty100.toFixed(1)}B</td>
                        <td className="py-2 px-3 text-right">
                          {onOpenSummitWith && (
                            <button
                              type="button"
                              onClick={() => onOpenSummitWith(country.id)}
                              className="text-[11px] text-[#60A5FA] hover:underline cursor-pointer"
                            >
                              Negotiate
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right: Bilateral Price Deal + Policy Sliders */}
        <div className="xl:col-span-5 space-y-4">
          <div className="bg-[#121B2B] border border-[#23324A] rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
                <Handshake className="w-4 h-4 text-[#D99B26]" />
                <span>{isHi ? 'दो देशों की प्राइस डील (Rate Fix)' : 'Bilateral Price Deal'}</span>
                <InfoButton topic="stockpile" language={state.language} />
              </h3>
              <span className="text-[10px] font-mono-num text-[#91A0B8]">Active: {(state.priceDeals || []).length}</span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <select
                value={dealPartnerId}
                onChange={(e) => setDealPartnerId(e.target.value)}
                className="px-2 py-1.5 bg-[#0B1220] border border-[#23324A] rounded text-[#E8EDF4]"
              >
                {others.map((o) => (
                  <option key={o.id} value={o.id}>{o.flag} {o.name}</option>
                ))}
              </select>
              <select
                value={dealCom}
                onChange={(e) => {
                  const com = e.target.value as CommodityId;
                  setDealCom(com);
                  setDealPrice(Math.round(state.market.prices[com] * 1.15));
                }}
                className="px-2 py-1.5 bg-[#0B1220] border border-[#23324A] rounded text-[#E8EDF4]"
              >
                {COMMODITIES.map((c) => (
                  <option key={c.id} value={c.id}>{isHi ? c.nameHi : c.name}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-[#91A0B8] whitespace-nowrap">Target $/unit:</span>
              <input
                type="number"
                min={10}
                max={400}
                value={dealPrice}
                onChange={(e) => setDealPrice(Number(e.target.value))}
                className="w-24 px-2 py-1.5 font-mono-num bg-[#0B1220] border border-[#23324A] rounded text-[#FBBF24]"
              />
              <button
                type="button"
                onClick={() => onProposePriceDeal(dealPartnerId, dealCom, dealPrice)}
                className="flex-1 py-1.5 px-2 bg-[#D99B26] hover:bg-[#E5A93B] text-[#0B1220] font-semibold rounded cursor-pointer whitespace-nowrap"
              >
                Sign Price Accord
              </button>
            </div>
            {(state.priceDeals || []).length > 0 && (
              <div className="space-y-1 max-h-24 overflow-y-auto pt-1 border-t border-[#1E2C42]">
                {(state.priceDeals || []).map((pd) => (
                  <div key={pd.id} className="flex items-center justify-between gap-2 text-[11px] font-mono-num">
                    <span className="text-[#CBD5E1] truncate">
                      <Archive className="w-3 h-3 inline mr-1 text-[#FBBF24]" />
                      {pd.label}
                    </span>
                    <span className="text-[#FBBF24] shrink-0">${pd.targetPriceM}M</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-[#121B2B] border border-[#23324A] rounded-lg p-4 space-y-3">
            <div className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
              <span>{isHi ? 'टैक्स, टैरिफ और बजट नीति' : 'Fiscal & Trade Policy'}</span>
              <InfoButton topic="taxTariff" language={state.language} />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#CBD5E1]">Tax Rate</span>
                <span className="font-mono-num text-[#F8FAFC]">{player.economy.taxRate}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={45}
                value={player.economy.taxRate}
                onChange={(e) => onUpdatePolicy({ taxRate: Number(e.target.value) })}
                className="w-full accent-[#E07A2B] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#CBD5E1]">Default Import Tariff (Base 18%)</span>
                <span className="font-mono-num text-[#FBBF24]">{player.economy.tariffRate}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={50}
                value={player.economy.tariffRate}
                onChange={(e) => onUpdatePolicy({ tariffRate: Number(e.target.value) })}
                className="w-full accent-[#D99B26] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#CBD5E1]">Welfare (% GDP)</span>
                <span className="font-mono-num text-[#34D399]">{player.economy.welfarePct.toFixed(1)}%</span>
              </div>
              <input
                type="range"
                min={1}
                max={14}
                step={0.5}
                value={player.economy.welfarePct}
                onChange={(e) => onUpdatePolicy({ welfarePct: Number(e.target.value) })}
                className="w-full accent-[#16A34A] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#CBD5E1]">R&amp;D &amp; Research Points (% GDP)</span>
                <span className="font-mono-num text-[#60A5FA]">{player.economy.rdPct.toFixed(1)}%</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={6}
                step={0.2}
                value={player.economy.rdPct}
                onChange={(e) => onUpdatePolicy({ rdPct: Number(e.target.value) })}
                className="w-full accent-[#3B82F6] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#CBD5E1]">Defense Budget (% GDP)</span>
                <span className="font-mono-num text-[#F87171]">{player.military.defenseBudgetPct.toFixed(1)}%</span>
              </div>
              <input
                type="range"
                min={0.8}
                max={12}
                step={0.2}
                value={player.military.defenseBudgetPct}
                onChange={(e) => onUpdatePolicy({ defenseBudgetPct: Number(e.target.value) })}
                className="w-full accent-[#DC2626] cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>

      {/* COMPLETE SALES LEDGER with Tariff Duty Column */}
      <div className="bg-[#121B2B] border border-[#23324A] rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-[#23324A] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[#34D399]" />
              <span>{isHi ? 'पूरा बिक्री और टैरिफ रिकॉर्ड (Sales Ledger)' : 'Complete Country Sales & Tariff Ledger'}</span>
            </h3>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono-num">
              <span className="text-[#CBD5E1]">Total: <b className="text-[#F8FAFC]">${salesSummary.totalVolume.toFixed(1)}B</b></span>
              <span className="text-[#FBBF24]">Tariff Duties: <b>${salesSummary.totalDuties.toFixed(1)}B</b></span>
              <span className="text-[#34D399]">Earned: <b>${salesSummary.playerEarned.toFixed(1)}B</b></span>
              <span className="text-[#60A5FA]">Spent: <b>${salesSummary.playerSpent.toFixed(1)}B</b></span>
              <span className="text-[#91A0B8]">{salesSummary.count} rows</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1 p-0.5 bg-[#0B1220] border border-[#23324A] rounded text-[11px]">
              {([
                ['ALL', 'All'],
                ['MY_SALES', 'My Sales'],
                ['MY_BUYS', 'My Purchases'],
                ['COMMODITY', 'Commodities'],
                ['ARMS', 'Arms'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSalesFilter(key)}
                  className={`px-2.5 py-1 rounded cursor-pointer ${salesFilter === key ? 'bg-[#23324A] text-white' : 'text-[#91A0B8]'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <select
              value={salesCountry}
              onChange={(e) => setSalesCountry(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-[#0B1220] border border-[#23324A] rounded text-[#E8EDF4]"
            >
              <option value="ALL">All Countries</option>
              {Object.values(state.countries).map((c) => (
                <option key={c.id} value={c.id}>{c.flag} {c.name}</option>
              ))}
            </select>
            <div className="relative flex-1 min-w-[160px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-[#91A0B8] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={salesSearch}
                onChange={(e) => setSalesSearch(e.target.value)}
                placeholder="Search item or country..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#0B1220] border border-[#23324A] rounded text-[#E8EDF4] placeholder-[#6B7C96]"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[310px]">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-[#0F1726]">
              <tr className="text-left text-[#91A0B8] border-b border-[#1E2C42]">
                <th className="py-2 px-3 font-medium">When</th>
                <th className="py-2 px-3 font-medium">Seller</th>
                <th className="py-2 px-3 font-medium">Buyer</th>
                <th className="py-2 px-3 font-medium">Item Sold</th>
                <th className="py-2 px-3 font-medium text-right">Qty</th>
                <th className="py-2 px-3 font-medium text-right">Rate ($M)</th>
                <th className="py-2 px-3 font-medium text-right">Tariff</th>
                <th className="py-2 px-3 font-medium text-right">Duty ($B)</th>
                <th className="py-2 px-3 font-medium text-right">Total ($B)</th>
              </tr>
            </thead>
            <tbody>
              {filteredSales.map((s) => {
                const seller = state.countries[s.sellerId];
                const buyer = s.buyerId === 'MARKET' ? null : state.countries[s.buyerId];
                const duty = s.tariffDutyB ?? Number((s.totalValueB * (s.tariffPct / (100 + s.tariffPct))).toFixed(2));
                return (
                  <tr key={s.id} className="border-b border-[#1B283C] hover:bg-[#172336]">
                    <td className="py-2 px-3 font-mono-num text-[#91A0B8] whitespace-nowrap">{s.year} Q{s.quarter}</td>
                    <td className="py-2 px-3 text-[#F8FAFC] whitespace-nowrap">{seller?.flag} {seller?.name || s.sellerId}</td>
                    <td className="py-2 px-3 text-[#CBD5E1] whitespace-nowrap">
                      {buyer ? `${buyer.flag} ${buyer.name}` : 'Global Market'}
                    </td>
                    <td className="py-2 px-3 text-[#E8EDF4]">
                      {s.itemName}
                      <span className={`ml-1.5 text-[10px] ${s.category === 'ARMS' ? 'text-[#F87171]' : 'text-[#60A5FA]'}`}>
                        {s.category}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right font-mono-num">{s.quantity}</td>
                    <td className="py-2 px-3 text-right font-mono-num">${s.unitPriceM.toFixed(1)}</td>
                    <td className="py-2 px-3 text-right font-mono-num text-[#91A0B8]">{s.tariffPct}%</td>
                    <td className="py-2 px-3 text-right font-mono-num text-[#FBBF24]">${duty.toFixed(2)}B</td>
                    <td className="py-2 px-3 text-right font-mono-num font-semibold text-[#34D399]">${s.totalValueB.toFixed(2)}B</td>
                  </tr>
                );
              })}
              {filteredSales.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-6 text-center text-[#91A0B8]">No matching sales records yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Active Trade Routes */}
      <div className="bg-[#121B2B] border border-[#23324A] rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-[#23324A] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-sm font-semibold text-[#F8FAFC]">Active Ongoing Trade Corridors</span>
            <div className="flex items-center gap-1 p-0.5 bg-[#0B1220] border border-[#23324A] rounded-md">
              <button
                onClick={() => setRouteFilter('MINE')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer ${routeFilter === 'MINE' ? 'bg-[#23324A] text-[#F8FAFC]' : 'text-[#91A0B8]'}`}
              >
                {player.name} Trade
              </button>
              <button
                onClick={() => setRouteFilter('ALL')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer ${routeFilter === 'ALL' ? 'bg-[#23324A] text-[#F8FAFC]' : 'text-[#91A0B8]'}`}
              >
                All World Routes
              </button>
            </div>
          </div>
          <div className="relative w-full sm:w-60">
            <Search className="w-3.5 h-3.5 text-[#91A0B8] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={routeSearch}
              onChange={(e) => setRouteSearch(e.target.value)}
              placeholder="Filter country or product..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#0B1220] border border-[#23324A] rounded-md text-[#E8EDF4] placeholder-[#6B7C96]"
            />
          </div>
        </div>
        <div className="overflow-x-auto max-h-[240px]">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-[#0F1726]">
              <tr className="text-left text-[#91A0B8] border-b border-[#1E2C42]">
                <th className="py-2 px-4 font-medium">Seller</th>
                <th className="py-2 px-3 font-medium">Product</th>
                <th className="py-2 px-3 font-medium">Buyer</th>
                <th className="py-2 px-3 font-medium text-right">Volume</th>
                <th className="py-2 px-3 font-medium text-right">Tariff</th>
                <th className="py-2 px-4 font-medium text-right">Value</th>
              </tr>
            </thead>
            <tbody>
              {filteredRoutes.map((r) => {
                const s = state.countries[r.sellerId];
                const b = state.countries[r.buyerId];
                return (
                  <tr key={r.id} className="border-b border-[#1B283C] hover:bg-[#172336]">
                    <td className="py-2 px-4 text-[#F8FAFC]">{s?.flag} {s?.name}</td>
                    <td className="py-2 px-3 text-[#CBD5E1]">
                      {COMMODITY_MAP[r.commodity].name}
                      {r.manualContract && <span className="ml-1.5 text-[10px] text-[#34D399]">Contract</span>}
                    </td>
                    <td className="py-2 px-3 text-[#E8EDF4]">{b?.flag} {b?.name}</td>
                    <td className="py-2 px-3 text-right font-mono-num text-[#CBD5E1]">{r.volume}</td>
                    <td className="py-2 px-3 text-right font-mono-num text-[#91A0B8]">{r.tariffPct}%</td>
                    <td className="py-2 px-4 text-right font-mono-num text-[#34D399]">${r.valueB.toFixed(2)}B</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
