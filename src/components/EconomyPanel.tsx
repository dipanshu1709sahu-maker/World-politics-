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
  ArrowLeftRight,
  Check,
  Factory,
  Minus,
  Plus,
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

  const isHi = state.language === 'hi';
  const activeDef = COMMODITY_MAP[selectedCom];
  const activeSup = state.market.globalSupply[selectedCom];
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
            <span>{isHi ? 'उद्योग, फैक्ट्री और ग्लोबल मार्केट' : 'Industry, Factories & Trade Market'}</span>
            <InfoButton topic="supplyDemand" language={state.language} />
          </h2>
          <p className="text-xs text-[#91A0B8] mt-1">
            {isHi
              ? 'ज्यादा उत्पादन (Oversupply) से कीमत गिरती है। ट्रेड अपने-आप नहीं होता — नीचे Trade Requests मैनेज करें।'
              : 'Overproducing a commodity drops global prices sharply. Trade is manual — accept requests or send your own offers below.'}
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

      {/* MANUAL TRADE REQUESTS DESK */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Incoming Requests */}
        <div className="xl:col-span-7 bg-[#121B2B] border border-[#23324A] rounded-lg p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
              <ArrowLeftRight className="w-4 h-4 text-[#E07A2B]" />
              <span>
                {isHi ? `आए हुए व्यापार अनुरोध (${pendingRequests.length})` : `Incoming Trade Requests (${pendingRequests.length})`}
              </span>
              <InfoButton topic="tradeRequests" language={state.language} />
            </h3>
            <span className="text-[11px] text-[#91A0B8]">
              {isHi ? 'सिर्फ मनचाही डील स्वीकार करें' : 'Accept or decline manually'}
            </span>
          </div>

          {pendingRequests.length === 0 ? (
            <div className="text-xs text-[#91A0B8] py-4 px-3 bg-[#0E1625] border border-[#1E2C42] rounded-md">
              {isHi
                ? 'अभी कोई नया ट्रेड अनुरोध नहीं है। "Next Quarter" दबाएं या दाईं ओर से खुद ऑफर भेजें।'
                : 'No pending incoming requests right now. Advance a quarter or send your own manual offer on the right.'}
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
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
                          {isSellToThem
                            ? isHi ? 'खरीदना चाहता है' : 'wants to BUY from you'
                            : isHi ? 'बेचना चाहता है' : 'offers to SELL to you'}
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
                          {isHi ? 'आपका अतिरिक्त स्टॉक (Surplus):' : 'Your surplus stock:'}{' '}
                          <b className={mySurplus >= 1 ? 'text-[#34D399]' : 'text-[#F87171]'}>{mySurplus}</b>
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
                        <span>{isHi ? 'स्वीकारें' : 'Accept'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRejectTrade(req.id)}
                        className="inline-flex items-center gap-1 px-3 py-2 bg-[#1E2C42] hover:bg-[#2A3C58] text-[#CBD5E1] text-xs font-medium rounded cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>{isHi ? 'मना करें' : 'Reject'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Send Manual Offer */}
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
                {isHi ? 'बेचें' : 'Sell'}
              </button>
              <button
                type="button"
                onClick={() => setOfferMode('BUY')}
                className={`px-2.5 py-1 rounded cursor-pointer ${offerMode === 'BUY' ? 'bg-[#2563EB] text-white font-semibold' : 'text-[#91A0B8]'}`}
              >
                {isHi ? 'खरीदें' : 'Buy'}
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
                <option key={o.id} value={o.id}>
                  {o.flag} {o.name}
                </option>
              ))}
            </select>
            <select
              value={offerCom}
              onChange={(e) => setOfferCom(e.target.value as CommodityId)}
              className="px-2.5 py-2 bg-[#0B1220] border border-[#23324A] rounded text-[#E8EDF4]"
            >
              {COMMODITIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {isHi ? c.nameHi : c.name}
                </option>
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
              <span className="text-[#91A0B8] block">{isHi ? 'आपका स्टॉक:' : 'Your Surplus:'}</span>
              <span className={myOfferSurplus >= 2 ? 'text-[#34D399]' : 'text-[#F87171]'}>{myOfferSurplus} units</span>
            </div>
            <div>
              <span className="text-[#91A0B8] block">{offerPartner?.id} {isHi ? 'स्टॉक:' : 'Surplus:'}</span>
              <span className={partnerOfferSurplus >= 1 ? 'text-[#34D399]' : 'text-[#FBBF24]'}>
                {partnerOfferSurplus > 0 ? `+${partnerOfferSurplus}` : partnerOfferSurplus} units
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSendManualTrade(offerPartnerId, offerCom, offerMode, offerQty)}
            className={`w-full py-2.5 text-xs font-semibold rounded cursor-pointer ${
              offerMode === 'SELL'
                ? 'bg-[#E07A2B] hover:bg-[#EB883B] text-[#0B1220]'
                : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
            }`}
          >
            {offerMode === 'SELL'
              ? `Offer Export (+$${estOfferValueB}B est.)`
              : `Offer Import (-$${estOfferValueB}B est.)`}
          </button>
        </div>
      </div>

      {/* Main Split: Factories Grid + Live Market Chart & Fiscal Sliders */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* 8 Commodities & Factories */}
        <div className="xl:col-span-7 bg-[#121B2B] border border-[#23324A] rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-[#23324A] flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
              <Factory className="w-4 h-4 text-[#D99B26]" />
              <span>{isHi ? 'फैक्ट्री और लाइव ग्लोबल रेट' : 'National Factories & Live Global Prices'}</span>
              <InfoButton topic="factories" language={state.language} />
            </span>
            <span className="text-[11px] text-[#91A0B8] hidden sm:inline">Click row for trend</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[#91A0B8] border-b border-[#1E2C42] bg-[#0F1726]">
                  <th className="py-2.5 px-4 font-medium">Commodity</th>
                  <th className="py-2.5 px-3 font-medium text-right">Price ($M)</th>
                  <th className="py-2.5 px-3 font-medium text-right">Global S / D</th>
                  <th className="py-2.5 px-3 font-medium text-right">Your Output</th>
                  <th className="py-2.5 px-3 font-medium text-right">Surplus</th>
                  <th className="py-2.5 px-4 font-medium text-right">Factory</th>
                </tr>
              </thead>
              <tbody>
                {COMMODITIES.map((com) => {
                  const price = state.market.prices[com.id];
                  const prev = state.market.prevPrices[com.id] || price;
                  const deltaPct = ((price - prev) / Math.max(0.1, prev)) * 100;
                  const sup = state.market.globalSupply[com.id];
                  const dem = state.market.globalDemand[com.id];
                  const ratio = sup / Math.max(1, dem);
                  const myOut = player.economy.factories[com.id] || 0;
                  const myDem = player.economy.demand[com.id] || 0;
                  const myNet = Math.round(myOut - myDem);
                  const active = selectedCom === com.id;
                  return (
                    <tr
                      key={com.id}
                      onClick={() => setSelectedCom(com.id)}
                      className={`border-b border-[#1B283C] cursor-pointer transition-colors ${
                        active ? 'bg-[#1B2A42]' : 'hover:bg-[#172336]'
                      }`}
                    >
                      <td className="py-3 px-4 font-medium text-[#F8FAFC]">
                        <div>{isHi ? com.nameHi : com.name}</div>
                        <div className="text-[11px] text-[#91A0B8] font-normal">Build +4: ${com.factoryCost}B</div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num">
                        <div className="text-[#F8FAFC] font-medium">${price.toFixed(1)}</div>
                        <div className={`text-[11px] inline-flex items-center gap-0.5 ${deltaPct >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'}`}>
                          {deltaPct >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                          {deltaPct >= 0 ? '+' : ''}
                          {deltaPct.toFixed(1)}%
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num text-[11px]">
                        <div className="text-[#CBD5E1]">{sup} / {dem}</div>
                        <div className={ratio > 1.08 ? 'text-[#F87171] font-medium' : ratio < 0.94 ? 'text-[#34D399] font-medium' : 'text-[#91A0B8]'}>
                          {ratio > 1.08 ? 'Oversupply · Rate ↓' : ratio < 0.94 ? 'Shortage · Rate ↑' : 'Balanced'}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num text-[#E8EDF4]">{myOut} u</td>
                      <td className={`py-3 px-3 text-right font-mono-num ${myNet >= 0 ? 'text-[#34D399]' : 'text-[#FBBF24]'}`}>
                        {myNet >= 0 ? `+${myNet}` : myNet}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => onDownsizeFactory(com.id)}
                            className="p-2 rounded bg-[#182438] hover:bg-[#243652] border border-[#2A3C58] text-[#CBD5E1] cursor-pointer"
                            title="Scale down -4 units"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onBuildFactory(com.id)}
                            className="flex items-center gap-1 px-2.5 py-2 rounded bg-[#E07A2B] hover:bg-[#EB883B] text-[#0B1220] font-semibold cursor-pointer whitespace-nowrap"
                            title={`Build +4 ${com.name} capacity for $${com.factoryCost}B`}
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Build</span>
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

        {/* Right: Price Chart + Policy Sliders */}
        <div className="xl:col-span-5 space-y-5">
          <div className="bg-[#121B2B] border border-[#23324A] rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className="text-sm font-semibold text-[#F8FAFC]">{isHi ? activeDef.nameHi : activeDef.name} Price Trend</div>
                <div className="text-[11px] text-[#91A0B8]">
                  Supply {activeSup} vs Demand {activeDem} · Base ${activeDef.basePrice}M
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

          <div className="bg-[#121B2B] border border-[#23324A] rounded-lg p-4 space-y-3.5">
            <div className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
              <span>{isHi ? 'टैक्स, टैरिफ और बजट नीति' : 'Fiscal & Trade Policy Levers'}</span>
              <InfoButton topic="taxTariff" language={state.language} />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#CBD5E1]">Corporate &amp; Income Tax Rate</span>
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
                <span className="text-[#CBD5E1]">Default Import Tariff</span>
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
                <span className="text-[#CBD5E1] flex items-center gap-1.5">
                  <span>Welfare &amp; Happiness (% GDP)</span>
                  <InfoButton topic="welfare" language={state.language} />
                </span>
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
                <span className="text-[#CBD5E1] flex items-center gap-1.5">
                  <span>R&amp;D &amp; Research Points (% GDP)</span>
                  <InfoButton topic="rdBudget" language={state.language} />
                </span>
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

      {/* Signed Contracts & Global Trade Routes */}
      <div className="bg-[#121B2B] border border-[#23324A] rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-[#23324A] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-sm font-semibold text-[#F8FAFC]">Active Trade Contracts &amp; Global Routes</span>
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
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#0B1220] border border-[#23324A] rounded-md text-[#E8EDF4] placeholder-[#6B7C96] focus:outline-none focus:border-[#E07A2B]"
            />
          </div>
        </div>
        <div className="overflow-x-auto max-h-[300px]">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-[#0F1726]">
              <tr className="text-left text-[#91A0B8] border-b border-[#1E2C42]">
                <th className="py-2 px-4 font-medium">Seller (Producer)</th>
                <th className="py-2 px-3 font-medium">Product</th>
                <th className="py-2 px-3 font-medium">Buyer (Destination)</th>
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
                    <td className="py-2 px-3 text-right font-mono-num text-[#91A0B8]">{r.tariffPct}%{r.isPactBoosted ? ' · Pact' : ''}</td>
                    <td className="py-2 px-4 text-right font-mono-num text-[#34D399]">${r.valueB.toFixed(2)}B</td>
                  </tr>
                );
              })}
              {filteredRoutes.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-[#91A0B8]">No trade routes match this filter.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
