export type ItemCategory =
  | 'element'
  | 'crop'
  | 'import'
  | 'mineral'
  | 'material'
  | 'tool'
  | 'food'
  | 'beverage'
  | 'textile'
  | 'curiosity'
  | (string & {});

export type ItemGroup = 'sandwich' | 'cutlery' | 'clothing' | 'cake' | 'tea_or_coffee';
export type ItemStatus = 'needs_review' | 'complete';

export interface ItemDef {
  id: string;
  name: string;
  category: ItemCategory;
  group?: ItemGroup;
  tags?: string[];
  status?: ItemStatus;
  locationId?: string;
  baseValue: number;
  unlimited?: boolean;
  isBadValue?: boolean;
  description: string;
  originNote?: string;
  createdAt?: number;
  updatedAt?: number;
}

export interface RecipeDef {
  id: string;
  a: string;
  b: string;
  result: string;
  resultCount?: number;
  keepA?: boolean;
  keepB?: boolean;
  requiredCity?: string;
  hint: string;
  notes?: string;
  createdAt?: number;
  updatedAt?: number;
}

export interface FactoryRecipeDef {
  id: string;
  cityIds: string[] | 'any_other';
  inputs: { itemId: string; count: number }[];
  result: string;
  resultCount: number;
  label: string;
  note: string;
}

export interface ObjectiveRequirement {
  type: 'item' | 'distinct_group' | 'tag';
  itemId?: string;
  group?: ItemGroup;
  tag?: string;
  count: number;
  label: string;
}

export interface CityObjective {
  id: string;
  title: string;
  description: string;
  requirements: ObjectiveRequirement[];
  rewardMoney: number;
  rewardTitle: string;
  rewardDescription: string;
  passEffect?: {
    id: string;
    name: string;
    type:
      | 'global_travel_discount'
      | 'north_travel_discount'
      | 'port_travel_discount'
      | 'craft_sell_bonus'
      | 'cutlery_sell_bonus'
      | 'textile_sell_bonus'
      | 'port_buy_discount'
      | 'coal_ore_discount';
    value: number;
  };
  unlockHints?: string[];
  createdAt?: number;
  updatedAt?: number;
}

export interface CityDef {
  id: string;
  name: string;
  country?: string;
  region: string;
  coords: [number, number]; // [lng, lat]
  role: string;
  tagline: string;
  connections: string[];
  surplus: string[];
  standardStock: string[];
  demand: string[];
  regionalDiscovery: string[];
  factoryTitle: string;
  factoryDescription: string;
  objective: CityObjective;
  createdAt?: number;
  updatedAt?: number;
}

export interface GameCatalog {
  version: number;
  items: Record<string, ItemDef>;
  recipes: RecipeDef[];
  factoryRecipes: FactoryRecipeDef[];
  cities: CityDef[];
}

export type ActiveTab = 'workbench' | 'market' | 'objectives' | 'recipes' | 'admin';
export type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'VICTORY';

export interface CraftFeedback {
  status: 'success' | 'new_discovery' | 'bad_value' | 'no_match' | 'insufficient';
  title: string;
  detail: string;
  resultItemId?: string;
  resultCount?: number;
  profitDelta?: number;
  timestamp: number;
}

export interface GameState {
  phase: GamePhase;
  money: number;
  currentCityId: string;
  visitedCities: string[];
  discoveredItems: string[];
  discoveredRecipes: string[];
  unlockedHints: string[];
  inventory: Record<string, number>;
  factoriesPlaced: Record<string, boolean>;
  completedObjectives: string[];
  activePerks: string[];
  soundEnabled: boolean;
  stats: {
    totalCrafts: number;
    totalTrades: number;
    totalTravelSpent: number;
    totalEarned: number;
  };
}
