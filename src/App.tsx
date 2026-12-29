import { useEffect, useState } from 'react';
import {
  FastForward,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ActiveTab,
  CommodityId,
  Country,
  DiplomacyMessage,
  GameState,
  MapLayer,
  ProposedDeal,
  UNResolutionType,
  WeaponType,
} from './game/types';
import {
  advanceTurn,
  applySignedDeal,
  buildFactory,
  buyWeaponsFrom,
  castUNVote,
  clearSavedGame,
  createNewGame,
  declareWar,
  downsizeFactory,
  executeWarTactic,
  loadGame,
  lobbyUNResolution,
  performQuickDiplomacy,
  produceWeapons,
  proposePeaceTreaty,
  proposeUNResolution,
  resolveActiveUNVote,
  runCampaignAction,
  saveGame,
  sellWeaponsTo,
  triggerProxyConflict,
  uid,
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

export default function App() {
  const [savedExists, setSavedExists] = useState(false);
  const [game, setGame] = useState<GameState | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('MAP');
  const [mapLayer, setMapLayer] = useState<MapLayer>('POLITICAL');
  const [selectedCountryId, setSelectedCountryId] = useState<string>('IND');
  const [visitPartnerId, setVisitPartnerId] = useState<string>('USA');
  const [visitModalOpen, setVisitModalOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; tone: 'ok' | 'warn' | 'err' } | null>(null);

  useEffect(() => {
    const existing = loadGame();
    if (existing) setSavedExists(true);
  }, []);

  useEffect(() => {
    if (game) saveGame(game);
  }, [game]);

  const notify = (msg: string, tone: 'ok' | 'warn' | 'err' = 'ok') => {
    setToast({ msg, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 3600);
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
  };

  if (!game) {
    return <TitleScreen hasSavedGame={savedExists} onStart={handleStart} onResume={handleResume} />;
  }

  const player = game.countries[game.playerCountryId];
  const isHi = game.language === 'hi';
  const quartersToElection = Math.max(0, game.election.nextElectionTurn - game.turn);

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

  const handleUpdatePolicy = (
    patch: Partial<Pick<Country['economy'], 'taxRate' | 'tariffRate' | 'welfarePct' | 'rdPct'>> & { defenseBudgetPct?: number }
  ) => {
    setGame(updatePolicySliders(game, patch));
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

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'MAP', label: isHi ? 'नक्शा' : 'World Map' },
    { id: 'ECONOMY', label: isHi ? 'अर्थव्यवस्था' : 'Economy' },
    { id: 'DEFENSE', label: isHi ? 'रक्षा और युद्ध' : 'Defense' },
    { id: 'DIPLOMACY', label: isHi ? 'कूटनीति' : 'Summits' },
    { id: 'UN', label: 'UN' },
    { id: 'ELECTION', label: isHi ? 'चुनाव' : 'Elections' },
    { id: 'RANKINGS', label: isHi ? 'रैंकिंग' : 'Rankings' },
  ];

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0B1220] text-[#E8EDF4] overflow-hidden">
      {/* Top Bar Contract: Single Wordmark — Nav Links — 1 Primary Action */}
      <header className="h-14 px-5 bg-[#0F1726] border-b border-[#23324A] flex items-center justify-between gap-8 shrink-0">
        <button
          onClick={() => setActiveTab('MAP')}
          className="font-display text-lg font-semibold tracking-tight text-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Global Mandate
        </button>

        <nav className="flex items-center gap-5 overflow-x-auto no-scrollbar text-sm">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  playSfx('click', game.soundEnabled);
                }}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                  active
                    ? 'text-[#F8FAFC] border-[#E07A2B] font-medium'
                    : 'text-[#91A0B8] border-transparent hover:text-[#E8EDF4]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <button
          onClick={handleNextQuarter}
          className="flex items-center gap-1.5 px-4 py-1.5 bg-[#E07A2B] hover:bg-[#EB883B] text-[#0B1220] text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FastForward className="w-3.5 h-3.5" />
          <span>{isHi ? 'अगली तिमाही' : 'Next Quarter'}</span>
        </button>
      </header>

      {/* Compact National Telemetry Strip */}
      <div className="px-5 py-2 bg-[#121B2B] border-b border-[#23324A] flex flex-wrap items-center justify-between gap-x-6 gap-y-1 text-xs shrink-0">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <span className="font-medium text-[#F8FAFC] whitespace-nowrap">
            {player.flag} {isHi ? player.nameHi : player.name}
          </span>
          <span className="text-[#91A0B8] font-mono-num whitespace-nowrap">
            {game.year} Q{game.quarter}
          </span>
          <span className="text-[#CBD5E1] font-mono-num whitespace-nowrap">
            GDP <b className="text-[#F8FAFC]">${player.economy.gdp.toLocaleString()}B</b> ({player.economy.gdpGrowth >= 0 ? '+' : ''}{player.economy.gdpGrowth}%)
          </span>
          <span className="text-[#CBD5E1] font-mono-num whitespace-nowrap">
            Treasury <b className={player.economy.treasury >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'}>${player.economy.treasury.toFixed(1)}B</b>
          </span>
          <span className="text-[#CBD5E1] font-mono-num whitespace-nowrap">
            Happiness <b className="text-[#34D399]">{player.economy.happiness.toFixed(0)}</b>
          </span>
          <span className="text-[#CBD5E1] font-mono-num whitespace-nowrap">
            Soft Power <b className="text-[#60A5FA]">{player.economy.softPower.toFixed(0)}</b>
          </span>
          <span className="text-[#CBD5E1] font-mono-num whitespace-nowrap">
            Approval <b className="text-[#FBBF24]">{player.economy.approval.toFixed(0)}%</b> · Election {quartersToElection}Q
          </span>
          <span className="text-[#CBD5E1] font-mono-num whitespace-nowrap">
            Military <b className="text-[#F8FAFC]">{computeMilitaryPower(player.military)}</b>
          </span>
        </div>

        <div className="flex items-center gap-3 text-[11px] shrink-0">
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
      <main className="flex-1 min-h-0 overflow-hidden relative">
        {activeTab === 'MAP' && (
          <div className="h-full p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 xl:col-span-9 min-h-[380px] h-full flex flex-col gap-3">
              <div className="flex-1 min-h-0">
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
              <div className="px-4 py-2 bg-[#121B2B] border border-[#23324A] rounded-md flex items-center justify-between gap-4 text-xs shrink-0">
                <div className="truncate text-[#CBD5E1]">
                  <span className="text-[#D99B26] font-medium mr-2">Latest · {game.news[0]?.category}</span>
                  {game.news[0]?.headline}
                </div>
                <button
                  onClick={() => setActiveTab('RANKINGS')}
                  className="text-[#60A5FA] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  All Dispatches
                </button>
              </div>
            </div>
            <div className="lg:col-span-4 xl:col-span-3 min-h-0 h-full">
              <CountryDossier
                state={game}
                countryId={selectedCountryId}
                onStartVisit={handleStartVisit}
                onQuickDiplomacy={handleQuickDiplomacy}
                onDeclareWar={handleDeclareWar}
                onOpenDefenseTab={() => setActiveTab('DEFENSE')}
              />
            </div>
          </div>
        )}

        {activeTab === 'ECONOMY' && (
          <EconomyPanel
            state={game}
            onBuildFactory={handleBuildFactory}
            onDownsizeFactory={handleDownsizeFactory}
            onUpdatePolicy={handleUpdatePolicy}
          />
        )}

        {activeTab === 'DEFENSE' && (
          <DefensePanel
            state={game}
            onProduceWeapon={handleProduceWeapon}
            onBuyWeapons={handleBuyWeapons}
            onSellWeapons={handleSellWeapons}
            onTriggerProxyWar={handleTriggerProxyWar}
            onWarTactic={handleWarTactic}
            onPeaceTreaty={handlePeaceTreaty}
            onDeclareWar={handleDeclareWar}
          />
        )}

        {activeTab === 'DIPLOMACY' && (
          <div className="h-full p-4">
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
            className={`fixed bottom-5 right-5 z-50 max-w-md px-4 py-2.5 rounded-md border text-xs font-medium shadow-xl ${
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
