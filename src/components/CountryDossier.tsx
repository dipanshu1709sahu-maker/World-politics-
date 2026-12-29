import React from 'react';
import {
  Ban,
  Check,
  Crown,
  Gift,
  Handshake,
  MessageSquare,
  Plane,
  Shield,
  Swords,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { GameState } from '../game/types';
import { COMMODITY_MAP, computeMilitaryPower, DEFENSE_TECHS } from '../game/worldData';
import { getRelation } from '../game/simulation';
import { InfoButton } from './InfoButton';

interface CountryDossierProps {
  state: GameState;
  countryId: string;
  onStartVisit: (partnerId: string) => void;
  onQuickDiplomacy: (
    partnerId: string,
    action: 'TRADE_PACT' | 'NON_AGGRESSION' | 'DEFENSE_PACT' | 'SANCTIONS' | 'LIFT_SANCTIONS' | 'AID' | 'TARIFF_DOWN' | 'TARIFF_UP'
  ) => void;
  onDeclareWar: (targetId: string) => void;
  onOpenDefenseTab: () => void;
  onReleaseColony?: (colonyId: string) => void;
}

export const CountryDossier: React.FC<CountryDossierProps> = ({
  state,
  countryId,
  onStartVisit,
  onQuickDiplomacy,
  onDeclareWar,
  onOpenDefenseTab,
  onReleaseColony,
}) => {
  const c = state.countries[countryId] || state.countries[state.playerCountryId];
  const isPlayer = c.id === state.playerCountryId;
  const rel = getRelation(state.relations, state.playerCountryId, c.id);
  const overlord = c.colonyOf ? state.countries[c.colonyOf] : null;
  const atWar = state.wars.some(
    (w) =>
      (w.attackerId === state.playerCountryId && w.defenderId === c.id) ||
      (w.defenderId === state.playerCountryId && w.attackerId === c.id)
  );
  const milPower = computeMilitaryPower(c.military);

  const exports = state.tradeRoutes.filter((r) => r.sellerId === c.id).slice(0, 4);
  const imports = state.tradeRoutes.filter((r) => r.buyerId === c.id).slice(0, 4);
  const isHi = state.language === 'hi';

  return (
    <div className="h-full flex flex-col bg-[#121B2B] border border-[#23324A] rounded-lg overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-[#23324A]">
        <div className="text-[11px] text-[#91A0B8] flex items-center justify-between gap-2">
          <span className="truncate">
            {c.region} · {c.blocs.join(', ')}
            {c.isP5 ? ' · UNSC P5' : ''}
          </span>
          <span className="font-mono-num text-[#CBD5E1]">{c.id}</span>
        </div>
        <h3 className="font-display text-xl font-semibold text-[#F8FAFC] mt-1 flex items-center gap-2">
          <span>{c.flag}</span>
          <span className="truncate">{isHi ? c.nameHi : c.name}</span>
        </h3>
        <div className="text-xs text-[#CBD5E1] mt-0.5">
          {c.leaderTitle} {c.leaderName} · {c.capital}
        </div>
        {overlord && (
          <div className="mt-2 px-2.5 py-1.5 rounded bg-[#2B2212] border border-[#D99B26]/60 flex items-center justify-between gap-2 text-[11px]">
            <span className="text-[#FBBF24] flex items-center gap-1.5 font-medium">
              <Crown className="w-3.5 h-3.5" />
              Colony of {overlord.flag} {overlord.name}
            </span>
            {overlord.id === state.playerCountryId && onReleaseColony && (
              <button
                type="button"
                onClick={() => onReleaseColony(c.id)}
                className="text-[#CBD5E1] hover:text-white underline cursor-pointer"
              >
                Release
              </button>
            )}
          </div>
        )}
        {!isPlayer && (
          <div className="mt-2.5 flex items-center justify-between gap-2 text-xs pt-2 border-t border-[#1D2A40]">
            <span className="text-[#91A0B8] truncate">
              {atWar ? 'State of War' : rel.treaties.length ? rel.treaties.join(' · ').replace(/_/g, ' ') : 'Standard Ties'}
            </span>
            <span
              className={`font-mono-num font-semibold flex items-center gap-1 shrink-0 ${
                atWar
                  ? 'text-[#F87171]'
                  : rel.score >= 30
                    ? 'text-[#34D399]'
                    : rel.score < -10
                      ? 'text-[#F87171]'
                      : 'text-[#FBBF24]'
              }`}
            >
              <span>Bond {rel.score > 0 ? `+${rel.score}` : rel.score} · {rel.tariff}%</span>
              <InfoButton topic="bond" language={state.language} />
            </span>
          </div>
        )}
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        {/* Core Metrics */}
        <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
          <div>
            <div className="text-[#91A0B8]">GDP &amp; Growth</div>
            <div className="font-mono-num text-sm text-[#F8FAFC] font-medium">
              ${c.economy.gdp.toLocaleString()}B{' '}
              <span className={c.economy.gdpGrowth >= 0 ? 'text-[#34D399] text-xs' : 'text-[#F87171] text-xs'}>
                {c.economy.gdpGrowth >= 0 ? '+' : ''}
                {c.economy.gdpGrowth}%
              </span>
            </div>
          </div>
          <div>
            <div className="text-[#91A0B8]">Treasury</div>
            <div className="font-mono-num text-sm text-[#F8FAFC] font-medium">${c.economy.treasury.toFixed(1)}B</div>
          </div>
          <div>
            <div className="text-[#91A0B8] flex items-center gap-1">
              <span>Happiness</span>
              <InfoButton topic="happiness" language={state.language} />
            </div>
            <div className="font-mono-num text-sm text-[#34D399] font-medium">{c.economy.happiness.toFixed(1)} / 100</div>
          </div>
          <div>
            <div className="text-[#91A0B8] flex items-center gap-1">
              <span>Soft Power</span>
              <InfoButton topic="softPower" language={state.language} />
            </div>
            <div className="font-mono-num text-sm text-[#60A5FA] font-medium">{c.economy.softPower.toFixed(1)} / 100</div>
          </div>
          <div>
            <div className="text-[#91A0B8]">Inflation</div>
            <div className="font-mono-num text-sm text-[#E8EDF4]">{c.economy.inflation.toFixed(1)}%</div>
          </div>
          <div>
            <div className="text-[#91A0B8]">Defense Tech</div>
            <div className="font-mono-num text-sm text-[#E8EDF4]">{c.unlockedTechs.length} / {DEFENSE_TECHS.length}</div>
          </div>
        </div>

        {/* Military Inventory */}
        <div className="pt-3 border-t border-[#23324A]">
          <div className="flex items-center justify-between mb-2">
            <span className="font-medium text-[#E8EDF4] flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-[#D99B26]" />
              Armed Forces &amp; Arsenal
            </span>
            <span className="font-mono-num text-[#FBBF24]">Power {milPower}</span>
          </div>
          <div className="grid grid-cols-3 gap-x-2 gap-y-2 font-mono-num text-[11px]">
            <div className="flex justify-between gap-1 text-[#CBD5E1]">
              <span className="text-[#91A0B8]">Troops</span>
              <span>{c.military.troops}k</span>
            </div>
            <div className="flex justify-between gap-1 text-[#CBD5E1]">
              <span className="text-[#91A0B8]">Tanks</span>
              <span>{c.military.tanks}</span>
            </div>
            <div className="flex justify-between gap-1 text-[#CBD5E1]">
              <span className="text-[#91A0B8]">Jets</span>
              <span>{c.military.jets}</span>
            </div>
            <div className="flex justify-between gap-1 text-[#CBD5E1]">
              <span className="text-[#91A0B8]">Navy</span>
              <span>{c.military.navy}</span>
            </div>
            <div className="flex justify-between gap-1 text-[#CBD5E1]">
              <span className="text-[#91A0B8]">Missiles</span>
              <span>{c.military.missiles}</span>
            </div>
            <div className="flex justify-between gap-1 text-[#CBD5E1]">
              <span className="text-[#91A0B8]">Drones</span>
              <span>{c.military.drones}</span>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-[#91A0B8]">
            <span>Nukes: <b className="text-[#FBBF24] font-mono-num">{c.military.nukes}</b></span>
            <span>Readiness: <b className="text-[#E8EDF4] font-mono-num">{c.military.readiness}%</b></span>
          </div>
        </div>

        {/* Key Exports & Buyers */}
        <div className="pt-3 border-t border-[#23324A]">
          <div className="font-medium text-[#E8EDF4] mb-1.5">What They Produce &amp; Export</div>
          {exports.length === 0 ? (
            <div className="text-[#91A0B8] italic">Minimal major surplus exports this quarter.</div>
          ) : (
            <div className="space-y-1">
              {exports.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[#CBD5E1] truncate">
                    {COMMODITY_MAP[r.commodity].name} → {state.countries[r.buyerId]?.name}
                  </span>
                  <span className="font-mono-num text-[#34D399] shrink-0">${r.valueB}B</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Key Imports */}
        <div className="pt-3 border-t border-[#23324A]">
          <div className="font-medium text-[#E8EDF4] mb-1.5">Key Imports Bought From</div>
          {imports.length === 0 ? (
            <div className="text-[#91A0B8] italic">Mostly domestically supplied.</div>
          ) : (
            <div className="space-y-1">
              {imports.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[#CBD5E1] truncate">
                    {COMMODITY_MAP[r.commodity].name} ← {state.countries[r.sellerId]?.name}
                  </span>
                  <span className="font-mono-num text-[#FBBF24] shrink-0">${r.valueB}B</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Bilateral Actions */}
        {!isPlayer && (
          <div className="pt-3 border-t border-[#23324A] space-y-2">
            <button
              onClick={() => onStartVisit(c.id)}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-3 bg-[#E07A2B] hover:bg-[#EB883B] text-[#0B1220] font-semibold rounded-md transition-colors cursor-pointer"
            >
              <Plane className="w-4 h-4" />
              <span>State Visit &amp; Live Talk</span>
            </button>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => onQuickDiplomacy(c.id, 'TRADE_PACT')}
                disabled={rel.treaties.includes('TRADE_PACT')}
                className="flex items-center justify-center gap-1.5 py-2 px-2 bg-[#182438] hover:bg-[#22334E] disabled:opacity-45 border border-[#2A3C58] text-[#E8EDF4] rounded-md cursor-pointer disabled:cursor-not-allowed"
              >
                <Handshake className="w-3.5 h-3.5" />
                <span>{rel.treaties.includes('TRADE_PACT') ? 'Trade Active' : 'Trade Pact'}</span>
              </button>
              <button
                onClick={() => onQuickDiplomacy(c.id, 'NON_AGGRESSION')}
                disabled={rel.treaties.includes('NON_AGGRESSION')}
                className="flex items-center justify-center gap-1.5 py-2 px-2 bg-[#182438] hover:bg-[#22334E] disabled:opacity-45 border border-[#2A3C58] text-[#E8EDF4] rounded-md cursor-pointer disabled:cursor-not-allowed"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{rel.treaties.includes('NON_AGGRESSION') ? 'No-War Pact' : 'Peace Pact'}</span>
              </button>
              <button
                onClick={() => onQuickDiplomacy(c.id, 'TARIFF_DOWN')}
                className="flex items-center justify-center gap-1.5 py-2 px-2 bg-[#182438] hover:bg-[#22334E] border border-[#2A3C58] text-[#34D399] rounded-md cursor-pointer"
              >
                <TrendingDown className="w-3.5 h-3.5" />
                <span>Cut Tariff -5%</span>
              </button>
              <button
                onClick={() => onQuickDiplomacy(c.id, 'TARIFF_UP')}
                className="flex items-center justify-center gap-1.5 py-2 px-2 bg-[#182438] hover:bg-[#22334E] border border-[#2A3C58] text-[#FBBF24] rounded-md cursor-pointer"
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Raise Tariff +6%</span>
              </button>
              <button
                onClick={() => onQuickDiplomacy(c.id, 'AID')}
                className="flex items-center justify-center gap-1.5 py-2 px-2 bg-[#182438] hover:bg-[#22334E] border border-[#2A3C58] text-[#60A5FA] rounded-md cursor-pointer"
              >
                <Gift className="w-3.5 h-3.5" />
                <span>Send Aid ($12B)</span>
              </button>
              <button
                onClick={() => onQuickDiplomacy(c.id, 'DEFENSE_PACT')}
                disabled={rel.treaties.includes('DEFENSE_PACT')}
                className="flex items-center justify-center gap-1.5 py-2 px-2 bg-[#182438] hover:bg-[#22334E] disabled:opacity-45 border border-[#2A3C58] text-[#E8EDF4] rounded-md cursor-pointer disabled:cursor-not-allowed"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>{rel.treaties.includes('DEFENSE_PACT') ? 'Allied' : 'Defense Pact'}</span>
              </button>
              <button
                onClick={() => onQuickDiplomacy(c.id, rel.treaties.includes('SANCTIONS') ? 'LIFT_SANCTIONS' : 'SANCTIONS')}
                className="flex items-center justify-center gap-1.5 py-2 px-2 bg-[#182438] hover:bg-[#22334E] border border-[#2A3C58] text-[#E8EDF4] rounded-md cursor-pointer"
              >
                <Ban className="w-3.5 h-3.5" />
                <span>{rel.treaties.includes('SANCTIONS') ? 'Lift Sanctions' : 'Sanction'}</span>
              </button>
              {!atWar ? (
                <button
                  onClick={() => onDeclareWar(c.id)}
                  className="flex items-center justify-center gap-1.5 py-2 px-2 bg-[#7F1D1D] hover:bg-[#991B1B] border border-[#DC2626]/50 text-[#FEE2E2] rounded-md cursor-pointer"
                >
                  <Swords className="w-3.5 h-3.5" />
                  <span>Declare War</span>
                </button>
              ) : (
                <button
                  onClick={onOpenDefenseTab}
                  className="flex items-center justify-center gap-1.5 py-2 px-2 bg-[#DC2626] text-white rounded-md cursor-pointer"
                >
                  <Swords className="w-3.5 h-3.5" />
                  <span>Manage War</span>
                </button>
              )}
            </div>
          </div>
        )}

        {isPlayer && (
          <div className="pt-3 border-t border-[#23324A] flex gap-2">
            <button
              onClick={onOpenDefenseTab}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 bg-[#182438] hover:bg-[#22334E] border border-[#2A3C58] text-[#E8EDF4] rounded-md cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Arsenal &amp; Arms</span>
            </button>
            <button
              onClick={() => onStartVisit('USA')}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 bg-[#E07A2B] hover:bg-[#EB883B] text-[#0B1220] font-semibold rounded-md cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Global Summit</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
