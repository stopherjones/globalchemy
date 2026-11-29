import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import { Compass, Factory, Check, ArrowRight, RotateCcw, MapPin } from 'lucide-react';
import { CityDef, GameCatalog, GameState } from '../types/game';
import { getCityById, getTravelCost } from '../utils/economy';

interface UkMapProps {
  catalog: GameCatalog;
  gameState: GameState;
  selectedCityId: string;
  onSelectCity: (cityId: string) => void;
  onTravel: (cityId: string) => void;
}

interface LineFeature {
  type: 'Feature';
  properties: { key: string };
  geometry: {
    type: 'LineString';
    coordinates: [number, number][];
  };
}

const POSITRON_STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';

const FALLBACK_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {},
  layers: [
    {
      id: 'background',
      type: 'background',
      paint: { 'background-color': '#EAECEF' },
    },
  ],
};

function buildConnectionsGeoJson(
  cities: CityDef[],
  currentCityId: string,
  selectedCityId: string
) {
  const seen = new Set<string>();
  const baseFeatures: LineFeature[] = [];
  const activeFeatures: LineFeature[] = [];

  for (const city of cities) {
    for (const targetId of city.connections) {
      const key = [city.id, targetId].sort().join('--');
      if (seen.has(key)) continue;
      seen.add(key);
      const target = getCityById(cities, targetId);
      if (!target) continue;

      baseFeatures.push({
        type: 'Feature',
        properties: { key },
        geometry: {
          type: 'LineString',
          coordinates: [city.coords, target.coords],
        },
      });
    }
  }

  if (selectedCityId && selectedCityId !== currentCityId) {
    const from = getCityById(cities, currentCityId);
    const to = getCityById(cities, selectedCityId);
    if (from && to) {
      activeFeatures.push({
        type: 'Feature',
        properties: { key: 'active-route' },
        geometry: {
          type: 'LineString',
          coordinates: [from.coords, to.coords],
        },
      });
    }
  }

  return {
    base: {
      type: 'FeatureCollection' as const,
      features: baseFeatures,
    },
    active: {
      type: 'FeatureCollection' as const,
      features: activeFeatures,
    },
  };
}

