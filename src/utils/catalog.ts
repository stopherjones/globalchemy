import { CITIES } from '../data/cities';
import { ITEMS } from '../data/items';
import { FACTORY_RECIPES, RECIPES } from '../data/recipes';
import { CityDef, GameCatalog, ItemDef, ObjectiveRequirement, RecipeDef } from '../types/game';

export const CATALOG_STORAGE_KEY = 'albion_craft_catalog_v1';

export function uid(prefix = 'c'): string {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function inferCountry(region: string): string {
  if (region === 'Scotland') return 'Scotland';
  if (region === 'South Wales') return 'Wales';
  return 'England';
}

export function getDefaultCatalog(): GameCatalog {
  const items: Record<string, ItemDef> = {};
  for (const [id, item] of Object.entries(ITEMS)) {
    const tags = new Set<string>(item.tags ?? []);
    if (item.group) tags.add(item.group);
    items[id] = {
      ...item,
      tags: Array.from(tags),
      status: item.status ?? 'complete',
    };
  }

  const cities: CityDef[] = CITIES.map((c) => ({
    ...c,
    country: c.country ?? inferCountry(c.region),
    objective: {
      ...c.objective,
      requirements: c.objective.requirements.map((r) => ({ ...r })),
    },
  }));

  const recipes: RecipeDef[] = RECIPES.map((r) => ({ ...r }));
  const factoryRecipes = FACTORY_RECIPES.map((fr) => ({
    ...fr,
    inputs: fr.inputs.map((i) => ({ ...i })),
  }));

  return {
    version: 1,
    items,
    recipes,
    factoryRecipes,
    cities,
  };
}

export function loadCatalog(): GameCatalog {
  try {
    const raw = localStorage.getItem(CATALOG_STORAGE_KEY);
    if (!raw) return getDefaultCatalog();
    const parsed = JSON.parse(raw) as Partial<GameCatalog>;
    if (
      !parsed ||
      typeof parsed.items !== 'object' ||
      !Array.isArray(parsed.recipes) ||
      !Array.isArray(parsed.cities)
    ) {
      return getDefaultCatalog();
    }
    return {
      version: parsed.version ?? 1,
      items: parsed.items,
      recipes: parsed.recipes,
      factoryRecipes: Array.isArray(parsed.factoryRecipes)
        ? parsed.factoryRecipes
        : getDefaultCatalog().factoryRecipes,
      cities: parsed.cities,
    };
  } catch {
    return getDefaultCatalog();
  }
}

export function saveCatalog(catalog: GameCatalog): void {
  try {
    localStorage.setItem(CATALOG_STORAGE_KEY, JSON.stringify(catalog));
  } catch {
    // Ignore storage quota errors
  }
}

export function findRecipeInCatalog(
  recipes: RecipeDef[],
  itemA: string,
  itemB: string
): RecipeDef | undefined {
  return recipes.find(
    (r) => (r.a === itemA && r.b === itemB) || (r.a === itemB && r.b === itemA)
  );
}

// Supports importing either full Albion Craft catalog JSON OR standalone Alchemy Atlas v2 JSON
export function importCatalogPayload(
  raw: unknown,
  fallbackCatalog: GameCatalog
): { catalog: GameCatalog; summary: string } {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid JSON structure.');
  }

  const data = raw as Record<string, unknown>;

  // Case 1: Native Albion Craft GameCatalog
  if (
    data.items &&
    !Array.isArray(data.items) &&
    typeof data.items === 'object' &&
    Array.isArray(data.cities) &&
    Array.isArray(data.recipes)
  ) {
    const typed = raw as GameCatalog;
    return {
      catalog: {
        version: typed.version ?? 1,
        items: typed.items,
        recipes: typed.recipes,
        factoryRecipes: Array.isArray(typed.factoryRecipes)
          ? typed.factoryRecipes
          : fallbackCatalog.factoryRecipes,
        cities: typed.cities,
      },
      summary: `Imported ${Object.keys(typed.items).length} items, ${typed.cities.length} locations, and ${typed.recipes.length} recipes.`,
    };
  }

  // Case 2: Alchemy Atlas v2 JSON ({ version: 2, items: [], locations: [], recipes: [], objectives: [] })
  if (
    Array.isArray(data.items) &&
    Array.isArray(data.locations) &&
    Array.isArray(data.recipes) &&
    Array.isArray(data.objectives)
  ) {
    const atlasItems = data.items as Array<{
      id: string;
      name: string;
      category?: string;
      status?: string;
      locationId?: string;
      tags?: string[];
      description?: string;
      baseValue?: number;
      unlimited?: boolean;
    }>;

    const atlasLocations = data.locations as Array<{
      id: string;
      name: string;
      country?: string;
      region?: string;
      itemIds?: string[];
      description?: string;
      coords?: [number, number];
    }>;

    const atlasRecipes = data.recipes as Array<{
      id: string;
      ingredientIds?: string[];
      resultIds?: string[];
      resultId?: string;
      notes?: string;
    }>;

    const atlasObjectives = data.objectives as Array<{
      id: string;
      name: string;
      locationId?: string;
      requirements?: Array<{ kind: 'item' | 'tag'; itemId?: string; tag?: string; quantity?: number }>;
      requiredItemIds?: string[];
      description?: string;
      rewardMoney?: number;
    }>;

    const nextItems: Record<string, ItemDef> = {};
    for (const it of atlasItems) {
      if (!it.id || !it.name) continue;
      const existing = fallbackCatalog.items[it.id];
      const cat = (it.category || existing?.category || 'material').toLowerCase();
      nextItems[it.id] = {
        id: it.id,
        name: it.name,
        category: existing?.category ?? cat,
        group: existing?.group,
        tags: Array.isArray(it.tags) ? it.tags : existing?.tags ?? [],
        status: it.status === 'complete' ? 'complete' : 'needs_review',
        locationId: it.locationId || existing?.locationId || '',
        baseValue: typeof it.baseValue === 'number' ? it.baseValue : existing?.baseValue ?? 12,
        unlimited: Boolean(it.unlimited ?? existing?.unlimited ?? (cat === 'base' || cat === 'element')),
        description: it.description || existing?.description || '',
      };
    }

    // Ensure universal base elements remain if empty
    if (Object.keys(nextItems).length === 0) {
      throw new Error('The imported Alchemy Atlas file contains no items.');
    }

    const nextCities: CityDef[] = atlasLocations.map((loc, idx) => {
      const existingById = fallbackCatalog.cities.find((c) => c.id === loc.id);
      const existingByName = fallbackCatalog.cities.find(
        (c) => c.name.toLowerCase() === (loc.name || '').toLowerCase()
      );
      const baseCity = existingById ?? existingByName;
      const locItems = Array.from(
        new Set([
          ...(loc.itemIds ?? []),
          ...atlasItems.filter((i) => i.locationId === loc.id).map((i) => i.id),
        ])
      ).filter((id) => Boolean(nextItems[id]));

      const objForLoc = atlasObjectives.find((o) => o.locationId === loc.id);
      const mappedReqs: ObjectiveRequirement[] = objForLoc
        ? (
            objForLoc.requirements ??
            (objForLoc.requiredItemIds ?? []).map((itemId) => ({
              kind: 'item' as const,
              itemId,
              quantity: 1,
            }))
          ).map((r) => {
            const qty = Math.max(1, r.quantity ?? 1);
            if (r.kind === 'tag') {
              return {
                type: 'tag',
                tag: r.tag || '',
                count: qty,
                label: `Any ${qty}× ${r.tag}-tagged item(s)`,
              };
            }
            return {
              type: 'item',
              itemId: r.itemId,
              count: qty,
              label: `${qty}× ${nextItems[r.itemId || '']?.name ?? 'Item'}`,
            };
          })
        : baseCity?.objective.requirements ?? [];

      // Distribute fallback UK coordinates neatly if new city has no coords
      const angle = (idx * 1.1) % (Math.PI * 2);
      const fallbackCoords: [number, number] = [
        Number((-1.8 + Math.cos(angle) * 1.1).toFixed(4)),
        Number((52.8 + Math.sin(angle) * 1.3).toFixed(4)),
      ];

      return {
        id: loc.id,
        name: loc.name,
        country: loc.country || baseCity?.country || 'United Kingdom',
        region: loc.region || baseCity?.region || loc.country || 'Britain',
        coords: loc.coords ?? baseCity?.coords ?? fallbackCoords,
        role: baseCity?.role ?? (loc.region ? `${loc.region} Hub` : 'Trading Town'),
        tagline: loc.description || baseCity?.tagline || `Explore ${loc.name} and trade local wares.`,
        connections: baseCity?.connections ?? [],
        surplus: locItems.length > 0 ? locItems : baseCity?.surplus ?? [],
        standardStock: baseCity?.standardStock ?? [],
        demand: baseCity?.demand ?? [],
        regionalDiscovery: locItems.length > 0 ? locItems : baseCity?.regionalDiscovery ?? [],
        factoryTitle: baseCity?.factoryTitle ?? `${loc.name} Workshop`,
        factoryDescription:
          baseCity?.factoryDescription ?? `Industrial crafting workshop in ${loc.name}.`,
        objective: {
          id: objForLoc?.id ?? baseCity?.objective.id ?? uid('obj_'),
          title: objForLoc?.name ?? baseCity?.objective.title ?? `${loc.name} Commission`,
          description:
            objForLoc?.description ??
            baseCity?.objective.description ??
            `Deliver requested goods to ${loc.name}.`,
          requirements: mappedReqs,
          rewardMoney: objForLoc?.rewardMoney ?? baseCity?.objective.rewardMoney ?? 180,
          rewardTitle: baseCity?.objective.rewardTitle ?? `${loc.name} Charter`,
          rewardDescription:
            baseCity?.objective.rewardDescription ?? 'Cash reward and regional trade prestige.',
        },
      };
    });

    const nextRecipes: RecipeDef[] = [];
    for (const r of atlasRecipes) {
      const ings = r.ingredientIds ?? [];
      const outs = r.resultIds ?? (r.resultId ? [r.resultId] : []);
      if (ings.length >= 2 && outs.length >= 1 && nextItems[ings[0]] && nextItems[ings[1]] && nextItems[outs[0]]) {
        const aName = nextItems[ings[0]].name;
        const bName = nextItems[ings[1]].name;
        const resName = nextItems[outs[0]].name;
        nextRecipes.push({
          id: r.id || uid('r_'),
          a: ings[0],
          b: ings[1],
          result: outs[0],
          hint: `${aName} + ${bName} = ${resName}`,
          notes: r.notes || '',
        });
      }
    }

    return {
      catalog: {
        version: 1,
        items: nextItems,
        recipes: nextRecipes,
        factoryRecipes: fallbackCatalog.factoryRecipes,
        cities: nextCities.length > 0 ? nextCities : fallbackCatalog.cities,
      },
      summary: `Imported Alchemy Atlas catalogue: ${Object.keys(nextItems).length} items, ${nextCities.length} locations, and ${nextRecipes.length} recipes.`,
    };
  }

  throw new Error('This file does not match an Albion Craft or Alchemy Atlas JSON export.');
}
