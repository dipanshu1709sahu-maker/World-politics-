import React, { useEffect } from 'react';
import { Award, CheckCircle2, Sparkles, X } from 'lucide-react';

export interface CelebrationPayload {
  id: number;
  title: string;
  subtitle: string;
  tone?: 'gold' | 'emerald' | 'sapphire';
}

interface CelebrationBannerProps {
  celebration: CelebrationPayload | null;
  onDismiss: () => void;
}

export const CelebrationBanner: React.FC<CelebrationBannerProps> = ({ celebration, onDismiss }) => {
  useEffect(() => {
    if (!celebration) return;
    const timer = window.setTimeout(onDismiss, 3200);
    return () => window.clearTimeout(timer);
  }, [celebration, onDismiss]);

  if (!celebration) return null;

  const tone = celebration.tone || 'gold';
  const palette =
    tone === 'emerald'
      ? {
          shell: 'bg-[#0C211B]/96 border-[#16A34A]/80',
          accent: 'text-[#34D399]',
          bar: 'bg-gradient-to-r from-transparent via-[#34D399] to-transparent',
          icon: <CheckCircle2 className="w-5 h-5 text-[#34D399]" />,
        }
      : tone === 'sapphire'
        ? {
            shell: 'bg-[#0D1A2E]/96 border-[#3B82F6]/80',
            accent: 'text-[#60A5FA]',
            bar: 'bg-gradient-to-r from-transparent via-[#60A5FA] to-transparent',
            icon: <Sparkles className="w-5 h-5 text-[#60A5FA]" />,
          }
        : {
            shell: 'bg-[#1D160B]/96 border-[#D99B26]/85',
            accent: 'text-[#FBBF24]',
            bar: 'bg-gradient-to-r from-transparent via-[#FBBF24] to-transparent',
            icon: <Award className="w-5 h-5 text-[#FBBF24]" />,
          };

  return (
    <div
      key={celebration.id}
      role="status"
      aria-live="polite"
      className="fixed top-16 left-1/2 -translate-x-1/2 z-[65] w-[calc(100%-24px)] max-w-md pointer-events-auto animate-celebrate-pop"
    >
      <div className={`relative overflow-hidden rounded-lg border px-4 py-3 shadow-2xl backdrop-blur-sm ${palette.shell}`}>
        <div className={`absolute inset-x-0 top-0 h-[2px] animate-shimmer-sweep ${palette.bar}`} />
        <div className="flex items-start gap-3">
          <div className="shrink-0 mt-0.5">{palette.icon}</div>
          <div className="min-w-0 flex-1">
            <div className={`text-[10px] font-mono-num uppercase tracking-widest font-semibold ${palette.accent}`}>
              Milestone Achieved
            </div>
            <div className="font-display text-[15px] font-semibold text-[#F8FAFC] leading-snug">
              {celebration.title}
            </div>
            <div className="text-[11px] text-[#CBD5E1] mt-0.5 leading-snug">{celebration.subtitle}</div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className="p-1 text-[#91A0B8] hover:text-white rounded cursor-pointer shrink-0"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
