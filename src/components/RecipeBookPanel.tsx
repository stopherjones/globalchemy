import React, { useMemo, useState } from 'react';
import { BookOpen, Compass, ArrowRight, Lock } from 'lucide-react';
import { GameCatalog, GameState } from '../types/game';
import { ItemIcon } from './ItemIcon';

interface RecipeBookPanelProps {
  catalog: GameCatalog;
  gameState: GameState;
  onLoadRecipeOnWorkbench: (a: string, b: string) => void;
}

type BookView = 'recipes' | 'hints' | 'encyclopedia';

export const RecipeBookPanel: React.FC<RecipeBookPanelProps> = ({
  catalog,
  gameState,
  onLoadRecipeOnWorkbench,
}) => {
  const [view, setView] = useState<BookView>('recipes');

  const totalDiscoverable = Object.keys(catalog.items).length;

  const discoveredRecipes = useMemo(
    () =>
      catalog.recipes
        .filter((r) => gameState.discoveredRecipes.includes(r.id))
        .sort((a, b) =>
          (catalog.items[a.result]?.name ?? '').localeCompare(catalog.items[b.result]?.name ?? '')
        ),
    [catalog.recipes, catalog.items, gameState.discoveredRecipes]
  );

  const unlockedHintRecipes = useMemo(
    () =>
      catalog.recipes.filter(
        (r) =>
          gameState.unlockedHints.includes(r.id) &&
          !gameState.discoveredRecipes.includes(r.id)
      ),
    [catalog.recipes, gameState.unlockedHints, gameState.discoveredRecipes]
  );

  const allItemsSorted = useMemo(() => {
    return Object.values(catalog.items).sort((a, b) => {
      const aDisc = gameState.discoveredItems.includes(a.id) ? 0 : 1;
      const bDisc = gameState.discoveredItems.includes(b.id) ? 0 : 1;
      if (aDisc !== bDisc) return aDisc - bDisc;
      return a.name.localeCompare(b.name);
    });
  }, [catalog.items, gameState.discoveredItems]);

  const canCraftNow = (a: string, b: string) => {
    const itemA = catalog.items[a];
    const itemB = catalog.items[b];
    if (!itemA || !itemB) return false;
    if (a === b) {
      return itemA.unlimited || (gameState.inventory[a] ?? 0) >= 2;
    }
    const hasA = itemA.unlimited || (gameState.inventory[a] ?? 0) >= 1;
    const hasB = itemB.unlimited || (gameState.inventory[b] ?? 0) >= 1;
    return hasA && hasB;
  };

  return (
    <div className="flex flex-col gap-4 h-full">
      <div className="bg-white border border-[#DDD8CE] rounded-xl p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#1C1B18]">Recipe Book & Atlas Journal</h2>
            <p className="text-xs text-[#6B675E] mt-0.5">
              {gameState.discoveredItems.length} of {totalDiscoverable} discoveries ·{' '}
              {discoveredRecipes.length} of {catalog.recipes.length} combinations
            </p>
          </div>
          <BookOpen size={18} className="text-[#14532D] shrink-0" />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F1EFE9] rounded-lg w-fit mt-3">
          {(
            [
              { id: 'recipes', label: `Discovered (${discoveredRecipes.length})` },
              { id: 'hints', label: `Unlocked Hints (${unlockedHintRecipes.length})` },
              { id: 'encyclopedia', label: 'All Goods' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setView(tab.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                view === tab.id
                  ? 'bg-white text-[#1C1B18] shadow-sm'
                  : 'text-[#6B675E] hover:text-[#1C1B18]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-[#DDD8CE] rounded-xl p-4 flex-1 overflow-y-auto max-h-[540px]">
        {view === 'recipes' && (
          <div className="divide-y divide-[#EFECE4]">
            {discoveredRecipes.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#6B675E]">
                Combine elements on the Workbench to record your first crafting recipes!
                <div className="mt-2 text-[#57534E]">
                  Try starting with Fire + Water, or Earth + Fire.
                </div>
              </div>
            ) : (
              discoveredRecipes.map((recipe) => {
                const res = catalog.items[recipe.result];
                const craftable = canCraftNow(recipe.a, recipe.b);
                return (
                  <div
                    key={recipe.id}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ItemIcon itemId={recipe.result} item={res} size={16} />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#1C1B18] truncate">
                          {res?.name ?? recipe.result}
                          {recipe.resultCount && recipe.resultCount > 1
                            ? ` (×${recipe.resultCount})`
                            : ''}
                        </div>
                        <div className="text-[11px] text-[#6B675E] truncate">{recipe.hint}</div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onLoadRecipeOnWorkbench(recipe.a, recipe.b)}
                      disabled={!craftable}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        craftable
                          ? 'bg-[#ECF3EC] text-[#14532D] hover:bg-[#DCEADC] cursor-pointer'
                          : 'bg-[#F5F4F0] text-[#A8A29E] cursor-not-allowed'
                      }`}
                    >
                      Craft
                      <ArrowRight size={12} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}

        {view === 'hints' && (
          <div className="divide-y divide-[#EFECE4]">
            {unlockedHintRecipes.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#6B675E]">
                Complete city objectives (such as Norfolk, Bristol, or London) to unlock new
                almanac hints here.
              </div>
            ) : (
              unlockedHintRecipes.map((recipe) => {
                const res = catalog.items[recipe.result];
                return (
                  <div key={recipe.id} className="py-2.5 flex items-center gap-2.5">
                    <Compass size={15} className="text-[#B45309] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#1C1B18]">
                        Formula for {res?.name ?? recipe.result}
                      </div>
                      <div className="text-[11px] text-[#57534E]">{recipe.hint}</div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {view === 'encyclopedia' && (
          <div className="divide-y divide-[#EFECE4]">
            {allItemsSorted.map((item) => {
              const discovered = gameState.discoveredItems.includes(item.id);
              return (
                <div key={item.id} className="py-2.5 flex items-start gap-2.5">
                  {discovered ? (
                    <ItemIcon itemId={item.id} item={item} size={15} />
                  ) : (
                    <span className="inline-flex items-center justify-center rounded-md border border-[#E6E2D8] bg-[#FAF9F6] text-[#A8A29E] w-[29px] h-[29px] shrink-0">
                      <Lock size={13} />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span
                        className={`font-semibold ${
                          discovered ? 'text-[#1C1B18]' : 'text-[#8C877D]'
                        }`}
                      >
                        {discovered ? item.name : 'Undiscovered Item'}
                      </span>
                      {discovered && (
                        <span className="font-mono-num text-[#6B675E]">
                          £{item.baseValue}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#6B675E] mt-0.5">
                      {discovered
                        ? item.description
                        : item.originNote ?? 'Combine discovered elements or visit new UK towns.'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
