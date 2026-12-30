import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Crosshair,
  Crown,
  Flame,
  FlaskConical,
  Handshake,
  Lock,
  Shield,
  ShoppingCart,
  Swords,
} from 'lucide-react';
import { DefenseTechId, GameState, WeaponType } from '../game/types';
import { computeMilitaryPower, DEFENSE_TECHS, WEAPON_CATALOG, WEAPON_REQUIRED_TECH } from '../game/worldData';
import { InfoButton } from './InfoButton';

interface DefensePanelProps {
  state: GameState;
  onProduceWeapon: (wt: WeaponType) => void;
  onBuyWeapons: (sellerId: string, wt: WeaponType) => void;
  onSellWeapons: (buyerId: string, wt: WeaponType, covert: boolean) => void;
  onTriggerProxyWar: (instigatorId: string, targetId: string) => void;
  onWarTactic: (warId: string, tactic: 'AIR_STRIKE' | 'GROUND_OFFENSIVE' | 'NAVAL_BLOCKADE' | 'MISSILE_BARRAGE') => void;
  onPeaceTreaty: (warId: string) => void;
  onDeclareWar: (targetId: string) => void;
  onResearchTech: (techId: DefenseTechId) => void;
  onReleaseColony: (colonyId: string) => void;
}

const WEAPON_KEYS: WeaponType[] = ['troops', 'tanks', 'jets', 'navy', 'missiles', 'drones'];

