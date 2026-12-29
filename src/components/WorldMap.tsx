import React, { useEffect, useMemo, useRef, useState } from 'react';
import { geoDistance, geoGraticule10, geoNaturalEarth1, geoOrthographic, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import worldAtlas from 'world-atlas/countries-110m.json';
import { Crosshair, Globe, Globe2, Handshake, Map as MapIcon, Minus, Pause, Play, Plus, RotateCcw, Shield, TrendingUp } from 'lucide-react';
import { Country, GameState, MapLayer } from '../game/types';
import { computeMilitaryPower } from '../game/worldData';
import { getRelation } from '../game/simulation';

interface WorldMapProps {
  state: GameState;
  selectedCountryId: string;
  onSelectCountry: (id: string) => void;
  layer: MapLayer;
  onChangeLayer: (layer: MapLayer) => void;
}

const WIDTH = 960;
const HEIGHT = 520;

const BLOC_COLORS: Record<string, string> = {
  NATO: '#2563EB',
  QUAD: '#E07A2B',
  BRICS: '#10B981',
  SCO: '#8B5CF6',
  EU: '#0EA5E9',
  GCC: '#D99B26',
  ASEAN: '#F97316',
  INDEPENDENT: '#3B4D6B',
};

// Deterministic subtle starfield for the 3D globe backdrop
const STARS = Array.from({ length: 85 }, (_, i) => ({
  x: ((i * 197 + 41) % WIDTH),
  y: ((i * 113 + 73) % HEIGHT),
  r: 0.55 + ((i * 29) % 10) * 0.1,
  o: 0.22 + ((i * 47) % 10) * 0.055,
}));

export const WorldMap: React.FC<WorldMapProps> = ({
  state,
  selectedCountryId,
  onSelectCountry,
  layer,
  onChangeLayer,
}) => {
  const [mode, setMode] = useState<'3D' | '2D'>('3D');
  const [autoSpin, setAutoSpin] = useState(false);

  // 3D Globe spherical rotation centered around India/Eurasia by default
  const initialFocus = state.countries[state.playerCountryId]?.coords || [78.96, 22.59];
  const [rotation, setRotation] = useState<[number, number, number]>([
    -initialFocus[0],
    Math.max(-55, Math.min(55, -initialFocus[1] * 0.65)),
    0,
  ]);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragMoved = useRef(false);
  const dragStart = useRef({ x: 0, y: 0, panX: 0, panY: 0, rot: [0, 0, 0] as [number, number, number] });
  const [hovered, setHovered] = useState<{ country: Country; x: number; y: number } | null>(null);

  // Smoothly spin globe toward player's newly selected country when requested
  const focusOnCountry = (id: string) => {
    const c = state.countries[id];
    if (!c) return;
    setRotation([-c.coords[0], Math.max(-58, Math.min(58, -c.coords[1] * 0.72)), 0]);
  };

  useEffect(() => {
    if (mode !== '3D' || !autoSpin || dragging) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(48, now - last);
      last = now;
      setRotation(([lon, lat, roll]) => [lon + dt * 0.012, lat, roll]);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [mode, autoSpin, dragging]);

  const countriesByIso = useMemo(() => {
    const map = new Map<string, Country>();
    for (const c of Object.values(state.countries)) {
      map.set(c.isoNumeric, c);
    }
    return map;
  }, [state.countries]);

  const { features, geoAll, graticule } = useMemo(() => {
    const topo = worldAtlas as unknown as Topology<{ countries: GeometryCollection }>;
    const geo = feature(topo, topo.objects.countries);
    return {
      geoAll: geo,
      features: geo.features.filter((f) => String(f.id) !== '010'),
      graticule: geoGraticule10(),
    };
  }, []);

  const projection = useMemo(() => {
    if (mode === '3D') {
      const baseRadius = Math.min(WIDTH, HEIGHT) * 0.455;
      return geoOrthographic()
        .scale(baseRadius * zoom)
        .translate([WIDTH / 2 + pan.x, HEIGHT / 2 + pan.y])
        .clipAngle(90)
        .precision(0.6)
        .rotate(rotation);
    }
    return geoNaturalEarth1().fitExtent(
      [
        [16, 18],
        [WIDTH - 16, HEIGHT - 16],
      ],
      geoAll
    );
  }, [mode, rotation, zoom, pan, geoAll]);

  const pathGen = useMemo(() => geoPath(projection), [projection]);

  const globeCenterLonLat: [number, number] = useMemo(
    () => [-rotation[0], -rotation[1]],
    [rotation]
  );

  const isVisible3D = (coords: [number, number]): boolean => {
    if (mode !== '3D') return true;
    return geoDistance(coords, globeCenterLonLat) < Math.PI / 2 - 0.04;
  };

  const maxMil = useMemo(() => {
    return Math.max(
      1,
      ...Object.values(state.countries).map((c) => computeMilitaryPower(c.military))
    );
  }, [state.countries]);

  const getFillColor = (c: Country | undefined): string => {
    if (!c) return mode === '3D' ? '#17253B' : '#162235';
    const isPlayer = c.id === state.playerCountryId;
    if (layer === 'POLITICAL') {
      if (isPlayer) return c.accentColor;
      const isAtWarWithPlayer = state.wars.some(
        (w) =>
          (w.attackerId === state.playerCountryId && w.defenderId === c.id) ||
          (w.defenderId === state.playerCountryId && w.attackerId === c.id)
      );
      if (isAtWarWithPlayer) return '#DC2626';
      const rel = getRelation(state.relations, state.playerCountryId, c.id).score;
      if (rel >= 60) return '#1B6B4F';
      if (rel >= 25) return '#274E6B';
      if (rel >= -15) return '#33455E';
      if (rel >= -50) return '#7C3E2A';
      return '#8F2429';
    }
    if (layer === 'BLOCS') {
      const bloc = c.blocs[0] || 'INDEPENDENT';
      return BLOC_COLORS[bloc] || '#3B4D6B';
    }
    if (layer === 'MILITARY') {
      const ratio = computeMilitaryPower(c.military) / maxMil;
      if (ratio > 0.7) return '#DC2626';
      if (ratio > 0.4) return '#D97706';
      if (ratio > 0.2) return '#3B82F6';
      if (ratio > 0.1) return '#2563EB';
      return '#263854';
    }
    if (layer === 'TRADE') {
      return isPlayer ? c.accentColor : '#22334D';
    }
    const inWar = state.wars.some((w) => w.attackerId === c.id || w.defenderId === c.id);
    if (inWar) return '#B91C1C';
    const isBacker = state.wars.some(
      (w) => w.backersForAttacker.includes(c.id) || w.backersForDefender.includes(c.id)
    );
    if (isBacker) return '#9A5B13';
    return isPlayer ? c.accentColor : '#1E2D45';
  };

  // True 3D great-circle arc clipped smoothly by the sphere!
  const buildGeoArc = (fromCoords: [number, number], toCoords: [number, number]): string | null => {
    const lineGeo = {
      type: 'LineString' as const,
      coordinates: [fromCoords, toCoords],
    };
    return pathGen(lineGeo);
  };

  const build2DArcPath = (fromCoords: [number, number], toCoords: [number, number], lift = 0.24): string | null => {
    if (mode === '3D') return buildGeoArc(fromCoords, toCoords);
    const p1 = projection(fromCoords);
    const p2 = projection(toCoords);
    if (!p1 || !p2) return null;
    const mx = (p1[0] + p2[0]) / 2;
    const my = (p1[1] + p2[1]) / 2;
    const dist = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const cy = my - Math.min(130, dist * lift);
    return `M ${p1[0]} ${p1[1]} Q ${mx} ${cy} ${p2[0]} ${p2[1]}`;
  };

  const visibleTradeArcs = useMemo(() => {
    const playerId = state.playerCountryId;
    const primary = state.tradeRoutes.filter(
      (r) => r.sellerId === playerId || r.buyerId === playerId || r.sellerId === selectedCountryId || r.buyerId === selectedCountryId
    );
    const topGlobal = state.tradeRoutes.slice(0, 12);
    const merged = layer === 'TRADE' ? [...primary.slice(0, 18), ...topGlobal] : primary.slice(0, 8);
    const seen = new Set<string>();
    return merged.filter((r) => {
      const k = `${r.sellerId}_${r.buyerId}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [state.tradeRoutes, state.playerCountryId, selectedCountryId, layer]);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setDragging(true);
    dragMoved.current = false;
    dragStart.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
      rot: [...rotation] as [number, number, number],
    };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragging) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;
    if (Math.hypot(dx, dy) > 3) dragMoved.current = true;
    if (mode === '3D') {
      const sensitivity = 0.28 / Math.sqrt(zoom);
      setRotation([
        dragStart.current.rot[0] + dx * sensitivity,
        Math.max(-68, Math.min(68, dragStart.current.rot[1] - dy * sensitivity)),
        0,
      ]);
    } else {
      setPan({
        x: dragStart.current.panX + dx,
        y: dragStart.current.panY + dy,
      });
    }
  };

  const handleMouseUp = () => setDragging(false);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.14 : 0.88;
    setZoom((z) => Math.max(mode === '3D' ? 0.85 : 1, Math.min(4.2, Number((z * factor).toFixed(2)))));
  };

  const layerItems: Array<{ id: MapLayer; label: string; icon: React.ReactNode }> = [
    { id: 'POLITICAL', label: 'Relations', icon: <Handshake className="w-3.5 h-3.5" /> },
    { id: 'TRADE', label: 'Trade Flows', icon: <TrendingUp className="w-3.5 h-3.5" /> },
    { id: 'CONFLICT', label: 'Wars & Proxies', icon: <Crosshair className="w-3.5 h-3.5" /> },
    { id: 'BLOCS', label: 'Blocs', icon: <Globe2 className="w-3.5 h-3.5" /> },
    { id: 'MILITARY', label: 'Defense Power', icon: <Shield className="w-3.5 h-3.5" /> },
  ];

  const t = state.language === 'hi';
  const globeRadius = Math.min(WIDTH, HEIGHT) * 0.455 * zoom;

  return (
    <div className="relative w-full h-full bg-[#060B14] overflow-hidden select-none rounded-lg border border-[#23324A]">
      {/* Layer Switcher Bar */}
      <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-1 p-1 bg-[#121B2B]/90 backdrop-blur-md border border-[#23324A] rounded-lg">
        {layerItems.map((item) => {
          const active = layer === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onChangeLayer(item.id)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#E07A2B] text-[#0B1220]'
                  : 'text-[#91A0B8] hover:text-[#E8EDF4] hover:bg-[#1C2A40]'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* 3D Globe / 2D Atlas Mode Switch */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1 p-1 bg-[#121B2B]/90 backdrop-blur-md border border-[#23324A] rounded-lg">
        <button
          onClick={() => {
            setMode('3D');
            setPan({ x: 0, y: 0 });
            setZoom(1);
            focusOnCountry(selectedCountryId);
          }}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
            mode === '3D' ? 'bg-[#2563EB] text-white' : 'text-[#91A0B8] hover:text-[#E8EDF4]'
          }`}
        >
          <Globe className="w-3.5 h-3.5" />
          <span>3D Globe</span>
        </button>
        <button
          onClick={() => {
            setMode('2D');
            setPan({ x: 0, y: 0 });
            setZoom(1);
          }}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
            mode === '2D' ? 'bg-[#2563EB] text-white' : 'text-[#91A0B8] hover:text-[#E8EDF4]'
          }`}
        >
          <MapIcon className="w-3.5 h-3.5" />
          <span>2D Atlas</span>
        </button>
      </div>

      {/* Zoom & Spin Controls */}
      <div className="absolute bottom-3 left-3 z-10 flex items-center gap-1 bg-[#121B2B]/90 backdrop-blur-md border border-[#23324A] rounded-lg p-1">
        <button
          onClick={() => setZoom((z) => Math.min(4.2, Number((z * 1.22).toFixed(2))))}
          className="p-1.5 text-[#91A0B8] hover:text-[#E8EDF4] hover:bg-[#1C2A40] rounded cursor-pointer"
          aria-label="Zoom in"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          onClick={() => setZoom((z) => Math.max(mode === '3D' ? 0.85 : 1, Number((z * 0.82).toFixed(2))))}
          className="p-1.5 text-[#91A0B8] hover:text-[#E8EDF4] hover:bg-[#1C2A40] rounded cursor-pointer"
          aria-label="Zoom out"
        >
          <Minus className="w-4 h-4" />
        </button>
        {mode === '3D' && (
          <button
            onClick={() => setAutoSpin((s) => !s)}
            className={`p-1.5 rounded cursor-pointer ${autoSpin ? 'bg-[#1D3557] text-[#60A5FA]' : 'text-[#91A0B8] hover:text-[#E8EDF4] hover:bg-[#1C2A40]'}`}
            aria-label="Toggle auto-rotate"
            title={autoSpin ? 'Pause globe spin' : 'Auto-rotate globe'}
          >
            {autoSpin ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
        )}
        <button
          onClick={() => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
            if (mode === '3D') focusOnCountry(state.playerCountryId);
          }}
          className="p-1.5 text-[#91A0B8] hover:text-[#E8EDF4] hover:bg-[#1C2A40] rounded cursor-pointer"
          aria-label="Reset view"
          title="Center on your nation"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
        <span className="px-2 text-[11px] font-mono-num text-[#91A0B8]">
          {mode === '3D' ? `3D · ${zoom.toFixed(1)}×` : `${zoom.toFixed(1)}×`}
        </span>
      </div>

      {/* Legend */}
      <div className="hidden sm:flex absolute bottom-3 right-3 z-10 items-center gap-3 px-3 py-1.5 bg-[#121B2B]/85 backdrop-blur-md border border-[#23324A] rounded-lg text-[11px] text-[#91A0B8]">
        {layer === 'POLITICAL' && (
          <>
            <span><b className="inline-block w-2 h-2 mr-1 rounded-xs bg-[#E07A2B]" />You</span>
            <span><b className="inline-block w-2 h-2 mr-1 rounded-xs bg-[#1B6B4F]" />Ally</span>
            <span><b className="inline-block w-2 h-2 mr-1 rounded-xs bg-[#33455E]" />Neutral</span>
            <span><b className="inline-block w-2 h-2 mr-1 rounded-xs bg-[#8F2429]" />Rival / War</span>
          </>
        )}
        {layer === 'TRADE' && (
          <>
            <span><b className="inline-block w-3 h-0.5 mr-1 align-middle bg-[#D99B26]" />Export Corridor</span>
            <span>{mode === '3D' ? 'Drag to spin Earth' : 'Drag to pan'}</span>
          </>
        )}
        {layer === 'CONFLICT' && (
          <>
            <span><b className="inline-block w-3 h-0.5 mr-1 align-middle bg-[#EF4444]" />Active War</span>
            <span><b className="inline-block w-3 h-0.5 mr-1 align-middle bg-[#F59E0B]" />Proxy Arms</span>
          </>
        )}
        {layer === 'BLOCS' && (
          <>
            <span><b className="inline-block w-2 h-2 mr-1 rounded-xs bg-[#E07A2B]" />QUAD</span>
            <span><b className="inline-block w-2 h-2 mr-1 rounded-xs bg-[#10B981]" />BRICS</span>
            <span><b className="inline-block w-2 h-2 mr-1 rounded-xs bg-[#2563EB]" />NATO</span>
            <span><b className="inline-block w-2 h-2 mr-1 rounded-xs bg-[#8B5CF6]" />SCO</span>
          </>
        )}
        {layer === 'MILITARY' && (
          <>
            <span><b className="inline-block w-2 h-2 mr-1 rounded-xs bg-[#DC2626]" />Tier-1</span>
            <span><b className="inline-block w-2 h-2 mr-1 rounded-xs bg-[#D97706]" />Major</span>
            <span><b className="inline-block w-2 h-2 mr-1 rounded-xs bg-[#3B82F6]" />Regional</span>
          </>
        )}
      </div>

      {/* Main SVG (3D Orthographic Globe OR 2D Natural Earth Atlas) */}
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className={`w-full h-full ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => {
          handleMouseUp();
          setHovered(null);
        }}
        onWheel={handleWheel}
      >
        <defs>
          <radialGradient id="spaceBg" cx="50%" cy="50%" r="65%">
            <stop offset="0%" stopColor="#0E1B30" />
            <stop offset="100%" stopColor="#050A13" />
          </radialGradient>
          <radialGradient id="globeAtmosphere" cx="50%" cy="50%" r="50%">
            <stop offset="84%" stopColor="#2563EB" stopOpacity="0.22" />
            <stop offset="94%" stopColor="#3B82F6" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#0B1220" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="globeOcean" cx="38%" cy="32%" r="72%">
            <stop offset="0%" stopColor="#1A3459" />
            <stop offset="52%" stopColor="#0E2038" />
            <stop offset="100%" stopColor="#070E1C" />
          </radialGradient>
          <radialGradient id="globeSheen" cx="34%" cy="28%" r="58%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.11" />
            <stop offset="55%" stopColor="#60A5FA" stopOpacity="0.02" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.34" />
          </radialGradient>
        </defs>

        <rect x="0" y="0" width={WIDTH} height={HEIGHT} fill="url(#spaceBg)" />

        {/* Subtle starfield in 3D Globe view */}
        {mode === '3D' &&
          STARS.map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#E2E8F0" opacity={s.o} />
          ))}

        {/* 3D Atmosphere Rim & Sphere */}
        {mode === '3D' && (
          <g>
            <circle
              cx={WIDTH / 2 + pan.x}
              cy={HEIGHT / 2 + pan.y}
              r={globeRadius * 1.13}
              fill="url(#globeAtmosphere)"
            />
            <circle
              cx={WIDTH / 2 + pan.x}
              cy={HEIGHT / 2 + pan.y}
              r={globeRadius}
              fill="url(#globeOcean)"
              stroke="#3B82F6"
              strokeOpacity="0.38"
              strokeWidth={1.4}
            />
            <path
              d={pathGen(graticule) || ''}
              fill="none"
              stroke="#60A5FA"
              strokeOpacity={0.09}
              strokeWidth={0.6}
              className="pointer-events-none"
            />
          </g>
        )}

        <g
          transform={
            mode === '2D'
              ? `translate(${pan.x}, ${pan.y}) translate(${WIDTH / 2}, ${HEIGHT / 2}) scale(${zoom}) translate(${-WIDTH / 2}, ${-HEIGHT / 2})`
              : undefined
          }
        >
          {/* Country Polygons */}
          {features.map((feat, idx) => {
            const iso = String(feat.id).padStart(3, '0');
            const c = countriesByIso.get(iso) || countriesByIso.get(String(feat.id));
            const isSelected = c?.id === selectedCountryId;
            const isPlayer = c?.id === state.playerCountryId;
            const d = pathGen(feat);
            if (!d) return null;
            return (
              <path
                key={feat.id || idx}
                d={d}
                fill={getFillColor(c)}
                stroke={isSelected ? '#F8FAFC' : isPlayer ? '#FBBF24' : '#0A1322'}
                strokeWidth={isSelected ? 1.45 : isPlayer ? 1.1 : 0.55}
                className={c ? 'cursor-pointer transition-opacity duration-150 hover:opacity-90' : 'opacity-75'}
                onClick={(e) => {
                  if (dragMoved.current) return;
                  if (c) {
                    e.stopPropagation();
                    onSelectCountry(c.id);
                    if (mode === '3D') focusOnCountry(c.id);
                  }
                }}
                onMouseMove={(e) => {
                  if (!c) {
                    setHovered(null);
                    return;
                  }
                  const rect = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
                  if (!rect) return;
                  setHovered({
                    country: c,
                    x: e.clientX - rect.left,
                    y: e.clientY - rect.top,
                  });
                }}
                onMouseLeave={() => setHovered(null)}
              />
            );
          })}

          {/* Trade Flow Arcs */}
          {(layer === 'TRADE' || layer === 'POLITICAL') &&
            visibleTradeArcs.map((route) => {
              const s = state.countries[route.sellerId];
              const b = state.countries[route.buyerId];
              if (!s || !b) return null;
              const path = build2DArcPath(s.coords, b.coords, 0.22);
              if (!path) return null;
              return (
                <path
                  key={route.id}
                  d={path}
                  fill="none"
                  stroke="#D99B26"
                  strokeWidth={layer === 'TRADE' ? Math.max(1.1, Math.min(2.6, route.valueB / 1.4)) : 1.0}
                  strokeOpacity={layer === 'TRADE' ? 0.8 : 0.34}
                  strokeDasharray="6 6"
                  className="animate-arc-flow pointer-events-none"
                />
              );
            })}

          {/* State Visit Diplomatic Flight Arcs */}
          {state.visitArcs.map((arc) => {
            const f = state.countries[arc.fromId];
            const to = state.countries[arc.toId];
            if (!f || !to) return null;
            const d = build2DArcPath(f.coords, to.coords, 0.34);
            if (!d) return null;
            return (
              <path
                key={arc.id}
                d={d}
                fill="none"
                stroke="#60A5FA"
                strokeWidth={2.2}
                strokeDasharray="5 4"
                className="animate-arc-flow pointer-events-none"
              />
            );
          })}

          {/* Active War & Proxy Arms Arcs */}
          {state.wars.map((w) => {
            const att = state.countries[w.attackerId];
            const def = state.countries[w.defenderId];
            if (!att || !def) return null;
            const warPath = build2DArcPath(att.coords, def.coords, 0.26);
            return (
              <g key={w.id} className="pointer-events-none">
                {warPath && (
                  <path
                    d={warPath}
                    fill="none"
                    stroke="#EF4444"
                    strokeWidth={2.3}
                    strokeDasharray="7 4"
                    className="animate-arc-flow"
                  />
                )}
                {layer === 'CONFLICT' &&
                  w.backersForAttacker.map((bid) => {
                    const b = state.countries[bid];
                    const p = b ? build2DArcPath(b.coords, att.coords, 0.3) : null;
                    return p ? (
                      <path key={`${w.id}_a_${bid}`} d={p} fill="none" stroke="#F59E0B" strokeWidth={1.25} strokeOpacity={0.8} strokeDasharray="3 4" />
                    ) : null;
                  })}
                {layer === 'CONFLICT' &&
                  w.backersForDefender.map((bid) => {
                    const b = state.countries[bid];
                    const p = b ? build2DArcPath(b.coords, def.coords, 0.3) : null;
                    return p ? (
                      <path key={`${w.id}_d_${bid}`} d={p} fill="none" stroke="#F59E0B" strokeWidth={1.25} strokeOpacity={0.8} strokeDasharray="3 4" />
                    ) : null;
                  })}
              </g>
            );
          })}

          {/* Capital Markers & Key Labels */}
          {Object.values(state.countries).map((c) => {
            if (!isVisible3D(c.coords)) return null;
            const pt = projection(c.coords);
            if (!pt) return null;
            const isSel = c.id === selectedCountryId;
            const isPlayer = c.id === state.playerCountryId;
            const showLabel =
              isSel ||
              isPlayer ||
              zoom >= 1.55 ||
              ['USA', 'CHN', 'RUS', 'BRA', 'AUS', 'IND', 'FRA', 'SAU', 'ZAF'].includes(c.id);
            return (
              <g
                key={`pin_${c.id}`}
                transform={`translate(${pt[0]}, ${pt[1]})`}
                className="cursor-pointer"
                onClick={(e) => {
                  if (dragMoved.current) return;
                  e.stopPropagation();
                  onSelectCountry(c.id);
                  if (mode === '3D') focusOnCountry(c.id);
                }}
              >
                <circle
                  r={isSel ? 4.4 : isPlayer ? 4 : 2.6}
                  fill={isPlayer ? '#FBBF24' : isSel ? '#F8FAFC' : '#CBD5E1'}
                  stroke="#0B1220"
                  strokeWidth={1}
                />
                {showLabel && (
                  <text
                    y={-7}
                    textAnchor="middle"
                    fontSize={isSel || isPlayer ? 10.5 : 8.8}
                    fontWeight={isPlayer || isSel ? 700 : 500}
                    fill={isPlayer ? '#FDE68A' : isSel ? '#FFFFFF' : '#CBD5E1'}
                    className="pointer-events-none"
                    style={{ textShadow: '0 1px 4px rgba(0,0,0,0.95)' }}
                  >
                    {t ? c.nameHi : c.id === 'USA' ? 'USA' : c.id === 'GBR' ? 'UK' : c.id === 'ARE' ? 'UAE' : c.name}
                  </text>
                )}
              </g>
            );
          })}
        </g>

        {/* 3D Specular Sunlight & Horizon Shading Overlay */}
        {mode === '3D' && (
          <circle
            cx={WIDTH / 2 + pan.x}
            cy={HEIGHT / 2 + pan.y}
            r={globeRadius}
            fill="url(#globeSheen)"
            className="pointer-events-none"
          />
        )}
      </svg>

      {/* Hover Tooltip */}
      {hovered && (
        <div
          className="pointer-events-none absolute z-20 px-3 py-2 bg-[#0F172A]/95 border border-[#2D3F5C] rounded-md shadow-xl text-xs min-w-[180px]"
          style={{
            left: Math.min(hovered.x + 14, 700),
            top: Math.max(hovered.y - 10, 56),
          }}
        >
          <div className="font-semibold text-[#F8FAFC] flex items-center justify-between gap-3">
            <span>{hovered.country.flag} {t ? hovered.country.nameHi : hovered.country.name}</span>
            <span className="font-mono-num text-[#91A0B8]">{hovered.country.id}</span>
          </div>
          <div className="text-[11px] text-[#91A0B8] mt-0.5">{hovered.country.leaderName}</div>
          {hovered.country.colonyOf && (
            <div className="text-[10px] font-medium text-[#FBBF24] mt-0.5">
              Colony of {state.countries[hovered.country.colonyOf]?.name || hovered.country.colonyOf}
            </div>
          )}
          <div className="mt-1.5 pt-1.5 border-t border-[#23324A] grid grid-cols-2 gap-x-3 gap-y-0.5 font-mono-num text-[11px]">
            <span className="text-[#91A0B8]">GDP</span>
            <span className="text-right text-[#E8EDF4]">${hovered.country.economy.gdp.toLocaleString()}B</span>
            <span className="text-[#91A0B8]">Military</span>
            <span className="text-right text-[#E8EDF4]">{computeMilitaryPower(hovered.country.military)}</span>
            {hovered.country.id !== state.playerCountryId && (
              <>
                <span className="text-[#91A0B8]">Bond</span>
                <span
                  className={`text-right ${
                    getRelation(state.relations, state.playerCountryId, hovered.country.id).score >= 20
                      ? 'text-[#34D399]'
                      : getRelation(state.relations, state.playerCountryId, hovered.country.id).score < -10
                        ? 'text-[#F87171]'
                        : 'text-[#FBBF24]'
                  }`}
                >
                  {getRelation(state.relations, state.playerCountryId, hovered.country.id).score > 0 ? '+' : ''}
                  {getRelation(state.relations, state.playerCountryId, hovered.country.id).score}
                </span>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
