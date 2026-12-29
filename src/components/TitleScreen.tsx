import React, { useMemo, useState } from 'react';
import { ArrowRight, Play, Search } from 'lucide-react';
import { GameState } from '../game/types';
import { computeMilitaryPower, createInitialCountries } from '../game/worldData';

interface TitleScreenProps {
  hasSavedGame: boolean;
  onStart: (countryId: string, difficulty: GameState['difficulty'], language: 'en' | 'hi') => void;
  onResume: () => void;
}

const HERO_IMG = '/src/assets/images/diplomatic_atlas_hero_1798555083732.jpg';

export const TitleScreen: React.FC<TitleScreenProps> = ({ hasSavedGame, onStart, onResume }) => {
  const countries = useMemo(() => Object.values(createInitialCountries()), []);
  const [selectedId, setSelectedId] = useState('IND');
  const [difficulty, setDifficulty] = useState<GameState['difficulty']>('REALISTIC');
  const [language, setLanguage] = useState<'en' | 'hi'>('en');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return countries.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.leaderName.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q)
    );
  }, [countries, search]);

  const selected = countries.find((c) => c.id === selectedId) || countries[0];

  return (
    <div className="min-h-screen bg-[#0B1220] text-[#E8EDF4] flex flex-col">
      {/* Clean Hero Banner */}
      <div className="relative h-[44vh] min-h-[300px] max-h-[420px] w-full overflow-hidden border-b border-[#23324A]">
        <img
          src={HERO_IMG}
          alt="Global Mandate diplomatic command room"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B1220] via-[#0B1220]/65 to-[#0B1220]/35" />

        <div className="absolute inset-0 max-w-6xl mx-auto px-6 flex flex-col justify-end pb-10">
          <div className="text-xs tracking-wide text-[#D99B26] font-medium mb-2">
            {language === 'hi' ? 'वैश्विक राजनीति, अर्थव्यवस्था और कूटनीति सिम्युलेटर' : 'Global Economy, Defense & Diplomacy Simulator'}
          </div>
          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight text-[#F8FAFC] text-balance max-w-3xl">
            Global Mandate
          </h1>
          <p className="mt-3 text-sm sm:text-base text-[#CBD5E1] max-w-2xl leading-relaxed">
            {language === 'hi'
              ? 'भारत या 34 वास्तविक देशों में से कोई भी चुनें। फैक्ट्री बनाएं, सप्लाई-डिमांड प्राइस संभालें, सेना और हथियार ट्रैक करें, UN वोट जीतें, चुनाव लड़ें और विश्व नेताओं से सीधे बात करके समझौते साइन करें।'
              : 'Command India or any of 34 real nations across 2026 geopolitics. Build factories, balance oversupply prices, track global arsenals, navigate proxy wars, win UN votes and elections, and negotiate live state-visit deals on an interactive 3D globe.'}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              onClick={() => onStart(selectedId, difficulty, language)}
              className="flex items-center gap-2 px-5 py-2.5 bg-[#E07A2B] hover:bg-[#EB883B] text-[#0B1220] font-semibold text-sm rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{language === 'hi' ? `${selected.nameHi} के रूप में शुरू करें` : `Begin Campaign as ${selected.name}`}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            {hasSavedGame && (
              <button
                onClick={onResume}
                className="flex items-center gap-2 px-4 py-2.5 bg-[#162338] hover:bg-[#1E2F4A] border border-[#2D405E] text-[#E8EDF4] font-medium text-sm rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>{language === 'hi' ? 'पिछला गेम जारी रखें' : 'Resume Saved Campaign'}</span>
              </button>
            )}

            <div className="ml-auto flex items-center gap-1 p-1 bg-[#121B2B]/90 border border-[#23324A] rounded-md">
              <button
                onClick={() => setLanguage('en')}
                className={`px-3 py-1 text-xs font-medium rounded cursor-pointer transition-colors ${language === 'en' ? 'bg-[#E8EDF4] text-[#0B1220]' : 'text-[#91A0B8] hover:text-[#E8EDF4]'}`}
              >
                English
              </button>
              <button
                onClick={() => setLanguage('hi')}
                className={`px-3 py-1 text-xs font-medium rounded cursor-pointer transition-colors ${language === 'hi' ? 'bg-[#E8EDF4] text-[#0B1220]' : 'text-[#91A0B8] hover:text-[#E8EDF4]'}`}
              >
                हिन्दी
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Country Picker & Dossier */}
      <div className="flex-1 max-w-6xl w-full mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Nation List */}
        <div className="lg:col-span-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <h2 className="font-display text-xl font-medium text-[#F8FAFC]">
              {language === 'hi' ? `अपना देश चुनें (${countries.length} वास्तविक राष्ट्र)` : `Select Your Nation (${countries.length} Real Countries)`}
            </h2>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-[#91A0B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search country or leader..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-[#121B2B] border border-[#23324A] rounded-md text-[#E8EDF4] placeholder-[#6B7C96] focus:outline-none focus:border-[#E07A2B]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-[420px] overflow-y-auto pr-1">
            {filtered.map((c) => {
              const active = c.id === selectedId;
              return (
                <button
                  key={c.id}
                  onClick={() => setSelectedId(c.id)}
                  className={`text-left p-3 rounded-md border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1A273D] border-[#E07A2B]'
                      : 'bg-[#121B2B] border-[#23324A] hover:border-[#394F73]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-sm text-[#F8FAFC] truncate">
                      {c.flag} {language === 'hi' ? c.nameHi : c.name}
                    </span>
                    <span className="text-[11px] font-mono-num text-[#91A0B8]">{c.id}</span>
                  </div>
                  <div className="text-xs text-[#91A0B8] truncate mt-0.5">{c.leaderName}</div>
                  <div className="mt-2 flex items-center gap-2 text-[11px] font-mono-num text-[#CBD5E1]">
                    <span>${(c.economy.gdp / 1000).toFixed(1)}T</span>
                    <span className="text-[#4A5D7A]">·</span>
                    <span>Mil {computeMilitaryPower(c.military)}</span>
                    <span className="text-[#4A5D7A]">·</span>
                    <span>{c.economy.happiness} Hap</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Selected Nation Briefing & Mode */}
        <div className="lg:col-span-4 bg-[#121B2B] border border-[#23324A] rounded-lg p-5">
          <div className="text-xs text-[#D99B26] font-medium">
            {selected.region} · {selected.blocs.join(', ')}
          </div>
          <h3 className="font-display text-2xl font-semibold text-[#F8FAFC] mt-1">
            {selected.flag} {selected.name}
          </h3>
          <p className="text-xs text-[#91A0B8] mt-1">
            {selected.leaderTitle} {selected.leaderName} · {selected.capital}
          </p>
          <p className="text-xs text-[#CBD5E1] mt-3 leading-relaxed">
            {selected.leaderStyle}.
          </p>

          <div className="mt-4 pt-4 border-t border-[#23324A] grid grid-cols-2 gap-3 text-xs">
            <div>
              <div className="text-[#91A0B8]">GDP</div>
              <div className="font-mono-num text-base font-medium text-[#F8FAFC]">${selected.economy.gdp.toLocaleString()}B</div>
            </div>
            <div>
              <div className="text-[#91A0B8]">Treasury</div>
              <div className="font-mono-num text-base font-medium text-[#F8FAFC]">${selected.economy.treasury}B</div>
            </div>
            <div>
              <div className="text-[#91A0B8]">Happiness Index</div>
              <div className="font-mono-num text-base font-medium text-[#34D399]">{selected.economy.happiness}/100</div>
            </div>
            <div>
              <div className="text-[#91A0B8]">Soft Power</div>
              <div className="font-mono-num text-base font-medium text-[#60A5FA]">{selected.economy.softPower}/100</div>
            </div>
            <div>
              <div className="text-[#91A0B8]">Military Power</div>
              <div className="font-mono-num text-base font-medium text-[#F8FAFC]">{computeMilitaryPower(selected.military)}</div>
            </div>
            <div>
              <div className="text-[#91A0B8]">Nuclear Warheads</div>
              <div className="font-mono-num text-base font-medium text-[#FBBF24]">{selected.military.nukes}</div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-[#23324A]">
            <div className="text-xs text-[#91A0B8] mb-2">World Temperament</div>
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#0B1220] rounded-md border border-[#23324A]">
              {(['REALISTIC', 'DIPLOMATIC', 'AGGRESSIVE'] as const).map((d) => (
                <button
                  key={d}
                  onClick={() => setDifficulty(d)}
                  className={`py-1.5 text-[11px] font-medium rounded cursor-pointer transition-colors ${
                    difficulty === d ? 'bg-[#23324A] text-[#F8FAFC]' : 'text-[#91A0B8] hover:text-[#E8EDF4]'
                  }`}
                >
                  {d.charAt(0) + d.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
