import React from 'react';
import { Crown, DollarSign, Handshake } from 'lucide-react';
import { GameState } from '../game/types';

interface VictoryTermsModalProps {
  state: GameState;
  onResolve: (choice: 'COLONY' | 'REPARATIONS' | 'FRIENDLY_REGIME') => void;
}

export const VictoryTermsModal: React.FC<VictoryTermsModalProps> = ({ state, onResolve }) => {
  const pv = state.pendingWarVictory;
  if (!pv) return null;

  const defeated = state.countries[pv.defeatedId];
  if (!defeated) return null;
  const isHi = state.language === 'hi';
  const tributePerQ = (defeated.economy.gdp * 0.008).toFixed(1);

  return (
    <div className="fixed inset-0 z-[80] bg-[#050911]/90 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#121B2B] border border-[#D99B26]/70 rounded-lg p-5 sm:p-6 shadow-2xl space-y-4">
        <div>
          <div className="text-xs font-semibold text-[#FBBF24]">
            {isHi ? 'युद्ध में ऐतिहासिक जीत!' : 'Decisive War Victory!'}
          </div>
          <h2 className="font-display text-2xl font-semibold text-[#F8FAFC] mt-1">
            {defeated.flag} {isHi ? `${defeated.nameHi} ने हार मान ली` : `${defeated.name} Surrenders`}
          </h2>
          <p className="text-xs text-[#CBD5E1] mt-1 leading-relaxed">
            {isHi
              ? 'आपने यह युद्ध जीत लिया है! अब चुनें कि इस देश के साथ क्या शर्त रखें:'
              : 'Choose your post-war peace and territorial settlement terms:'}
          </p>
        </div>

        <div className="space-y-2.5">
          {/* Option 1: Colony */}
          <button
            type="button"
            onClick={() => onResolve('COLONY')}
            className="w-full text-left p-4 bg-[#1A2538] hover:bg-[#22314A] border border-[#D99B26]/60 rounded-lg transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#FBBF24] flex items-center gap-2">
                <Crown className="w-4 h-4" />
                {isHi ? 'अपनी कॉलोनी बनाएं (Capture Colony)' : 'Capture as a Colony'}
              </span>
              <span className="font-mono-num text-[11px] text-[#34D399]">+${tributePerQ}B / Q</span>
            </div>
            <div className="text-xs text-[#CBD5E1] mt-1">
              {isHi
                ? `तुरंत +$${(pv.reparationsB * 0.4).toFixed(0)}B, हर तिमाही राजस्व, 2% टैरिफ और +85 स्कोर। (Soft Power -9)`
                : `Instant +$${(pv.reparationsB * 0.4).toFixed(0)}B, quarterly tribute, 2% tariff priority & +85 score. (-9 Soft Power)`}
            </div>
          </button>

          {/* Option 2: Reparations */}
          <button
            type="button"
            onClick={() => onResolve('REPARATIONS')}
            className="w-full text-left p-4 bg-[#132232] hover:bg-[#1B2F44] border border-[#34D399]/50 rounded-lg transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#34D399] flex items-center gap-2">
                <DollarSign className="w-4 h-4" />
                {isHi ? 'युद्ध हर्जाना वसूलें (War Reparations)' : 'Demand War Reparations'}
              </span>
              <span className="font-mono-num text-[11px] text-[#34D399]">+${pv.reparationsB}B</span>
            </div>
            <div className="text-xs text-[#CBD5E1] mt-1">
              {isHi
                ? `देश आज़ाद रखें और खजाने में एकमुश्त $${pv.reparationsB}B वसूलें (+7% Approval)।`
                : `Collect an immediate $${pv.reparationsB}B cash settlement and weaken their military readiness (+7% Approval).`}
            </div>
          </button>

          {/* Option 3: Friendly Regime */}
          <button
            type="button"
            onClick={() => onResolve('FRIENDLY_REGIME')}
            className="w-full text-left p-4 bg-[#131F36] hover:bg-[#1A2B4A] border border-[#60A5FA]/50 rounded-lg transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#60A5FA] flex items-center gap-2">
                <Handshake className="w-4 h-4" />
                {isHi ? 'दोस्ताना सरकार बनाएं (Friendly Regime)' : 'Install Friendly Government'}
              </span>
              <span className="font-mono-num text-[11px] text-[#60A5FA]">+8 Soft Power</span>
            </div>
            <div className="text-xs text-[#CBD5E1] mt-1">
              {isHi
                ? 'विश्व में सम्मान (+8 Soft Power), +70 Bond, ट्रेड और शांति समझौता सक्रिय।'
                : 'Global praise (+8 Soft Power), +4 Happiness, +70 Bond, and active Trade & Non-Aggression pacts.'}
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
