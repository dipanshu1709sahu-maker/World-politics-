import { useEffect, useState } from 'react';
import {
  BookOpen,
  Factory,
  FastForward,
  Globe2,
  HelpCircle,
  Landmark,
  MessageSquare,
  RotateCcw,
  Shield,
  Trophy,
  Users,
  Vote,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ActiveTab,
  CommodityId,
  Country,
  DefenseTechId,
  DiplomacyMessage,
  GameState,
  GroupMessage,
  GroupProposedDeal,
  GroupPurpose,
  MapLayer,
  ProposedDeal,
  UNResolutionType,
  WeaponType,
} from './game/types';
import {
  acceptTradeRequest,
  advanceTurn,
  appendGroupMessage,
  applyGroupDeal,
  applySignedDeal,
  buildFactory,
  buyWeaponsFrom,
  castUNVote,
  clearSavedGame,
  createGroup,
  createNewGame,
  declareWar,
  deleteGroup,
  downsizeFactory,
  executeWarTactic,
  loadGame,
  lobbyUNResolution,
  moveReserveToWarehouse,
  performQuickDiplomacy,
  produceWeapons,
  proposePeaceTreaty,
  proposePriceDeal,
  proposeUNResolution,
  rejectTradeRequest,
  releaseColony,
  releaseStockpile,
  researchDefenseTech,
  resolveActiveUNVote,
  resolveWarVictory,
  runCampaignAction,
  saveGame,
  sellWeaponsTo,
  sendManualTradeRequest,
  setWithholdPct,
  triggerProxyConflict,
  uid,
  updateGroupMembers,
  updatePolicySliders,
} from './game/simulation';
import { computeMilitaryPower, relKey } from './game/worldData';
import { playSfx } from './game/sound';
import { TitleScreen } from './components/TitleScreen';
import { WorldMap } from './components/WorldMap';
import { CountryDossier } from './components/CountryDossier';
import { EconomyPanel } from './components/EconomyPanel';
import { DefensePanel } from './components/DefensePanel';
import { UNPanel } from './components/UNPanel';
import { ElectionPanel } from './components/ElectionPanel';
import { RankingsPanel } from './components/RankingsPanel';
import { StateVisitChat } from './components/StateVisitChat';
import { GroupsPanel } from './components/GroupsPanel';
import { GameGuideModal, InfoButton } from './components/InfoButton';
import { GDPBreakdownModal } from './components/GDPBreakdownModal';
import { VictoryTermsModal } from './components/VictoryTermsModal';
import { CelebrationBanner, CelebrationPayload } from './components/CelebrationBanner';

