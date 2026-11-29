import { CityDef, CityObjective, GameCatalog, GameState, ItemDef, ObjectiveRequirement } from '../types/game';

const PORT_CITY_IDS = new Set(['southampton', 'bristol', 'liverpool', 'hull']);
const NORTH_CITY_IDS = new Set([
  'birmingham',
  'sheffield',
  'manchester',
  'lincoln',
  'hull',
  'liverpool',
  'edinburgh',
]);
const IMPORT_ITEM_IDS = new Set(['tea_leaves', 'coffee_beans', 'sugar', 'cotton', 'spices']);

function haversineKm(a: [number, number], b: [number, number]): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b[1] - a[1]);
  const dLng = toRad(b[0] - a[0]);
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function getCityById(cities: CityDef[], cityId: string): CityDef | undefined {
  return cities.find((c) => c.id === cityId);
}

export function getDistanceKm(cities: CityDef[], fromId: string, toId: string): number {
  const from = getCityById(cities, fromId);
  const to = getCityById(cities, toId);
  if (!from || !to || fromId === toId) return 0;
  return Math.round(haversineKm(from.coords, to.coords));
}

export function getTravelCost(
  cities: CityDef[],
  fromId: string,
  toId: string,
  activePerks: string[]
): { cost: number; baseCost: number; distanceKm: number; isDirect: boolean; discountPct: number } {
  if (fromId === toId) {
    return { cost: 0, baseCost: 0, distanceKm: 0, isDirect: true, discountPct: 0 };
  }
  const from = getCityById(cities, fromId);
  const to = getCityById(cities, toId);
  if (!from || !to) {
    return { cost: 0, baseCost: 0, distanceKm: 0, isDirect: false, discountPct: 0 };
  }

  const distanceKm = getDistanceKm(cities, fromId, toId);
  const isDirect = from.connections.includes(toId);
  const baseCost = Math.max(8, Math.round(distanceKm * (isDirect ? 0.11 : 0.145)));

  let multiplier = 1;
  if (activePerks.includes('pass_royal_rail')) {
    multiplier *= 0.6;
  }
  if (NORTH_CITY_IDS.has(toId) && activePerks.includes('pass_north_coach')) {
    multiplier *= 0.75;
  }
  if (NORTH_CITY_IDS.has(toId) && activePerks.includes('pass_highland')) {
    multiplier *= 0.7;
  }
  if (PORT_CITY_IDS.has(toId) && activePerks.includes('pass_maritime')) {
    multiplier *= 0.7;
  }
  if (PORT_CITY_IDS.has(toId) && activePerks.includes('pass_humber')) {
    multiplier *= 0.75;
  }

  const cost = Math.max(4, Math.round(baseCost * multiplier));
  const discountPct = baseCost > 0 ? Math.round((1 - cost / baseCost) * 100) : 0;

  return { cost, baseCost, distanceKm, isDirect, discountPct };
}

export function getMarketStockIds(city: CityDef, items: Record<string, ItemDef>): string[] {
  const fromLocationField = Object.values(items)
    .filter((it) => it.locationId === city.id)
    .map((it) => it.id);
  return Array.from(new Set([...city.surplus, ...city.standardStock, ...fromLocationField])).filter(
    (id) => Boolean(items[id])
  );
}

export function getBuyPrice(
  itemId: string,
  city: CityDef,
  items: Record<string, ItemDef>,
  activePerks: string[]
): number | null {
  const item = items[itemId];
  if (!item || item.unlimited) return null;

  const isSurplus = city.surplus.includes(itemId) || item.locationId === city.id;
  const isStandard = city.standardStock.includes(itemId);
  if (!isSurplus && !isStandard) return null;

  let price = isSurplus
    ? Math.max(3, Math.round(item.baseValue * 0.65))
    : Math.max(4, item.baseValue);

  if ((itemId === 'coal' || itemId === 'iron_ore') && activePerks.includes('pass_colliery')) {
    price = Math.max(2, Math.round(price * 0.75));
  }
  if (IMPORT_ITEM_IDS.has(itemId) && activePerks.includes('pass_atlantic')) {
    price = Math.max(3, Math.round(price * 0.8));
  }

  return price;
}

export function getSellPrice(
  itemId: string,
  city: CityDef,
  items: Record<string, ItemDef>,
  activePerks: string[]
): number {
  const item = items[itemId];
  if (!item || item.unlimited || item.baseValue <= 0) return 0;
  if (item.isBadValue) return item.baseValue;

  let multiplier = 0.9;
  if (city.demand.includes(itemId)) {
    multiplier = 1.55;
  } else if (city.surplus.includes(itemId) || item.locationId === city.id) {
    multiplier = 0.45;
  }

  if (item.group === 'cutlery' && activePerks.includes('pass_hallmark')) {
    multiplier *= 1.35;
  }
  if (item.group === 'clothing' && activePerks.includes('pass_textile')) {
    multiplier *= 1.35;
  }
  const craftedCategories = new Set(['food', 'beverage', 'tool', 'textile', 'crafted']);
  if (
    craftedCategories.has(String(item.category).toLowerCase()) &&
    !city.surplus.includes(itemId) &&
    activePerks.includes('pass_craft_manual')
  ) {
    multiplier *= 1.15;
  }

  let sell = Math.max(1, Math.round(item.baseValue * multiplier));

  const localBuy = getBuyPrice(itemId, city, items, activePerks);
  if (localBuy !== null && sell >= localBuy) {
    sell = Math.max(1, localBuy - 1);
  }

  return sell;
}

