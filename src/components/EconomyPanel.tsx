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
import { Factory, Minus, Plus, Search, TrendingDown, TrendingUp } from 'lucide-react';
import { CommodityId, Country, GameState } from '../game/types';
import { COMMODITIES, COMMODITY_MAP } from '../game/worldData';

interface EconomyPanelProps {
  state: GameState;
  onBuildFactory: (commodity: CommodityId) => void;
  onDownsizeFactory: (commodity: CommodityId) => void;
  onUpdatePolicy: (
    patch: Partial<Pick<Country['economy'], 'taxRate' | 'tariffRate' | 'welfarePct' | 'rdPct'>> & { defenseBudgetPct?: number }
  ) => void;
}

export const EconomyPanel: React.FC<EconomyPanelProps> = ({
  state,
  onBuildFactory,
  onDownsizeFactory,
  onUpdatePolicy,
}) => {
  const player = state.countries[state.playerCountryId];
  const [selectedCom, setSelectedCom] = useState<CommodityId>('semiconductors');
  const [routeFilter, setRouteFilter] = useState<'MINE' | 'ALL'>('MINE');
  const [routeSearch, setRouteSearch] = useState('');

  const chartData = useMemo(() => {
    const hist = state.market.priceHistory[selectedCom] || [];
    return hist.map((price, idx) => ({
      period: `Q${idx + 1}`,
      price,
    }));
  }, [state.market.priceHistory, selectedCom]);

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

  return (
    <div className="h-full overflow-y-auto p-5 space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#23324A] pb-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#F8FAFC]">
            {isHi ? 'उद्योग, फैक्ट्री और ग्लोबल मार्केट' : 'Industry, Factories & Supply-Demand Market'}
          </h2>
          <p className="text-xs text-[#91A0B8] mt-1">
            {isHi
              ? 'ज्यादा उत्पादन (Surplus) से दुनिया में कीमतें गिर जाती हैं। डिमांड और टैरिफ संतुलित रखें।'
              : 'Overproducing a commodity pushes global supply past demand and crashes prices. Diversify factories or negotiate tariffs.'}
          </p>
        </div>
        <div className="flex items-center gap-6 font-mono-num text-xs">
          <div>
            <div className="text-[#91A0B8]">Treasury</div>
            <div className="text-base font-semibold text-[#34D399]">${player.economy.treasury.toFixed(1)}B</div>
          </div>
          <div>
            <div className="text-[#91A0B8]">GDP Growth</div>
            <div className="text-base font-semibold text-[#F8FAFC]">
              {player.economy.gdpGrowth >= 0 ? '+' : ''}
              {player.economy.gdpGrowth}%
            </div>
          </div>
          <div>
            <div className="text-[#91A0B8]">Inflation</div>
            <div className="text-base font-semibold text-[#FBBF24]">{player.economy.inflation.toFixed(1)}%</div>
          </div>
        </div>
      </div>

      {/* Main Split: Factories Grid + Live Market Chart & Fiscal Sliders */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* 8 Commodities & Factories */}
        <div className="xl:col-span-7 bg-[#121B2B] border border-[#23324A] rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-[#23324A] flex items-center justify-between">
            <span className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
              <Factory className="w-4 h-4 text-[#D99B26]" />
              National Factories &amp; Live Global Prices
            </span>
            <span className="text-[11px] text-[#91A0B8]">Click row to inspect price trend</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[#91A0B8] border-b border-[#1E2C42] bg-[#0F1726]">
                  <th className="py-2.5 px-4 font-medium">Commodity</th>
                  <th className="py-2.5 px-3 font-medium text-right">Price ($M)</th>
                  <th className="py-2.5 px-3 font-medium text-right">Global S / D</th>
                  <th className="py-2.5 px-3 font-medium text-right">Your Output</th>
                  <th className="py-2.5 px-3 font-medium text-right">Balance</th>
                  <th className="py-2.5 px-4 font-medium text-right">Factory Control</th>
                </tr>
              </thead>
              <tbody>
                {COMMODITIES.map((com) => {
                  const price = state.market.prices[com.id];
                  const prev = state.market.prevPrices[com.id] || price;
                  const deltaPct = ((price - prev) / Math.max(0.1, prev)) * 100;
                  const sup = state.market.globalSupply[com.id];
                  const dem = state.market.globalDemand[com.id];
                  const surplus = sup - dem;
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
                        <div className="text-[11px] text-[#91A0B8] font-normal">Build +4 cost: ${com.factoryCost}B</div>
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
                        <div className={surplus > 15 ? 'text-[#F87171]' : surplus < -10 ? 'text-[#34D399]' : 'text-[#91A0B8]'}>
                          {surplus > 15 ? 'Oversupply' : surplus < -10 ? 'Shortage' : 'Balanced'}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num text-[#E8EDF4]">{myOut} units</td>
                      <td className={`py-3 px-3 text-right font-mono-num ${myNet >= 0 ? 'text-[#34D399]' : 'text-[#FBBF24]'}`}>
                        {myNet >= 0 ? `+${myNet} exp` : `${myNet} imp`}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => onDownsizeFactory(com.id)}
                            className="p-1.5 rounded bg-[#182438] hover:bg-[#243652] border border-[#2A3C58] text-[#CBD5E1] cursor-pointer"
                            title="Scale down -4 units"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onBuildFactory(com.id)}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#E07A2B] hover:bg-[#EB883B] text-[#0B1220] font-semibold cursor-pointer whitespace-nowrap"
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
                <div className="text-sm font-semibold text-[#F8FAFC]">{activeDef.name} Price Trend</div>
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
            <div className="text-sm font-semibold text-[#F8FAFC]">Fiscal &amp; Trade Policy Levers</div>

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
                <span className="text-[#CBD5E1]">Welfare &amp; Happiness Budget (% GDP)</span>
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
                <span className="text-[#CBD5E1]">R&amp;D &amp; Soft Power Budget (% GDP)</span>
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

      {/* Who Produces What & Where It Sells */}
      <div className="bg-[#121B2B] border border-[#23324A] rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-[#23324A] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold text-[#F8FAFC]">Global Export &amp; Buyer Ledger</span>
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
          <div className="relative w-60">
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
                <th className="py-2 px-4 font-medium text-right">Quarterly Value</th>
              </tr>
            </thead>
            <tbody>
              {filteredRoutes.map((r) => {
                const s = state.countries[r.sellerId];
                const b = state.countries[r.buyerId];
                return (
                  <tr key={r.id} className="border-b border-[#1B283C] hover:bg-[#172336]">
                    <td className="py-2 px-4 text-[#F8FAFC]">{s?.flag} {s?.name}</td>
                    <td className="py-2 px-3 text-[#CBD5E1]">{COMMODITY_MAP[r.commodity].name}</td>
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