export default function App() {
  const [savedExists, setSavedExists] = useState(false);
  const [game, setGame] = useState<GameState | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('MAP');
  const [mapLayer, setMapLayer] = useState<MapLayer>('POLITICAL');
  const [selectedCountryId, setSelectedCountryId] = useState<string>('IND');
  const [visitPartnerId, setVisitPartnerId] = useState<string>('USA');
  const [visitModalOpen, setVisitModalOpen] = useState(false);
  const [gdpModalOpen, setGdpModalOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideInitialTab, setGuideInitialTab] = useState<'guide' | 'qa'>('qa');
  const [celebration, setCelebration] = useState<CelebrationPayload | null>(null);
  const [toast, setToast] = useState<{ msg: string; tone: 'ok' | 'warn' | 'err' } | null>(null);

  useEffect(() => {
    const existing = loadGame();
    if (existing) setSavedExists(true);
  }, []);

  useEffect(() => {
    if (game) saveGame(game);
  }, [game]);

  const openGuideModal = (initialTab: 'guide' | 'qa') => {
    setGuideInitialTab(initialTab);
    setGuideOpen(true);
  };

  const celebrate = (title: string, subtitle: string, tone: CelebrationPayload['tone'] = 'gold') => {
    setCelebration({ id: Date.now() + Math.random(), title, subtitle, tone });
  };

  const notify = (msg: string, tone: 'ok' | 'warn' | 'err' = 'ok') => {
    setToast({ msg, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 3800);
  };

  const handleStart = (countryId: string, difficulty: GameState['difficulty'], language: 'en' | 'hi') => {
    const fresh = createNewGame(countryId, difficulty, language);
    setGame(fresh);
    setSelectedCountryId(countryId);
    setVisitPartnerId(countryId === 'USA' ? 'IND' : 'USA');
    setActiveTab('MAP');
    playSfx('deal', true);
  };

  const handleResume = () => {
    const existing = loadGame();
    if (existing) {
      setGame(existing);
      setSelectedCountryId(existing.playerCountryId);
      setActiveTab('MAP');
      playSfx('click', existing.soundEnabled);
    }
  };

  const handleResetToMenu = () => {
    clearSavedGame();
    setSavedExists(false);
    setGame(null);
    setVisitModalOpen(false);
    setGdpModalOpen(false);
    setGuideOpen(false);
  };

  if (!game) {
    return <TitleScreen hasSavedGame={savedExists} onStart={handleStart} onResume={handleResume} />;
  }

  const player = game.countries[game.playerCountryId];
  const isHi = game.language === 'hi';
  const quartersToElection = Math.max(0, game.election.nextElectionTurn - game.turn);
  const pendingTrades = game.tradeRequests.filter((r) => r.status === 'PENDING').length;

  const handleNextQuarter = () => {
    const next = advanceTurn(game);
    setGame(next);
    playSfx(next.victory.state !== 'PLAYING' ? 'election' : 'turn', next.soundEnabled);
    const latest = next.news[0];
    if (latest) {
      notify(`${next.year} Q${next.quarter} — ${latest.headline}`, latest.category === 'WAR' ? 'warn' : 'ok');
    } else {
      notify(`Advanced to ${next.year} Q${next.quarter}.`);
    }
  };

  const handleStartVisit = (partnerId: string) => {
    if (partnerId === game.playerCountryId) return;
    setVisitPartnerId(partnerId);
    setGame((prev) => {
      if (!prev) return prev;
      const copy: GameState = JSON.parse(JSON.stringify(prev));
      const partner = copy.countries[partnerId];
      const existingArc = copy.visitArcs.some((a) => a.toId === partnerId && a.turn === copy.turn);
      if (!existingArc && partner) {
        copy.visitArcs.push({
          id: uid('arc'),
          fromId: copy.playerCountryId,
          toId: partnerId,
          turn: copy.turn,
          purpose: 'Bilateral Summit',
        });
      }
      if (!copy.visitSessions[partnerId] && partner) {
        copy.visitSessions[partnerId] = {
          partnerId,
          hostLocation: partner.capital,
          startedTurn: copy.turn,
          messages: [],
        };
      }
      const k1 = relKey(copy.playerCountryId, partnerId);
      const k2 = relKey(partnerId, copy.playerCountryId);
      if (copy.relations[k1]) {
        copy.relations[k1].visitsCount += 1;
        copy.relations[k1].lastVisitTurn = copy.turn;
      }
      if (copy.relations[k2]) {
        copy.relations[k2].visitsCount += 1;
        copy.relations[k2].lastVisitTurn = copy.turn;
      }
      return copy;
    });
    playSfx('deal', game.soundEnabled);
    setVisitModalOpen(true);
  };

  const handleAppendMessage = (partnerId: string, msg: DiplomacyMessage, relationDelta = 0) => {
    setGame((prev) => {
      if (!prev) return prev;
      const copy: GameState = JSON.parse(JSON.stringify(prev));
      if (!copy.visitSessions[partnerId]) {
        copy.visitSessions[partnerId] = {
          partnerId,
          hostLocation: copy.countries[partnerId]?.capital || 'Summit',
          startedTurn: copy.turn,
          messages: [],
        };
      }
      copy.visitSessions[partnerId].messages.push(msg);
      if (relationDelta !== 0) {
        const k1 = relKey(copy.playerCountryId, partnerId);
        const k2 = relKey(partnerId, copy.playerCountryId);
        if (copy.relations[k1]) copy.relations[k1].score = Math.max(-100, Math.min(100, copy.relations[k1].score + relationDelta));
        if (copy.relations[k2]) copy.relations[k2].score = Math.max(-100, Math.min(100, copy.relations[k2].score + relationDelta));
      }
      return copy;
    });
  };

  const handleSignDeal = (deal: ProposedDeal) => {
    const res = applySignedDeal(game, deal);
    setGame(res.next);
    playSfx(res.ok ? 'deal' : 'alert', game.soundEnabled);
    notify(res.msg, res.ok ? 'ok' : 'err');
    if (res.ok) celebrate('Treaty Ratified!', deal.title, 'gold');
  };

  const handleQuickDiplomacy = (
    partnerId: string,
    action: 'TRADE_PACT' | 'NON_AGGRESSION' | 'DEFENSE_PACT' | 'SANCTIONS' | 'LIFT_SANCTIONS' | 'AID' | 'TARIFF_DOWN' | 'TARIFF_UP'
  ) => {
    const res = performQuickDiplomacy(game, partnerId, action);
    setGame(res.next);
    playSfx(res.ok ? (action === 'SANCTIONS' ? 'alert' : 'deal') : 'alert', game.soundEnabled);
    notify(res.msg, res.ok ? 'ok' : 'err');
  };

  const handleBuildFactory = (com: CommodityId) => {
    const res = buildFactory(game, com);
    setGame(res.next);
    playSfx(res.ok ? 'deal' : 'alert', game.soundEnabled);
    notify(res.msg, res.ok ? 'ok' : 'err');
  };

  const handleDownsizeFactory = (com: CommodityId) => {
    const res = downsizeFactory(game, com);
    setGame(res.next);
    playSfx(res.ok ? 'click' : 'alert', game.soundEnabled);
    notify(res.msg, res.ok ? 'ok' : 'err');
  };

  const handleAcceptTrade = (requestId: string) => {
    const res = acceptTradeRequest(game, requestId);
    setGame(res.next);
    playSfx(res.ok ? 'deal' : 'alert', game.soundEnabled);
    notify(res.msg, res.ok ? 'ok' : 'err');
    if (res.ok) celebrate('Trade Completed', res.msg, 'emerald');
  };

  const handleRejectTrade = (requestId: string) => {
    setGame(rejectTradeRequest(game, requestId));
    playSfx('click', game.soundEnabled);
    notify(isHi ? 'ट्रेड अनुरोध मना कर दिया गया।' : 'Trade request declined.', 'warn');
  };

  const handleSendManualTrade = (partnerId: string, commodity: CommodityId, mode: 'SELL' | 'BUY', quantity: number) => {
    const res = sendManualTradeRequest(game, partnerId, commodity, mode, quantity);
    setGame(res.next);
    playSfx(res.ok ? 'deal' : 'alert', game.soundEnabled);
    notify(res.msg, res.ok ? 'ok' : 'err');
    if (res.ok) celebrate(mode === 'SELL' ? 'Export Executed' : 'Import Delivered', res.msg, 'emerald');
  };

  const handleUpdatePolicy = (
    patch: Partial<Pick<Country['economy'], 'taxRate' | 'tariffRate' | 'welfarePct' | 'rdPct'>> & { defenseBudgetPct?: number }
  ) => {
    setGame(updatePolicySliders(game, patch));
  };

  const handleResearchTech = (techId: DefenseTechId) => {
    const res = researchDefenseTech(game, techId);
    setGame(res.next);
    playSfx(res.ok ? 'deal' : 'alert', game.soundEnabled);
    notify(res.msg, res.ok ? 'ok' : 'err');
    if (res.ok) celebrate('Defense Tech Unlocked!', res.msg, 'sapphire');
  };

  const handleProduceWeapon = (wt: WeaponType) => {
    const res = produceWeapons(game, wt);
    setGame(res.next);
    playSfx(res.ok ? 'deal' : 'alert', game.soundEnabled);
    notify(res.msg, res.ok ? 'ok' : 'err');
  };

  const handleBuyWeapons = (sellerId: string, wt: WeaponType) => {
    const res = buyWeaponsFrom(game, sellerId, wt);
    setGame(res.next);
    playSfx(res.ok ? 'deal' : 'alert', game.soundEnabled);
    notify(res.msg, res.ok ? 'ok' : 'err');
  };

  const handleSellWeapons = (buyerId: string, wt: WeaponType, covert: boolean) => {
    const res = sellWeaponsTo(game, buyerId, wt, covert);
    setGame(res.next);
    playSfx(res.ok ? (covert ? 'war' : 'deal') : 'alert', game.soundEnabled);
    notify(res.msg, res.ok ? (covert ? 'warn' : 'ok') : 'err');
  };

  const handleTriggerProxyWar = (a: string, b: string) => {
    const res = triggerProxyConflict(game, a, b);
    setGame(res.next);
    playSfx(res.ok ? 'war' : 'alert', game.soundEnabled);
    notify(res.msg, res.ok ? 'warn' : 'err');
  };

  const handleDeclareWar = (targetId: string) => {
    const res = declareWar(game, targetId);
    setGame(res.next);
    playSfx(res.ok ? 'war' : 'alert', game.soundEnabled);
    notify(res.msg, res.ok ? 'warn' : 'err');
  };

  const handleWarTactic = (warId: string, tactic: 'AIR_STRIKE' | 'GROUND_OFFENSIVE' | 'NAVAL_BLOCKADE' | 'MISSILE_BARRAGE') => {
    const res = executeWarTactic(game, warId, tactic);
    setGame(res.next);
    playSfx(res.ok ? 'war' : 'alert', game.soundEnabled);
    notify(res.msg, res.ok ? 'warn' : 'err');
  };

  const handleResolveVictory = (choice: 'COLONY' | 'REPARATIONS' | 'FRIENDLY_REGIME') => {
    const res = resolveWarVictory(game, choice);
    setGame(res.next);
    playSfx(res.ok ? 'election' : 'alert', game.soundEnabled);
    notify(res.msg, res.ok ? 'ok' : 'err');
    if (res.ok) celebrate('War Victory Settled!', res.msg, 'gold');
  };

  const handleReleaseColony = (colonyId: string) => {
    const res = releaseColony(game, colonyId);
    setGame(res.next);
    playSfx(res.ok ? 'deal' : 'alert', game.soundEnabled);
    notify(res.msg, res.ok ? 'ok' : 'err');
  };

  const handlePeaceTreaty = (warId: string) => {
    const res = proposePeaceTreaty(game, warId);
    setGame(res.next);
    playSfx(res.ok ? 'deal' : 'alert', game.soundEnabled);
    notify(res.msg, res.ok ? 'ok' : 'err');
  };

  const handleCastUNVote = (resId: string, vote: 'YES' | 'NO' | 'ABSTAIN') => {
    setGame(castUNVote(game, resId, vote));
    playSfx('click', game.soundEnabled);
  };

  const handleLobbyUN = (resId: string) => {
    const res = lobbyUNResolution(game, resId);
    setGame(res.next);
    playSfx(res.ok ? 'deal' : 'alert', game.soundEnabled);
    notify(res.msg, res.ok ? 'ok' : 'err');
  };

  const handleResolveUN = () => {
    const res = resolveActiveUNVote(game);
    setGame(res.next);
    playSfx('gavel', game.soundEnabled);
    notify(res.msg, res.ok ? 'ok' : 'err');
    if (res.ok && res.msg.toLowerCase().includes('passed')) celebrate('UN Resolution Passed!', res.msg, 'sapphire');
  };

  const handleProposeUN = (type: UNResolutionType, targetId?: string) => {
    const res = proposeUNResolution(game, type, targetId);
    setGame(res.next);
    playSfx(res.ok ? 'gavel' : 'alert', game.soundEnabled);
    notify(res.msg, res.ok ? 'ok' : 'err');
  };

  const handleCampaign = (type: 'RALLY' | 'STIMULUS' | 'TAX_RELIEF' | 'WELFARE_PUSH' | 'SOFT_POWER_EXPO' | 'DEFENSE_PARADE') => {
    const res = runCampaignAction(game, type);
    setGame(res.next);
    playSfx(res.ok ? 'election' : 'alert', game.soundEnabled);
    notify(res.msg, res.ok ? 'ok' : 'err');
  };

  const handleSetWithholdPct = (com: CommodityId, pct: number) => {
    const res = setWithholdPct(game, com, pct);
    setGame(res.next);
    playSfx('click', game.soundEnabled);
    notify(res.msg, 'ok');
  };

  const handleMoveReserveToWarehouse = (com: CommodityId) => {
    const res = moveReserveToWarehouse(game, com);
    setGame(res.next);
    playSfx(res.ok ? 'click' : 'alert', game.soundEnabled);
    notify(res.msg, res.ok ? 'ok' : 'err');
  };

  const handleReleaseStockpile = (com: CommodityId) => {
    const res = releaseStockpile(game, com);
    setGame(res.next);
    playSfx(res.ok ? 'deal' : 'alert', game.soundEnabled);
    notify(res.msg, res.ok ? 'ok' : 'err');
    if (res.ok) celebrate('Reserve Released for Profit!', res.msg, 'gold');
  };

  const handleProposePriceDeal = (partnerId: string, com: CommodityId, targetPriceM: number) => {
    const res = proposePriceDeal(game, partnerId, com, targetPriceM);
    setGame(res.next);
    playSfx(res.ok ? 'deal' : 'alert', game.soundEnabled);
    notify(res.msg, res.ok ? 'ok' : 'err');
    if (res.ok) celebrate('Price Accord Signed!', res.msg, 'gold');
  };

  const handleCreateGroup = (name: string, purpose: GroupPurpose, memberIds: string[]) => {
    const res = createGroup(game, name, purpose, memberIds);
    if (!res.ok || !res.groupId) {
      playSfx('alert', game.soundEnabled);
      notify(res.msg, 'err');
      return undefined;
    }
    setGame(res.next);
    playSfx('deal', game.soundEnabled);
    notify(res.msg, 'ok');
    celebrate('New Group Formed!', `"${name.trim()}" is live with ${memberIds.length + 1} nations.`, 'sapphire');
    return res.groupId;
  };

  const handleUpdateGroupMembers = (groupId: string, memberIds: string[]) => {
    setGame((prev) => (prev ? updateGroupMembers(prev, groupId, memberIds) : prev));
  };

  const handleDeleteGroup = (groupId: string) => {
    setGame((prev) => (prev ? deleteGroup(prev, groupId) : prev));
    notify(isHi ? 'ग्रुप हटा दिया गया।' : 'Group deleted.', 'warn');
  };

  const handleAppendGroupMsg = (groupId: string, msg: GroupMessage) => {
    setGame((prev) => (prev ? appendGroupMessage(prev, groupId, msg) : prev));
  };

  const handleRatifyGroupDeal = (groupId: string, deal: GroupProposedDeal) => {
    const res = applyGroupDeal(game, groupId, deal);
    setGame(res.next);
    playSfx(res.ok ? 'deal' : 'alert', game.soundEnabled);
    notify(res.msg, res.ok ? 'ok' : 'err');
    if (res.ok) celebrate('Group Accord Ratified!', deal.title, 'gold');
  };

  const navItems: Array<{ id: ActiveTab; label: string; shortLabel: string; icon: typeof Globe2; badge?: number }> = [
    { id: 'MAP', label: isHi ? 'नक्शा' : 'World Map', shortLabel: isHi ? 'नक्शा' : 'Map', icon: Globe2 },
    { id: 'ECONOMY', label: isHi ? 'अर्थव्यवस्था' : 'Economy', shortLabel: isHi ? 'अर्थ' : 'Economy', icon: Factory, badge: pendingTrades },
    { id: 'DEFENSE', label: isHi ? 'रक्षा और युद्ध' : 'Defense', shortLabel: isHi ? 'रक्षा' : 'Defense', icon: Shield },
    { id: 'DIPLOMACY', label: isHi ? 'कूटनीति' : 'Summits', shortLabel: isHi ? 'बातचीत' : 'Chat', icon: MessageSquare },
    { id: 'GROUPS', label: isHi ? 'ग्रुप चैट' : 'Groups', shortLabel: isHi ? 'ग्रुप' : 'Groups', icon: Users, badge: game.groups.length },
    { id: 'UN', label: 'UN', shortLabel: 'UN', icon: Landmark },
    { id: 'ELECTION', label: isHi ? 'चुनाव' : 'Elections', shortLabel: isHi ? 'चुनाव' : 'Vote', icon: Vote },
    { id: 'RANKINGS', label: isHi ? 'रैंकिंग' : 'Rankings', shortLabel: isHi ? 'रैंक' : 'Ranks', icon: Trophy },
  ];

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0B1220] text-[#E8EDF4] overflow-hidden">
      {/* Top Bar: Clean on Mobile (Wordmark + Guide + Next Quarter), 3-Zone on Desktop */}
      <header className="h-14 px-3.5 md:px-5 bg-[#0F1726] border-b border-[#23324A] flex items-center justify-between gap-3 md:gap-6 shrink-0">
        <button
          onClick={() => setActiveTab('MAP')}
          className="font-display text-base md:text-lg font-semibold tracking-tight text-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Global Mandate
        </button>

        {/* Desktop Nav Links */}
        <nav className="hidden md:flex items-center gap-5 overflow-x-auto no-scrollbar text-sm">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  playSfx('click', game.soundEnabled);
                }}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 flex items-center gap-1.5 ${
                  active
                    ? 'text-[#F8FAFC] border-[#E07A2B] font-medium'
                    : 'text-[#91A0B8] border-transparent hover:text-[#E8EDF4]'
                }`}
              >
                <span>{item.label}</span>
                {item.badge && item.badge > 0 ? (
                  <span className="px-1.5 py-0.2 rounded-full bg-[#E07A2B] text-[#0B1220] text-[10px] font-bold font-mono-num">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openGuideModal('qa')}
            className="md:hidden inline-flex items-center gap-1 px-2.5 h-9 rounded-md bg-[#162338] border border-[#263854] text-[#60A5FA] text-xs font-medium cursor-pointer"
            aria-label="Open Q&A"
          >
            <HelpCircle className="w-4 h-4" />
            <span>Q&amp;A</span>
          </button>
          <button
            type="button"
            onClick={() => openGuideModal('guide')}
            className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-md bg-[#162338] border border-[#263854] text-[#FBBF24] cursor-pointer"
            aria-label="Game Guide"
          >
            <BookOpen className="w-4 h-4" />
          </button>
          <button
            onClick={handleNextQuarter}
            className="flex items-center gap-1.5 px-3.5 md:px-4 py-2 md:py-1.5 bg-[#E07A2B] hover:bg-[#EB883B] text-[#0B1220] text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>{isHi ? 'अगली तिमाही' : 'Next Quarter'}</span>
          </button>
        </div>
      </header>

      {/* Compact National Telemetry Strip — readable on phone & desktop */}
      <div className="px-3.5 md:px-5 py-2 bg-[#121B2B] border-b border-[#23324A] flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-xs shrink-0">
        <div className="flex flex-wrap items-center gap-x-3.5 md:gap-x-5 gap-y-1">
          <span className="font-semibold text-[#F8FAFC] whitespace-nowrap">
            {player.flag} {isHi ? player.nameHi : player.name}
          </span>
          <span className="text-[#91A0B8] font-mono-num whitespace-nowrap">
            {game.year} Q{game.quarter}
          </span>
          <button
            type="button"
            onClick={() => setGdpModalOpen(true)}
            className="text-[#CBD5E1] font-mono-num whitespace-nowrap hover:bg-[#1C2A42] px-1.5 py-0.5 rounded border border-transparent hover:border-[#2A3C58] transition-colors cursor-pointer"
            title={isHi ? 'GDP बढ़ाने के तरीके देखें' : 'Tap to see how to grow GDP'}
          >
            GDP <b className="text-[#F8FAFC]">${player.economy.gdp.toLocaleString()}B</b>{' '}
            <span className={`underline decoration-dotted ${player.economy.gdpGrowth >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'}`}>
              ({player.economy.gdpGrowth >= 0 ? '+' : ''}{player.economy.gdpGrowth}%)
            </span>
          </button>
          <span className="text-[#CBD5E1] font-mono-num whitespace-nowrap inline-flex items-center gap-1">
            <span>Treasury <b className={player.economy.treasury >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'}>${player.economy.treasury.toFixed(1)}B</b></span>
            <InfoButton topic="treasury" language={game.language} />
          </span>
          <span className="text-[#CBD5E1] font-mono-num whitespace-nowrap inline-flex items-center gap-1">
            <span>Happy <b className="text-[#34D399]">{player.economy.happiness.toFixed(0)}</b></span>
            <InfoButton topic="happiness" language={game.language} />
          </span>
          <span className="text-[#CBD5E1] font-mono-num whitespace-nowrap inline-flex items-center gap-1">
            <span>Soft <b className="text-[#60A5FA]">{player.economy.softPower.toFixed(0)}</b></span>
            <InfoButton topic="softPower" language={game.language} />
          </span>
          <span className="text-[#CBD5E1] font-mono-num whitespace-nowrap inline-flex items-center gap-1">
            <span>Vote <b className="text-[#FBBF24]">{player.economy.approval.toFixed(0)}%</b> · {quartersToElection}Q</span>
            <InfoButton topic="approval" language={game.language} />
          </span>
          <span className="text-[#CBD5E1] font-mono-num whitespace-nowrap inline-flex items-center gap-1">
            <span>Mil <b className="text-[#F8FAFC]">{computeMilitaryPower(player.military)}</b></span>
            <InfoButton topic="military" language={game.language} />
          </span>
        </div>

        <div className="flex items-center gap-3 text-[11px] shrink-0">
          <button
            type="button"
            onClick={() => openGuideModal('qa')}
            className="hidden md:inline-flex items-center gap-1 text-[#60A5FA] hover:text-[#93C5FD] whitespace-nowrap cursor-pointer font-medium"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Q&amp;A</span>
          </button>
          <button
            type="button"
            onClick={() => openGuideModal('guide')}
            className="hidden md:inline-flex items-center gap-1 text-[#FBBF24] hover:text-[#FDE68A] whitespace-nowrap cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>{isHi ? 'गाइड' : 'Guide'}</span>
          </button>
          <button
            onClick={() => setGame({ ...game, language: game.language === 'en' ? 'hi' : 'en' })}
            className="text-[#91A0B8] hover:text-[#F8FAFC] whitespace-nowrap cursor-pointer"
          >
            {game.language === 'en' ? 'हिन्दी' : 'English'}
          </button>
          <button
            onClick={() => setGame({ ...game, soundEnabled: !game.soundEnabled })}
            className="text-[#91A0B8] hover:text-[#F8FAFC] cursor-pointer"
            aria-label="Toggle sound"
          >
            {game.soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={handleResetToMenu}
            className="flex items-center gap-1 text-[#91A0B8] hover:text-[#F8FAFC] whitespace-nowrap cursor-pointer"
            title="New campaign"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Menu</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 min-h-0 overflow-hidden relative pb-[66px] md:pb-0">
        {activeTab === 'MAP' && (
          <div className="h-full p-3 md:p-4 grid grid-cols-1 lg:grid-cols-12 gap-3 md:gap-4 overflow-y-auto lg:overflow-hidden">
            <div className="lg:col-span-8 xl:col-span-9 min-h-[340px] lg:min-h-0 lg:h-full flex flex-col gap-3">
              <div className="flex-1 min-h-[300px] lg:min-h-0">
                <WorldMap
                  state={game}
                  selectedCountryId={selectedCountryId}
                  onSelectCountry={(id) => {
                    setSelectedCountryId(id);
                    playSfx('click', game.soundEnabled);
                  }}
                  layer={mapLayer}
                  onChangeLayer={setMapLayer}
                />
              </div>
              {/* Compact World Wire Strip */}
              <div className="px-3.5 py-2 bg-[#121B2B] border border-[#23324A] rounded-md flex items-center justify-between gap-3 text-xs shrink-0">
                <div className="truncate text-[#CBD5E1]">
                  <span className="text-[#D99B26] font-medium mr-2">Latest · {game.news[0]?.category}</span>
                  {game.news[0]?.headline}
                </div>
                <button
                  onClick={() => setActiveTab('RANKINGS')}
                  className="text-[#60A5FA] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  All News
                </button>
              </div>
            </div>
            <div className="lg:col-span-4 xl:col-span-3 min-h-[420px] lg:min-h-0 lg:h-full">
              <CountryDossier
                state={game}
                countryId={selectedCountryId}
                onStartVisit={handleStartVisit}
                onQuickDiplomacy={handleQuickDiplomacy}
                onDeclareWar={handleDeclareWar}
                onOpenDefenseTab={() => setActiveTab('DEFENSE')}
                onReleaseColony={handleReleaseColony}
              />
            </div>
          </div>
        )}

        {activeTab === 'ECONOMY' && (
          <div key="tab-economy" className="h-full animate-panel-in">
            <EconomyPanel
              state={game}
              onBuildFactory={handleBuildFactory}
              onDownsizeFactory={handleDownsizeFactory}
              onUpdatePolicy={handleUpdatePolicy}
              onAcceptTrade={handleAcceptTrade}
              onRejectTrade={handleRejectTrade}
              onSendManualTrade={handleSendManualTrade}
              onSetWithholdPct={handleSetWithholdPct}
              onMoveReserveToWarehouse={handleMoveReserveToWarehouse}
              onReleaseStockpile={handleReleaseStockpile}
              onProposePriceDeal={handleProposePriceDeal}
              onOpenGdpBreakdown={() => setGdpModalOpen(true)}
              onOpenSummitWith={(partnerId) => handleStartVisit(partnerId)}
            />
          </div>
        )}

        {activeTab === 'DEFENSE' && (
          <div key="tab-defense" className="h-full animate-panel-in">
            <DefensePanel
              state={game}
              onProduceWeapon={handleProduceWeapon}
              onBuyWeapons={handleBuyWeapons}
              onSellWeapons={handleSellWeapons}
              onTriggerProxyWar={handleTriggerProxyWar}
              onWarTactic={handleWarTactic}
              onPeaceTreaty={handlePeaceTreaty}
              onDeclareWar={handleDeclareWar}
              onResearchTech={handleResearchTech}
              onReleaseColony={handleReleaseColony}
            />
          </div>
        )}

        {activeTab === 'DIPLOMACY' && (
          <div className="h-full p-2.5 md:p-4">
            <StateVisitChat
              state={game}
              partnerId={visitPartnerId}
              onSelectPartner={(id) => {
                setVisitPartnerId(id);
                playSfx('click', game.soundEnabled);
              }}
              onAppendMessage={handleAppendMessage}
              onSignDeal={handleSignDeal}
              embedded
            />
          </div>
        )}

        {activeTab === 'GROUPS' && (
          <div key="tab-groups" className="h-full animate-panel-in">
            <GroupsPanel
              state={game}
              onCreateGroup={handleCreateGroup}
              onUpdateMembers={handleUpdateGroupMembers}
              onDeleteGroup={handleDeleteGroup}
              onAppendMessage={handleAppendGroupMsg}
              onRatifyDeal={handleRatifyGroupDeal}
            />
          </div>
        )}

        {activeTab === 'UN' && (
          <UNPanel
            state={game}
            onCastVote={handleCastUNVote}
            onLobby={handleLobbyUN}
            onResolve={handleResolveUN}
            onPropose={handleProposeUN}
          />
        )}

        {activeTab === 'ELECTION' && (
          <ElectionPanel state={game} onCampaignAction={handleCampaign} />
        )}

        {activeTab === 'RANKINGS' && (
          <RankingsPanel
            state={game}
            onSelectCountry={(id) => {
              setSelectedCountryId(id);
              setActiveTab('MAP');
            }}
          />
        )}

        {/* Toast Notification */}
        {toast && (
          <div
            className={`fixed bottom-20 md:bottom-5 left-3 right-3 md:left-auto md:right-5 z-50 md:max-w-md px-4 py-2.5 rounded-md border text-xs font-medium shadow-xl ${
              toast.tone === 'err'
                ? 'bg-[#451414] border-[#DC2626] text-[#FECACA]'
                : toast.tone === 'warn'
                  ? 'bg-[#422006] border-[#D97706] text-[#FDE68A]'
                  : 'bg-[#102820] border-[#16A34A] text-[#BBF7D0]'
            }`}
          >
            {toast.msg}
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation Bar — big readable labels, >=44px touch targets */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-[66px] bg-[#0F1726]/98 border-t border-[#23324A] flex items-stretch overflow-x-auto no-scrollbar"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                playSfx('click', game.soundEnabled);
              }}
              className={`relative flex-1 min-w-[54px] flex flex-col items-center justify-center gap-1 px-1 transition-colors cursor-pointer ${
                active ? 'text-[#E07A2B] bg-[#162338]' : 'text-[#91A0B8] hover:text-[#E8EDF4]'
              }`}
            >
              <Icon className="w-[18px] h-[18px]" />
              <span className="text-[10.5px] font-medium leading-none whitespace-nowrap">{item.shortLabel}</span>
              {item.badge && item.badge > 0 ? (
                <span className="absolute top-1.5 right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#E07A2B] text-[#0B1220] text-[9px] font-bold flex items-center justify-center font-mono-num">
                  {item.badge}
                </span>
              ) : null}
              {active && <span className="absolute top-0 inset-x-2 h-[2px] bg-[#E07A2B] rounded-b" />}
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <GDPBreakdownModal
        state={game}
        open={gdpModalOpen}
        onClose={() => setGdpModalOpen(false)}
        onNavigateTab={(tab) => setActiveTab(tab)}
      />

      <VictoryTermsModal state={game} onResolve={handleResolveVictory} />

      <CelebrationBanner celebration={celebration} onDismiss={() => setCelebration(null)} />

      <GameGuideModal
        open={guideOpen}
        language={game.language}
        initialTab={guideInitialTab}
        onClose={() => setGuideOpen(false)}
      />

      {/* State Visit Modal (launched from Map Country Dossier) */}
      {visitModalOpen && (
        <StateVisitChat
          state={game}
          partnerId={visitPartnerId}
          onSelectPartner={setVisitPartnerId}
          onAppendMessage={handleAppendMessage}
          onSignDeal={handleSignDeal}
          onClose={() => setVisitModalOpen(false)}
        />
      )}

      {/* Victory / Defeat Overlay */}
      {game.victory.state !== 'PLAYING' && (
        <div className="fixed inset-0 z-50 bg-[#050911]/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#121B2B] border border-[#2D3F5C] rounded-lg p-6 text-center space-y-4 shadow-2xl">
            <div className={`text-xs font-semibold ${game.victory.state === 'WON' ? 'text-[#34D399]' : 'text-[#F87171]'}`}>
              {game.victory.state === 'WON' ? 'Campaign Victory' : 'Campaign Ended'}
            </div>
            <h2 className="font-display text-3xl font-semibold text-[#F8FAFC]">{game.victory.title}</h2>
            <p className="text-sm text-[#CBD5E1] leading-relaxed">{game.victory.reason}</p>
            <div className="font-mono-num text-lg font-semibold text-[#D99B26]">
              Final Mandate Score: {game.victory.score}
            </div>
            <div className="flex gap-3 pt-2">
              <button
                onClick={() => handleStart(game.playerCountryId, game.difficulty, game.language)}
                className="flex-1 py-2.5 bg-[#E07A2B] hover:bg-[#EB883B] text-[#0B1220] text-sm font-semibold rounded-md cursor-pointer"
              >
                Play Again
              </button>
              <button
                onClick={handleResetToMenu}
                className="flex-1 py-2.5 bg-[#182438] hover:bg-[#23334D] border border-[#2A3C58] text-[#E8EDF4] text-sm font-medium rounded-md cursor-pointer"
              >
                Choose Nation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
