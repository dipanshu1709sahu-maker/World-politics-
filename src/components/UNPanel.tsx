import React, { useState } from 'react';
import { Gavel, Landmark, Users } from 'lucide-react';
import { GameState, UNResolutionType } from '../game/types';
import { InfoButton } from './InfoButton';

interface UNPanelProps {
  state: GameState;
  onCastVote: (resId: string, vote: 'YES' | 'NO' | 'ABSTAIN') => void;
  onLobby: (resId: string) => void;
  onResolve: () => void;
  onPropose: (type: UNResolutionType, targetId?: string) => void;
}

const UN_BANNER = '/src/assets/images/un_assembly_chamber_1798555084564.jpg';

export const UNPanel: React.FC<UNPanelProps> = ({
  state,
  onCastVote,
  onLobby,
  onResolve,
  onPropose,
}) => {
  const player = state.countries[state.playerCountryId];
  const active = state.unResolutions.find((r) => r.status === 'VOTING');
  const past = state.unResolutions.filter((r) => r.status !== 'VOTING');
  const [newType, setNewType] = useState<UNResolutionType>('UNSC_REFORM');
  const [targetId, setTargetId] = useState('PAK');

  const yesCount = active ? Object.values(active.votes).filter((v) => v === 'YES').length : 0;
  const noCount = active ? Object.values(active.votes).filter((v) => v === 'NO').length : 0;
  const absCount = active ? Object.values(active.votes).filter((v) => v === 'ABSTAIN').length : 0;

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-5 space-y-5">
      {/* Banner */}
      <div className="relative h-44 rounded-lg overflow-hidden border border-[#23324A]">
        <img
          src={UN_BANNER}
          alt="United Nations General Assembly Chamber"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B1220] via-[#0B1220]/75 to-transparent flex items-end p-4 sm:p-6">
          <div className="flex flex-wrap items-end justify-between w-full gap-4">
            <div>
              <div className="text-xs text-[#D99B26] font-medium">Multilateral Diplomacy &amp; Global Law</div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F8FAFC] mt-1 flex items-center gap-2">
                <span>United Nations Assembly</span>
                <InfoButton topic="unVeto" language={state.language} />
              </h2>
              <p className="text-xs text-[#CBD5E1] mt-1">
                {player.isP5
                  ? `${player.name} holds a Permanent Security Council Seat (Veto Power).`
                  : `Security Council Reform Progress: ${state.unReformProgress}% · Lobby P5 nations for permanent seat.`}
              </p>
            </div>
            <div className="font-mono-num text-xs text-right">
              <div className="text-[#91A0B8] flex items-center justify-end gap-1">
                <span>Your Soft Power</span>
                <InfoButton topic="softPower" language={state.language} />
              </div>
              <div className="text-xl font-semibold text-[#60A5FA]">{player.economy.softPower.toFixed(1)} / 100</div>
            </div>
          </div>
        </div>
      </div>

      {/* Active Vote */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 bg-[#121B2B] border border-[#23324A] rounded-lg p-5">
          {active ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-[#D99B26]">Active Floor Vote · Tabled by {state.countries[active.proposerId]?.name}</div>
                  <h3 className="font-display text-xl font-semibold text-[#F8FAFC] mt-0.5">{active.title}</h3>
                  <p className="text-xs text-[#CBD5E1] mt-1">{active.description}</p>
                </div>
                <div className="flex items-center gap-4 font-mono-num text-xs shrink-0">
                  <span className="text-[#34D399]">YES {yesCount}</span>
                  <span className="text-[#F87171]">NO {noCount}</span>
                  <span className="text-[#91A0B8]">ABS {absCount}</span>
                </div>
              </div>

              {/* Vote Bar */}
              <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-[#1B283C]">
                <div className="bg-[#16A34A] h-full" style={{ width: `${(yesCount / Math.max(1, Object.keys(state.countries).length)) * 100}%` }} />
                <div className="bg-[#DC2626] h-full" style={{ width: `${(noCount / Math.max(1, Object.keys(state.countries).length)) * 100}%` }} />
              </div>

              {/* Player Controls */}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#23324A]">
                <span className="text-xs text-[#91A0B8] mr-1">Your Vote:</span>
                {(['YES', 'NO', 'ABSTAIN'] as const).map((v) => {
                  const chosen = active.votes[player.id] === v;
                  return (
                    <button
                      key={v}
                      onClick={() => onCastVote(active.id, v)}
                      className={`px-3.5 py-1.5 text-xs font-medium rounded cursor-pointer border transition-colors ${
                        chosen
                          ? v === 'YES'
                            ? 'bg-[#16A34A] border-[#16A34A] text-white'
                            : v === 'NO'
                              ? 'bg-[#DC2626] border-[#DC2626] text-white'
                              : 'bg-[#475569] border-[#475569] text-white'
                          : 'bg-[#182438] border-[#2A3C58] text-[#CBD5E1] hover:text-white'
                      }`}
                    >
                      {v}
                    </button>
                  );
                })}
                <button
                  onClick={() => onLobby(active.id)}
                  className="ml-auto flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Lobby Votes ($10B)</span>
                </button>
                <button
                  onClick={onResolve}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#E07A2B] hover:bg-[#EB883B] text-[#0B1220] rounded cursor-pointer"
                >
                  <Gavel className="w-3.5 h-3.5" />
                  <span>Close &amp; Count Vote</span>
                </button>
              </div>

              {/* Roll Call */}
              <div className="pt-3 border-t border-[#23324A]">
                <div className="text-xs font-medium text-[#CBD5E1] mb-2">Assembly Roll Call (P5 bolded)</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
                  {Object.values(state.countries).map((c) => {
                    const v = active.votes[c.id] || 'ABSTAIN';
                    return (
                      <div key={c.id} className="flex items-center justify-between px-2 py-1 bg-[#0E1625] border border-[#1E2C42] rounded">
                        <span className={`truncate ${c.isP5 ? 'font-semibold text-[#F8FAFC]' : 'text-[#CBD5E1]'}`}>
                          {c.flag} {c.id}{c.isP5 ? '★' : ''}
                        </span>
                        <span
                          className={`font-mono-num ${
                            v === 'YES' ? 'text-[#34D399]' : v === 'NO' ? 'text-[#F87171]' : 'text-[#91A0B8]'
                          }`}
                        >
                          {v}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="py-10 text-center text-sm text-[#91A0B8]">
              No resolution is currently on the floor. Table a new resolution from the panel on the right.
            </div>
          )}
        </div>

        {/* Propose New Resolution */}
        <div className="xl:col-span-4 bg-[#121B2B] border border-[#23324A] rounded-lg p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
            <Landmark className="w-4 h-4 text-[#D99B26]" />
            Table New Resolution
          </h3>
          <div className="space-y-2.5 text-xs">
            <label className="block">
              <span className="text-[#91A0B8] block mb-1">Resolution Type</span>
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as UNResolutionType)}
                className="w-full px-2.5 py-2 bg-[#0B1220] border border-[#23324A] rounded text-[#E8EDF4]"
              >
                <option value="TARIFF_CUT">Global Tariff Reduction (-4%)</option>
                <option value="CEASEFIRE">Peacekeeping Ceasefire Mandate</option>
                <option value="SANCTIONS">Arms &amp; Trade Sanctions</option>
                <option value="CLIMATE_INDUSTRY">Clean Factory &amp; Happiness Fund</option>
                <option value="NUCLEAR_FREEZE">Nuclear Non-Proliferation Freeze</option>
                {!player.isP5 && <option value="UNSC_REFORM">UNSC Permanent Seat for {player.name}</option>}
              </select>
            </label>
            {newType === 'SANCTIONS' && (
              <label className="block">
                <span className="text-[#91A0B8] block mb-1">Target Nation</span>
                <select
                  value={targetId}
                  onChange={(e) => setTargetId(e.target.value)}
                  className="w-full px-2.5 py-2 bg-[#0B1220] border border-[#23324A] rounded text-[#E8EDF4]"
                >
                  {Object.values(state.countries)
                    .filter((c) => c.id !== player.id)
                    .map((c) => (
                      <option key={c.id} value={c.id}>{c.flag} {c.name}</option>
                    ))}
                </select>
              </label>
            )}
            <button
              onClick={() => onPropose(newType, newType === 'SANCTIONS' ? targetId : undefined)}
              disabled={Boolean(active)}
              className="w-full py-2.5 font-semibold bg-[#E07A2B] hover:bg-[#EB883B] disabled:opacity-40 text-[#0B1220] rounded cursor-pointer disabled:cursor-not-allowed"
            >
              {active ? 'Finish Active Vote First' : 'Submit to General Assembly'}
            </button>
          </div>

          <div className="pt-4 border-t border-[#23324A]">
            <div className="text-xs font-medium text-[#CBD5E1] mb-2">Past Assembly Decisions</div>
            {past.length === 0 ? (
              <div className="text-[11px] text-[#91A0B8]">No completed resolutions yet.</div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {past.map((r) => (
                  <div key={r.id} className="text-[11px] pb-2 border-b border-[#1B283C] last:border-0">
                    <div className="flex justify-between gap-2">
                      <span className="text-[#E8EDF4] font-medium truncate">{r.title}</span>
                      <span
                        className={`font-mono-num shrink-0 ${
                          r.status === 'PASSED' ? 'text-[#34D399]' : 'text-[#F87171]'
                        }`}
                      >
                        {r.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