export const DefensePanel: React.FC<DefensePanelProps> = ({
  state,
  onProduceWeapon,
  onBuyWeapons,
  onSellWeapons,
  onTriggerProxyWar,
  onWarTactic,
  onPeaceTreaty,
  onResearchTech,
  onReleaseColony,
}) => {
  const player = state.countries[state.playerCountryId];
  const isHi = state.language === 'hi';
  const others = useMemo(
    () => Object.values(state.countries).filter((c) => c.id !== player.id),
    [state.countries, player.id]
  );

  const colonies = useMemo(
    () => Object.values(state.countries).filter((c) => c.colonyOf === player.id),
    [state.countries, player.id]
  );

  const [buySeller, setBuySeller] = useState(player.id === 'USA' ? 'FRA' : 'USA');
  const [buyType, setBuyType] = useState<WeaponType>('jets');
  const [sellBuyer, setSellBuyer] = useState(others[0]?.id || 'ARE');
  const [sellType, setSellType] = useState<WeaponType>('drones');
  const [sellCovert, setSellCovert] = useState(false);

  const [proxyA, setProxyA] = useState('PAK');
  const [proxyB, setProxyB] = useState('IRN');
  const [sortBy, setSortBy] = useState<'power' | 'troops' | 'jets' | 'nukes'>('power');

  const rpPerQuarter = Math.max(4, Math.round(player.economy.rdPct * 6));

  const rankedCountries = useMemo(() => {
    return Object.values(state.countries)
      .map((c) => ({ ...c, power: computeMilitaryPower(c.military) }))
      .sort((a, b) => {
        if (sortBy === 'power') return b.power - a.power;
        return b.military[sortBy] - a.military[sortBy];
      });
  }, [state.countries, sortBy]);

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-5 space-y-5">
      <div className="relative rounded-lg border border-[#23324A] overflow-hidden">
        <img
          src="/src/assets/images/defense_command_deck_1798598379887.jpg"
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-32 pointer-events-none"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B1220]/96 via-[#0B1220]/82 to-[#0B1220]/90 pointer-events-none" />
        <div className="relative p-4 sm:p-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[11px] font-mono-num uppercase tracking-wider text-[#F87171]">
              Strategic Defense Command
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#F8FAFC] flex items-center gap-2 mt-0.5">
              <span>{isHi ? 'रक्षा, हथियार रिसर्च और युद्ध' : 'Defense, R&D Lab & Warfare'}</span>
              <InfoButton topic="military" language={state.language} />
            </h2>
            <p className="text-xs text-[#CBD5E1] mt-1">
              {isHi
                ? 'नए हथियार रिसर्च करें, युद्ध में असली नुकसान देखें, और जीते हुए देश को कॉलोनी बनाएं।'
                : 'Research advanced weapons, manage real war attrition, trade arms, and govern captured colonies.'}
            </p>
          </div>
          <div className="flex items-center gap-4 sm:gap-6 font-mono-num text-xs bg-[#0B1220]/70 border border-[#2A3C58]/70 px-3.5 py-2 rounded-md">
            <div>
              <div className="text-[#91A0B8]">Power Rating</div>
              <div className="text-base font-semibold text-[#FBBF24]">{computeMilitaryPower(player.military)}</div>
            </div>
            <div>
              <div className="text-[#91A0B8]">R&amp;D Points</div>
              <div className="text-base font-semibold text-[#60A5FA]">
                {player.researchPoints} <span className="text-[11px] font-normal text-[#91A0B8]">(+{rpPerQuarter}/Q)</span>
              </div>
            </div>
            <div>
              <div className="text-[#91A0B8]">Nukes</div>
              <div className="text-base font-semibold text-[#F8FAFC]">{player.military.nukes}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Active Wars with Real Attrition Readout */}
      <div className="bg-[#121B2B] border border-[#23324A] rounded-lg p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
            <Swords className="w-4 h-4 text-[#EF4444]" />
            <span>{isHi ? `चल रहे युद्ध (${state.wars.length})` : `Active Global Wars (${state.wars.length})`}</span>
            <InfoButton topic="warAttrition" language={state.language} />
          </h3>
        </div>
        {state.wars.length === 0 ? (
          <div className="text-xs text-[#91A0B8] py-3">The world is currently at peace.</div>
        ) : (
          <div className="space-y-3">
            {state.wars.map((w) => {
              const att = state.countries[w.attackerId];
              const def = state.countries[w.defenderId];
              const playerIn = w.attackerId === player.id || w.defenderId === player.id;
              const la = w.lastAttrition;
              return (
                <div key={w.id} className="p-3.5 bg-[#0E1625] border border-[#2A3950] rounded-md space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-medium text-[#F8FAFC]">
                      {att?.flag} {att?.name} vs {def?.flag} {def?.name}
                    </div>
                    <div className="font-mono-num text-xs text-[#FBBF24]">
                      War Score: {w.warScore > 0 ? `${att?.id} +${w.warScore}` : w.warScore < 0 ? `${def?.id} +${Math.abs(w.warScore)}` : 'Even'}
                      {playerIn && <span className="text-[11px] text-[#91A0B8] ml-2">(Win at ±75)</span>}
                    </div>
                  </div>
                  <div className="text-[11px] text-[#91A0B8]">
                    {w.reason} · Total Casualties: {w.attackerCasualties}k / {w.defenderCasualties}k
                    {(w.backersForAttacker.length > 0 || w.backersForDefender.length > 0) && (
                      <>
                        {' · '}Proxy Backers:{' '}
                        {[...w.backersForAttacker, ...w.backersForDefender].join(', ')}
                      </>
                    )}
                  </div>

                  {/* Last Quarter Attrition Breakdown */}
                  {la && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono-num">
                      <div className="p-2 rounded bg-[#1F1418] border border-[#5B222A] text-[#FECACA]">
                        <span className="font-sans font-semibold text-[#F87171]">{att?.id} Last Loss:</span>{' '}
                        -{la.attTroopsLost}k troops, -{la.attTanksLost} tanks, -{la.attJetsLost} jets, -{la.attNavyLost} ships, -${la.attGdpLostB}B GDP
                      </div>
                      <div className="p-2 rounded bg-[#1F1418] border border-[#5B222A] text-[#FECACA]">
                        <span className="font-sans font-semibold text-[#F87171]">{def?.id} Last Loss:</span>{' '}
                        -{la.defTroopsLost}k troops, -{la.defTanksLost} tanks, -{la.defJetsLost} jets, -{la.defNavyLost} ships, -${la.defGdpLostB}B GDP
                      </div>
                    </div>
                  )}

                  {/* War Progress Bar */}
                  <div className="h-2 w-full bg-[#1C2A40] rounded-full overflow-hidden flex">
                    <div
                      className="bg-[#DC2626] h-full transition-all"
                      style={{ width: `${50 + w.warScore / 2}%` }}
                    />
                  </div>
                  {playerIn && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        onClick={() => onWarTactic(w.id, 'AIR_STRIKE')}
                        className="px-3 py-2 text-xs bg-[#1E2E47] hover:bg-[#293E5E] border border-[#324A6E] rounded text-[#F8FAFC] cursor-pointer"
                      >
                        Air Strike ($7B)
                      </button>
                      <button
                        onClick={() => onWarTactic(w.id, 'GROUND_OFFENSIVE')}
                        className="px-3 py-2 text-xs bg-[#7F1D1D] hover:bg-[#991B1B] rounded text-[#FEE2E2] cursor-pointer"
                      >
                        Ground ($7B)
                      </button>
                      <button
                        onClick={() => onWarTactic(w.id, 'NAVAL_BLOCKADE')}
                        className="px-3 py-2 text-xs bg-[#1E2E47] hover:bg-[#293E5E] border border-[#324A6E] rounded text-[#F8FAFC] cursor-pointer"
                      >
                        Blockade ($6B)
                      </button>
                      <button
                        onClick={() => onWarTactic(w.id, 'MISSILE_BARRAGE')}
                        className="px-3 py-2 text-xs bg-[#7C2D12] hover:bg-[#9A3412] rounded text-[#FFEDD5] cursor-pointer"
                      >
                        Missiles ($9B)
                      </button>
                      <button
                        onClick={() => onPeaceTreaty(w.id)}
                        className="sm:ml-auto flex items-center gap-1.5 px-3 py-2 text-xs bg-[#16A34A] hover:bg-[#15803D] rounded text-white font-medium cursor-pointer"
                      >
                        <Handshake className="w-3.5 h-3.5" />
                        <span>Sign Ceasefire</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Defense R&D Tech Lab */}
      <div className="bg-[#121B2B] border border-[#23324A] rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-[#60A5FA]" />
            <span>{isHi ? 'डिफेंस रिसर्च लैब (Weapons Tech Tree)' : 'Defense R&D Research Lab'}</span>
            <InfoButton topic="defenseRd" language={state.language} />
          </h3>
          <span className="text-xs font-mono-num text-[#60A5FA]">
            {player.researchPoints} RP available · +{rpPerQuarter} RP / quarter
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {DEFENSE_TECHS.map((tech) => {
            const unlocked = player.unlockedTechs.includes(tech.id);
            const prereqOk = !tech.requires || player.unlockedTechs.includes(tech.requires);
            const reqName = tech.requires ? DEFENSE_TECHS.find((t) => t.id === tech.requires)?.name : null;
            const canAfford = player.researchPoints >= tech.rpCost && player.economy.treasury >= tech.moneyCostB;
            return (
              <div
                key={tech.id}
                className={`p-3 rounded-md border flex flex-col justify-between gap-2 text-xs ${
                  unlocked
                    ? 'bg-[#102820]/45 border-[#16A34A]/50'
                    : prereqOk
                      ? 'bg-[#0E1625] border-[#2A3C58]'
                      : 'bg-[#0B1220]/70 border-[#1A2436] opacity-70'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-1.5">
                    <span className="font-semibold text-[#F8FAFC] leading-snug">
                      {isHi ? tech.nameHi : tech.name}
                    </span>
                    {unlocked ? (
                      <CheckCircle2 className="w-4 h-4 text-[#34D399] shrink-0" />
                    ) : !prereqOk ? (
                      <Lock className="w-3.5 h-3.5 text-[#91A0B8] shrink-0" />
                    ) : null}
                  </div>
                  <div className="text-[11px] text-[#91A0B8] mt-1 leading-snug">
                    {isHi ? tech.summaryHi : tech.summary}
                  </div>
                  {!unlocked && !prereqOk && reqName && (
                    <div className="text-[10px] text-[#FBBF24] mt-1">Needs: {reqName}</div>
                  )}
                </div>
                {unlocked ? (
                  <div className="text-[11px] font-medium text-[#34D399]">Unlocked</div>
                ) : (
                  <button
                    type="button"
                    disabled={!prereqOk || !canAfford}
                    onClick={() => onResearchTech(tech.id)}
                    className="w-full py-1.5 px-2 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-[#1E2C42] disabled:text-[#6B7C96] text-white font-semibold rounded text-[11px] cursor-pointer disabled:cursor-not-allowed font-mono-num"
                  >
                    Research · {tech.rpCost} RP / ${tech.moneyCostB}B
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Captured Colonies Section */}
      {colonies.length > 0 && (
        <div className="bg-[#1A1A14] border border-[#D99B26]/50 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-[#FBBF24] flex items-center gap-2 mb-3">
            <Crown className="w-4 h-4" />
            <span>{isHi ? `आपकी कॉलोनियाँ (${colonies.length})` : `Captured Colonies (${colonies.length})`}</span>
            <InfoButton topic="colonies" language={state.language} />
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {colonies.map((col) => (
              <div
                key={col.id}
                className="p-3 bg-[#0F1726] border border-[#2D3F5C] rounded-md flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-semibold text-[#F8FAFC]">{col.flag} {isHi ? col.nameHi : col.name}</div>
                  <div className="text-[11px] font-mono-num text-[#34D399]">
                    Tribute: +${(col.economy.gdp * 0.008).toFixed(1)}B / Q
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onReleaseColony(col.id)}
                  className="px-2.5 py-1.5 bg-[#1E2C42] hover:bg-[#2A3C58] text-[#CBD5E1] rounded text-[11px] cursor-pointer whitespace-nowrap"
                >
                  Release (+10 SP)
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3-Column Operations Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Domestic Production */}
        <div className="bg-[#121B2B] border border-[#23324A] rounded-lg p-4">
          <h3 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2 mb-3">
            <Shield className="w-4 h-4 text-[#D99B26]" />
            Domestic Arms Production
          </h3>
          <div className="space-y-2">
            {WEAPON_KEYS.map((wt) => {
              const spec = WEAPON_CATALOG[wt];
              const reqTech = WEAPON_REQUIRED_TECH[wt];
              const unlocked = player.unlockedTechs.includes(reqTech);
              return (
                <div key={wt} className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-[#1B283C] last:border-0">
                  <div>
                    <div className="text-[#F8FAFC] font-medium flex items-center gap-1.5">
                      <span>{isHi ? spec.nameHi : spec.name}</span>
                      {!unlocked && <Lock className="w-3 h-3 text-[#FBBF24]" />}
                    </div>
                    <div className="text-[11px] font-mono-num text-[#91A0B8]">
                      Own: {player.military[wt]} · ${spec.unitCostB}B / +{spec.batchSize}
                    </div>
                  </div>
                  <button
                    onClick={() => onProduceWeapon(wt)}
                    disabled={!unlocked}
                    className="px-2.5 py-2 bg-[#1B2B44] hover:bg-[#253A5B] disabled:bg-[#141D2B] disabled:text-[#6B7C96] border border-[#2E456B] text-[#E8EDF4] rounded cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    {unlocked ? `Build +${spec.batchSize}` : 'Research First'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Arms Market (Buy & Export/Proxy Supply) */}
        <div className="bg-[#121B2B] border border-[#23324A] rounded-lg p-4 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2 mb-2.5">
              <ShoppingCart className="w-4 h-4 text-[#60A5FA]" />
              <span>Import Weapons</span>
              <InfoButton topic="armsMarket" language={state.language} />
            </h3>
            <div className="grid grid-cols-2 gap-2 mb-2">
              <select
                value={buySeller}
                onChange={(e) => setBuySeller(e.target.value)}
                className="px-2 py-2 text-xs bg-[#0B1220] border border-[#23324A] rounded text-[#E8EDF4]"
              >
                {others.map((o) => (
                  <option key={o.id} value={o.id}>{o.flag} {o.name}</option>
                ))}
              </select>
              <select
                value={buyType}
                onChange={(e) => setBuyType(e.target.value as WeaponType)}
                className="px-2 py-2 text-xs bg-[#0B1220] border border-[#23324A] rounded text-[#E8EDF4]"
              >
                {WEAPON_KEYS.map((wt) => (
                  <option key={wt} value={wt}>{WEAPON_CATALOG[wt].name}</option>
                ))}
              </select>
            </div>
            <button
              onClick={() => onBuyWeapons(buySeller, buyType)}
              className="w-full py-2.5 text-xs font-semibold bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded cursor-pointer"
            >
              Buy +{WEAPON_CATALOG[buyType].batchSize} {WEAPON_CATALOG[buyType].name}
            </button>
          </div>

          <div className="pt-3 border-t border-[#23324A]">
            <h3 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2 mb-2.5">
              <Crosshair className="w-4 h-4 text-[#34D399]" />
              Export / Supply Weapons
            </h3>
            <div className="grid grid-cols-2 gap-2 mb-2">
              <select
                value={sellBuyer}
                onChange={(e) => setSellBuyer(e.target.value)}
                className="px-2 py-2 text-xs bg-[#0B1220] border border-[#23324A] rounded text-[#E8EDF4]"
              >
                {others.map((o) => (
                  <option key={o.id} value={o.id}>{o.flag} {o.name}</option>
                ))}
              </select>
              <select
                value={sellType}
                onChange={(e) => setSellType(e.target.value as WeaponType)}
                className="px-2 py-2 text-xs bg-[#0B1220] border border-[#23324A] rounded text-[#E8EDF4]"
              >
                {WEAPON_KEYS.map((wt) => (
                  <option key={wt} value={wt}>{WEAPON_CATALOG[wt].name}</option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-[11px] text-[#CBD5E1] mb-2 cursor-pointer">
              <input
                type="checkbox"
                checked={sellCovert}
                onChange={(e) => setSellCovert(e.target.checked)}
                className="accent-[#E07A2B]"
              />
              Covert proxy shipment (backs buyer in war, -$1.2B logistics)
            </label>
            <button
              onClick={() => onSellWeapons(sellBuyer, sellType, sellCovert)}
              className="w-full py-2.5 text-xs font-semibold bg-[#E07A2B] hover:bg-[#EB883B] text-[#0B1220] rounded cursor-pointer"
            >
              {sellCovert ? 'Send Covert Arms Shipment' : 'Export Weapons Package'}
            </button>
          </div>
        </div>

        {/* Covert Proxy Conflict Instigator */}
        <div className="bg-[#121B2B] border border-[#23324A] rounded-lg p-4 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2 mb-2">
              <Flame className="w-4 h-4 text-[#F59E0B]" />
              <span>Covert Proxy Conflict Ops</span>
              <InfoButton topic="proxyWar" language={state.language} />
            </h3>
            <p className="text-xs text-[#91A0B8] leading-relaxed mb-3">
              Sponsor a smaller state’s rivalry ($18B covert package) to ignite a regional standoff, weaken adversaries, and open defense export demand.
            </p>
            <div className="space-y-2 text-xs">
              <div>
                <div className="text-[#91A0B8] mb-1">Instigate / Back Nation</div>
                <select
                  value={proxyA}
                  onChange={(e) => setProxyA(e.target.value)}
                  className="w-full px-2.5 py-2 bg-[#0B1220] border border-[#23324A] rounded text-[#E8EDF4]"
                >
                  {others.map((o) => (
                    <option key={o.id} value={o.id}>{o.flag} {o.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <div className="text-[#91A0B8] mb-1">Against Rival Nation</div>
                <select
                  value={proxyB}
                  onChange={(e) => setProxyB(e.target.value)}
                  className="w-full px-2.5 py-2 bg-[#0B1220] border border-[#23324A] rounded text-[#E8EDF4]"
                >
                  {others.map((o) => (
                    <option key={o.id} value={o.id}>{o.flag} {o.name}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
          <button
            onClick={() => onTriggerProxyWar(proxyA, proxyB)}
            className="mt-4 w-full py-2.5 text-xs font-semibold bg-[#7C2D12] hover:bg-[#9A3412] text-[#FFEDD5] rounded cursor-pointer"
          >
            Fund Proxy Standoff ($18B)
          </button>
        </div>
      </div>

      {/* Global Military Inventory Tracker */}
      <div className="bg-[#121B2B] border border-[#23324A] rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-[#23324A] flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-[#F8FAFC]">Global Armed Forces &amp; Weapons Tracker (All {rankedCountries.length} Nations)</span>
          <div className="flex items-center gap-1 p-0.5 bg-[#0B1220] border border-[#23324A] rounded-md text-[11px]">
            {(['power', 'troops', 'jets', 'nukes'] as const).map((k) => (
              <button
                key={k}
                onClick={() => setSortBy(k)}
                className={`px-2.5 py-1 rounded capitalize cursor-pointer ${sortBy === k ? 'bg-[#23324A] text-[#F8FAFC]' : 'text-[#91A0B8]'}`}
              >
                {k}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto max-h-[340px]">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-[#0F1726]">
              <tr className="text-left text-[#91A0B8] border-b border-[#1E2C42]">
                <th className="py-2 px-4 font-medium">#</th>
                <th className="py-2 px-3 font-medium">Nation</th>
                <th className="py-2 px-3 font-medium text-right">Troops (k)</th>
                <th className="py-2 px-3 font-medium text-right">Tanks</th>
                <th className="py-2 px-3 font-medium text-right">Jets</th>
                <th className="py-2 px-3 font-medium text-right">Navy</th>
                <th className="py-2 px-3 font-medium text-right">Missiles</th>
                <th className="py-2 px-3 font-medium text-right">Drones</th>
                <th className="py-2 px-3 font-medium text-right">Nukes</th>
                <th className="py-2 px-4 font-medium text-right">Power</th>
              </tr>
            </thead>
            <tbody>
              {rankedCountries.map((c, idx) => (
                <tr
                  key={c.id}
                  className={`border-b border-[#1B283C] ${
                    c.id === player.id ? 'bg-[#1D2A3F]' : 'hover:bg-[#172336]'
                  }`}
                >
                  <td className="py-2 px-4 font-mono-num text-[#91A0B8]">{idx + 1}</td>
                  <td className="py-2 px-3 font-medium text-[#F8FAFC] whitespace-nowrap">
                    {c.flag} {c.name}
                    {c.colonyOf && (
                      <span className="ml-1.5 text-[10px] text-[#FBBF24]">Colony of {c.colonyOf}</span>
                    )}
                  </td>
                  <td className="py-2 px-3 text-right font-mono-num">{c.military.troops}</td>
                  <td className="py-2 px-3 text-right font-mono-num">{c.military.tanks}</td>
                  <td className="py-2 px-3 text-right font-mono-num">{c.military.jets}</td>
                  <td className="py-2 px-3 text-right font-mono-num">{c.military.navy}</td>
                  <td className="py-2 px-3 text-right font-mono-num">{c.military.missiles}</td>
                  <td className="py-2 px-3 text-right font-mono-num">{c.military.drones}</td>
                  <td className="py-2 px-3 text-right font-mono-num text-[#FBBF24]">{c.military.nukes}</td>
                  <td className="py-2 px-4 text-right font-mono-num font-semibold text-[#F8FAFC]">{c.power}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Arms Deals Log */}
      <div className="bg-[#121B2B] border border-[#23324A] rounded-lg p-4">
        <h3 className="text-sm font-semibold text-[#F8FAFC] mb-2.5">Recent Global Arms Transfers</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
          {state.armsLog.slice(0, 8).map((tx) => (
            <div key={tx.id} className="flex items-center justify-between gap-2 py-1.5 px-2.5 bg-[#0E1625] border border-[#1E2C42] rounded">
              <span className="text-[#CBD5E1] truncate">
                {state.countries[tx.sellerId]?.flag} {tx.sellerId} → {state.countries[tx.buyerId]?.flag} {tx.buyerId} · +{tx.quantity} {WEAPON_CATALOG[tx.weaponType].name}
              </span>
              <span className={`font-mono-num shrink-0 ${tx.isCovertProxy ? 'text-[#F59E0B]' : 'text-[#34D399]'}`}>
                {tx.isCovertProxy ? 'Covert Proxy' : `$${tx.valueB}B`}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