export const UkMap: React.FC<UkMapProps> = ({
  catalog,
  gameState,
  selectedCityId,
  onSelectCity,
  onTravel,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<Record<string, { marker: maplibregl.Marker; el: HTMLButtonElement }>>({});
  const onSelectCityRef = useRef(onSelectCity);
  onSelectCityRef.current = onSelectCity;
  const [mapReady, setMapReady] = useState(false);

  const selectedCity =
    getCityById(catalog.cities, selectedCityId) ??
    getCityById(catalog.cities, gameState.currentCityId) ??
    catalog.cities[0];
  const currentCity = getCityById(catalog.cities, gameState.currentCityId) ?? catalog.cities[0];

  const travelInfo = useMemo(
    () =>
      selectedCity && currentCity
        ? getTravelCost(catalog.cities, currentCity.id, selectedCity.id, gameState.activePerks)
        : { cost: 0, baseCost: 0, distanceKm: 0, isDirect: false, discountPct: 0 },
    [catalog.cities, currentCity, selectedCity, gameState.activePerks]
  );

  // Initialize MapLibre GL JS once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    let fallbackApplied = false;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: POSITRON_STYLE_URL,
      center: [-1.85, 53.25],
      zoom: 5.35,
      minZoom: 4.2,
      maxZoom: 10.5,
      maxBounds: [
        [-12.5, 48.0],
        [6.0, 60.5],
      ],
      attributionControl: { compact: true },
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

    const ensureRouteLayers = () => {
      const geo = buildConnectionsGeoJson(
        catalog.cities,
        gameState.currentCityId,
        selectedCityId
      );

      if (!map.getSource('uk-routes')) {
        map.addSource('uk-routes', { type: 'geojson', data: geo.base });
        map.addLayer({
          id: 'uk-routes-line',
          type: 'line',
          source: 'uk-routes',
          paint: {
            'line-color': '#94A3B8',
            'line-width': 1.4,
            'line-dasharray': [3, 3],
            'line-opacity': 0.7,
          },
        });
      }

      if (!map.getSource('uk-active-route')) {
        map.addSource('uk-active-route', { type: 'geojson', data: geo.active });
        map.addLayer({
          id: 'uk-active-route-line',
          type: 'line',
          source: 'uk-active-route',
          paint: {
            'line-color': '#14532D',
            'line-width': 2.75,
            'line-dasharray': [2, 1.5],
            'line-opacity': 0.92,
          },
        });
      }
      setMapReady(true);
    };

    map.on('load', ensureRouteLayers);
    map.on('styledata', () => {
      if (map.isStyleLoaded()) {
        ensureRouteLayers();
      }
    });

    map.on('error', () => {
      if (!fallbackApplied && !map.loaded()) {
        fallbackApplied = true;
        map.setStyle(FALLBACK_STYLE);
      }
    });

    mapRef.current = map;

    return () => {
      Object.values(markersRef.current).forEach(({ marker }) => marker.remove());
      markersRef.current = {};
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update route lines whenever cities, current city, or selected city changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const geo = buildConnectionsGeoJson(
      catalog.cities,
      gameState.currentCityId,
      selectedCityId
    );
    const baseSource = map.getSource('uk-routes') as maplibregl.GeoJSONSource | undefined;
    if (baseSource) {
      baseSource.setData(geo.base);
    }
    const activeSource = map.getSource('uk-active-route') as maplibregl.GeoJSONSource | undefined;
    if (activeSource) {
      activeSource.setData(geo.active);
    }
  }, [catalog.cities, gameState.currentCityId, selectedCityId, mapReady]);

  // Sync markers dynamically with catalog.cities + gameState
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const validIds = new Set(catalog.cities.map((c) => c.id));

    // Remove markers for cities deleted in Admin
    for (const id of Object.keys(markersRef.current)) {
      if (!validIds.has(id)) {
        markersRef.current[id].marker.remove();
        delete markersRef.current[id];
      }
    }

    // Create or update markers for all cities
    for (const city of catalog.cities) {
      let entry = markersRef.current[city.id];
      if (!entry) {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'uk-city-marker group focus:outline-none';
        el.setAttribute('aria-label', `Select ${city.name}`);
        const cityId = city.id;
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          onSelectCityRef.current(cityId);
        });

        const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat(city.coords)
          .addTo(map);

        entry = { marker, el };
        markersRef.current[city.id] = entry;
      } else {
        entry.marker.setLngLat(city.coords);
        entry.el.setAttribute('aria-label', `Select ${city.name}`);
      }

      const isCurrent = gameState.currentCityId === city.id;
      const isSelected = selectedCityId === city.id;
      const isCompleted = gameState.completedObjectives.includes(city.objective.id);
      const hasFactory = Boolean(gameState.factoriesPlaced[city.id]);
      const isVisited = gameState.visitedCities.includes(city.id);

      const el = entry.el;
      el.innerHTML = '';

      const wrapper = document.createElement('div');
      wrapper.className =
        'flex flex-col items-center cursor-pointer transition-transform duration-150 hover:scale-105';

      const pin = document.createElement('div');
      if (isCurrent) {
        pin.className =
          'flex items-center gap-1 px-2 py-1 rounded-md bg-[#14532D] text-white border border-[#0F3F22] shadow-md text-[11px] font-semibold whitespace-nowrap';
      } else if (isSelected) {
        pin.className =
          'flex items-center gap-1 px-2 py-1 rounded-md bg-[#B45309] text-white border border-[#92400E] shadow-md text-[11px] font-semibold whitespace-nowrap';
      } else {
        pin.className = `flex items-center gap-1 px-2 py-0.5 rounded-md border shadow-sm text-[11px] font-medium whitespace-nowrap ${
          isVisited
            ? 'bg-white text-[#1C1B18] border-[#C9C2B5] hover:border-[#14532D]'
            : 'bg-[#F8F7F4]/95 text-[#57534E] border-[#D6D0C4] hover:border-[#14532D] hover:text-[#1C1B18]'
        }`;
      }

      if (isCurrent) {
        const dot = document.createElement('span');
        dot.className = 'text-[#FDE68A] text-[10px] leading-none';
        dot.textContent = '★';
        pin.appendChild(dot);
      }

      const nameSpan = document.createElement('span');
      nameSpan.textContent = city.name;
      pin.appendChild(nameSpan);

      if (hasFactory) {
        const fBadge = document.createElement('span');
        fBadge.className =
          isCurrent || isSelected ? 'text-[10px] opacity-90' : 'text-[10px] text-[#14532D]';
        fBadge.textContent = '⚙';
        fBadge.title = 'Factory Placed';
        pin.appendChild(fBadge);
      }

      if (isCompleted) {
        const cBadge = document.createElement('span');
        cBadge.className =
          isCurrent || isSelected ? 'text-[10px] text-[#BBF7D0]' : 'text-[10px] text-[#15803D]';
        cBadge.textContent = '✓';
        cBadge.title = 'Objective Complete';
        pin.appendChild(cBadge);
      }

      wrapper.appendChild(pin);
      el.appendChild(wrapper);
    }
  }, [
    catalog.cities,
    gameState.currentCityId,
    gameState.completedObjectives,
    gameState.factoriesPlaced,
    gameState.visitedCities,
    selectedCityId,
  ]);

  const handleResetView = () => {
    mapRef.current?.flyTo({
      center: [-1.85, 53.25],
      zoom: 5.35,
      duration: 500,
    });
  };

  if (!selectedCity || !currentCity) {
    return (
      <div className="relative w-full h-full min-h-[420px] bg-[#EAECEF] rounded-xl border border-[#DDD8CE] flex items-center justify-center p-6 text-xs text-[#57534E]">
        Add at least one location in the Admin tab to explore the map.
      </div>
    );
  }

  const isHere = selectedCity.id === currentCity.id;
  const isCompleted = gameState.completedObjectives.includes(selectedCity.objective.id);
  const hasFactory = Boolean(gameState.factoriesPlaced[selectedCity.id]);
  const canAffordTravel = gameState.money >= travelInfo.cost;

  const surplusNames = selectedCity.surplus
    .map((id) => catalog.items[id]?.name)
    .filter(Boolean)
    .join(', ');
  const demandNames = selectedCity.demand
    .slice(0, 4)
    .map((id) => catalog.items[id]?.name)
    .filter(Boolean)
    .join(', ');

  return (
    <div className="relative w-full h-full min-h-[420px] bg-[#EAECEF] rounded-xl border border-[#DDD8CE] overflow-hidden">
      <div ref={containerRef} className="w-full h-full min-h-[420px]" />

      <div className="absolute top-3 left-3 z-10 flex items-center gap-2 bg-white/95 backdrop-blur-sm border border-[#DDD8CE] rounded-lg px-3 py-1.5 shadow-sm text-xs text-[#3F3D37]">
        <Compass size={14} className="text-[#14532D] shrink-0" />
        <span className="font-medium text-[#1C1B18] whitespace-nowrap">
          In {currentCity.name}
        </span>
        <span aria-hidden="true" className="text-[#A8A29E]">·</span>
        <span className="text-[#6B675E] whitespace-nowrap">
          {gameState.visitedCities.length}/{catalog.cities.length} cities explored
        </span>
      </div>

      <button
        type="button"
        onClick={handleResetView}
        title="Reset map zoom to UK"
        className="absolute top-[74px] right-[10px] z-10 w-[29px] h-[29px] flex items-center justify-center bg-white border border-[#CBD5E1] rounded-[4px] shadow-sm text-[#334155] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
      >
        <RotateCcw size={13} />
      </button>

      <div className="absolute bottom-3 left-3 right-3 z-10 bg-white/96 backdrop-blur-sm border border-[#DDD8CE] rounded-xl p-4 shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-[#6B675E]">
              <span>{selectedCity.region}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedCity.role}</span>
              {hasFactory && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-[#14532D] font-medium">
                    <Factory size={12} /> Factory Active
                  </span>
                </>
              )}
              {isCompleted && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-[#15803D] font-medium">
                    <Check size={12} /> Objective Done
                  </span>
                </>
              )}
            </div>

            <div className="flex items-baseline gap-2.5 mt-0.5">
              <h3 className="text-lg font-bold text-[#1C1B18] tracking-tight truncate">
                {selectedCity.name}
              </h3>
              {!isHere && (
                <span className="text-xs font-mono-num text-[#6B675E] whitespace-nowrap">
                  {travelInfo.distanceKm} km{travelInfo.isDirect ? ' · Direct line' : ' · Cross-country'}
                </span>
              )}
            </div>

            <p className="text-xs text-[#57534E] mt-1 line-clamp-1">
              {selectedCity.tagline}
            </p>

            {(surplusNames || demandNames) && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs">
                {surplusNames && (
                  <span className="text-[#14532D]">
                    <strong className="font-semibold">Plentiful:</strong> {surplusNames}
                  </span>
                )}
                {demandNames && (
                  <span className="text-[#92400E]">
                    <strong className="font-semibold">High Demand:</strong> {demandNames}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="shrink-0 flex items-center gap-2">
            {isHere ? (
              <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#ECF3EC] text-[#14532D] text-xs font-semibold whitespace-nowrap">
                <MapPin size={14} />
                Current Location
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onTravel(selectedCity.id)}
                disabled={!canAffordTravel}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  canAffordTravel
                    ? 'bg-[#14532D] text-white hover:bg-[#0F3F22]'
                    : 'bg-[#E5E2DA] text-[#78716C] cursor-not-allowed'
                }`}
              >
                <span>
                  Travel for <span className="font-mono-num">£{travelInfo.cost}</span>
                </span>
                {travelInfo.discountPct > 0 && (
                  <span className="text-[11px] opacity-85 font-mono-num">
                    (-{travelInfo.discountPct}%)
                  </span>
                )}
                <ArrowRight size={14} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
