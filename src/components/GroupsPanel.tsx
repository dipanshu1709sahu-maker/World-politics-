import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Plus,
  Send,
  Settings2,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  GameState,
  GroupMessage,
  GroupProposedDeal,
  GroupPurpose,
} from '../game/types';
import { calculateTariffBreakdown, getRelation, uid } from '../game/simulation';
import { runOfflineGroupReplies } from '../game/offlineDiplomacy';
import { InfoButton } from './InfoButton';

interface GroupsPanelProps {
  state: GameState;
  onCreateGroup: (name: string, purpose: GroupPurpose, memberIds: string[]) => string | undefined;
  onUpdateMembers: (groupId: string, memberIds: string[]) => void;
  onDeleteGroup: (groupId: string) => void;
  onAppendMessage: (groupId: string, msg: GroupMessage) => void;
  onRatifyDeal: (groupId: string, deal: GroupProposedDeal) => void;
}

const DECISION_STYLE: Record<NonNullable<GroupMessage['decision']>, { en: string; hi: string; cls: string }> = {
  ACCEPTED: { en: 'Agreed', hi: 'सहमत', cls: 'text-[#34D399]' },
  COUNTER_OFFER: { en: 'Counter-Offer', hi: 'काउंटर-ऑफर', cls: 'text-[#FBBF24]' },
  REJECTED: { en: 'Pushed Back / No', hi: 'विरोध / मना किया', cls: 'text-[#F87171]' },
  NEGOTIATING: { en: 'Weighing Terms', hi: 'विचार कर रहे', cls: 'text-[#60A5FA]' },
};

