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
  | 'curiosity';

export type ItemGroup = 'sandwich' | 'cutlery' | 'clothing' | 'cake' | 'tea_or_coffee';

export interface ItemDef {
  id: string;
  name: string;
  category: ItemCategory;
  group?: ItemGroup;
  baseValue: number;
  unlimited?: boolean;
  isBadValue?: boolean;
  description: string;
  originNote?: string;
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
  type: 'item' | 'distinct_group';
  itemId?: string;
  group?: ItemGroup;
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
    type: 'global_travel_discount' | 'north_travel_discount' | 'port_travel_discount' | 'craft_sell_bonus' | 'cutlery_sell_bonus' | 'textile_sell_bonus' | 'port_buy_discount' | 'coal_ore_discount';
    value: number;
  };
  unlockHints?: string[];
}

export interface CityDef {
  id: string;
  name: string;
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
}

export type ActiveTab = 'workbench' | 'market' | 'objectives' | 'recipes';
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
