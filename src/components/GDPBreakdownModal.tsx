import React from 'react';
import { ArrowRight, TrendingDown, TrendingUp, X } from 'lucide-react';
import { ActiveTab, GameState } from '../game/types';
import { getGdpGrowthBreakdown } from '../game/simulation';

interface GDPBreakdownModalProps {
  state: GameState;
  open: boolean;
  onClose: () => void;
  onNavigateTab: (tab: ActiveTab) => void;
}

export const GDPBreakdownModal: React.FC<GDPBreakdownModalProps> = ({
  state,
  open,
  onClose,
  onNavigateTab,
}) => {
  if (!open) return null;

  const player = state.countries[state.playerCountryId];
  const isHi = state.language === 'hi';
  const breakdown = getGdpGrowthBreakdown(state);
  const g = player.economy.gdpGrowth;

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#050911]/85 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[88vh] bg-[#121B2B] border border-[#2D3F5C] rounded-lg flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#23324A] flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-[#D99B26]">
              {player.flag} {isHi ? player.nameHi : player.name} · {isHi ? 'GDP ग्रोथ विश्लेषण' : 'GDP Growth Explainer'}
            </div>
            <h2 className="font-display text-2xl font-semibold text-[#F8FAFC] flex items-center gap-2 mt-0.5">
              <span>${player.economy.gdp.toLocaleString()}B</span>
              <span className={`font-mono-num text-lg inline-flex items-center gap-1 ${g >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'}`}>
                {g >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                {g >= 0 ? '+' : ''}{g}%
              </span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#91A0B8] hover:text-[#F8FAFC] hover:bg-[#1E2C42] rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Live Factors */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-[#CBD5E1] uppercase tracking-wide">
              {isHi ? 'अभी आपकी ग्रोथ को प्रभावित करने वाले कारण' : 'Current Growth Drivers'}
            </h3>
            <div className="space-y-2">
              {breakdown.factors.map((f) => {
                const pos = f.impact >= 0;
                const width = Math.min(100, Math.abs(f.impact) * 20);
                return (
                  <div key={f.label} className="p-3 bg-[#0E1625] border border-[#23324A] rounded-md">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#F8FAFC]">{isHi ? f.labelHi : f.label}</span>
                      <span className={`font-mono-num font-semibold ${f.impact === 0 ? 'text-[#91A0B8]' : pos ? 'text-[#34D399]' : 'text-[#F87171]'}`}>
                        {pos && f.impact > 0 ? '+' : ''}{f.impact}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 bg-[#1B283C] rounded-full overflow-hidden">
                      <div
                        className="h-full transition-all"
                        style={{
                          width: `${Math.max(4, width)}%`,
                          backgroundColor: f.impact === 0 ? '#475569' : pos ? '#16A34A' : '#DC2626',
                        }}
                      />
                    </div>
                    <div className="text-[11px] text-[#91A0B8] mt-1">{f.detail}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Actionable Tips */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-[#34D399] uppercase tracking-wide">
              {isHi ? 'GDP बढ़ाने के लिए अभी क्या करें' : 'What to Do to Boost GDP Faster'}
            </h3>
            {breakdown.tips.length === 0 ? (
              <div className="p-3.5 bg-[#102820]/50 border border-[#16A34A]/40 rounded-md text-xs text-[#D1FAE5]">
                {isHi
                  ? 'शानदार! आपकी नीतियां संतुलित हैं। नए Export Deals और High-Tech फैक्ट्री बढ़ाते रहें।'
                  : 'Strong fundamentals! Keep signing high-value export deals and expanding high-demand factories.'}
              </div>
            ) : (
              <div className="space-y-2">
                {breakdown.tips.map((tip, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-[#101E2E] border border-[#2A3F5C] rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="text-xs text-[#E8EDF4] leading-relaxed">
                      {isHi ? tip.titleHi : tip.title}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onNavigateTab(tip.actionTab);
                        onClose();
                      }}
                      className="inline-flex items-center justify-center gap-1 px-3 py-2 bg-[#E07A2B] hover:bg-[#EB883B] text-[#0B1220] text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>{tip.actionLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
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