export const GroupsPanel: React.FC<GroupsPanelProps> = ({
  state,
  onCreateGroup,
  onUpdateMembers,
  onDeleteGroup,
  onAppendMessage,
  onRatifyDeal,
}) => {
  const player = state.countries[state.playerCountryId];
  const isHi = state.language === 'hi';
  const others = useMemo(
    () => Object.values(state.countries).filter((c) => c.id !== player.id),
    [state.countries, player.id]
  );

  const defaultMemberSelection = useMemo(() => {
    const preferred = ['USA', 'SAU', 'JPN', 'DEU'].filter((id) => id !== player.id && Boolean(state.countries[id]));
    return preferred.length >= 2 ? preferred.slice(0, 3) : others.slice(0, 3).map((c) => c.id);
  }, [player.id, state.countries, others]);

  const [selectedGroupId, setSelectedGroupId] = useState<string>(state.groups[0]?.id || '');
  const [creating, setCreating] = useState(false);
  const [editingMembers, setEditingMembers] = useState(false);

  const [newName, setNewName] = useState('');
  const [newPurpose, setNewPurpose] = useState<GroupPurpose>('CARTEL');
  const [newMembers, setNewMembers] = useState<string[]>(defaultMemberSelection);
  const [createError, setCreateError] = useState<string | null>(null);

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const activeGroup = state.groups.find((g) => g.id === selectedGroupId) || state.groups[0];

  useEffect(() => {
    if (activeGroup && activeGroup.id !== selectedGroupId) {
      setSelectedGroupId(activeGroup.id);
    }
  }, [activeGroup, selectedGroupId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeGroup?.messages.length, sending]);

  const openCreateModal = () => {
    setCreateError(null);
    setNewName('');
    setNewMembers(defaultMemberSelection);
    setCreating(true);
  };

  const toggleNewMember = (id: string) => {
    setCreateError(null);
    setNewMembers((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const selectMajorPowers = () => {
    setCreateError(null);
    const majors = ['USA', 'CHN', 'RUS', 'GBR', 'FRA', 'DEU', 'JPN', 'IND'].filter(
      (id) => id !== player.id && Boolean(state.countries[id])
    );
    setNewMembers(majors.slice(0, 5));
  };

  const selectAllies = () => {
    setCreateError(null);
    const allies = others
      .filter((c) => getRelation(state.relations, player.id, c.id).score >= 25)
      .slice(0, 5)
      .map((c) => c.id);
    setNewMembers(allies.length > 0 ? allies : others.slice(0, 4).map((c) => c.id));
  };

  const submitCreateGroup = () => {
    const clean = newName.trim();
    if (clean.length < 2) {
      setCreateError(isHi ? 'कृपया कम से कम 2 अक्षरों का ग्रुप नाम लिखें।' : 'Please enter a group name (at least 2 characters).');
      return;
    }
    if (newMembers.length < 1) {
      setCreateError(isHi ? 'कम से कम 1 सदस्य देश चुनें।' : 'Select at least 1 other country to form a group.');
      return;
    }
    setCreateError(null);
    const createdId = onCreateGroup(clean, newPurpose, newMembers);
    if (createdId) {
      setSelectedGroupId(createdId);
      setNewName('');
      setCreating(false);
    } else {
      setCreateError(isHi ? 'ग्रुप बनाने में समस्या आई — दोबारा कोशिश करें।' : 'Could not create group. Check name and members.');
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitCreateGroup();
  };

  const toggleGroupMember = (id: string) => {
    if (!activeGroup) return;
    const has = activeGroup.memberIds.includes(id);
    const next = has
      ? activeGroup.memberIds.filter((x) => x !== id)
      : [...activeGroup.memberIds, id];
    if (next.length < 2) return;
    onUpdateMembers(activeGroup.id, next);
  };

  const sendGroupMessage = async (textOverride?: string) => {
    if (!activeGroup) return;
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;
    setError(null);
    setInput('');

    const playerMsg: GroupMessage = {
      id: uid('gm'),
      senderId: player.id,
      senderName: player.leaderName,
      senderFlag: player.flag,
      text,
      timestamp: `${state.year} Q${state.quarter}`,
    };
    onAppendMessage(activeGroup.id, playerMsg);
    setSending(true);

    const memberCountries = activeGroup.memberIds
      .filter((id) => id !== player.id)
      .map((id) => state.countries[id])
      .filter(Boolean);

    const postOffline = () => {
      const off = runOfflineGroupReplies(
        activeGroup,
        text,
        player,
        memberCountries,
        state.market.prices,
        state.language,
        state.relations
      );
      off.replies.forEach((r, idx) => {
        const mc = state.countries[r.countryId];
        if (!mc) return;
        onAppendMessage(activeGroup.id, {
          id: uid('gm'),
          senderId: mc.id,
          senderName: mc.leaderName,
          senderFlag: mc.flag,
          text: r.text,
          mood: r.mood,
          decision: r.decision,
          timestamp: `${state.year} Q${state.quarter}`,
          offlineFallback: true,
          proposedDeal: idx === 0 ? off.deal : undefined,
        });
      });
    };

    try {
      const apiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '';
      const response = await fetch(`${apiBase}/api/diplomacy/group-talk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          groupName: activeGroup.name,
          purpose: activeGroup.purpose,
          sharedTariffPct: activeGroup.sharedTariffPct ?? 18,
          userMessage: text,
          language: state.language,
          year: state.year,
          quarter: state.quarter,
          player: { id: player.id, name: player.name, leaderName: player.leaderName },
          members: memberCountries.map((m) => {
            const oilNet = (m.economy.factories.oil_gas || 0) - (m.economy.demand.oil_gas || 0);
            const chipNet = (m.economy.factories.semiconductors || 0) - (m.economy.demand.semiconductors || 0);
            return {
              id: m.id,
              name: m.name,
              leaderName: m.leaderName,
              leaderTitle: m.leaderTitle,
              leaderStyle: m.leaderStyle,
              bondScore: getRelation(state.relations, player.id, m.id).score,
              oilRole: oilNet >= 3 ? 'EXPORTER' : oilNet <= -3 ? 'IMPORTER' : 'BALANCED',
              chipRole: chipNet >= 3 ? 'EXPORTER' : chipNet <= -3 ? 'IMPORTER' : 'BALANCED',
            };
          }),
          history: [...activeGroup.messages, playerMsg].slice(-8).map((m) => ({
            senderName: m.senderName,
            text: m.text,
          })),
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        postOffline();
        return;
      }

      const data = await response.json();
      if (!response.ok) throw new Error(data?.error || 'Group chat failed.');

      const dealObj: GroupProposedDeal | undefined = data.deal
        ? {
            id: uid('gdeal'),
            type: data.deal.type,
            title: data.deal.title,
            summary: data.deal.summary,
            tariffPct: data.deal.tariffPct,
            commodity: data.deal.commodity,
            targetPriceM: data.deal.targetPriceM,
            withholdPct: data.deal.withholdPct,
            relationDelta: data.deal.relationDelta,
          }
        : undefined;

      const list: Array<{ countryId: string; mood?: GroupMessage['mood']; decision?: GroupMessage['decision']; text: string }> =
        data.replies || [];
      list.forEach((r, idx) => {
        const mc = state.countries[r.countryId] || memberCountries[idx];
        if (!mc) return;
        onAppendMessage(activeGroup.id, {
          id: uid('gm'),
          senderId: mc.id,
          senderName: mc.leaderName,
          senderFlag: mc.flag,
          text: r.text,
          mood: r.mood || 'PRAGMATIC',
          decision: r.decision,
          timestamp: `${state.year} Q${state.quarter}`,
          proposedDeal: idx === 0 ? dealObj : undefined,
        });
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (err instanceof TypeError || /failed to fetch|network|unexpected token|load failed/i.test(msg)) {
        postOffline();
      } else {
        setError(msg || 'Network error in group chat.');
      }
    } finally {
      setSending(false);
    }
  };

  const quickPrompts = isHi
    ? [
        'Sabhi member apna tariff 12% kar dein — बदले में trade badhega.',
        'Oil & Gas supply 35% stock karke rate badhate hain.',
        'Semiconductors ka price deal $150M fix karte hain.',
        'Milkar Defense Pact sign karte hain.',
      ]
    : [
        'Let us move our shared group tariff to 12% for mutual trade.',
        'Withhold 35% of Oil & Gas supply to push prices higher.',
        'Fix Semiconductor target price at $150M together.',
        'Let us sign a collective defense pact.',
      ];

  return (
    <div className="h-full p-2.5 md:p-4 overflow-hidden">
      <div className="h-full flex flex-col lg:flex-row bg-[#0E1625] border border-[#23324A] rounded-lg overflow-hidden">
        <div className="lg:w-72 bg-[#0B1220] border-b lg:border-b-0 lg:border-r border-[#23324A] flex flex-col shrink-0">
          <div className="px-4 py-3 border-b border-[#23324A] flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#F8FAFC] flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#E07A2B]" />
              <span>{isHi ? 'देशों के ग्रुप' : 'Alliances & Groups'}</span>
              <InfoButton topic="groups" language={state.language} />
            </span>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#E07A2B] hover:bg-[#EB883B] text-[#0B1220] text-[11px] font-semibold rounded cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isHi ? 'नया ग्रुप' : 'New Group'}</span>
            </button>
          </div>

          <div className="flex lg:flex-col overflow-x-auto lg:overflow-y-auto flex-1">
            {state.groups.map((g) => {
              const active = g.id === activeGroup?.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    setSelectedGroupId(g.id);
                    setEditingMembers(false);
                  }}
                  className={`text-left px-3.5 py-2.5 border-b border-[#182233] transition-colors shrink-0 lg:w-full cursor-pointer ${
                    active ? 'bg-[#192740]' : 'hover:bg-[#131E31]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#F8FAFC] whitespace-nowrap lg:truncate">{g.name}</span>
                    <span className="text-[10px] font-mono-num text-[#D99B26] shrink-0">{g.purpose}</span>
                  </div>
                  <div className="text-[11px] text-[#91A0B8] mt-0.5 hidden lg:flex items-center justify-between gap-2">
                    <span className="truncate">
                      {g.memberIds.map((id) => state.countries[id]?.flag).join(' ')} ({g.memberIds.length})
                    </span>
                    <span className="font-mono-num shrink-0">{g.sharedTariffPct ?? 18}%</span>
                  </div>
                </button>
              );
            })}
            {state.groups.length === 0 && (
              <div className="p-4 text-xs text-[#91A0B8]">No groups yet. Tap "New Group" to create one.</div>
            )}
          </div>
        </div>

        {activeGroup ? (
          <div className="flex-1 flex flex-col min-w-0 min-h-0">
            <div className="relative px-4 py-3 bg-[#121B2B] border-b border-[#23324A] flex flex-wrap items-center justify-between gap-2 overflow-hidden">
              <img
                src="/src/assets/images/group_council_table_1798598380308.jpg"
                alt=""
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-22 pointer-events-none"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0B1220]/95 via-[#0B1220]/82 to-[#0B1220]/90 pointer-events-none" />
              <div className="relative min-w-0">
                <div className="text-[11px] text-[#D99B26] font-mono-num flex items-center gap-1.5 flex-wrap">
                  <span>
                    {activeGroup.purpose} Group · {activeGroup.memberIds.length} Nations · Shared Tariff{' '}
                    {activeGroup.sharedTariffPct ?? 18}%
                  </span>
                  <InfoButton topic="tariff" language={state.language} />
                </div>
                <h3 className="font-display text-lg font-semibold text-[#F8FAFC] truncate">
                  {activeGroup.name}
                </h3>
                <div className="text-[11px] text-[#CBD5E1] truncate">
                  {activeGroup.memberIds.map((id) => `${state.countries[id]?.flag || ''} ${id}`).join('  ·  ')}
                </div>
              </div>
              <div className="relative flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditingMembers((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs bg-[#1A2840]/95 hover:bg-[#243757] border border-[#2A3C58] text-[#E8EDF4] rounded cursor-pointer"
                >
                  <Settings2 className="w-3.5 h-3.5" />
                  <span>Members</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteGroup(activeGroup.id)}
                  className="p-1.5 text-[#91A0B8] hover:text-[#F87171] hover:bg-[#1E2C42] rounded cursor-pointer"
                  title="Delete group"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {editingMembers && (
              <div className="p-3 bg-[#0B1220] border-b border-[#23324A] max-h-40 overflow-y-auto">
                <div className="text-[11px] text-[#CBD5E1] mb-2 font-medium">
                  Tap countries to add/remove from {activeGroup.name}:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {others.map((c) => {
                    const included = activeGroup.memberIds.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => toggleGroupMember(c.id)}
                        className={`px-2 py-1 text-[11px] rounded border cursor-pointer ${
                          included
                            ? 'bg-[#1D3557] border-[#3B82F6] text-[#F8FAFC]'
                            : 'bg-[#121B2B] border-[#23324A] text-[#91A0B8] hover:text-white'
                        }`}
                      >
                        {c.flag} {c.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
              {activeGroup.messages.map((m) => {
                const isMine = m.senderId === player.id;
                const dec = m.decision ? DECISION_STYLE[m.decision] : null;
                const tariffPreview =
                  m.proposedDeal?.type === 'GROUP_TARIFF' && m.proposedDeal.tariffPct !== undefined
                    ? {
                        oldDuty: calculateTariffBreakdown(20, activeGroup.sharedTariffPct ?? 18),
                        newDuty: calculateTariffBreakdown(20, m.proposedDeal.tariffPct),
                      }
                    : null;

                return (
                  <div key={m.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                    <div className="text-[11px] text-[#91A0B8] mb-1 flex flex-wrap items-center gap-1">
                      <span>{m.senderFlag} {m.senderName}</span>
                      {m.mood ? <span>· {m.mood}</span> : null}
                      {dec ? <span className={`font-semibold ${dec.cls}`}>· {isHi ? dec.hi : dec.en}</span> : null}
                      {m.offlineFallback ? <span>· Local Engine</span> : null}
                    </div>
                    <div
                      className={`max-w-[85%] px-3.5 py-2.5 rounded-lg text-sm leading-relaxed ${
                        isMine
                          ? 'bg-[#E07A2B] text-[#0B1220] font-medium'
                          : m.decision === 'REJECTED'
                            ? 'bg-[#26161A] border border-[#7F1D1D]/80 text-[#FEE2E2]'
                            : 'bg-[#172336] border border-[#2A3C58] text-[#E8EDF4]'
                      }`}
                    >
                      {m.text}
                    </div>
                    {m.proposedDeal && (
                      <div className="mt-2 max-w-[88%] w-full sm:w-[410px] p-3.5 bg-[#101B2D] border border-[#D99B26]/60 rounded-lg">
                        <div className="text-[11px] text-[#D99B26] font-medium">
                          Group Compromise · {m.proposedDeal.type.replace(/_/g, ' ')}
                        </div>
                        <div className="text-sm font-semibold text-[#F8FAFC] mt-0.5">{m.proposedDeal.title}</div>
                        <div className="text-xs text-[#CBD5E1] mt-1">{m.proposedDeal.summary}</div>

                        {tariffPreview && (
                          <div className="mt-2 p-2 rounded bg-[#0B1220] border border-[#23324A] text-[11px] font-mono-num space-y-0.5">
                            <div className="text-[#D99B26] font-sans text-[10px]">Tariff Impact (per $20B shipment)</div>
                            <div className="flex justify-between text-[#91A0B8]">
                              <span>Before ({tariffPreview.oldDuty.tariffPct}%)</span>
                              <span>${tariffPreview.oldDuty.tariffDutyB.toFixed(2)}B duty</span>
                            </div>
                            <div className="flex justify-between text-[#34D399] font-semibold">
                              <span>After ({tariffPreview.newDuty.tariffPct}%)</span>
                              <span>${tariffPreview.newDuty.tariffDutyB.toFixed(2)}B duty</span>
                            </div>
                          </div>
                        )}

                        <div className="mt-2.5">
                          {m.proposedDeal.accepted ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#34D399]">
                              <CheckCircle2 className="w-4 h-4" />
                              Ratified by {activeGroup.name}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onRatifyDeal(activeGroup.id, m.proposedDeal!)}
                              className="px-4 py-1.5 text-xs font-semibold bg-[#16A34A] hover:bg-[#15803D] text-white rounded cursor-pointer"
                            >
                              Ratify Across All Members
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {sending && (
                <div className="flex items-center gap-2 text-xs text-[#91A0B8]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#D99B26]" />
                  <span>Leaders are debating inside {activeGroup.name}...</span>
                </div>
              )}

              {error && (
                <div className="p-3 bg-[#7F1D1D]/40 border border-[#DC2626]/60 rounded-md text-xs text-[#FECACA]">
                  {error}
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            <div className="px-3.5 py-2 border-t border-[#1C2A40] bg-[#0B1220]/70 flex items-center gap-1.5 overflow-x-auto">
              {quickPrompts.map((p, i) => (
                <button
                  key={i}
                  type="button"
                  disabled={sending}
                  onClick={() => sendGroupMessage(p)}
                  className="px-2.5 py-1 text-[11px] bg-[#162338] hover:bg-[#1F304D] border border-[#263854] text-[#CBD5E1] rounded whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
                >
                  {p}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendGroupMessage();
              }}
              className="p-3 bg-[#121B2B] border-t border-[#23324A] flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={`Message ${activeGroup.name} leaders (English / Hinglish)...`}
                className="flex-1 px-3 py-2 text-sm bg-[#0B1220] border border-[#23324A] rounded-md text-[#F8FAFC] placeholder-[#6B7C96] focus:outline-none focus:border-[#E07A2B]"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#E07A2B] hover:bg-[#EB883B] disabled:opacity-45 text-[#0B1220] font-semibold text-sm rounded-md cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
                <span>Send</span>
              </button>
            </form>
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-sm text-[#91A0B8] gap-3">
            <div>Create a custom geopolitical group to start multi-country chats, shared tariffs, and cartel deals.</div>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#E07A2B] hover:bg-[#EB883B] text-[#0B1220] font-semibold text-xs rounded cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isHi ? 'पहला ग्रुप बनाएं' : 'Create First Group'}</span>
            </button>
          </div>
        )}
      </div>

      {creating && (
        <div
          className="fixed inset-0 z-[70] bg-[#050911]/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCreating(false)}
        >
          <form
            onSubmit={handleCreateSubmit}
            onClick={(e) => e.stopPropagation()}
            noValidate
            className="w-full max-w-lg max-h-[88vh] bg-[#121B2B] border border-[#2D3F5C] rounded-lg flex flex-col shadow-2xl overflow-hidden animate-panel-in"
          >
            <div className="px-5 py-3.5 border-b border-[#23324A] flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#F8FAFC]">
                {isHi ? 'नया ग्रुप बनाएं (Custom Group)' : 'Create Custom Country Group'}
              </h3>
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="p-1.5 text-[#91A0B8] hover:text-white rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
              {createError && (
                <div className="p-2.5 bg-[#451414] border border-[#DC2626] rounded flex items-center gap-2 text-[#FECACA]">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{createError}</span>
                </div>
              )}

              <div>
                <label className="text-[#CBD5E1] block mb-1 font-medium">
                  {isHi ? 'ग्रुप का नाम (Group Name)' : 'Group Name'}
                </label>
                <input
                  type="text"
                  autoFocus
                  value={newName}
                  onChange={(e) => {
                    setCreateError(null);
                    setNewName(e.target.value);
                  }}
                  placeholder="e.g. Asian Chip Cartel, Peace Bloc, Oil Alliance..."
                  className="w-full px-3 py-2.5 bg-[#0B1220] border border-[#23324A] rounded text-[#F8FAFC] focus:outline-none focus:border-[#E07A2B]"
                />
              </div>

              <div>
                <label className="text-[#CBD5E1] block mb-1 font-medium">
                  {isHi ? 'उद्देश्य (Purpose)' : 'Purpose'}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['TRADE', 'CARTEL', 'DEFENSE', 'DIPLOMACY'] as GroupPurpose[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setNewPurpose(p)}
                      className={`py-2 px-2 rounded border font-medium cursor-pointer ${
                        newPurpose === p
                          ? 'bg-[#E07A2B] border-[#E07A2B] text-[#0B1220]'
                          : 'bg-[#0B1220] border-[#23324A] text-[#CBD5E1]'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label className="text-[#CBD5E1] font-medium">
                    {isHi
                      ? `सदस्य देश चुनें (${newMembers.length} चुने गए)`
                      : `Select Member Countries (${newMembers.length} chosen)`}
                  </label>
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={selectMajorPowers}
                      className="px-2 py-0.5 rounded bg-[#1A2840] hover:bg-[#243757] text-[#60A5FA] cursor-pointer"
                    >
                      + Major Powers
                    </button>
                    <button
                      type="button"
                      onClick={selectAllies}
                      className="px-2 py-0.5 rounded bg-[#1A2840] hover:bg-[#243757] text-[#34D399] cursor-pointer"
                    >
                      + Allies
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewMembers([])}
                      className="px-2 py-0.5 rounded bg-[#1A2840] hover:bg-[#243757] text-[#91A0B8] cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto p-2 bg-[#0B1220] border border-[#23324A] rounded">
                  {others.map((c) => {
                    const selected = newMembers.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => toggleNewMember(c.id)}
                        className={`px-2 py-1.5 rounded border text-[11px] cursor-pointer ${
                          selected
                            ? 'bg-[#1D3557] border-[#3B82F6] text-white'
                            : 'bg-[#121B2B] border-[#23324A] text-[#91A0B8] hover:text-white'
                        }`}
                      >
                        {c.flag} {c.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="px-5 py-3 border-t border-[#23324A] flex gap-2">
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="flex-1 py-2.5 bg-[#1A2840] hover:bg-[#243757] text-[#CBD5E1] rounded text-xs font-medium cursor-pointer"
              >
                {isHi ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={submitCreateGroup}
                className="flex-1 py-2.5 bg-[#E07A2B] hover:bg-[#EB883B] text-[#0B1220] rounded text-xs font-semibold cursor-pointer"
              >
                {isHi ? 'ग्रुप बनाएं (Create)' : 'Create Group'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