export function getPriceBadge(
  itemId: string,
  city: CityDef,
  items?: Record<string, ItemDef>
): 'Surplus (Cheap)' | 'Scarce (High Demand)' | 'Standard' {
  if (city.surplus.includes(itemId) || items?.[itemId]?.locationId === city.id) {
    return 'Surplus (Cheap)';
  }
  if (city.demand.includes(itemId)) return 'Scarce (High Demand)';
  return 'Standard';
}

export interface RequirementProgress {
  requirement: ObjectiveRequirement;
  current: number;
  target: number;
  satisfied: boolean;
  matchedItemIds: string[];
}

function itemMatchesTag(item: ItemDef | undefined, tag: string): boolean {
  if (!item || !tag) return false;
  const q = tag.trim().toLowerCase();
  if (!q) return false;
  if (item.group?.toLowerCase() === q) return true;
  if (String(item.category).toLowerCase() === q) return true;
  return (item.tags ?? []).some((t) => t.toLowerCase() === q);
}

export function evaluateObjective(
  objective: CityObjective,
  inventory: Record<string, number>,
  items: Record<string, ItemDef>
): { allSatisfied: boolean; rows: RequirementProgress[] } {
  const rows: RequirementProgress[] = objective.requirements.map((req) => {
    if (req.type === 'item' && req.itemId) {
      let have = inventory[req.itemId] ?? 0;
      const matched = have > 0 ? [req.itemId] : [];
      if (req.itemId === 'cake' && have < req.count && (inventory['victoria_sponge'] ?? 0) > 0) {
        have += inventory['victoria_sponge'] ?? 0;
        matched.push('victoria_sponge');
      }
      return {
        requirement: req,
        current: Math.min(have, req.count),
        target: req.count,
        satisfied: have >= req.count,
        matchedItemIds: matched,
      };
    }

    if (req.type === 'distinct_group' && req.group) {
      const matchingIds = Object.keys(inventory).filter(
        (id) => (inventory[id] ?? 0) > 0 && items[id]?.group === req.group
      );
      return {
        requirement: req,
        current: Math.min(matchingIds.length, req.count),
        target: req.count,
        satisfied: matchingIds.length >= req.count,
        matchedItemIds: matchingIds,
      };
    }

    if (req.type === 'tag' && req.tag) {
      let total = 0;
      const matchingIds: string[] = [];
      for (const [id, qty] of Object.entries(inventory)) {
        if (qty > 0 && itemMatchesTag(items[id], req.tag)) {
          total += qty;
          matchingIds.push(id);
        }
      }
      return {
        requirement: req,
        current: Math.min(total, req.count),
        target: req.count,
        satisfied: total >= req.count,
        matchedItemIds: matchingIds,
      };
    }

    return {
      requirement: req,
      current: 0,
      target: req.count,
      satisfied: false,
      matchedItemIds: [],
    };
  });

  return {
    allSatisfied: rows.every((r) => r.satisfied),
    rows,
  };
}

export function consumeObjectiveItems(
  objective: CityObjective,
  inventory: Record<string, number>,
  items: Record<string, ItemDef>
): Record<string, number> {
  const next = { ...inventory };

  for (const req of objective.requirements) {
    if (req.type === 'item' && req.itemId) {
      let remaining = req.count;
      const primaryHave = next[req.itemId] ?? 0;
      const takePrimary = Math.min(primaryHave, remaining);
      if (takePrimary > 0) {
        next[req.itemId] = primaryHave - takePrimary;
        remaining -= takePrimary;
      }
      if (remaining > 0 && req.itemId === 'cake') {
        const altHave = next['victoria_sponge'] ?? 0;
        const takeAlt = Math.min(altHave, remaining);
        if (takeAlt > 0) {
          next['victoria_sponge'] = altHave - takeAlt;
        }
      }
    } else if (req.type === 'distinct_group' && req.group) {
      const matchingIds = Object.keys(next)
        .filter((id) => (next[id] ?? 0) > 0 && items[id]?.group === req.group)
        .sort((a, b) => (items[a]?.baseValue ?? 0) - (items[b]?.baseValue ?? 0));

      for (let i = 0; i < req.count && i < matchingIds.length; i++) {
        const id = matchingIds[i];
        next[id] = Math.max(0, (next[id] ?? 0) - 1);
      }
    } else if (req.type === 'tag' && req.tag) {
      let remaining = req.count;
      const matchingIds = Object.keys(next)
        .filter((id) => (next[id] ?? 0) > 0 && itemMatchesTag(items[id], req.tag!))
        .sort((a, b) => (items[a]?.baseValue ?? 0) - (items[b]?.baseValue ?? 0));

      for (const id of matchingIds) {
        if (remaining <= 0) break;
        const take = Math.min(next[id] ?? 0, remaining);
        next[id] = (next[id] ?? 0) - take;
        remaining -= take;
      }
    }
  }

  for (const key of Object.keys(next)) {
    if (next[key] <= 0) {
      delete next[key];
    }
  }

  return next;
}

export function getTotalCargoValue(state: GameState, catalog: GameCatalog): number {
  const city = getCityById(catalog.cities, state.currentCityId);
  if (!city) return 0;
  return Object.entries(state.inventory).reduce((sum, [id, qty]) => {
    if (qty <= 0 || catalog.items[id]?.unlimited) return sum;
    return sum + getSellPrice(id, city, catalog.items, state.activePerks) * qty;
  }, 0);
}
