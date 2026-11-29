import React, { useMemo, useState } from 'react';
import { Plus, X, AlertCircle } from 'lucide-react';
import {
  CityDef,
  GameCatalog,
  ItemDef,
  ItemStatus,
  ObjectiveRequirement,
  RecipeDef,
} from '../types/game';
import { uid } from '../utils/catalog';

export type AdminEntityType = 'items' | 'locations' | 'recipes' | 'objectives';

interface AdminEditorModalProps {
  catalog: GameCatalog;
  initialType: AdminEntityType;
  editingId: string | null; // For objectives, this is the city.id whose objective is being edited
  onClose: () => void;
  onSaveCatalog: (next: GameCatalog, toastMsg: string) => void;
}

interface SearchablePickerProps {
  label: string;
  placeholder: string;
  entity: 'items' | 'locations';
  catalog: GameCatalog;
  selectedIds: string[];
  multiple: boolean;
  onChange: (nextIds: string[]) => void;
  onQuickCreate: (name: string) => string;
}

const SearchablePicker: React.FC<SearchablePickerProps> = ({
  label,
  placeholder,
  entity,
  catalog,
  selectedIds,
  multiple,
  onChange,
  onQuickCreate,
}) => {
  const [search, setSearch] = useState('');

  const allOptions = useMemo(() => {
    if (entity === 'items') {
      return Object.values(catalog.items).sort((a, b) => a.name.localeCompare(b.name));
    }
    return [...catalog.cities].sort((a, b) => a.name.localeCompare(b.name));
  }, [entity, catalog.items, catalog.cities]);

  const getName = (id: string) => {
    if (entity === 'items') return catalog.items[id]?.name ?? 'Unknown item';
    return catalog.cities.find((c) => c.id === id)?.name ?? 'Unknown location';
  };

  const suggestions = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return [];
    return allOptions
      .filter(
        (opt) =>
          opt.name.toLowerCase().includes(term) && (multiple ? !selectedIds.includes(opt.id) : true)
      )
      .slice(0, 7);
  }, [search, allOptions, selectedIds, multiple]);

  const exactMatch = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return allOptions.some((o) => o.name.toLowerCase() === term);
  }, [search, allOptions]);

  const addId = (id: string) => {
    if (!id) return;
    if (multiple) {
      if (!selectedIds.includes(id)) {
        onChange([...selectedIds, id]);
      }
    } else {
      onChange([id]);
    }
    setSearch('');
  };

  const removeIdx = (idx: number) => {
    const next = [...selectedIds];
    next.splice(idx, 1);
    onChange(next);
  };

  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-semibold text-[#3F3D37]">{label}</label>

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selectedIds.map((id, idx) => (
            <span
              key={`${id}-${idx}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#ECF3EC] text-[#14532D] text-xs font-medium"
            >
              <span>{getName(id)}</span>
              <button
                type="button"
                onClick={() => removeIdx(idx)}
                className="hover:text-[#0F3F22] cursor-pointer"
                aria-label={`Remove ${getName(id)}`}
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <select
          value=""
          onChange={(e) => {
            if (e.target.value) addId(e.target.value);
          }}
          className="w-full px-2.5 py-2 text-xs bg-white border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#14532D]"
        >
          <option value="">Choose from list…</option>
          {allOptions.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.name}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={placeholder}
          className="w-full px-2.5 py-2 text-xs bg-white border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#14532D]"
        />
      </div>

      {search.trim() && (
        <div className="border border-[#DDD8CE] rounded-lg bg-white overflow-hidden divide-y divide-[#EFECE4]">
          {suggestions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => addId(opt.id)}
              className="w-full px-3 py-2 text-left text-xs hover:bg-[#FAF9F6] flex items-center justify-between cursor-pointer"
            >
              <span className="font-medium text-[#1C1B18]">{opt.name}</span>
              <span className="text-[11px] text-[#6B675E]">Select</span>
            </button>
          ))}
          {!exactMatch && (
            <button
              type="button"
              onClick={() => {
                const newId = onQuickCreate(search.trim());
                addId(newId);
              }}
              className="w-full px-3 py-2 text-left text-xs bg-[#FEF9EC] hover:bg-[#FDEFC7] text-[#78350F] flex items-center justify-between cursor-pointer"
            >
              <span className="font-semibold">
                ＋ Create new {entity === 'items' ? 'item' : 'location'} “{search.trim()}”
              </span>
              <span className="text-[11px]">Flagged for review</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export const AdminEditorModal: React.FC<AdminEditorModalProps> = ({
  catalog,
  initialType,
  editingId,
  onClose,
  onSaveCatalog,
}) => {
  const [entityType, setEntityType] = useState<AdminEntityType>(initialType);
  const [workingCatalog, setWorkingCatalog] = useState<GameCatalog>(catalog);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Item form state
  const editingItem = editingId && initialType === 'items' ? catalog.items[editingId] : undefined;
  const [itemName, setItemName] = useState(editingItem?.name ?? '');
  const [itemCategory, setItemCategory] = useState(editingItem?.category ?? 'food');
  const [itemStatus, setItemStatus] = useState<ItemStatus>(editingItem?.status ?? 'complete');
  const [itemBaseValue, setItemBaseValue] = useState(String(editingItem?.baseValue ?? 15));
  const [itemUnlimited, setItemUnlimited] = useState(Boolean(editingItem?.unlimited));
  const [itemLocationId, setItemLocationId] = useState<string[]>(
    editingItem?.locationId ? [editingItem.locationId] : []
  );
  const [itemTags, setItemTags] = useState((editingItem?.tags ?? []).join(', '));
  const [itemDesc, setItemDesc] = useState(editingItem?.description ?? '');

  // Location form state
  const editingCity =
    editingId && initialType === 'locations'
      ? catalog.cities.find((c) => c.id === editingId)
      : undefined;
  const [locName, setLocName] = useState(editingCity?.name ?? '');
  const [locCountry, setLocCountry] = useState(editingCity?.country ?? 'England');
  const [locRegion, setLocRegion] = useState(editingCity?.region ?? '');
  const [locRole, setLocRole] = useState(editingCity?.role ?? 'Market Town');
  const [locLng, setLocLng] = useState(String(editingCity?.coords[0] ?? -1.08));
  const [locLat, setLocLat] = useState(String(editingCity?.coords[1] ?? 53.96));
  const [locSurplus, setLocSurplus] = useState<string[]>(editingCity?.surplus ?? []);
  const [locDemand, setLocDemand] = useState<string[]>(editingCity?.demand ?? []);
  const [locDesc, setLocDesc] = useState(editingCity?.tagline ?? '');

  // Recipe form state
  const editingRecipe =
    editingId && initialType === 'recipes'
      ? catalog.recipes.find((r) => r.id === editingId)
      : undefined;
  const [recIngA, setRecIngA] = useState<string[]>(editingRecipe ? [editingRecipe.a] : []);
  const [recIngB, setRecIngB] = useState<string[]>(editingRecipe ? [editingRecipe.b] : []);
  const [recResult, setRecResult] = useState<string[]>(editingRecipe ? [editingRecipe.result] : []);
  const [recCount, setRecCount] = useState(String(editingRecipe?.resultCount ?? 1));
  const [recKeepA, setRecKeepA] = useState(Boolean(editingRecipe?.keepA));
  const [recKeepB, setRecKeepB] = useState(Boolean(editingRecipe?.keepB));
  const [recNotes, setRecNotes] = useState(editingRecipe?.notes ?? '');

  // Objective form state (editingId is cityId)
  const editingObjCity =
    editingId && initialType === 'objectives'
      ? catalog.cities.find((c) => c.id === editingId)
      : undefined;
  const [objTitle, setObjTitle] = useState(editingObjCity?.objective.title ?? '');
  const [objCityId, setObjCityId] = useState<string[]>(
    editingObjCity ? [editingObjCity.id] : []
  );
  const [objRewardMoney, setObjRewardMoney] = useState(
    String(editingObjCity?.objective.rewardMoney ?? 180)
  );
  const [objRewardTitle, setObjRewardTitle] = useState(
    editingObjCity?.objective.rewardTitle ?? ''
  );
  const [objDesc, setObjDesc] = useState(editingObjCity?.objective.description ?? '');
  const [objReqs, setObjReqs] = useState<
    Array<{ kind: 'item' | 'tag'; itemId: string; tag: string; quantity: number }>
  >(() => {
    if (!editingObjCity) return [{ kind: 'item', itemId: '', tag: '', quantity: 1 }];
    return editingObjCity.objective.requirements.map((r) => {
      if (r.type === 'tag') {
        return { kind: 'tag', itemId: '', tag: r.tag ?? '', quantity: r.count };
      }
      if (r.type === 'distinct_group') {
        return { kind: 'tag', itemId: '', tag: r.group ?? '', quantity: r.count };
      }
      return { kind: 'item', itemId: r.itemId ?? '', tag: '', quantity: r.count };
    });
  });

  const existingCategories = useMemo(() => {
    const base = ['element', 'crop', 'import', 'mineral', 'material', 'tool', 'food', 'beverage', 'textile'];
    const custom = Object.values(workingCatalog.items).map((i) => String(i.category));
    return Array.from(new Set([...base, ...custom])).sort();
  }, [workingCatalog.items]);

  const quickCreateItem = (name: string): string => {
    const existing = Object.values(workingCatalog.items).find(
      (i) => i.name.toLowerCase() === name.toLowerCase()
    );
    if (existing) return existing.id;

    const id = uid('item_');
    const newItem: ItemDef = {
      id,
      name,
      category: 'material',
      status: 'needs_review',
      baseValue: 12,
      tags: [],
      description: '',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setWorkingCatalog((prev) => ({
      ...prev,
      items: { ...prev.items, [id]: newItem },
    }));
    return id;
  };

  const quickCreateLocation = (name: string): string => {
    const existing = workingCatalog.cities.find(
      (c) => c.name.toLowerCase() === name.toLowerCase()
    );
    if (existing) return existing.id;

    const id = uid('city_');
    const newCity: CityDef = {
      id,
      name,
      country: 'England',
      region: 'United Kingdom',
      coords: [-1.5, 52.8],
      role: 'Trading Town',
      tagline: `Newly chartered market town of ${name}.`,
      connections: ['london'],
      surplus: [],
      standardStock: [],
      demand: [],
      regionalDiscovery: [],
      factoryTitle: `${name} Workshop`,
      factoryDescription: `Local workshop in ${name}.`,
      objective: {
        id: uid('obj_'),
        title: `${name} Commission`,
        description: `Deliver requested goods to ${name}.`,
        requirements: [],
        rewardMoney: 160,
        rewardTitle: `${name} Charter`,
        rewardDescription: 'Cash reward for provisioning the town.',
      },
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setWorkingCatalog((prev) => ({
      ...prev,
      cities: [...prev.cities, newCity],
    }));
    return id;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const now = Date.now();

    if (entityType === 'items') {
      const cleanName = itemName.trim();
      if (!cleanName) {
        setErrorMsg('Please enter an item name.');
        return;
      }
      const id = editingId && initialType === 'items' ? editingId : uid('item_');
      const prev = workingCatalog.items[id];
      const parsedVal = Math.max(0, Number(itemBaseValue) || 0);
      const parsedTags = itemTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const locId = itemLocationId[0] || '';

      const nextItem: ItemDef = {
        ...prev,
        id,
        name: cleanName,
        category: itemCategory.trim() || 'material',
        status: itemStatus,
        baseValue: parsedVal,
        unlimited: itemUnlimited,
        locationId: locId,
        tags: parsedTags,
        description: itemDesc.trim(),
        createdAt: prev?.createdAt ?? now,
        updatedAt: now,
      };

      // Also sync into chosen city's surplus if linked
      const nextCities = workingCatalog.cities.map((c) => {
        if (locId && c.id === locId && !c.surplus.includes(id)) {
          return {
            ...c,
            surplus: [...c.surplus, id],
            regionalDiscovery: c.regionalDiscovery.includes(id)
              ? c.regionalDiscovery
              : [...c.regionalDiscovery, id],
          };
        }
        return c;
      });

      onSaveCatalog(
        {
          ...workingCatalog,
          items: { ...workingCatalog.items, [id]: nextItem },
          cities: nextCities,
        },
        editingId ? `Updated “${cleanName}”` : `Added “${cleanName}” to Items`
      );
      return;
    }

    if (entityType === 'locations') {
      const cleanName = locName.trim();
      if (!cleanName) {
        setErrorMsg('Please enter a location name.');
        return;
      }
      const lng = Number(locLng);
      const lat = Number(locLat);
      if (Number.isNaN(lng) || Number.isNaN(lat) || lng < -15 || lng > 10 || lat < 45 || lat > 62) {
        setErrorMsg('Please enter valid UK/European coordinates (Lng -15..10, Lat 45..62).');
        return;
      }

      const id = editingId && initialType === 'locations' ? editingId : uid('city_');
      const existing = workingCatalog.cities.find((c) => c.id === id);

      const nextCity: CityDef = {
        id,
        name: cleanName,
        country: locCountry.trim() || 'England',
        region: locRegion.trim() || 'United Kingdom',
        coords: [lng, lat],
        role: locRole.trim() || 'Market Town',
        tagline: locDesc.trim() || `Explore ${cleanName} and trade regional wares.`,
        connections: existing?.connections ?? ['london'],
        surplus: locSurplus,
        standardStock: existing?.standardStock ?? [],
        demand: locDemand,
        regionalDiscovery: locSurplus.length > 0 ? locSurplus : existing?.regionalDiscovery ?? [],
        factoryTitle: existing?.factoryTitle ?? `${cleanName} Workshop`,
        factoryDescription:
          existing?.factoryDescription ??
          `Converts local grain and dairy into doubled baking supplies.`,
        objective: existing?.objective ?? {
          id: uid('obj_'),
          title: `${cleanName} Commission`,
          description: `Supply ${cleanName} with regional goods.`,
          requirements: [],
          rewardMoney: 160,
          rewardTitle: `${cleanName} Charter`,
          rewardDescription: 'Cash reward and civic recognition.',
        },
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };

      const existsIdx = workingCatalog.cities.findIndex((c) => c.id === id);
      const nextCities =
        existsIdx >= 0
          ? workingCatalog.cities.map((c, idx) => (idx === existsIdx ? nextCity : c))
          : [...workingCatalog.cities, nextCity];

      onSaveCatalog(
        { ...workingCatalog, cities: nextCities },
        editingId ? `Updated “${cleanName}”` : `Added “${cleanName}” to UK Map`
      );
      return;
    }

    if (entityType === 'recipes') {
      const a = recIngA[0];
      const b = recIngB[0];
      const result = recResult[0];
      if (!a || !b) {
        setErrorMsg('Please choose both Ingredient 1 and Ingredient 2.');
        return;
      }
      if (!result) {
        setErrorMsg('Please choose a Result item.');
        return;
      }
      if (result === a || result === b) {
        setErrorMsg('The result item cannot be identical to an ingredient.');
        return;
      }

      const id = editingId && initialType === 'recipes' ? editingId : uid('r_');
      const count = Math.max(1, parseInt(recCount, 10) || 1);
      const aName = workingCatalog.items[a]?.name ?? a;
      const bName = workingCatalog.items[b]?.name ?? b;
      const rName = workingCatalog.items[result]?.name ?? result;

      const nextRecipe: RecipeDef = {
        id,
        a,
        b,
        result,
        resultCount: count > 1 ? count : undefined,
        keepA: recKeepA || undefined,
        keepB: recKeepB || undefined,
        hint: `${aName} + ${bName} = ${count > 1 ? `${count}× ` : ''}${rName}`,
        notes: recNotes.trim() || undefined,
        createdAt: editingRecipe?.createdAt ?? now,
        updatedAt: now,
      };

      const existsIdx = workingCatalog.recipes.findIndex((r) => r.id === id);
      const nextRecipes =
        existsIdx >= 0
          ? workingCatalog.recipes.map((r, idx) => (idx === existsIdx ? nextRecipe : r))
          : [...workingCatalog.recipes, nextRecipe];

      onSaveCatalog(
        { ...workingCatalog, recipes: nextRecipes },
        editingId ? 'Recipe updated' : `Added recipe: ${nextRecipe.hint}`
      );
      return;
    }

    if (entityType === 'objectives') {
      const cleanTitle = objTitle.trim();
      const targetCityId = objCityId[0];
      if (!cleanTitle) {
        setErrorMsg('Please enter an objective title.');
        return;
      }
      if (!targetCityId) {
        setErrorMsg('Please choose a target location for this objective.');
        return;
      }

      const mappedReqs: ObjectiveRequirement[] = objReqs
        .filter((r) => (r.kind === 'tag' ? r.tag.trim().length > 0 : r.itemId.length > 0))
        .map((r) => {
          const qty = Math.max(1, r.quantity || 1);
          if (r.kind === 'tag') {
            return {
              type: 'tag',
              tag: r.tag.trim(),
              count: qty,
              label: `${qty}× Any ${r.tag.trim()}-tagged item`,
            };
          }
          const itName = workingCatalog.items[r.itemId]?.name ?? 'Item';
          return {
            type: 'item',
            itemId: r.itemId,
            count: qty,
            label: `${qty}× ${itName}`,
          };
        });

      const nextCities = workingCatalog.cities.map((c) => {
        if (c.id !== targetCityId) return c;
        return {
          ...c,
          objective: {
            ...c.objective,
            title: cleanTitle,
            description: objDesc.trim() || c.objective.description,
            requirements: mappedReqs,
            rewardMoney: Math.max(0, Number(objRewardMoney) || 0),
            rewardTitle: objRewardTitle.trim() || c.objective.rewardTitle,
            updatedAt: now,
          },
        };
      });

      onSaveCatalog(
        { ...workingCatalog, cities: nextCities },
        `Saved objective “${cleanTitle}”`
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#FAF9F6] border border-[#DDD8CE] rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl p-5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#1C1B18]">
              {editingId ? 'Edit Content' : 'Add Game Content'}
            </h2>
            <p className="text-xs text-[#6B675E] mt-0.5">
              Changes save directly to your live Albion Craft world.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6B675E] hover:bg-[#ECEAE3] cursor-pointer"
            aria-label="Close modal"
          >
            <X size={16} />
          </button>
        </div>

        {/* Type Switcher (unlocked when adding new content) */}
        {!editingId && (
          <div className="flex items-center gap-1.5 mt-4 p-1 bg-[#EFECE4] rounded-lg w-fit">
            {(
              [
                { id: 'items', label: 'Item' },
                { id: 'locations', label: 'Location' },
                { id: 'recipes', label: 'Recipe' },
                { id: 'objectives', label: 'Objective' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setEntityType(t.id);
                  setErrorMsg(null);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  entityType === t.id
                    ? 'bg-[#14532D] text-white'
                    : 'text-[#57534E] hover:text-[#1C1B18]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {errorMsg && (
          <div className="mt-4 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B] flex items-center gap-2">
            <AlertCircle size={14} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {entityType === 'items' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#3F3D37] mb-1">
                    Name *
                  </label>
                  <input
                    type="text"
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    placeholder="e.g. Cornish Pasty, Gin, Scone"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3F3D37] mb-1">
                    Item Type / Category
                  </label>
                  <input
                    type="text"
                    list="adminItemCategories"
                    value={itemCategory}
                    onChange={(e) => setItemCategory(e.target.value)}
                    placeholder="Choose or type a new type..."
                    className="w-full px-3 py-2 text-xs bg-white border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                  <datalist id="adminItemCategories">
                    {existingCategories.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#3F3D37] mb-1">
                      Base Value (£)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={itemBaseValue}
                      onChange={(e) => setItemBaseValue(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono-num bg-white border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#14532D]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#3F3D37] mb-1">
                      Status
                    </label>
                    <select
                      value={itemStatus}
                      onChange={(e) => setItemStatus(e.target.value as ItemStatus)}
                      className="w-full px-2.5 py-2 text-xs bg-white border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#14532D]"
                    >
                      <option value="needs_review">Needs review</option>
                      <option value="complete">Complete</option>
                    </select>
                  </div>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-[#3F3D37] cursor-pointer">
                <input
                  type="checkbox"
                  checked={itemUnlimited}
                  onChange={(e) => setItemUnlimited(e.target.checked)}
                  className="accent-[#14532D]"
                />
                <span>Universal base element (unlimited in satchel, e.g. Fire / Water)</span>
              </label>

              <SearchablePicker
                label="Available at Location (adds to that town's market)"
                placeholder="Search locations or create new…"
                entity="locations"
                catalog={workingCatalog}
                selectedIds={itemLocationId}
                multiple={false}
                onChange={setItemLocationId}
                onQuickCreate={quickCreateLocation}
              />

              <div>
                <label className="block text-xs font-semibold text-[#3F3D37] mb-1">
                  Tags (comma separated)
                </label>
                <input
                  type="text"
                  value={itemTags}
                  onChange={(e) => setItemTags(e.target.value)}
                  placeholder="e.g. sandwich, pastry, drink"
                  className="w-full px-3 py-2 text-xs bg-white border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#14532D]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3F3D37] mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={itemDesc}
                  onChange={(e) => setItemDesc(e.target.value)}
                  placeholder="Optional details shown in the Recipe Book..."
                  className="w-full px-3 py-2 text-xs bg-white border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#14532D]"
                />
              </div>
            </>
          )}

          {entityType === 'locations' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#3F3D37] mb-1">
                    Town / City Name *
                  </label>
                  <input
                    type="text"
                    value={locName}
                    onChange={(e) => setLocName(e.target.value)}
                    placeholder="e.g. York, Bath, Glasgow"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3F3D37] mb-1">
                    Country
                  </label>
                  <input
                    type="text"
                    value={locCountry}
                    onChange={(e) => setLocCountry(e.target.value)}
                    placeholder="e.g. England, Scotland, Wales"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3F3D37] mb-1">
                    Region / County
                  </label>
                  <input
                    type="text"
                    value={locRegion}
                    onChange={(e) => setLocRegion(e.target.value)}
                    placeholder="e.g. North Yorkshire"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3F3D37] mb-1">
                    Longitude (Map X)
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    value={locLng}
                    onChange={(e) => setLocLng(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono-num bg-white border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3F3D37] mb-1">
                    Latitude (Map Y)
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    value={locLat}
                    onChange={(e) => setLocLat(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono-num bg-white border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#3F3D37] mb-1">
                    Role / Subtitle
                  </label>
                  <input
                    type="text"
                    value={locRole}
                    onChange={(e) => setLocRole(e.target.value)}
                    placeholder="e.g. Historic Railway Junction"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>
              </div>

              <SearchablePicker
                label="Plentiful Surplus Goods (bought cheaply here)"
                placeholder="Search items or create new…"
                entity="items"
                catalog={workingCatalog}
                selectedIds={locSurplus}
                multiple={true}
                onChange={setLocSurplus}
                onQuickCreate={quickCreateItem}
              />

              <SearchablePicker
                label="High-Demand Goods (sold at +55% premium here)"
                placeholder="Search items or create new…"
                entity="items"
                catalog={workingCatalog}
                selectedIds={locDemand}
                multiple={true}
                onChange={setLocDemand}
                onQuickCreate={quickCreateItem}
              />

              <div>
                <label className="block text-xs font-semibold text-[#3F3D37] mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={locDesc}
                  onChange={(e) => setLocDesc(e.target.value)}
                  placeholder="What makes this place distinctive?"
                  className="w-full px-3 py-2 text-xs bg-white border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#14532D]"
                />
              </div>
            </>
          )}

          {entityType === 'recipes' && (
            <>
              <SearchablePicker
                label="First Ingredient *"
                placeholder="Search first ingredient or create…"
                entity="items"
                catalog={workingCatalog}
                selectedIds={recIngA}
                multiple={false}
                onChange={setRecIngA}
                onQuickCreate={quickCreateItem}
              />

              <SearchablePicker
                label="Second Ingredient *"
                placeholder="Search second ingredient or create…"
                entity="items"
                catalog={workingCatalog}
                selectedIds={recIngB}
                multiple={false}
                onChange={setRecIngB}
                onQuickCreate={quickCreateItem}
              />

              <SearchablePicker
                label="Result Item *"
                placeholder="Search result item or create…"
                entity="items"
                catalog={workingCatalog}
                selectedIds={recResult}
                multiple={false}
                onChange={setRecResult}
                onQuickCreate={quickCreateItem}
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                <div>
                  <label className="block text-xs font-semibold text-[#3F3D37] mb-1">
                    Yield Quantity
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={recCount}
                    onChange={(e) => setRecCount(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono-num bg-white border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-[#3F3D37] pt-4 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={recKeepA}
                    onChange={(e) => setRecKeepA(e.target.checked)}
                    className="accent-[#14532D]"
                  />
                  <span>Keep Ingredient 1 (Tool)</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-[#3F3D37] pt-4 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={recKeepB}
                    onChange={(e) => setRecKeepB(e.target.checked)}
                    className="accent-[#14532D]"
                  />
                  <span>Keep Ingredient 2 (Tool)</span>
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3F3D37] mb-1">
                  Recipe Notes
                </label>
                <textarea
                  rows={2}
                  value={recNotes}
                  onChange={(e) => setRecNotes(e.target.value)}
                  placeholder="Optional notes..."
                  className="w-full px-3 py-2 text-xs bg-white border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#14532D]"
                />
              </div>
            </>
          )}

          {entityType === 'objectives' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-[#3F3D37] mb-1">
                  Objective Name *
                </label>
                <input
                  type="text"
                  value={objTitle}
                  onChange={(e) => setObjTitle(e.target.value)}
                  placeholder="e.g. Yorkshire Cream Tea"
                  className="w-full px-3 py-2 text-xs bg-white border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#14532D]"
                />
              </div>

              <SearchablePicker
                label="Location *"
                placeholder="Search locations or create new…"
                entity="locations"
                catalog={workingCatalog}
                selectedIds={objCityId}
                multiple={false}
                onChange={setObjCityId}
                onQuickCreate={quickCreateLocation}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#3F3D37] mb-1">
                    Reward Money (£)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={objRewardMoney}
                    onChange={(e) => setObjRewardMoney(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono-num bg-white border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3F3D37] mb-1">
                    Reward Title / Pass
                  </label>
                  <input
                    type="text"
                    value={objRewardTitle}
                    onChange={(e) => setObjRewardTitle(e.target.value)}
                    placeholder="e.g. Northern Rail Permit"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#3F3D37]">Requirements</label>
                  <button
                    type="button"
                    onClick={() =>
                      setObjReqs((prev) => [
                        ...prev,
                        { kind: 'item', itemId: '', tag: '', quantity: 1 },
                      ])
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#DDD8CE] bg-white text-xs font-medium hover:bg-[#F7F6F2] cursor-pointer"
                  >
                    <Plus size={12} /> Add requirement
                  </button>
                </div>

                {objReqs.map((req, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-lg border border-[#DDD8CE] bg-white space-y-2"
                  >
                    <div className="grid grid-cols-[1fr_76px_32px] gap-2 items-center">
                      <select
                        value={req.kind}
                        onChange={(e) => {
                          const kind = e.target.value as 'item' | 'tag';
                          setObjReqs((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, kind, itemId: '', tag: '' } : r
                            )
                          );
                        }}
                        className="px-2.5 py-1.5 text-xs bg-[#FAF9F6] border border-[#DDD8CE] rounded-md"
                      >
                        <option value="item">Specific item</option>
                        <option value="tag">Any matching tag</option>
                      </select>

                      <input
                        type="number"
                        min={1}
                        value={req.quantity}
                        onChange={(e) => {
                          const q = Math.max(1, parseInt(e.target.value, 10) || 1);
                          setObjReqs((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, quantity: q } : r))
                          );
                        }}
                        className="px-2 py-1.5 text-xs font-mono-num bg-[#FAF9F6] border border-[#DDD8CE] rounded-md"
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setObjReqs((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1.5 rounded-md text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                        aria-label="Remove requirement"
                      >
                        <X size={14} />
                      </button>
                    </div>

                    {req.kind === 'tag' ? (
                      <input
                        type="text"
                        value={req.tag}
                        onChange={(e) => {
                          const val = e.target.value;
                          setObjReqs((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, tag: val } : r))
                          );
                        }}
                        placeholder="Tag or group name, e.g. sandwich, cutlery, clothing"
                        className="w-full px-2.5 py-1.5 text-xs bg-[#FAF9F6] border border-[#DDD8CE] rounded-md"
                      />
                    ) : (
                      <select
                        value={req.itemId}
                        onChange={(e) => {
                          const val = e.target.value;
                          setObjReqs((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, itemId: val } : r))
                          );
                        }}
                        className="w-full px-2.5 py-1.5 text-xs bg-[#FAF9F6] border border-[#DDD8CE] rounded-md"
                      >
                        <option value="">Choose required item…</option>
                        {Object.values(workingCatalog.items)
                          .sort((a, b) => a.name.localeCompare(b.name))
                          .map((it) => (
                            <option key={it.id} value={it.id}>
                              {it.name}
                            </option>
                          ))}
                      </select>
                    )}
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3F3D37] mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={objDesc}
                  onChange={(e) => setObjDesc(e.target.value)}
                  placeholder="What is this city requesting?"
                  className="w-full px-3 py-2 text-xs bg-white border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#14532D]"
                />
              </div>
            </>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E6E2D8]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#DDD8CE] bg-white text-xs font-semibold text-[#3F3D37] hover:bg-[#F7F6F2] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold hover:bg-[#0F3F22] cursor-pointer"
            >
              {editingId ? 'Save Changes' : 'Save to Catalogue'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
