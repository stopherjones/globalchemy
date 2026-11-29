import React, { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Upload,
  Download,
  RotateCcw,
  Search,
  MapPin,
  Target,
  ArrowRight,
  Pencil,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { CityDef, GameCatalog, ItemDef, RecipeDef } from '../types/game';
import { getDefaultCatalog, importCatalogPayload } from '../utils/catalog';
import { AdminEditorModal, AdminEntityType } from './AdminEditorModal';
import { ItemIcon } from './ItemIcon';

interface AdminPanelProps {
  catalog: GameCatalog;
  onUpdateCatalog: (next: GameCatalog) => void;
}

type AdminSubTab = 'overview' | 'items' | 'locations' | 'recipes' | 'objectives';

export const AdminPanel: React.FC<AdminPanelProps> = ({ catalog, onUpdateCatalog }) => {
  const [subTab, setSubTab] = useState<AdminSubTab>('overview');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [modalState, setModalState] = useState<{
    open: boolean;
    type: AdminEntityType;
    editingId: string | null;
  }>({ open: false, type: 'items', editingId: null });

  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    body: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  const itemsList = useMemo(() => Object.values(catalog.items), [catalog.items]);
  const reviewItemsCount = useMemo(
    () => itemsList.filter((i) => i.status && i.status !== 'complete').length,
    [itemsList]
  );

  const itemCategories = useMemo(
    () => Array.from(new Set(itemsList.map((i) => String(i.category)))).sort(),
    [itemsList]
  );

  const countriesList = useMemo(
    () =>
      Array.from(
        new Set(catalog.cities.map((c) => c.country || 'United Kingdom').filter(Boolean))
      ).sort(),
    [catalog.cities]
  );

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return itemsList
      .filter((it) => {
        if (q && !it.name.toLowerCase().includes(q) && !it.description.toLowerCase().includes(q)) {
          return false;
        }
        if (filter === 'review') return it.status && it.status !== 'complete';
        if (filter === 'complete') return !it.status || it.status === 'complete';
        if (filter.startsWith('cat:')) return String(it.category) === filter.slice(4);
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [itemsList, query, filter]);

  const filteredCities = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.cities
      .filter((c) => {
        if (
          q &&
          !c.name.toLowerCase().includes(q) &&
          !c.region.toLowerCase().includes(q) &&
          !c.tagline.toLowerCase().includes(q)
        ) {
          return false;
        }
        if (filter !== 'all' && (c.country || 'United Kingdom') !== filter) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [catalog.cities, query, filter]);

  const filteredRecipes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.recipes.filter((r) => {
      if (!q) return true;
      const aName = catalog.items[r.a]?.name ?? '';
      const bName = catalog.items[r.b]?.name ?? '';
      const resName = catalog.items[r.result]?.name ?? '';
      return (
        aName.toLowerCase().includes(q) ||
        bName.toLowerCase().includes(q) ||
        resName.toLowerCase().includes(q) ||
        r.hint.toLowerCase().includes(q)
      );
    });
  }, [catalog.recipes, catalog.items, query]);

  const filteredObjectives = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.cities.filter((c) => {
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.objective.title.toLowerCase().includes(q) ||
        c.objective.description.toLowerCase().includes(q)
      );
    });
  }, [catalog.cities, query]);

  const recentEntries = useMemo(() => {
    const entries: Array<{
      kind: 'item' | 'city' | 'recipe';
      ts: number;
      item?: ItemDef;
      city?: CityDef;
      recipe?: RecipeDef;
    }> = [
      ...itemsList.map((item) => ({
        kind: 'item' as const,
        ts: item.updatedAt ?? item.createdAt ?? 0,
        item,
      })),
      ...catalog.cities.map((city) => ({
        kind: 'city' as const,
        ts: city.updatedAt ?? city.createdAt ?? 0,
        city,
      })),
      ...catalog.recipes.map((recipe) => ({
        kind: 'recipe' as const,
        ts: recipe.updatedAt ?? recipe.createdAt ?? 0,
        recipe,
      })),
    ];
    return entries.sort((a, b) => b.ts - a.ts).slice(0, 6);
  }, [itemsList, catalog.cities, catalog.recipes]);

  const handleDeleteItem = (item: ItemDef) => {
    setConfirmAction({
      title: `Delete “${item.name}”?`,
      body: 'This will remove the item, unlink it from towns, and remove any recipes using it.',
      confirmLabel: 'Delete Item',
      onConfirm: () => {
        const nextItems = { ...catalog.items };
        delete nextItems[item.id];
        const nextRecipes = catalog.recipes.filter(
          (r) => r.a !== item.id && r.b !== item.id && r.result !== item.id
        );
        const nextCities = catalog.cities.map((c) => ({
          ...c,
          surplus: c.surplus.filter((id) => id !== item.id),
          standardStock: c.standardStock.filter((id) => id !== item.id),
          demand: c.demand.filter((id) => id !== item.id),
          regionalDiscovery: c.regionalDiscovery.filter((id) => id !== item.id),
          objective: {
            ...c.objective,
            requirements: c.objective.requirements.filter(
              (req) => req.type !== 'item' || req.itemId !== item.id
            ),
          },
        }));
        onUpdateCatalog({
          ...catalog,
          items: nextItems,
          recipes: nextRecipes,
          cities: nextCities,
        });
        setConfirmAction(null);
        showToast(`Deleted “${item.name}”`);
      },
    });
  };

  const handleDeleteCity = (city: CityDef) => {
    if (catalog.cities.length <= 1) {
      showToast('At least one location must remain on the map.');
      return;
    }
    setConfirmAction({
      title: `Delete “${city.name}”?`,
      body: 'This removes the city, its map marker, and its town objective.',
      confirmLabel: 'Delete Location',
      onConfirm: () => {
        const nextCities = catalog.cities
          .filter((c) => c.id !== city.id)
          .map((c) => ({
            ...c,
            connections: c.connections.filter((id) => id !== city.id),
          }));
        const nextItems: Record<string, ItemDef> = {};
        for (const [id, it] of Object.entries(catalog.items)) {
          nextItems[id] = it.locationId === city.id ? { ...it, locationId: '' } : it;
        }
        onUpdateCatalog({
          ...catalog,
          items: nextItems,
          cities: nextCities,
        });
        setConfirmAction(null);
        showToast(`Deleted “${city.name}”`);
      },
    });
  };

  const handleDeleteRecipe = (recipe: RecipeDef) => {
    setConfirmAction({
      title: `Delete recipe “${recipe.hint}”?`,
      body: 'Players will no longer be able to combine these two items on the Workbench.',
      confirmLabel: 'Delete Recipe',
      onConfirm: () => {
        onUpdateCatalog({
          ...catalog,
          recipes: catalog.recipes.filter((r) => r.id !== recipe.id),
        });
        setConfirmAction(null);
        showToast('Recipe deleted');
      },
    });
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(catalog, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'albion-craft-catalog.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported JSON backup');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const { catalog: imported, summary } = importCatalogPayload(parsed, catalog);
      setConfirmAction({
        title: 'Import Catalogue JSON?',
        body: `${summary} This will replace your current world catalogue.`,
        confirmLabel: 'Import & Apply',
        onConfirm: () => {
          onUpdateCatalog(imported);
          setConfirmAction(null);
          setSubTab('overview');
          showToast('Catalogue imported');
        },
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not import JSON file.');
    }
  };

  const handleResetDefaults = () => {
    setConfirmAction({
      title: 'Restore Default UK World Data?',
      body: 'Reverts all custom items, locations, recipes, and objectives back to the built-in 12-city Great Britain dataset.',
      confirmLabel: 'Restore Defaults',
      onConfirm: () => {
        onUpdateCatalog(getDefaultCatalog());
        setConfirmAction(null);
        showToast('Restored default UK catalogue');
      },
    });
  };

  const switchSubTab = (next: AdminSubTab) => {
    setSubTab(next);
    setQuery('');
    setFilter('all');
  };

  return (
    <div className="max-w-[1200px] w-full mx-auto p-4 sm:p-6 space-y-5">
      {/* Top Admin Header */}
      <div className="bg-white border border-[#DDD8CE] rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#1C1B18]">
            World Catalogue &amp; Content Editor
          </h1>
          <p className="text-xs text-[#6B675E] mt-1">
            Add or edit items, UK locations, crafting recipes, and town objectives. Updates apply
            live to the map, market, and workbench.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              setModalState({
                open: true,
                type: subTab === 'overview' ? 'items' : subTab,
                editingId: null,
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold hover:bg-[#0F3F22] cursor-pointer whitespace-nowrap"
          >
            <Plus size={14} /> Add Content
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DDD8CE] bg-[#FAF9F6] text-xs font-semibold text-[#1C1B18] hover:bg-[#ECEAE3] cursor-pointer whitespace-nowrap"
          >
            <Upload size={13} /> Import JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DDD8CE] bg-[#FAF9F6] text-xs font-semibold text-[#1C1B18] hover:bg-[#ECEAE3] cursor-pointer whitespace-nowrap"
          >
            <Download size={13} /> Export JSON
          </button>

          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DDD8CE] bg-white text-xs font-medium text-[#6B675E] hover:text-[#991B1B] hover:border-[#FECACA] cursor-pointer whitespace-nowrap"
          >
            <RotateCcw size={13} /> Reset Defaults
          </button>
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#ECEAE3] rounded-lg w-fit overflow-x-auto max-w-full">
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'items', label: `Items (${itemsList.length})` },
            { id: 'locations', label: `Locations (${catalog.cities.length})` },
            { id: 'recipes', label: `Recipes (${catalog.recipes.length})` },
            { id: 'objectives', label: `Objectives (${catalog.cities.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => switchSubTab(t.id)}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              subTab === t.id
                ? 'bg-white text-[#1C1B18] shadow-xs'
                : 'text-[#57534E] hover:text-[#1C1B18]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Overview Tab */}
      {subTab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: 'Items', value: itemsList.length, target: 'items' as const },
              { label: 'Locations', value: catalog.cities.length, target: 'locations' as const },
              { label: 'Recipes', value: catalog.recipes.length, target: 'recipes' as const },
              { label: 'Objectives', value: catalog.cities.length, target: 'objectives' as const },
            ].map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => switchSubTab(s.target)}
                className="bg-white border border-[#DDD8CE] rounded-xl p-4 text-left hover:border-[#14532D] transition-colors cursor-pointer"
              >
                <div className="text-2xl font-bold font-mono-num text-[#1C1B18]">{s.value}</div>
                <div className="text-xs text-[#6B675E] mt-0.5">{s.label}</div>
              </button>
            ))}
          </div>

          {reviewItemsCount > 0 && (
            <div className="bg-[#FEF9EC] border border-[#E7CFA0] rounded-xl p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 text-xs text-[#78350F]">
                <AlertCircle size={16} className="shrink-0 text-[#B45309]" />
                <span>
                  <strong>{reviewItemsCount}</strong> item{reviewItemsCount > 1 ? 's' : ''} created
                  inline need review (category, value, or description).
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSubTab('items');
                  setFilter('review');
                }}
                className="px-3 py-1.5 rounded-lg bg-[#B45309] text-white text-xs font-semibold hover:bg-[#92400E] whitespace-nowrap cursor-pointer"
              >
                Review Items
              </button>
            </div>
          )}

          <div>
            <h2 className="text-base font-bold text-[#1C1B18] mb-3">Recently Added or Updated</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {recentEntries.map((entry, idx) => {
                if (entry.kind === 'item' && entry.item) {
                  const it = entry.item;
                  return (
                    <div
                      key={`item-${it.id}-${idx}`}
                      className="bg-white border border-[#DDD8CE] rounded-xl p-4 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center gap-2.5">
                          <ItemIcon itemId={it.id} item={it} size={16} />
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-[#1C1B18] truncate">
                              {it.name}
                            </div>
                            <div className="text-[11px] text-[#6B675E]">
                              Item · {it.category} · £{it.baseValue}
                            </div>
                          </div>
                        </div>
                        {it.description && (
                          <p className="text-xs text-[#57534E] mt-2 line-clamp-2">
                            {it.description}
                          </p>
                        )}
                      </div>
                      <div className="mt-3 pt-2.5 border-t border-[#EFECE4] flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setModalState({ open: true, type: 'items', editingId: it.id })
                          }
                          className="text-xs font-semibold text-[#14532D] hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                  );
                }

                if (entry.kind === 'city' && entry.city) {
                  const c = entry.city;
                  return (
                    <div
                      key={`city-${c.id}-${idx}`}
                      className="bg-white border border-[#DDD8CE] rounded-xl p-4 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center gap-2 text-sm font-bold text-[#1C1B18]">
                          <MapPin size={15} className="text-[#14532D] shrink-0" />
                          <span className="truncate">{c.name}</span>
                        </div>
                        <div className="text-[11px] text-[#6B675E] mt-0.5">
                          Location · {c.region} · {c.country || 'United Kingdom'}
                        </div>
                        <p className="text-xs text-[#57534E] mt-2 line-clamp-2">{c.tagline}</p>
                      </div>
                      <div className="mt-3 pt-2.5 border-t border-[#EFECE4] flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setModalState({ open: true, type: 'locations', editingId: c.id })
                          }
                          className="text-xs font-semibold text-[#14532D] hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                  );
                }

                if (entry.kind === 'recipe' && entry.recipe) {
                  const r = entry.recipe;
                  return (
                    <div
                      key={`rec-${r.id}-${idx}`}
                      className="bg-white border border-[#DDD8CE] rounded-xl p-4 flex flex-col justify-between"
                    >
                      <div>
                        <div className="text-sm font-bold text-[#1C1B18] truncate">
                          {catalog.items[r.result]?.name ?? r.result}
                        </div>
                        <div className="text-[11px] text-[#6B675E] mt-0.5">Recipe</div>
                        <div className="text-xs text-[#3F3D37] mt-2">{r.hint}</div>
                      </div>
                      <div className="mt-3 pt-2.5 border-t border-[#EFECE4] flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setModalState({ open: true, type: 'recipes', editingId: r.id })
                          }
                          className="text-xs font-semibold text-[#14532D] hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                  );
                }

                return null;
              })}
            </div>
          </div>
        </div>
      )}

      {/* Search & Filter Toolbar for entity tabs */}
      {subTab !== 'overview' && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8C877D]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${subTab}…`}
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#14532D]"
            />
          </div>

          {subTab === 'items' && (
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-white border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#14532D]"
            >
              <option value="all">All items</option>
              <option value="review">Needs review</option>
              <option value="complete">Complete</option>
              <optgroup label="Categories">
                {itemCategories.map((c) => (
                  <option key={c} value={`cat:${c}`}>
                    {c}
                  </option>
                ))}
              </optgroup>
            </select>
          )}

          {subTab === 'locations' && (
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-white border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#14532D]"
            >
              <option value="all">All countries</option>
              {countriesList.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {/* Items Grid */}
      {subTab === 'items' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredItems.map((it) => {
            const locName = it.locationId
              ? catalog.cities.find((c) => c.id === it.locationId)?.name
              : undefined;
            const needsReview = it.status && it.status !== 'complete';
            return (
              <article
                key={it.id}
                className="bg-white border border-[#DDD8CE] rounded-xl p-4 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start gap-2.5">
                    <ItemIcon itemId={it.id} item={it} size={17} />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-bold text-[#1C1B18] truncate">{it.name}</h3>
                      <div className="text-[11px] text-[#6B675E] flex flex-wrap items-center gap-1">
                        <span>{it.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">
                          {it.unlimited ? '∞ Universal' : `£${it.baseValue}`}
                        </span>
                        {locName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{locName}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {needsReview && (
                    <div className="mt-2 text-[11px] font-semibold text-[#B45309]">
                      Needs review
                    </div>
                  )}

                  {it.description && (
                    <p className="text-xs text-[#57534E] mt-2 line-clamp-2">{it.description}</p>
                  )}

                  {it.tags && it.tags.length > 0 && (
                    <div className="mt-2 text-[11px] text-[#14532D]">
                      Tags: {it.tags.join(' · ')}
                    </div>
                  )}
                </div>

                <div className="mt-3 pt-3 border-t border-[#EFECE4] flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setModalState({ open: true, type: 'items', editingId: it.id })
                    }
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-[#DDD8CE] text-xs font-semibold text-[#1C1B18] hover:bg-[#FAF9F6] cursor-pointer"
                  >
                    <Pencil size={12} /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteItem(it)}
                    className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg border border-[#EFECE4] text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    <Trash2 size={12} /> Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Locations Grid */}
      {subTab === 'locations' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredCities.map((city) => {
            const surplusNames = city.surplus
              .map((id) => catalog.items[id]?.name)
              .filter(Boolean)
              .join(', ');
            return (
              <article
                key={city.id}
                className="bg-white border border-[#DDD8CE] rounded-xl p-4 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#1C1B18] flex items-center gap-1.5">
                        <MapPin size={14} className="text-[#14532D] shrink-0" />
                        <span className="truncate">{city.name}</span>
                      </h3>
                      <div className="text-[11px] text-[#6B675E] mt-0.5">
                        {city.region} · {city.country || 'United Kingdom'} ·{' '}
                        <span className="font-mono-num">
                          {city.coords[1].toFixed(2)}, {city.coords[0].toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-[#57534E] mt-2 line-clamp-2">{city.tagline}</p>

                  <div className="mt-2.5 pt-2 border-t border-[#EFECE4] text-[11px] text-[#3F3D37]">
                    <span className="font-semibold text-[#14532D]">Plentiful:</span>{' '}
                    {surplusNames || 'None linked'}
                  </div>
                  <div className="mt-1 text-[11px] text-[#3F3D37]">
                    <span className="font-semibold">Objective:</span> {city.objective.title}
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t border-[#EFECE4] flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setModalState({ open: true, type: 'locations', editingId: city.id })
                    }
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-[#DDD8CE] text-xs font-semibold text-[#1C1B18] hover:bg-[#FAF9F6] cursor-pointer"
                  >
                    <Pencil size={12} /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCity(city)}
                    className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg border border-[#EFECE4] text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    <Trash2 size={12} /> Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Recipes Grid */}
      {subTab === 'recipes' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredRecipes.map((r) => {
            const a = catalog.items[r.a];
            const b = catalog.items[r.b];
            const res = catalog.items[r.result];
            return (
              <article
                key={r.id}
                className="bg-white border border-[#DDD8CE] rounded-xl p-4 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <ItemIcon itemId={r.result} item={res} size={16} />
                    <h3 className="text-sm font-bold text-[#1C1B18] truncate">
                      {res?.name ?? r.result}
                      {r.resultCount && r.resultCount > 1 ? ` ×${r.resultCount}` : ''}
                    </h3>
                  </div>

                  <div className="mt-2.5 flex items-center flex-wrap gap-1.5 text-xs">
                    <span className="px-2 py-1 rounded-md bg-[#F4F2EC] font-medium text-[#1C1B18]">
                      {a?.name ?? r.a}
                      {r.keepA ? ' (kept)' : ''}
                    </span>
                    <span className="text-[#6B675E]">+</span>
                    <span className="px-2 py-1 rounded-md bg-[#F4F2EC] font-medium text-[#1C1B18]">
                      {b?.name ?? r.b}
                      {r.keepB ? ' (kept)' : ''}
                    </span>
                    <ArrowRight size={13} className="text-[#B45309]" />
                    <span className="px-2 py-1 rounded-md bg-[#ECF3EC] font-semibold text-[#14532D]">
                      {res?.name ?? r.result}
                    </span>
                  </div>

                  {r.notes && (
                    <p className="text-xs text-[#57534E] mt-2 line-clamp-2">{r.notes}</p>
                  )}
                </div>

                <div className="mt-3 pt-3 border-t border-[#EFECE4] flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setModalState({ open: true, type: 'recipes', editingId: r.id })
                    }
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-[#DDD8CE] text-xs font-semibold text-[#1C1B18] hover:bg-[#FAF9F6] cursor-pointer"
                  >
                    <Pencil size={12} /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteRecipe(r)}
                    className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg border border-[#EFECE4] text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    <Trash2 size={12} /> Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Objectives Grid */}
      {subTab === 'objectives' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredObjectives.map((city) => (
            <article
              key={city.objective.id}
              className="bg-white border border-[#DDD8CE] rounded-xl p-4 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#1C1B18] flex items-center gap-1.5">
                    <Target size={14} className="text-[#B45309] shrink-0" />
                    <span className="truncate">{city.objective.title}</span>
                  </h3>
                  <span className="text-xs font-mono-num font-semibold text-[#14532D] shrink-0">
                    £{city.objective.rewardMoney}
                  </span>
                </div>
                <div className="text-[11px] text-[#6B675E] mt-0.5">
                  {city.name} · {city.objective.rewardTitle}
                </div>
                <p className="text-xs text-[#57534E] mt-2 line-clamp-2">
                  {city.objective.description}
                </p>

                <div className="mt-2.5 pt-2 border-t border-[#EFECE4] space-y-1 text-[11px] text-[#3F3D37]">
                  {city.objective.requirements.length === 0 ? (
                    <span className="text-[#8C877D]">No requirements specified</span>
                  ) : (
                    city.objective.requirements.map((req, i) => (
                      <div key={i} className="truncate">
                        • {req.label}
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-[#EFECE4] flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setModalState({ open: true, type: 'objectives', editingId: city.id })
                  }
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-[#DDD8CE] text-xs font-semibold text-[#1C1B18] hover:bg-[#FAF9F6] cursor-pointer"
                >
                  <Pencil size={12} /> Edit Objective
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Editor Modal */}
      {modalState.open && (
        <AdminEditorModal
          catalog={catalog}
          initialType={modalState.type}
          editingId={modalState.editingId}
          onClose={() => setModalState((prev) => ({ ...prev, open: false }))}
          onSaveCatalog={(next, msg) => {
            onUpdateCatalog(next);
            setModalState((prev) => ({ ...prev, open: false }));
            showToast(msg);
          }}
        />
      )}

      {/* In-App Confirmation Modal (no window.confirm) */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setConfirmAction(null)}
        >
          <div
            className="bg-white border border-[#DDD8CE] rounded-2xl max-w-sm w-full p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-[#1C1B18]">{confirmAction.title}</h3>
            <p className="text-xs text-[#57534E] mt-1.5 leading-relaxed">{confirmAction.body}</p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-3.5 py-1.5 rounded-lg border border-[#DDD8CE] text-xs font-semibold text-[#3F3D37] hover:bg-[#FAF9F6] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmAction.onConfirm}
                className="px-3.5 py-1.5 rounded-lg bg-[#991B1B] text-white text-xs font-semibold hover:bg-[#7F1D1D] cursor-pointer"
              >
                {confirmAction.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Toast */}
      {toastMsg && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-[#1C1B18] text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg">
          {toastMsg}
        </div>
      )}
    </div>
  );
};
