import React from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Award, Megaphone, Shield, Sparkles, TrendingUp, Users } from 'lucide-react';
import { GameState } from '../game/types';
import { InfoButton } from './InfoButton';

interface ElectionPanelProps {
  state: GameState;
  onCampaignAction: (type: 'RALLY' | 'STIMULUS' | 'TAX_RELIEF' | 'WELFARE_PUSH' | 'SOFT_POWER_EXPO' | 'DEFENSE_PARADE') => void;
}

export const ElectionPanel: React.FC<ElectionPanelProps> = ({ state, onCampaignAction }) => {
  const player = state.countries[state.playerCountryId];
  const quartersLeft = Math.max(0, state.election.nextElectionTurn - state.turn);
  const actionsLeft = Math.max(0, 3 - state.election.campaignActionsUsedThisYear);

  const chartData = state.election.parties.map((p) => ({
    name: p.name.length > 20 ? `${p.name.slice(0, 18)}…` : p.name,
    fullName: p.name,
    support: p.support,
    isPlayer: p.isPlayer,
  }));

  const initiatives = [
    { id: 'RALLY' as const, title: 'National Outreach Rally', cost: '$5B', effect: '+3.5% Approval', icon: <Megaphone className="w-4 h-4" /> },
    { id: 'STIMULUS' as const, title: 'Infrastructure & Jobs Stimulus', cost: '$22B', effect: '+6.0% Approval · +3.5 Happiness', icon: <TrendingUp className="w-4 h-4" /> },
    { id: 'TAX_RELIEF' as const, title: 'Middle-Class Tax Relief', cost: '$15B', effect: '+5.0% Approval · -1% Tax Rate', icon: <Award className="w-4 h-4" /> },
    { id: 'WELFARE_PUSH' as const, title: 'Healthcare & Food Welfare', cost: '$18B', effect: '+5.2% Approval · +5.0 Happiness', icon: <Users className="w-4 h-4" /> },
    { id: 'SOFT_POWER_EXPO' as const, title: 'Global Culture & Tech Expo', cost: '$10B', effect: '+2.8% Approval · +5.5 Soft Power', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'DEFENSE_PARADE' as const, title: 'Defense Readiness Showcase', cost: '$12B', effect: '+4.2% Approval · +3% Readiness', icon: <Shield className="w-4 h-4" /> },
  ];

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-5 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#23324A] pb-4">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#F8FAFC] flex items-center gap-2">
            <span>Domestic Elections, Approval &amp; Soft Power</span>
            <InfoButton topic="elections" language={state.language} />
          </h2>
          <p className="text-xs text-[#91A0B8] mt-1">
            {state.election.lastResultSummary}
          </p>
        </div>
        <div className="flex items-center gap-6 font-mono-num text-xs">
          <div>
            <div className="text-[#91A0B8]">Next Election</div>
            <div className="text-base font-semibold text-[#FBBF24]">{quartersLeft} Quarters</div>
          </div>
          <div>
            <div className="text-[#91A0B8]">Terms Won</div>
            <div className="text-base font-semibold text-[#F8FAFC]">{state.election.termsWon}</div>
          </div>
          <div>
            <div className="text-[#91A0B8]">Annual Actions Left</div>
            <div className="text-base font-semibold text-[#34D399]">{actionsLeft} / 3</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Polling Chart */}
        <div className="xl:col-span-7 bg-[#121B2B] border border-[#23324A] rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-[#F8FAFC]">Projected National Vote Share (%)</h3>
            <span className="font-mono-num text-xs text-[#91A0B8]">Approval Rating: {player.economy.approval.toFixed(0)}%</span>
          </div>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} layout="vertical" margin={{ left: 10, right: 24 }}>
                <XAxis type="number" domain={[0, 75]} tick={{ fill: '#91A0B8', fontSize: 11 }} stroke="#23324A" />
                <YAxis type="category" dataKey="name" width={145} tick={{ fill: '#CBD5E1', fontSize: 11 }} stroke="#23324A" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    border: '1px solid #2D3F5C',
                    borderRadius: '6px',
                    fontSize: '12px',
                    color: '#F8FAFC',
                  }}
                />
                <Bar dataKey="support" radius={[0, 4, 4, 0]}>
                  {chartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.isPlayer ? '#E07A2B' : idx === 1 ? '#3B82F6' : '#64748B'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 pt-4 border-t border-[#23324A] grid grid-cols-3 gap-4 text-xs">
            {state.election.parties.map((pt) => (
              <div key={pt.id}>
                <div className="text-[#F8FAFC] font-medium truncate">
                  {pt.name} {pt.isPlayer ? '(You)' : ''}
                </div>
                <div className="text-[11px] text-[#91A0B8] truncate">{pt.ideology}</div>
                <div className="font-mono-num text-base font-semibold mt-0.5 text-[#E8EDF4]">{pt.support.toFixed(1)}%</div>
              </div>
            ))}
          </div>
        </div>

        {/* Citizen Index Drivers */}
        <div className="xl:col-span-5 bg-[#121B2B] border border-[#23324A] rounded-lg p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#F8FAFC]">Key Citizen Indices</h3>
          {[
            { label: 'Happiness Index', topic: 'happiness' as const, val: player.economy.happiness, color: '#16A34A', note: 'Driven by jobs, welfare, low inflation & peace' },
            { label: 'Soft Power & Prestige', topic: 'softPower' as const, val: player.economy.softPower, color: '#3B82F6', note: 'Driven by R&D, aid, pharma/IT exports & diplomacy' },
            { label: 'Government Approval', topic: 'approval' as const, val: player.economy.approval, color: '#E07A2B', note: 'Directly governs your reelection mandate' },
          ].map((m) => (
            <div key={m.label}>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#F8FAFC] font-medium flex items-center gap-1.5">
                  <span>{m.label}</span>
                  <InfoButton topic={m.topic} language={state.language} />
                </span>
                <span className="font-mono-num text-[#E8EDF4]">{m.val.toFixed(1)} / 100</span>
              </div>
              <div className="h-2 bg-[#1D2B42] rounded-full overflow-hidden">
                <div className="h-full transition-all" style={{ width: `${m.val}%`, backgroundColor: m.color }} />
              </div>
              <div className="text-[11px] text-[#91A0B8] mt-1">{m.note}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Campaign & Governance Initiatives */}
      <div className="bg-[#121B2B] border border-[#23324A] rounded-lg p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-[#F8FAFC]">Campaign &amp; Public Welfare Initiatives</h3>
          <span className="text-xs text-[#91A0B8]">Resets each new year ({actionsLeft} remaining)</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {initiatives.map((item) => (
            <div key={item.id} className="p-3.5 bg-[#0E1625] border border-[#23324A] rounded-md flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between text-[#D99B26] mb-1.5">
                  {item.icon}
                  <span className="font-mono-num text-xs text-[#E8EDF4]">{item.cost}</span>
                </div>
                <div className="text-sm font-medium text-[#F8FAFC]">{item.title}</div>
                <div className="text-[11px] text-[#91A0B8] mt-0.5">{item.effect}</div>
              </div>
              <button
                onClick={() => onCampaignAction(item.id)}
                disabled={actionsLeft === 0}
                className="w-full py-1.5 text-xs font-medium bg-[#1C2A42] hover:bg-[#273B5B] disabled:opacity-40 text-[#F8FAFC] rounded cursor-pointer disabled:cursor-not-allowed"
              >
                Launch Initiative
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
