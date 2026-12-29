import React, { useMemo, useState } from 'react';
import { Crosshair, Flame, Handshake, Shield, ShoppingCart, Swords } from 'lucide-react';
import { GameState, WeaponType } from '../game/types';
import { computeMilitaryPower, WEAPON_CATALOG } from '../game/worldData';

interface DefensePanelProps {
  state: GameState;
  onProduceWeapon: (wt: WeaponType) => void;
  onBuyWeapons: (sellerId: string, wt: WeaponType) => void;
  onSellWeapons: (buyerId: string, wt: WeaponType, covert: boolean) => void;
  onTriggerProxyWar: (instigatorId: string, targetId: string) => void;
  onWarTactic: (warId: string, tactic: 'AIR_STRIKE' | 'GROUND_OFFENSIVE' | 'NAVAL_BLOCKADE' | 'MISSILE_BARRAGE') => void;
  onPeaceTreaty: (warId: string) => void;
  onDeclareWar: (targetId: string) => void;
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
}) => {
  const player = state.countries[state.playerCountryId];
  const others = useMemo(
    () => Object.values(state.countries).filter((c) => c.id !== player.id),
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

  const rankedCountries = useMemo(() => {
    return Object.values(state.countries)
      .map((c) => ({ ...c, power: computeMilitaryPower(c.military) }))
      .sort((a, b) => {
        if (sortBy === 'power') return b.power - a.power;
        return b.military[sortBy] - a.military[sortBy];
      });
  }, [state.countries, sortBy]);

  return (
    <div className="h-full overflow-y-auto p-5 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#23324A] pb-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#F8FAFC]">
            Defense, Global Arsenal &amp; Proxy Warfare
          </h2>
          <p className="text-xs text-[#91A0B8] mt-1">
            Track every nation’s troops and weapons, manufacture or trade arms, run proxy conflicts, and command active wars.
          </p>
        </div>
        <div className="flex items-center gap-6 font-mono-num text-xs">
          <div>
            <div className="text-[#91A0B8]">Power Rating</div>
            <div className="text-base font-semibold text-[#FBBF24]">{computeMilitaryPower(player.military)}</div>
          </div>
          <div>
            <div className="text-[#91A0B8]">Readiness</div>
            <div className="text-base font-semibold text-[#34D399]">{player.military.readiness}%</div>
          </div>
          <div>
            <div className="text-[#91A0B8]">Nuclear Deterrent</div>
            <div className="text-base font-semibold text-[#F8FAFC]">{player.military.nukes}</div>
          </div>
        </div>
      </div>

      {/* Active Wars */}
      <div className="bg-[#121B2B] border border-[#23324A] rounded-lg p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
            <Swords className="w-4 h-4 text-[#EF4444]" />
            Active Global Wars ({state.wars.length})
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
              return (
                <div key={w.id} className="p-3.5 bg-[#0E1625] border border-[#2A3950] rounded-md">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-medium text-[#F8FAFC]">
                      {att?.flag} {att?.name} vs {def?.flag} {def?.name}
                    </div>
                    <div className="font-mono-num text-xs text-[#FBBF24]">
                      War Score: {w.warScore > 0 ? `${att?.id} +${w.warScore}` : w.warScore < 0 ? `${def?.id} +${Math.abs(w.warScore)}` : 'Even'}
                    </div>
                  </div>
                  <div className="mt-1 text-[11px] text-[#91A0B8]">
                    {w.reason} · Casualties: {w.attackerCasualties}k / {w.defenderCasualties}k
                    {(w.backersForAttacker.length > 0 || w.backersForDefender.length > 0) && (
                      <>
                        {' · '}Proxy Backers:{' '}
                        {[...w.backersForAttacker, ...w.backersForDefender].join(', ')}
                      </>
                    )}
                  </div>
                  {/* War Progress Bar */}
                  <div className="mt-2.5 h-2 w-full bg-[#1C2A40] rounded-full overflow-hidden flex">
                    <div
                      className="bg-[#DC2626] h-full transition-all"
                      style={{ width: `${50 + w.warScore / 2}%` }}
                    />
                  </div>
                  {playerIn && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        onClick={() => onWarTactic(w.id, 'AIR_STRIKE')}
                        className="px-3 py-1.5 text-xs bg-[#1E2E47] hover:bg-[#293E5E] border border-[#324A6E] rounded text-[#F8FAFC] cursor-pointer"
                      >
                        Air Strike ($7B)
                      </button>
                      <button
                        onClick={() => onWarTactic(w.id, 'GROUND_OFFENSIVE')}
                        className="px-3 py-1.5 text-xs bg-[#7F1D1D] hover:bg-[#991B1B] rounded text-[#FEE2E2] cursor-pointer"
                      >
                        Ground Offensive ($7B)
                      </button>
                      <button
                        onClick={() => onWarTactic(w.id, 'NAVAL_BLOCKADE')}
                        className="px-3 py-1.5 text-xs bg-[#1E2E47] hover:bg-[#293E5E] border border-[#324A6E] rounded text-[#F8FAFC] cursor-pointer"
                      >
                        Naval Blockade ($6B)
                      </button>
                      <button
                        onClick={() => onWarTactic(w.id, 'MISSILE_BARRAGE')}
                        className="px-3 py-1.5 text-xs bg-[#7C2D12] hover:bg-[#9A3412] rounded text-[#FFEDD5] cursor-pointer"
                      >
                        Missile Barrage ($9B)
                      </button>
                      <button
                        onClick={() => onPeaceTreaty(w.id)}
                        className="ml-auto flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#16A34A] hover:bg-[#15803D] rounded text-white font-medium cursor-pointer"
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
              return (
                <div key={wt} className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-[#1B283C] last:border-0">
                  <div>
                    <div className="text-[#F8FAFC] font-medium">{spec.name}</div>
                    <div className="text-[11px] font-mono-num text-[#91A0B8]">
                      Own: {player.military[wt]} · +${spec.unitCostB}B / +{spec.batchSize}
                    </div>
                  </div>
                  <button
                    onClick={() => onProduceWeapon(wt)}
                    className="px-2.5 py-1.5 bg-[#1B2B44] hover:bg-[#253A5B] border border-[#2E456B] text-[#E8EDF4] rounded cursor-pointer whitespace-nowrap"
                  >
                    Build +{spec.batchSize}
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
              Import Weapons
            </h3>
            <div className="grid grid-cols-2 gap-2 mb-2">
              <select
                value={buySeller}
                onChange={(e) => setBuySeller(e.target.value)}
                className="px-2 py-1.5 text-xs bg-[#0B1220] border border-[#23324A] rounded text-[#E8EDF4]"
              >
                {others.map((o) => (
                  <option key={o.id} value={o.id}>{o.flag} {o.name}</option>
                ))}
              </select>
              <select
                value={buyType}
                onChange={(e) => setBuyType(e.target.value as WeaponType)}
                className="px-2 py-1.5 text-xs bg-[#0B1220] border border-[#23324A] rounded text-[#E8EDF4]"
              >
                {WEAPON_KEYS.map((wt) => (
                  <option key={wt} value={wt}>{WEAPON_CATALOG[wt].name}</option>
                ))}
              </select>
            </div>
            <button
              onClick={() => onBuyWeapons(buySeller, buyType)}
              className="w-full py-2 text-xs font-semibold bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded cursor-pointer"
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
                className="px-2 py-1.5 text-xs bg-[#0B1220] border border-[#23324A] rounded text-[#E8EDF4]"
              >
                {others.map((o) => (
                  <option key={o.id} value={o.id}>{o.flag} {o.name}</option>
                ))}
              </select>
              <select
                value={sellType}
                onChange={(e) => setSellType(e.target.value as WeaponType)}
                className="px-2 py-1.5 text-xs bg-[#0B1220] border border-[#23324A] rounded text-[#E8EDF4]"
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
              className="w-full py-2 text-xs font-semibold bg-[#E07A2B] hover:bg-[#EB883B] text-[#0B1220] rounded cursor-pointer"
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
              Covert Proxy Conflict Ops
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
                  className="w-full px-2.5 py-1.5 bg-[#0B1220] border border-[#23324A] rounded text-[#E8EDF4]"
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
                  className="w-full px-2.5 py-1.5 bg-[#0B1220] border border-[#23324A] rounded text-[#E8EDF4]"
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
            className="mt-4 w-full py-2 text-xs font-semibold bg-[#7C2D12] hover:bg-[#9A3412] text-[#FFEDD5] rounded cursor-pointer"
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
