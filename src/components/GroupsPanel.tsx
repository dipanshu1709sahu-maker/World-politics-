import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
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
import { uid } from '../game/simulation';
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

  const [selectedGroupId, setSelectedGroupId] = useState<string>(state.groups[0]?.id || '');
  const [creating, setCreating] = useState(false);
  const [editingMembers, setEditingMembers] = useState(false);

  const [newName, setNewName] = useState('');
  const [newPurpose, setNewPurpose] = useState<GroupPurpose>('CARTEL');
  const [newMembers, setNewMembers] = useState<string[]>(['USA', 'SAU', 'JPN'].filter((id) => id !== player.id));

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

  const toggleNewMember = (id: string) => {
    setNewMembers((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const createdId = onCreateGroup(newName, newPurpose, newMembers);
    if (createdId) {
      setSelectedGroupId(createdId);
      setNewName('');
      setCreating(false);
    }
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
        state.language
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
          members: memberCountries.map((m) => ({
            id: m.id,
            name: m.name,
            leaderName: m.leaderName,
            leaderTitle: m.leaderTitle,
            leaderStyle: m.leaderStyle,
          })),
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

      const list: Array<{ countryId: string; mood?: GroupMessage['mood']; text: string }> = data.replies || [];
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
        'Sabhi member apna tariff 10% kar dein.',
        'Oil & Gas supply 35% stock karke rate badhate hain.',
        'Semiconductors ka price deal $150M fix karte hain.',
        'Milkar Defense Pact sign karte hain.',
      ]
    : [
        'Let us set our shared group tariff to 10%.',
        'Withhold 35% of Oil & Gas supply to push prices higher.',
        'Fix Semiconductor target price at $150M together.',
        'Let us sign a collective defense pact.',
      ];

  return (
    <div className="h-full p-2.5 md:p-4 overflow-hidden">
      <div className="h-full flex flex-col lg:flex-row bg-[#0E1625] border border-[#23324A] rounded-lg overflow-hidden">
        {/* Sidebar: Groups List */}
        <div className="lg:w-72 bg-[#0B1220] border-b lg:border-b-0 lg:border-r border-[#23324A] flex flex-col shrink-0">
          <div className="px-4 py-3 border-b border-[#23324A] flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#F8FAFC] flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#E07A2B]" />
              <span>{isHi ? 'देशों के ग्रुप' : 'Alliances & Groups'}</span>
              <InfoButton topic="groups" language={state.language} />
            </span>
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#E07A2B] hover:bg-[#EB883B] text-[#0B1220] text-[11px] font-semibold rounded cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New</span>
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
              <div className="p-4 text-xs text-[#91A0B8]">No groups yet. Click "New" to create one.</div>
            )}
          </div>
        </div>

        {/* Main Group Chat Panel */}
        {activeGroup ? (
          <div className="flex-1 flex flex-col min-w-0 min-h-0">
            {/* Group Header */}
            <div className="px-4 py-3 bg-[#121B2B] border-b border-[#23324A] flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] text-[#D99B26] font-mono-num">
                  {activeGroup.purpose} Group · {activeGroup.memberIds.length} Nations · Shared Tariff {activeGroup.sharedTariffPct ?? 18}%
                </div>
                <h3 className="font-display text-lg font-semibold text-[#F8FAFC] truncate">
                  {activeGroup.name}
                </h3>
                <div className="text-[11px] text-[#91A0B8] truncate">
                  {activeGroup.memberIds.map((id) => `${state.countries[id]?.flag || ''} ${id}`).join('  ·  ')}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditingMembers((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs bg-[#1A2840] hover:bg-[#243757] border border-[#2A3C58] text-[#E8EDF4] rounded cursor-pointer"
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

            {/* Inline Member Editor */}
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

            {/* Chat Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
              {activeGroup.messages.map((m) => {
                const isMine = m.senderId === player.id;
                return (
                  <div key={m.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                    <div className="text-[11px] text-[#91A0B8] mb-1">
                      {m.senderFlag} {m.senderName}
                      {m.mood ? ` · ${m.mood}` : ''}
                      {m.offlineFallback ? ' · Offline Group' : ''}
                    </div>
                    <div
                      className={`max-w-[85%] px-3.5 py-2.5 rounded-lg text-sm leading-relaxed ${
                        isMine
                          ? 'bg-[#E07A2B] text-[#0B1220] font-medium'
                          : 'bg-[#172336] border border-[#2A3C58] text-[#E8EDF4]'
                      }`}
                    >
                      {m.text}
                    </div>
                    {m.proposedDeal && (
                      <div className="mt-2 max-w-[88%] w-full sm:w-[400px] p-3.5 bg-[#101B2D] border border-[#D99B26]/60 rounded-lg">
                        <div className="text-[11px] text-[#D99B26] font-medium">
                          Group Agreement · {m.proposedDeal.type.replace(/_/g, ' ')}
                        </div>
                        <div className="text-sm font-semibold text-[#F8FAFC] mt-0.5">{m.proposedDeal.title}</div>
                        <div className="text-xs text-[#CBD5E1] mt-1">{m.proposedDeal.summary}</div>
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
                  <span>Leaders are replying in {activeGroup.name}...</span>
                </div>
              )}

              {error && (
                <div className="p-3 bg-[#7F1D1D]/40 border border-[#DC2626]/60 rounded-md text-xs text-[#FECACA]">
                  {error}
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {/* Starter Prompts */}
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

            {/* Chat Input */}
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
          <div className="flex-1 flex items-center justify-center p-6 text-center text-sm text-[#91A0B8]">
            Create a custom geopolitical group to start multi-country group chats, shared tariffs, and cartel pricing deals.
          </div>
        )}
      </div>

      {/* Create New Group Modal */}
      {creating && (
        <div
          className="fixed inset-0 z-[70] bg-[#050911]/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCreating(false)}
        >
          <form
            onSubmit={handleCreate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[86vh] bg-[#121B2B] border border-[#2D3F5C] rounded-lg flex flex-col shadow-2xl overflow-hidden"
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
              <div>
                <label className="text-[#CBD5E1] block mb-1 font-medium">Group Name</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Asian Chip Cartel, Peace Bloc, Oil Alliance..."
                  className="w-full px-3 py-2 bg-[#0B1220] border border-[#23324A] rounded text-[#F8FAFC] focus:outline-none focus:border-[#E07A2B]"
                />
              </div>
              <div>
                <label className="text-[#CBD5E1] block mb-1 font-medium">Purpose</label>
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
                <label className="text-[#CBD5E1] block mb-1.5 font-medium">
                  Select Member Countries ({newMembers.length} chosen)
                </label>
                <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto p-2 bg-[#0B1220] border border-[#23324A] rounded">
                  {others.map((c) => {
                    const selected = newMembers.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => toggleNewMember(c.id)}
                        className={`px-2 py-1 rounded border text-[11px] cursor-pointer ${
                          selected
                            ? 'bg-[#1D3557] border-[#3B82F6] text-white'
                            : 'bg-[#121B2B] border-[#23324A] text-[#91A0B8]'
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
                className="flex-1 py-2 bg-[#1A2840] text-[#CBD5E1] rounded text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!newName.trim() || newMembers.length === 0}
                className="flex-1 py-2 bg-[#E07A2B] hover:bg-[#EB883B] disabled:opacity-45 text-[#0B1220] rounded text-xs font-semibold cursor-pointer"
              >
                Create Group
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
