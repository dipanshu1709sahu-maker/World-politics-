import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Loader2, Plane, Send, X } from 'lucide-react';
import { DiplomacyMessage, GameState, ProposedDeal } from '../game/types';
import { computeMilitaryPower } from '../game/worldData';
import { getRelation, uid } from '../game/simulation';
import { runOfflineSummitReply } from '../game/offlineDiplomacy';
import { InfoButton } from './InfoButton';

interface StateVisitChatProps {
  state: GameState;
  partnerId: string;
  onSelectPartner: (id: string) => void;
  onAppendMessage: (partnerId: string, msg: DiplomacyMessage, relationDelta?: number) => void;
  onSignDeal: (deal: ProposedDeal) => void;
  onClose?: () => void;
  embedded?: boolean;
}

export const StateVisitChat: React.FC<StateVisitChatProps> = ({
  state,
  partnerId,
  onSelectPartner,
  onAppendMessage,
  onSignDeal,
  onClose,
  embedded = false,
}) => {
  const player = state.countries[state.playerCountryId];
  const partner = state.countries[partnerId] || state.countries.USA;
  const rel = getRelation(state.relations, player.id, partner.id);
  const session = state.visitSessions[partner.id];
  const messages = session?.messages || [];

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending]);

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;
    setError(null);
    setInput('');

    const userMsg: DiplomacyMessage = {
      id: uid('msg'),
      sender: 'player',
      text,
      timestamp: `${state.year} Q${state.quarter}`,
    };
    onAppendMessage(partner.id, userMsg, 0);
    setSending(true);

    const postOfflineFallback = () => {
      const off = runOfflineSummitReply(text, player, partner, rel, state.language);
      const replyMsg: DiplomacyMessage = {
        id: uid('msg'),
        sender: 'leader',
        text: off.reply,
        mood: off.mood,
        timestamp: `${state.year} Q${state.quarter}`,
        proposedDeal: off.deal,
        offlineFallback: true,
      };
      onAppendMessage(partner.id, replyMsg, off.relationDelta);
    };

    try {
      const apiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '';
      const response = await fetch(`${apiBase}/api/diplomacy/talk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userMessage: text,
          language: state.language,
          year: state.year,
          quarter: state.quarter,
          player: {
            id: player.id,
            name: player.name,
            leaderName: player.leaderName,
            leaderTitle: player.leaderTitle,
            gdp: player.economy.gdp,
            treasury: player.economy.treasury,
            softPower: player.economy.softPower,
            militaryPower: computeMilitaryPower(player.military),
          },
          partner: {
            id: partner.id,
            name: partner.name,
            leaderName: partner.leaderName,
            leaderTitle: partner.leaderTitle,
            leaderStyle: partner.leaderStyle,
            capital: partner.capital,
            gdp: partner.economy.gdp,
            treasury: partner.economy.treasury,
            softPower: partner.economy.softPower,
            militaryPower: computeMilitaryPower(partner.military),
            blocs: partner.blocs,
          },
          relation: {
            score: rel.score,
            tariff: rel.tariff,
            treaties: rel.treaties,
          },
          activeWarsContext: state.wars.map(
            (w) => `${state.countries[w.attackerId]?.name} vs ${state.countries[w.defenderId]?.name} (score ${w.warScore})`
          ),
          history: [...messages, userMsg].slice(-8).map((m) => ({
            sender: m.sender,
            text: m.text,
          })),
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      // In standalone Capacitor APKs without a backend server, /api/... serves index.html (text/html).
      if (!contentType.includes('application/json')) {
        postOfflineFallback();
        return;
      }

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Could not reach leader summit channel.');
      }

      const dealObj: ProposedDeal | undefined = data.deal
        ? {
            id: uid('deal'),
            partnerId: partner.id,
            type: data.deal.type,
            title: data.deal.title,
            summary: data.deal.summary,
            commodity: data.deal.commodity,
            weaponType: data.deal.weaponType,
            quantity: data.deal.quantity,
            tariffPct: data.deal.tariffPct,
            costOrValueB: data.deal.costOrValueB,
            relationDelta: data.deal.relationDelta,
            softPowerDelta: data.deal.softPowerDelta,
            happinessDelta: data.deal.happinessDelta,
          }
        : undefined;

      const replyMsg: DiplomacyMessage = {
        id: uid('msg'),
        sender: 'leader',
        text: data.reply,
        mood: data.mood,
        timestamp: `${state.year} Q${state.quarter}`,
        proposedDeal: dealObj,
      };
      onAppendMessage(partner.id, replyMsg, data.relationDelta || 0);
    } catch (err: unknown) {
      // Network/unreachable backend in offline APK mode: route cleanly to built-in summit engine
      const msg = err instanceof Error ? err.message : '';
      if (err instanceof TypeError || /failed to fetch|network|unexpected token|load failed/i.test(msg)) {
        postOfflineFallback();
      } else {
        setError(msg || 'Network error during summit talk.');
      }
    } finally {
      setSending(false);
    }
  };

  const quickStarters =
    state.language === 'hi'
      ? [
          'हम दोनों देशों के बीच टैरिफ कम करके नया ट्रेड समझौता करना चाहते हैं।',
          'क्या आप हमारे साथ जॉइंट सेमीकंडक्टर या डिफेंस फैक्ट्री लगाएंगे?',
          'हम आपसे फाइटर जेट्स या मिसाइल डिफेंस सिस्टम खरीदना चाहते हैं।',
          'शांति और स्थिरता के लिए नॉन-एग्रेशन पैक्ट साइन करते हैं।',
        ]
      : [
          `Let's negotiate a lower bilateral tariff and expand trade.`,
          `Can we sign a defense deal for fighter jets or missile systems?`,
          `Let's build a joint semiconductor or pharma factory together.`,
          `Let's sign a non-aggression pact and support each other at the UN.`,
        ];

  const others = Object.values(state.countries).filter((c) => c.id !== player.id);

  return (
    <div
      className={
        embedded
          ? 'h-full flex flex-col lg:flex-row bg-[#0E1625] border border-[#23324A] rounded-lg overflow-hidden'
          : 'fixed inset-0 z-50 bg-[#050911]/80 backdrop-blur-sm flex items-center justify-center p-4'
      }
    >
      <div
        className={
          embedded
            ? 'w-full h-full flex flex-col lg:flex-row overflow-hidden'
            : 'w-full max-w-5xl h-[82vh] bg-[#0F1726] border border-[#2D3F5C] rounded-lg overflow-hidden flex flex-col lg:flex-row shadow-2xl'
        }
      >
        {/* Leader List Sidebar */}
        <div className="lg:w-64 bg-[#0B1220] border-b lg:border-b-0 lg:border-r border-[#23324A] flex flex-col shrink-0">
          <div className="px-4 py-3 border-b border-[#23324A] text-xs font-semibold text-[#F8FAFC] flex items-center gap-2">
            <Plane className="w-3.5 h-3.5 text-[#60A5FA]" />
            State Visits &amp; Leaders
          </div>
          <div className="flex lg:flex-col overflow-x-auto lg:overflow-y-auto flex-1">
            {others.map((c) => {
              const active = c.id === partner.id;
              const cr = getRelation(state.relations, player.id, c.id);
              return (
                <button
                  key={c.id}
                  onClick={() => onSelectPartner(c.id)}
                  className={`text-left px-3 py-2.5 border-b border-[#182233] transition-colors shrink-0 lg:w-full cursor-pointer ${
                    active ? 'bg-[#192740]' : 'hover:bg-[#131E31]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#F8FAFC] whitespace-nowrap">
                      {c.flag} {c.name}
                    </span>
                    <span
                      className={`font-mono-num text-[11px] ${
                        cr.score >= 30 ? 'text-[#34D399]' : cr.score < -10 ? 'text-[#F87171]' : 'text-[#FBBF24]'
                      }`}
                    >
                      {cr.score > 0 ? `+${cr.score}` : cr.score}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#91A0B8] truncate hidden lg:block">{c.leaderName}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Chat Area */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Summit Header */}
          <div className="px-5 py-3.5 bg-[#121B2B] border-b border-[#23324A] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] text-[#D99B26] flex items-center gap-1.5 flex-wrap">
                <span>Official Bilateral Summit · {partner.capital} · Bond {rel.score > 0 ? `+${rel.score}` : rel.score} · Tariff {rel.tariff}%</span>
                <InfoButton topic="bond" language={state.language} />
              </div>
              <h3 className="font-display text-lg font-semibold text-[#F8FAFC] truncate">
                {partner.flag} {partner.leaderTitle} {partner.leaderName} ({partner.name})
              </h3>
            </div>
            {onClose && (
              <button
                onClick={onClose}
                className="p-2 text-[#91A0B8] hover:text-[#F8FAFC] hover:bg-[#1E2C42] rounded cursor-pointer"
                aria-label="Close summit"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {messages.length === 0 && (
              <div className="max-w-lg mx-auto text-center py-6 space-y-3">
                <div className="text-sm text-[#CBD5E1]">
                  {player.leaderName} has arrived in {partner.capital} to meet {partner.leaderName}.
                </div>
                <div className="text-xs text-[#91A0B8]">
                  Talk naturally in English or Hinglish about trade, tariffs, buying/selling weapons, joint factories, peace treaties, or UN support. Deals proposed by the leader can be signed live.
                </div>
              </div>
            )}

            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.sender === 'player' ? 'items-end' : 'items-start'}`}
              >
                <div className="text-[11px] text-[#91A0B8] mb-1">
                  {m.sender === 'player' ? `${player.flag} ${player.leaderName}` : `${partner.flag} ${partner.leaderName}`}
                  {m.mood ? ` · ${m.mood}` : ''}
                  {m.offlineFallback ? ' · Offline Summit' : ''}
                </div>
                <div
                  className={`max-w-[82%] px-4 py-2.5 rounded-lg text-sm leading-relaxed ${
                    m.sender === 'player'
                      ? 'bg-[#E07A2B] text-[#0B1220] font-medium'
                      : 'bg-[#172336] border border-[#2A3C58] text-[#E8EDF4]'
                  }`}
                >
                  {m.text}
                </div>

                {/* Binding Deal Card */}
                {m.proposedDeal && (
                  <div className="mt-2.5 max-w-[86%] w-full sm:w-[400px] p-4 bg-[#101B2D] border border-[#D99B26]/60 rounded-lg">
                    <div className="text-[11px] text-[#D99B26] font-medium">
                      Binding Agreement · {m.proposedDeal.type.replace(/_/g, ' ')}
                    </div>
                    <div className="text-sm font-semibold text-[#F8FAFC] mt-0.5">{m.proposedDeal.title}</div>
                    <div className="text-xs text-[#CBD5E1] mt-1 leading-relaxed">{m.proposedDeal.summary}</div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px] font-mono-num text-[#91A0B8]">
                      {m.proposedDeal.costOrValueB !== undefined && m.proposedDeal.costOrValueB !== 0 && (
                        <span className={m.proposedDeal.costOrValueB > 0 ? 'text-[#34D399]' : 'text-[#FBBF24]'}>
                          Treasury: {m.proposedDeal.costOrValueB > 0 ? '+' : ''}${m.proposedDeal.costOrValueB}B
                        </span>
                      )}
                      {m.proposedDeal.tariffPct !== undefined && <span>Tariff: {m.proposedDeal.tariffPct}%</span>}
                      {m.proposedDeal.relationDelta !== undefined && (
                        <span>Bond: {m.proposedDeal.relationDelta >= 0 ? '+' : ''}{m.proposedDeal.relationDelta}</span>
                      )}
                    </div>
                    <div className="mt-3">
                      {m.proposedDeal.accepted ? (
                        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#34D399]">
                          <CheckCircle2 className="w-4 h-4" />
                          Signed &amp; Ratified
                        </div>
                      ) : (
                        <button
                          onClick={() => onSignDeal(m.proposedDeal!)}
                          className="px-4 py-1.5 text-xs font-semibold bg-[#16A34A] hover:bg-[#15803D] text-white rounded cursor-pointer"
                        >
                          Sign &amp; Ratify Agreement
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-[#91A0B8]">
                <Loader2 className="w-4 h-4 animate-spin text-[#D99B26]" />
                <span>{partner.leaderName} is consulting cabinet advisors...</span>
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
          <div className="px-4 py-2 border-t border-[#1C2A40] bg-[#0B1220]/70 flex items-center gap-1.5 overflow-x-auto">
            {quickStarters.map((st, idx) => (
              <button
                key={idx}
                onClick={() => sendMessage(st)}
                disabled={sending}
                className="px-2.5 py-1 text-[11px] bg-[#162338] hover:bg-[#1F304D] border border-[#263854] text-[#CBD5E1] rounded whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
              >
                {st}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3.5 bg-[#121B2B] border-t border-[#23324A] flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Negotiate with ${partner.leaderName} (English or Hinglish)...`}
              className="flex-1 px-3.5 py-2 text-sm bg-[#0B1220] border border-[#23324A] rounded-md text-[#F8FAFC] placeholder-[#6B7C96] focus:outline-none focus:border-[#E07A2B]"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="flex items-center gap-1.5 px-4 py-2 bg-[#E07A2B] hover:bg-[#EB883B] disabled:opacity-45 text-[#0B1220] font-semibold text-sm rounded-md cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              <span>Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
