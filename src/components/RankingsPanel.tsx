import React, { useMemo, useState } from 'react';
import { Newspaper, Trophy } from 'lucide-react';
import { GameState } from '../game/types';
import { computeMilitaryPower } from '../game/worldData';
import { InfoButton } from './InfoButton';

interface RankingsPanelProps {
  state: GameState;
  onSelectCountry: (id: string) => void;
}

export const RankingsPanel: React.FC<RankingsPanelProps> = ({ state, onSelectCountry }) => {
  const [sortBy, setSortBy] = useState<'gdp' | 'happiness' | 'softPower' | 'military' | 'growth'>('gdp');

  const rows = useMemo(() => {
    return Object.values(state.countries)
      .map((c) => ({ ...c, mil: computeMilitaryPower(c.military) }))
      .sort((a, b) => {
        if (sortBy === 'gdp') return b.economy.gdp - a.economy.gdp;
        if (sortBy === 'happiness') return b.economy.happiness - a.economy.happiness;
        if (sortBy === 'softPower') return b.economy.softPower - a.economy.softPower;
        if (sortBy === 'growth') return b.economy.gdpGrowth - a.economy.gdpGrowth;
        return b.mil - a.mil;
      });
  }, [state.countries, sortBy]);

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-5 grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      <div className="xl:col-span-8 bg-[#121B2B] border border-[#23324A] rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-[#23324A] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
            <Trophy className="w-4 h-4 text-[#D99B26]" />
            <span>Global Power Index ({rows.length} Nations)</span>
            <InfoButton topic="gdp" language={state.language} />
          </div>
          <div className="flex items-center gap-1 p-0.5 bg-[#0B1220] border border-[#23324A] rounded-md text-[11px]">
            {([
              ['gdp', 'GDP'],
              ['growth', 'Growth'],
              ['happiness', 'Happiness'],
              ['softPower', 'Soft Power'],
              ['military', 'Military'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setSortBy(key)}
                className={`px-2.5 py-1 rounded cursor-pointer ${sortBy === key ? 'bg-[#23324A] text-[#F8FAFC]' : 'text-[#91A0B8]'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-[#91A0B8] border-b border-[#1E2C42] bg-[#0F1726]">
                <th className="py-2.5 px-4 font-medium">#</th>
                <th className="py-2.5 px-3 font-medium">Nation &amp; Leader</th>
                <th className="py-2.5 px-3 font-medium text-right">GDP ($B)</th>
                <th className="py-2.5 px-3 font-medium text-right">Growth</th>
                <th className="py-2.5 px-3 font-medium text-right">Happiness</th>
                <th className="py-2.5 px-3 font-medium text-right">Soft Power</th>
                <th className="py-2.5 px-4 font-medium text-right">Military</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c, idx) => (
                <tr
                  key={c.id}
                  onClick={() => onSelectCountry(c.id)}
                  className={`border-b border-[#1B283C] cursor-pointer ${
                    c.id === state.playerCountryId ? 'bg-[#1D2A3F]' : 'hover:bg-[#172336]'
                  }`}
                >
                  <td className="py-2.5 px-4 font-mono-num text-[#91A0B8]">{idx + 1}</td>
                  <td className="py-2.5 px-3">
                    <div className="font-medium text-[#F8FAFC]">
                      {c.flag} {c.name}
                      {c.colonyOf && (
                        <span className="ml-1.5 text-[10px] text-[#FBBF24]">Colony of {c.colonyOf}</span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#91A0B8]">{c.leaderName}</div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num text-[#E8EDF4]">${c.economy.gdp.toLocaleString()}</td>
                  <td className={`py-2.5 px-3 text-right font-mono-num ${c.economy.gdpGrowth >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'}`}>
                    {c.economy.gdpGrowth >= 0 ? '+' : ''}{c.economy.gdpGrowth}%
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num text-[#E8EDF4]">{c.economy.happiness.toFixed(1)}</td>
                  <td className="py-2.5 px-3 text-right font-mono-num text-[#60A5FA]">{c.economy.softPower.toFixed(1)}</td>
                  <td className="py-2.5 px-4 text-right font-mono-num text-[#FBBF24]">{c.mil}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live World Wire */}
      <div className="xl:col-span-4 bg-[#121B2B] border border-[#23324A] rounded-lg p-4">
        <h3 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2 mb-3">
          <Newspaper className="w-4 h-4 text-[#D99B26]" />
          Global Diplomatic Wire
        </h3>
        <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
          {state.news.map((item) => (
            <div key={item.id} className="pb-3 border-b border-[#1B283C] last:border-0 text-xs">
              <div className="text-[11px] text-[#91A0B8] font-mono-num">
                {item.year} Q{item.quarter} · {item.category}
              </div>
              <div className="font-medium text-[#F8FAFC] mt-0.5">{item.headline}</div>
              <div className="text-[#91A0B8] mt-0.5 leading-relaxed">{item.detail}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
