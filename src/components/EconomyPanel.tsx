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
  Archive,
  ArrowLeftRight,
  Check,
  Factory,
  Handshake,
  Minus,
  Plus,
  Receipt,
  Search,
  Send,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { CommodityId, Country, GameState } from '../game/types';
import { COMMODITIES, COMMODITY_MAP } from '../game/worldData';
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
  onReleaseStockpile: (commodity: CommodityId) => void;
  onProposePriceDeal: (partnerId: string, commodity: CommodityId, targetPriceM: number) => void;
  onOpenGdpBreakdown: () => void;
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
  onReleaseStockpile,
  onProposePriceDeal,
  onOpenGdpBreakdown,
}) => {
  const player = state.countries[state.playerCountryId];
  const others = useMemo(
    () => Object.values(state.countries).filter((c) => c.id !== player.id),
    [state.countries, player.id]
  );

  const [selectedCom, setSelectedCom] = useState<CommodityId>('semiconductors');
  const [routeFilter, setRouteFilter] = useState<'MINE' | 'ALL'>('MINE');
  const [routeSearch, setRouteSearch] = useState('');

  // Manual trade offer form state
  const [offerPartnerId, setOfferPartnerId] = useState(others[0]?.id || 'USA');
  const [offerCom, setOfferCom] = useState<CommodityId>('pharma');
  const [offerMode, setOfferMode] = useState<'SELL' | 'BUY'>('SELL');
  const [offerQty, setOfferQty] = useState<number>(6);

  // Price fixing / bilateral deal form
  const [dealPartnerId, setDealPartnerId] = useState(player.id === 'SAU' ? 'USA' : 'SAU');
  const [dealCom, setDealCom] = useState<CommodityId>('oil_gas');
  const [dealPrice, setDealPrice] = useState<number>(Math.round(state.market.prices.oil_gas * 1.2));

  // Complete Sales Ledger filters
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
    let playerEarned = 0;
    let playerSpent = 0;
    for (const s of allSales) {
      totalVolume += s.totalValueB;
      if (s.sellerId === player.id) playerEarned += s.totalValueB;
      if (s.buyerId === player.id) playerSpent += s.totalValueB;
    }
    return { totalVolume, playerEarned, playerSpent, count: allSales.length };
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

  const isHi = state.language === 'hi';
  const activeDef = COMMODITY_MAP[selectedCom];
  const activeSup = state.market.globalSupply[selectedCom];
  const activeRaw = state.market.rawSupply?.[selectedCom] ?? activeSup;
  const activeHeld = state.market.withheldSupply?.[selectedCom] ?? 0;
  const activeDem = state.market.globalDemand[selectedCom];

  const offerPartner = state.countries[offerPartnerId];
  const myOfferSurplus = Math.round((player.economy.factories[offerCom] || 0) - (player.economy.demand[offerCom] || 0));
  const partnerOfferSurplus = offerPartner
    ? Math.round((offerPartner.economy.factories[offerCom] || 0) - (offerPartner.economy.demand[offerCom] || 0))
    : 0;
  const estOfferValueB = Number(Math.max(0.6, ((offerQty * state.market.prices[offerCom]) / 1000) * 1.5).toFixed(2));

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-5 space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#23324A] pb-4">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#F8FAFC] flex items-center gap-2">
            <span>{isHi ? 'उद्योग, स्टॉकपाइल, प्राइस डील और बिक्री रिकॉर्ड' : 'Economy, Stockpiles, Price Deals & Sales Ledger'}</span>
            <InfoButton topic="stockpile" language={state.language} />
          </h2>
          <p className="text-xs text-[#91A0B8] mt-1">
            {isHi
              ? 'कीमत सिर्फ उत्पादन से नहीं — सप्लाई रोककर (Stockpile) और प्राइस डील से भी बढ़ती-घटती है। डिफ़ॉल्ट टैरिफ: 18%।'
              : 'Prices react to production, strategic supply withholding (hoarding), and bilateral/group price deals. Default tariff starts at 18%.'}
          </p>
        </div>
        <div className="flex items-center gap-4 sm:gap-6 font-mono-num text-xs">
          <div>
            <div className="text-[#91A0B8] flex items-center gap-1">
              <span>Treasury</span>
              <InfoButton topic="treasury" language={state.language} />
            </div>
            <div className={`text-base font-semibold ${player.economy.treasury >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'}`}>
              ${player.economy.treasury.toFixed(1)}B
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenGdpBreakdown}
            className="text-left hover:bg-[#192740] px-2.5 py-1 rounded-md border border-[#2A3C58] transition-colors cursor-pointer"
          >
            <div className="text-[#91A0B8] flex items-center gap-1">
              <span>GDP Growth</span>
              <InfoButton topic="gdp" language={state.language} />
            </div>
            <div className={`text-base font-semibold ${player.economy.gdpGrowth >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'}`}>
              {player.economy.gdpGrowth >= 0 ? '+' : ''}
              {player.economy.gdpGrowth}%
              <span className="text-[10px] font-sans text-[#60A5FA] ml-1.5 underline">Tips</span>
            </div>
          </button>
          <div>
            <div className="text-[#91A0B8]">Inflation</div>
            <div className="text-base font-semibold text-[#FBBF24]">{player.economy.inflation.toFixed(1)}%</div>
          </div>
        </div>
      </div>

      {/* MANUAL TRADE REQUESTS + SEND OFFER */}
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
            <span className="text-[11px] text-[#91A0B8]">Accept or decline</span>
          </div>

          {pendingRequests.length === 0 ? (
            <div className="text-xs text-[#91A0B8] py-4 px-3 bg-[#0E1625] border border-[#1E2C42] rounded-md">
              {isHi
                ? 'अभी कोई नया ट्रेड अनुरोध नहीं है। "Next Quarter" दबाएं या दाईं ओर से खुद ऑफर भेजें।'
                : 'No pending incoming requests right now. Advance a quarter or send your own manual offer.'}
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[250px] overflow-y-auto pr-1">
              {pendingRequests.map((req) => {
                const partner = state.countries[req.partnerId];
                const com = COMMODITY_MAP[req.commodity];
                const isSellToThem = req.kind === 'BUY_FROM_PLAYER';
                const mySurplus = Math.round((player.economy.factories[req.commodity] || 0) - (player.economy.demand[req.commodity] || 0));
                return (
                  <div
                    key={req.id}
                    className="p-3 bg-[#0E1625] border border-[#263854] rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#F8FAFC] flex flex-wrap items-center gap-1.5">
                        <span>{partner?.flag} {partner?.name}</span>
                        <span className={isSellToThem ? 'text-[#34D399]' : 'text-[#60A5FA]'}>
                          {isSellToThem ? 'wants to BUY' : 'offers to SELL'}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#CBD5E1] mt-0.5 font-mono-num">
                        {req.quantity} {isHi ? com.nameHi : com.name} @ ${req.pricePerUnitM.toFixed(1)}M · Total:{' '}
                        <b className={isSellToThem ? 'text-[#34D399]' : 'text-[#FBBF24]'}>
                          {isSellToThem ? '+' : '-'}${req.totalValueB}B
                        </b>
                      </div>
                      {isSellToThem && (
                        <div className="text-[10px] text-[#91A0B8] mt-0.5">
                          Your surplus: <b className={mySurplus >= 1 ? 'text-[#34D399]' : 'text-[#F87171]'}>{mySurplus}</b>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onAcceptTrade(req.id)}
                        className="inline-flex items-center gap-1 px-3 py-2 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold rounded cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Accept</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRejectTrade(req.id)}
                        className="inline-flex items-center gap-1 px-3 py-2 bg-[#1E2C42] hover:bg-[#2A3C58] text-[#CBD5E1] text-xs font-medium rounded cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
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
              {isHi ? 'मैनुअल ट्रेड ऑफर भेजें' : 'Send Manual Trade Offer'}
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
              <span className="text-[#91A0B8] block">Your Surplus:</span>
              <span className={myOfferSurplus >= 2 ? 'text-[#34D399]' : 'text-[#F87171]'}>{myOfferSurplus} units</span>
            </div>
            <div>
              <span className="text-[#91A0B8] block">{offerPartner?.id} Surplus:</span>
              <span className={partnerOfferSurplus >= 1 ? 'text-[#34D399]' : 'text-[#FBBF24]'}>
                {partnerOfferSurplus > 0 ? `+${partnerOfferSurplus}` : partnerOfferSurplus} units
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSendManualTrade(offerPartnerId, offerCom, offerMode, offerQty)}
            className={`w-full py-2.5 text-xs font-semibold rounded cursor-pointer ${
              offerMode === 'SELL' ? 'bg-[#E07A2B] hover:bg-[#EB883B] text-[#0B1220]' : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
            }`}
          >
            {offerMode === 'SELL' ? `Offer Export (+$${estOfferValueB}B est.)` : `Offer Import (-$${estOfferValueB}B est.)`}
          </button>
        </div>
      </div>

      {/* Main Split: Factories + Stockpiling Controls vs Price Chart + Price Deals + Fiscal Sliders */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7 bg-[#121B2B] border border-[#23324A] rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-[#23324A] flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
              <Factory className="w-4 h-4 text-[#D99B26]" />
              <span>{isHi ? 'फैक्ट्री, सप्लाई रोकना और लाइव रेट' : 'Factories, Stockpiles & Global Rates'}</span>
              <InfoButton topic="factories" language={state.language} />
            </span>
            <span className="text-[11px] text-[#91A0B8]">Hold % raises global price</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[#91A0B8] border-b border-[#1E2C42] bg-[#0F1726]">
                  <th className="py-2.5 px-3 font-medium">Commodity</th>
                  <th className="py-2.5 px-2.5 font-medium text-right">Price ($M)</th>
                  <th className="py-2.5 px-2.5 font-medium text-right">Market S / D</th>
                  <th className="py-2.5 px-2.5 font-medium text-center">Withhold / Reserve</th>
                  <th className="py-2.5 px-3 font-medium text-right">Factory</th>
                </tr>
              </thead>
              <tbody>
                {COMMODITIES.map((com) => {
                  const price = state.market.prices[com.id];
                  const prev = state.market.prevPrices[com.id] || price;
                  const deltaPct = ((price - prev) / Math.max(0.1, prev)) * 100;
                  const sup = state.market.globalSupply[com.id];
                  const held = state.market.withheldSupply?.[com.id] ?? 0;
                  const dem = state.market.globalDemand[com.id];
                  const ratio = sup / Math.max(1, dem);
                  const myOut = player.economy.factories[com.id] || 0;
                  const myDem = player.economy.demand[com.id] || 0;
                  const myHold = player.economy.withholdPct?.[com.id] || 0;
                  const myReserve = Math.floor(player.economy.stockpiles?.[com.id] || 0);
                  const active = selectedCom === com.id;
                  return (
                    <tr
                      key={com.id}
                      onClick={() => setSelectedCom(com.id)}
                      className={`border-b border-[#1B283C] cursor-pointer transition-colors ${
                        active ? 'bg-[#1B2A42]' : 'hover:bg-[#172336]'
                      }`}
                    >
                      <td className="py-2.5 px-3 font-medium text-[#F8FAFC]">
                        <div>{isHi ? com.nameHi : com.name}</div>
                        <div className="text-[10px] text-[#91A0B8] font-mono-num">
                          Out {myOut} / Use {Math.round(myDem)} · +4: ${com.factoryCost}B
                        </div>
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono-num">
                        <div className="text-[#F8FAFC] font-medium">${price.toFixed(1)}</div>
                        <div className={`text-[10px] inline-flex items-center gap-0.5 ${deltaPct >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'}`}>
                          {deltaPct >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                          {deltaPct >= 0 ? '+' : ''}{deltaPct.toFixed(1)}%
                        </div>
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono-num text-[10px]">
                        <div className="text-[#CBD5E1]">{sup} / {dem}</div>
                        {held > 0 && <div className="text-[#FBBF24]">Held: {held}u</div>}
                        <div className={ratio > 1.08 ? 'text-[#F87171]' : ratio < 0.94 ? 'text-[#34D399]' : 'text-[#91A0B8]'}>
                          {ratio > 1.08 ? 'Surplus ↓' : ratio < 0.94 ? 'Scarce ↑' : 'Balanced'}
                        </div>
                      </td>
                      <td className="py-2.5 px-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1">
                          <select
                            value={myHold}
                            onChange={(e) => onSetWithholdPct(com.id, Number(e.target.value))}
                            className="px-1.5 py-1 text-[10px] font-mono-num bg-[#0B1220] border border-[#2A3C58] rounded text-[#FBBF24] cursor-pointer"
                            title="Withhold surplus % from global market to raise price"
                          >
                            <option value={0}>0% hold</option>
                            <option value={25}>25% hold</option>
                            <option value={50}>50% hold</option>
                            <option value={75}>75% hold</option>
                          </select>
                          {myReserve >= 2 && (
                            <button
                              type="button"
                              onClick={() => onReleaseStockpile(com.id)}
                              className="px-1.5 py-1 rounded bg-[#1D3557] hover:bg-[#274670] text-[10px] text-[#E8EDF4] cursor-pointer font-mono-num"
                              title={`Sell hoarded ${myReserve} units`}
                            >
                              Sell {myReserve}
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => onDownsizeFactory(com.id)}
                            className="p-1.5 rounded bg-[#182438] hover:bg-[#243652] border border-[#2A3C58] text-[#CBD5E1] cursor-pointer"
                            title="Scale down -4"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onBuildFactory(com.id)}
                            className="flex items-center gap-0.5 px-2 py-1.5 rounded bg-[#E07A2B] hover:bg-[#EB883B] text-[#0B1220] font-semibold cursor-pointer"
                            title={`Build +4 for $${com.factoryCost}B`}
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>+4</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Chart + Bilateral Price Fixing Deal + Policy Sliders */}
        <div className="xl:col-span-5 space-y-4">
          <div className="bg-[#121B2B] border border-[#23324A] rounded-lg p-4">
            <div className="flex items-center justify-between mb-2">
              <div>
                <div className="text-sm font-semibold text-[#F8FAFC]">{isHi ? activeDef.nameHi : activeDef.name} Price Trend</div>
                <div className="text-[11px] text-[#91A0B8] font-mono-num">
                  Raw {activeRaw} − Held {activeHeld} = Market {activeSup} · Dem {activeDem}
                </div>
              </div>
              <div className="font-mono-num text-lg font-semibold text-[#D99B26]">
                ${state.market.prices[selectedCom].toFixed(1)}M
              </div>
            </div>
            <div className="h-[165px] w-full">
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

          {/* Bilateral Price-Fixing / Cartel Deal Card */}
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

      {/* COMPLETE SALES LEDGER — "Desh kya kya becha hai kitne ka" */}
      <div className="bg-[#121B2B] border border-[#23324A] rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-[#23324A] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[#34D399]" />
              <span>{isHi ? 'पूरा बिक्री और व्यापार रिकॉर्ड (Sales Ledger)' : 'Complete Country Sales Ledger (What Was Sold & For How Much)'}</span>
            </h3>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono-num">
              <span className="text-[#CBD5E1]">Total: <b className="text-[#F8FAFC]">${salesSummary.totalVolume.toFixed(1)}B</b></span>
              <span className="text-[#34D399]">Earned: <b>${salesSummary.playerEarned.toFixed(1)}B</b></span>
              <span className="text-[#FBBF24]">Spent: <b>${salesSummary.playerSpent.toFixed(1)}B</b></span>
              <span className="text-[#91A0B8]">{salesSummary.count} records</span>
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
                <th className="py-2 px-3 font-medium text-right">Total ($B)</th>
              </tr>
            </thead>
            <tbody>
              {filteredSales.map((s) => {
                const seller = state.countries[s.sellerId];
                const buyer = s.buyerId === 'MARKET' ? null : state.countries[s.buyerId];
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
                    <td className="py-2 px-3 text-right font-mono-num font-semibold text-[#34D399]">${s.totalValueB.toFixed(2)}B</td>
                  </tr>
                );
              })}
              {filteredSales.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-[#91A0B8]">No matching sales records yet.</td>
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
