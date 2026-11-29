import React, { useMemo, useState } from 'react';
import { Factory, Plus, RotateCcw, Search, Sparkles, X, CheckCircle2, AlertCircle } from 'lucide-react';
import { CraftFeedback, FactoryRecipeDef, GameCatalog, GameState } from '../types/game';
import { getCityById } from '../utils/economy';
import { ItemIcon } from './ItemIcon';

interface CraftingWorkbenchProps {
  catalog: GameCatalog;
  gameState: GameState;
  slotA: string | null;
  slotB: string | null;
  lastCraftPair: [string, string] | null;
  feedback: CraftFeedback | null;
  onSetSlotA: (itemId: string | null) => void;
  onSetSlotB: (itemId: string | null) => void;
  onPickItem: (itemId: string) => void;
  onClearSlots: () => void;
  onRepeatLast: () => void;
  onPlaceFactory: () => void;
  onRunFactoryRecipe: (recipe: FactoryRecipeDef) => void;
}

type FilterMode = 'all' | 'elements' | 'raw' | 'crafted';

export const CraftingWorkbench: React.FC<CraftingWorkbenchProps> = ({
  catalog,
  gameState,
  slotA,
  slotB,
  lastCraftPair,
  feedback,
  onSetSlotA,
  onSetSlotB,
  onPickItem,
  onClearSlots,
  onRepeatLast,
  onPlaceFactory,
  onRunFactoryRecipe,
}) => {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [search, setSearch] = useState('');
  const [dragOverTarget, setDragOverTarget] = useState<'A' | 'B' | 'crucible' | null>(null);

  const currentCity = getCityById(catalog.cities, gameState.currentCityId) ?? catalog.cities[0];
  const hasFactoryHere = currentCity ? Boolean(gameState.factoriesPlaced[currentCity.id]) : false;
  const ownedFactories = gameState.inventory['factory'] ?? 0;

  const cityFactoryRecipes = useMemo(() => {
    if (!currentCity) return [];
    return catalog.factoryRecipes.filter(
      (fr) => Array.isArray(fr.cityIds) && fr.cityIds.includes(currentCity.id)
    );
  }, [catalog.factoryRecipes, currentCity]);

  const availableItems = useMemo(() => {
    const universalIds = Object.values(catalog.items)
      .filter((it) => it.unlimited)
      .map((it) => it.id);
    const ownedIds = Object.keys(gameState.inventory).filter(
      (id) => (gameState.inventory[id] ?? 0) > 0 && catalog.items[id]
    );
    const mergedIds = Array.from(new Set([...universalIds, ...ownedIds]));

    return mergedIds
      .map((id) => catalog.items[id])
      .filter((item) => {
        if (!item) return false;
        const cat = String(item.category).toLowerCase();
        if (search.trim()) {
          const q = search.toLowerCase();
          if (!item.name.toLowerCase().includes(q) && !cat.includes(q)) {
            return false;
          }
        }
        if (filter === 'elements') {
          return cat === 'element' || cat === 'base' || Boolean(item.unlimited);
        }
        if (filter === 'raw') {
          return ['crop', 'import', 'mineral', 'material', 'location-specific'].includes(cat);
        }
        if (filter === 'crafted') {
          return ['tool', 'food', 'beverage', 'textile', 'curiosity', 'crafted'].includes(cat);
        }
        return true;
      })
      .sort((a, b) => {
        if (a.unlimited && !b.unlimited) return -1;
        if (!a.unlimited && b.unlimited) return 1;
        return a.name.localeCompare(b.name);
      });
  }, [catalog.items, gameState.inventory, filter, search]);

  const handleDragStart = (e: React.DragEvent, itemId: string) => {
    e.dataTransfer.setData('text/plain', itemId);
    e.dataTransfer.effectAllowed = 'copy';
  };

  const handleDropOnSlot = (e: React.DragEvent, target: 'A' | 'B' | 'crucible') => {
    e.preventDefault();
    setDragOverTarget(null);
    const itemId = e.dataTransfer.getData('text/plain');
    if (!itemId || !catalog.items[itemId]) return;

    if (target === 'A') {
      onSetSlotA(itemId);
    } else if (target === 'B') {
      onSetSlotB(itemId);
    } else {
      onPickItem(itemId);
    }
  };

  const canRunFactoryRecipe = (fr: FactoryRecipeDef) =>
    fr.inputs.every((inp) => (gameState.inventory[inp.itemId] ?? 0) >= inp.count);

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* Mixing Crucible */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOverTarget('crucible');
        }}
        onDragLeave={() => setDragOverTarget(null)}
        onDrop={(e) => handleDropOnSlot(e, 'crucible')}
        className={`bg-white border rounded-xl p-4 transition-colors ${
          dragOverTarget === 'crucible' ? 'border-[#14532D] bg-[#F4F8F4]' : 'border-[#DDD8CE]'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-base font-bold text-[#1C1B18]">Alchemy Workbench</h2>
            <p className="text-xs text-[#6B675E]">
              Click or drag two items together to combine them.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {lastCraftPair && catalog.items[lastCraftPair[0]] && catalog.items[lastCraftPair[1]] && (
              <button
                type="button"
                onClick={onRepeatLast}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DDD8CE] bg-[#F7F6F2] hover:bg-[#ECEAE3] text-xs font-medium text-[#1C1B18] whitespace-nowrap cursor-pointer transition-colors"
                title={`Repeat ${catalog.items[lastCraftPair[0]]?.name} + ${catalog.items[lastCraftPair[1]]?.name}`}
              >
                <RotateCcw size={12} />
                Repeat
              </button>
            )}
            {(slotA || slotB) && (
              <button
                type="button"
                onClick={onClearSlots}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DDD8CE] hover:bg-[#F7F6F2] text-xs font-medium text-[#57534E] whitespace-nowrap cursor-pointer transition-colors"
              >
                <X size={12} />
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Two Slots */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setDragOverTarget('A');
            }}
            onDragLeave={() => setDragOverTarget(null)}
            onDrop={(e) => {
              e.stopPropagation();
              handleDropOnSlot(e, 'A');
            }}
            className={`min-h-[68px] rounded-lg border border-dashed flex items-center justify-center p-2.5 transition-colors ${
              dragOverTarget === 'A'
                ? 'border-[#14532D] bg-[#ECF3EC]'
                : slotA
                ? 'border-solid border-[#C6DBC8] bg-[#F7FAF7]'
                : 'border-[#CFC9BC] bg-[#FAF9F6]'
            }`}
          >
            {slotA && catalog.items[slotA] ? (
              <button
                type="button"
                onClick={() => onSetSlotA(null)}
                className="w-full flex items-center gap-2.5 text-left cursor-pointer group"
                title="Click to remove"
              >
                <ItemIcon itemId={slotA} item={catalog.items[slotA]} size={18} />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-[#1C1B18] truncate">
                    {catalog.items[slotA].name}
                  </div>
                  <div className="text-[11px] text-[#6B675E]">Click to clear</div>
                </div>
              </button>
            ) : (
              <span className="text-xs text-[#8C877D] text-center">First element</span>
            )}
          </div>

          <div className="w-7 h-7 rounded-full bg-[#F1EFE9] border border-[#DDD8CE] flex items-center justify-center text-[#57534E]">
            <Plus size={14} />
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setDragOverTarget('B');
            }}
            onDragLeave={() => setDragOverTarget(null)}
            onDrop={(e) => {
              e.stopPropagation();
              handleDropOnSlot(e, 'B');
            }}
            className={`min-h-[68px] rounded-lg border border-dashed flex items-center justify-center p-2.5 transition-colors ${
              dragOverTarget === 'B'
                ? 'border-[#14532D] bg-[#ECF3EC]'
                : slotB
                ? 'border-solid border-[#C6DBC8] bg-[#F7FAF7]'
                : 'border-[#CFC9BC] bg-[#FAF9F6]'
            }`}
          >
            {slotB && catalog.items[slotB] ? (
              <button
                type="button"
                onClick={() => onSetSlotB(null)}
                className="w-full flex items-center gap-2.5 text-left cursor-pointer"
                title="Click to remove"
              >
                <ItemIcon itemId={slotB} item={catalog.items[slotB]} size={18} />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-[#1C1B18] truncate">
                    {catalog.items[slotB].name}
                  </div>
                  <div className="text-[11px] text-[#6B675E]">Click to clear</div>
                </div>
              </button>
            ) : (
              <span className="text-xs text-[#8C877D] text-center">Second element</span>
            )}
          </div>
        </div>

        {/* Combination Result Banner */}
        {feedback && (
          <div
            className={`mt-3 rounded-lg border px-3 py-2.5 flex items-center gap-2.5 text-xs ${
              feedback.status === 'new_discovery'
                ? 'bg-[#FEF9EC] border-[#E7CFA0] text-[#78350F]'
                : feedback.status === 'success'
                ? 'bg-[#F0F6F1] border-[#C6DBC8] text-[#14532D]'
                : feedback.status === 'bad_value'
                ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                : 'bg-[#F5F4F0] border-[#DDD8CE] text-[#57534E]'
            }`}
          >
            {feedback.resultItemId ? (
              <ItemIcon
                itemId={feedback.resultItemId}
                item={catalog.items[feedback.resultItemId]}
                size={16}
              />
            ) : feedback.status === 'no_match' || feedback.status === 'insufficient' ? (
              <AlertCircle size={16} className="shrink-0" />
            ) : (
              <Sparkles size={16} className="shrink-0" />
            )}
            <div className="min-w-0 flex-1">
              <div className="font-semibold flex items-center gap-2">
                <span>{feedback.title}</span>
                {feedback.status === 'new_discovery' && (
                  <span className="text-[11px] font-bold text-[#B45309]">· New Discovery</span>
                )}
              </div>
              <div className="text-[11px] opacity-90 truncate">{feedback.detail}</div>
            </div>
          </div>
        )}
      </div>

      {/* Regional Factory Strip */}
      {currentCity && (
        <div className="bg-white border border-[#DDD8CE] rounded-xl p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-[#57534E]">
                <Factory size={14} className="text-[#14532D] shrink-0" />
                <span className="font-semibold text-[#1C1B18]">{currentCity.factoryTitle}</span>
                <span aria-hidden="true">·</span>
                <span>{hasFactoryHere ? 'Active' : 'Not Built'}</span>
              </div>
              <p className="text-xs text-[#6B675E] mt-1">{currentCity.factoryDescription}</p>
            </div>

            {!hasFactoryHere && (
              <button
                type="button"
                onClick={onPlaceFactory}
                disabled={ownedFactories < 1}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  ownedFactories >= 1
                    ? 'bg-[#14532D] text-white hover:bg-[#0F3F22]'
                    : 'bg-[#ECEAE3] text-[#78716C] cursor-not-allowed'
                }`}
                title={
                  ownedFactories >= 1
                    ? `Deploy your Factory in ${currentCity.name}`
                    : 'Craft a Factory first: Building + Craftsman Tools'
                }
              >
                {ownedFactories >= 1 ? `Place Factory (${ownedFactories})` : 'Need Factory'}
              </button>
            )}
          </div>

          {hasFactoryHere && cityFactoryRecipes.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3 pt-3 border-t border-[#ECEAE3]">
              {cityFactoryRecipes.map((fr) => {
                const ready = canRunFactoryRecipe(fr);
                return (
                  <button
                    key={fr.id}
                    type="button"
                    onClick={() => onRunFactoryRecipe(fr)}
                    disabled={!ready}
                    className={`flex items-center gap-2.5 p-2 rounded-lg border text-left transition-colors ${
                      ready
                        ? 'border-[#C6DBC8] bg-[#F7FAF7] hover:bg-[#ECF3EC] cursor-pointer'
                        : 'border-[#E6E2D8] bg-[#FAF9F6] opacity-65 cursor-not-allowed'
                    }`}
                  >
                    <ItemIcon itemId={fr.result} item={catalog.items[fr.result]} size={15} />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-[#1C1B18] truncate">{fr.label}</div>
                      <div className="text-[11px] text-[#6B675E] truncate">{fr.note}</div>
                    </div>
                    {ready && <CheckCircle2 size={14} className="text-[#14532D] shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Satchel & Elements Grid */}
      <div className="bg-white border border-[#DDD8CE] rounded-xl p-4 flex-1 flex flex-col min-h-[280px]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3">
          <div className="flex items-center gap-1 p-1 bg-[#F1EFE9] rounded-lg w-fit">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'elements', label: 'Elements' },
                { id: 'raw', label: 'Goods' },
                { id: 'crafted', label: 'Crafted' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                  filter === tab.id
                    ? 'bg-white text-[#1C1B18] shadow-sm'
                    : 'text-[#6B675E] hover:text-[#1C1B18]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#8C877D]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter satchel..."
              className="w-full sm:w-44 pl-7 pr-3 py-1.5 text-xs bg-[#FAF9F6] border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#14532D]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 overflow-y-auto pr-1 max-h-[340px]">
          {availableItems.map((item) => {
            const qty = item.unlimited ? null : gameState.inventory[item.id] ?? 0;
            const isSelected = slotA === item.id || slotB === item.id;
            return (
              <button
                key={item.id}
                type="button"
                draggable
                onDragStart={(e) => handleDragStart(e, item.id)}
                onClick={() => onPickItem(item.id)}
                title={item.description}
                className={`flex items-center gap-2 p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-[#14532D] bg-[#ECF3EC]'
                    : 'border-[#E6E2D8] bg-[#FAF9F6] hover:border-[#14532D]/60 hover:bg-white'
                }`}
              >
                <ItemIcon itemId={item.id} item={item} size={15} />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-[#1C1B18] truncate">
                    {item.name}
                  </div>
                  <div className="text-[11px] font-mono-num text-[#6B675E]">
                    {item.unlimited ? '∞ Universal' : `×${qty} · £${item.baseValue}`}
                  </div>
                </div>
              </button>
            );
          })}

          {availableItems.length === 0 && (
            <div className="col-span-full py-8 text-center text-xs text-[#6B675E]">
              No matching items in your satchel. Visit the Town Market to buy local goods!
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
