import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Volume2, VolumeX, Compass, Trophy, RotateCcw, Sparkles, X } from 'lucide-react';
import { CITIES, CITIES_BY_ID } from './data/cities';
import { ITEMS, TOTAL_DISCOVERABLE_COUNT, UNIVERSAL_ELEMENT_IDS } from './data/items';
import { findRecipe } from './data/recipes';
import { ActiveTab, CraftFeedback, FactoryRecipeDef, GameState } from './types/game';
import { consumeObjectiveItems, evaluateObjective, getBuyPrice, getSellPrice, getTravelCost } from './utils/economy';
import { soundFx } from './utils/sound';
import { UkMap } from './components/UkMap';
import { CraftingWorkbench } from './components/CraftingWorkbench';
import { MarketPanel } from './components/MarketPanel';
import { ObjectivesPanel } from './components/ObjectivesPanel';
import { RecipeBookPanel } from './components/RecipeBookPanel';
import { TitleMenu } from './components/TitleMenu';

const STORAGE_KEY = 'albion_craft_save_v1';

function createInitialState(): GameState {
  const startCity = CITIES_BY_ID['london'];
  const startDiscovered = Array.from(
    new Set([...UNIVERSAL_ELEMENT_IDS, ...startCity.regionalDiscovery])
  );

  return {
    phase: 'PLAYING',
    money: 180,
    currentCityId: 'london',
    visitedCities: ['london'],
    discoveredItems: startDiscovered,
    discoveredRecipes: [],
    unlockedHints: [],
    inventory: {},
    factoriesPlaced: {},
    completedObjectives: [],
    activePerks: [],
    soundEnabled: true,
    stats: {
      totalCrafts: 0,
      totalTrades: 0,
      totalTravelSpent: 0,
      totalEarned: 0,
    },
  };
}

function loadSavedState(): GameState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (!parsed || !parsed.currentCityId || !CITIES_BY_ID[parsed.currentCityId]) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export default function App() {
  const [savedExists, setSavedExists] = useState<boolean>(() => Boolean(loadSavedState()));
  const [gameState, setGameState] = useState<GameState>(() => {
    const saved = loadSavedState();
    if (saved) {
      return { ...saved, phase: 'TITLE_MENU' };
    }
    return { ...createInitialState(), phase: 'TITLE_MENU' };
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('workbench');
  const [selectedCityId, setSelectedCityId] = useState<string>(gameState.currentCityId);
  const [slotA, setSlotA] = useState<string | null>(null);
  const [slotB, setSlotB] = useState<string | null>(null);
  const [lastCraftPair, setLastCraftPair] = useState<[string, string] | null>(null);
  const [feedback, setFeedback] = useState<CraftFeedback | null>(null);
  const [bannerNotice, setBannerNotice] = useState<{ title: string; body: string } | null>(null);

  // Persist PLAYING or VICTORY state automatically
  useEffect(() => {
    if (gameState.phase !== 'TITLE_MENU') {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(gameState));
        setSavedExists(true);
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [gameState]);

  const currentCity = CITIES_BY_ID[gameState.currentCityId];

  const handleStartNewGame = () => {
    const fresh = createInitialState();
    setGameState(fresh);
    setSelectedCityId('london');
    setSlotA(null);
    setSlotB(null);
    setLastCraftPair(null);
    setFeedback(null);
    setActiveTab('workbench');
    setBannerNotice({
      title: 'Journey Begins in London',
      body: 'Combine base elements on the Workbench, or travel to Ports and Farmlands to gather regional goods.',
    });
    soundFx.click(true);
  };

  const handleContinueGame = () => {
    const saved = loadSavedState();
    if (saved) {
      setGameState({ ...saved, phase: 'PLAYING' });
      setSelectedCityId(saved.currentCityId);
    } else {
      handleStartNewGame();
    }
    soundFx.click(gameState.soundEnabled);
  };

  const executeCraft = useCallback(
    (itemAId: string, itemBId: string) => {
      const defA = ITEMS[itemAId];
      const defB = ITEMS[itemBId];
      if (!defA || !defB) return;

      // Verify inventory counts
      const haveA = defA.unlimited ? 999 : gameState.inventory[itemAId] ?? 0;
      const haveB = defB.unlimited ? 999 : gameState.inventory[itemBId] ?? 0;
      const needSame = itemAId === itemBId;

      if ((needSame && !defA.unlimited && haveA < 2) || (!needSame && (haveA < 1 || haveB < 1))) {
        soundFx.fail(gameState.soundEnabled);
        setFeedback({
          status: 'insufficient',
          title: 'Insufficient Ingredients',
          detail: `You need ${needSame ? `2× ${defA.name}` : `${defA.name} and ${defB.name}`} in your satchel.`,
          timestamp: Date.now(),
        });
        setSlotA(null);
        setSlotB(null);
        return;
      }

      const recipe = findRecipe(itemAId, itemBId);
      if (!recipe) {
        soundFx.fail(gameState.soundEnabled);
        setFeedback({
          status: 'no_match',
          title: `${defA.name} + ${defB.name}`,
          detail: 'No reaction — ingredients were kept safely in your satchel.',
          timestamp: Date.now(),
        });
        setSlotA(null);
        setSlotB(null);
        return;
      }

      const resultItem = ITEMS[recipe.result];
      const yieldCount = recipe.resultCount ?? 1;

      const aIsRecipeA = recipe.a === itemAId;
      const keepFirst = aIsRecipeA ? Boolean(recipe.keepA) : Boolean(recipe.keepB);
      const keepSecond = aIsRecipeA ? Boolean(recipe.keepB) : Boolean(recipe.keepA);

      const isNewItem = !gameState.discoveredItems.includes(recipe.result);
      const isNewRecipe = !gameState.discoveredRecipes.includes(recipe.id);

      setGameState((prev) => {
        const nextInv = { ...prev.inventory };
        if (!defA.unlimited && !keepFirst) {
          nextInv[itemAId] = Math.max(0, (nextInv[itemAId] ?? 0) - 1);
        }
        if (!defB.unlimited && !keepSecond) {
          nextInv[itemBId] = Math.max(0, (nextInv[itemBId] ?? 0) - 1);
        }
        if (!resultItem.unlimited) {
          nextInv[recipe.result] = (nextInv[recipe.result] ?? 0) + yieldCount;
        }
        for (const k of Object.keys(nextInv)) {
          if (nextInv[k] <= 0) delete nextInv[k];
        }

        return {
          ...prev,
          inventory: nextInv,
          discoveredItems: isNewItem
            ? [...prev.discoveredItems, recipe.result]
            : prev.discoveredItems,
          discoveredRecipes: isNewRecipe
            ? [...prev.discoveredRecipes, recipe.id]
            : prev.discoveredRecipes,
          stats: {
            ...prev.stats,
            totalCrafts: prev.stats.totalCrafts + 1,
          },
        };
      });

      setLastCraftPair([itemAId, itemBId]);
      setSlotA(null);
      setSlotB(null);

      if (resultItem.isBadValue) {
        soundFx.fail(gameState.soundEnabled);
        setFeedback({
          status: 'bad_value',
          title: `Crafted ${resultItem.name} (£${resultItem.baseValue})`,
          detail: `${resultItem.description} Worth less than the components used.`,
          resultItemId: recipe.result,
          resultCount: yieldCount,
          timestamp: Date.now(),
        });
      } else if (isNewItem) {
        soundFx.discovery(gameState.soundEnabled);
        setFeedback({
          status: 'new_discovery',
          title: `${resultItem.name}${yieldCount > 1 ? ` ×${yieldCount}` : ''}`,
          detail: `${recipe.hint} · Value £${resultItem.baseValue}`,
          resultItemId: recipe.result,
          resultCount: yieldCount,
          timestamp: Date.now(),
        });
      } else {
        soundFx.craftSuccess(gameState.soundEnabled);
        setFeedback({
          status: 'success',
          title: `Crafted ${resultItem.name}${yieldCount > 1 ? ` ×${yieldCount}` : ''}`,
          detail: `${recipe.hint}${keepFirst || keepSecond ? ' · Tool kept' : ''}`,
          resultItemId: recipe.result,
          resultCount: yieldCount,
          timestamp: Date.now(),
        });
      }
    },
    [gameState.inventory, gameState.discoveredItems, gameState.discoveredRecipes, gameState.soundEnabled]
  );

  const handlePickItem = (itemId: string) => {
    soundFx.click(gameState.soundEnabled);
    if (!slotA) {
      setSlotA(itemId);
      return;
    }
    if (!slotB) {
      // Check if clicking same non-unlimited item when qty is 1
      const def = ITEMS[itemId];
      if (slotA === itemId && !def.unlimited && (gameState.inventory[itemId] ?? 0) < 2) {
        setFeedback({
          status: 'insufficient',
          title: `Only 1× ${def.name} in satchel`,
          detail: 'You need 2 to combine it with itself, or pick a different second element.',
          timestamp: Date.now(),
        });
        return;
      }
      executeCraft(slotA, itemId);
    }
  };

  const handleSetSlotA = (itemId: string | null) => {
    setSlotA(itemId);
    if (itemId && slotB) {
      executeCraft(itemId, slotB);
    }
  };

  const handleSetSlotB = (itemId: string | null) => {
    setSlotB(itemId);
    if (itemId && slotA) {
      executeCraft(slotA, itemId);
    }
  };

  const handleTravel = (targetCityId: string) => {
    if (targetCityId === gameState.currentCityId) return;
    const targetCity = CITIES_BY_ID[targetCityId];
    if (!targetCity) return;

    const { cost } = getTravelCost(gameState.currentCityId, targetCityId, gameState.activePerks);
    if (gameState.money < cost) return;

    const firstVisit = !gameState.visitedCities.includes(targetCityId);
    const newlyDiscovered = targetCity.regionalDiscovery.filter(
      (id) => !gameState.discoveredItems.includes(id)
    );

    soundFx.travel(gameState.soundEnabled);

    setGameState((prev) => {
      const nextDiscovered = Array.from(
        new Set([...prev.discoveredItems, ...targetCity.regionalDiscovery])
      );
      return {
        ...prev,
        money: prev.money - cost,
        currentCityId: targetCityId,
        visitedCities: firstVisit ? [...prev.visitedCities, targetCityId] : prev.visitedCities,
        discoveredItems: nextDiscovered,
        stats: {
          ...prev.stats,
          totalTravelSpent: prev.stats.totalTravelSpent + cost,
        },
      };
    });

    setSelectedCityId(targetCityId);
    setSlotA(null);
    setSlotB(null);
    setFeedback(null);

    if (firstVisit) {
      const names = targetCity.regionalDiscovery.map((id) => ITEMS[id]?.name).join(', ');
      setBannerNotice({
        title: `Arrived in ${targetCity.name} (${targetCity.region})`,
        body:
          newlyDiscovered.length > 0
            ? `Regional discoveries logged: ${names}. Check the Market to trade local goods.`
            : `${targetCity.tagline}`,
      });
    } else {
      setBannerNotice(null);
    }
  };

  const handlePlaceFactory = () => {
    const city = CITIES_BY_ID[gameState.currentCityId];
    if (gameState.factoriesPlaced[city.id] || (gameState.inventory['factory'] ?? 0) < 1) {
      return;
    }

    soundFx.objectiveComplete(gameState.soundEnabled);
    setGameState((prev) => {
      const nextInv = { ...prev.inventory };
      nextInv['factory'] = Math.max(0, (nextInv['factory'] ?? 0) - 1);
      if (nextInv['factory'] <= 0) delete nextInv['factory'];
      return {
        ...prev,
        inventory: nextInv,
        factoriesPlaced: {
          ...prev.factoriesPlaced,
          [city.id]: true,
        },
      };
    });

    setBannerNotice({
      title: `${city.factoryTitle} Built`,
      body: city.factoryDescription,
    });
  };

  const handleRunFactoryRecipe = (fr: FactoryRecipeDef) => {
    const canRun = fr.inputs.every((inp) => (gameState.inventory[inp.itemId] ?? 0) >= inp.count);
    if (!canRun) return;

    const resultItem = ITEMS[fr.result];
    const isNewItem = !gameState.discoveredItems.includes(fr.result);

    if (isNewItem) {
      soundFx.discovery(gameState.soundEnabled);
    } else {
      soundFx.craftSuccess(gameState.soundEnabled);
    }

    setGameState((prev) => {
      const nextInv = { ...prev.inventory };
      for (const inp of fr.inputs) {
        nextInv[inp.itemId] = Math.max(0, (nextInv[inp.itemId] ?? 0) - inp.count);
        if (nextInv[inp.itemId] <= 0) delete nextInv[inp.itemId];
      }
      nextInv[fr.result] = (nextInv[fr.result] ?? 0) + fr.resultCount;

      return {
        ...prev,
        inventory: nextInv,
        discoveredItems: isNewItem
          ? [...prev.discoveredItems, fr.result]
          : prev.discoveredItems,
        stats: {
          ...prev.stats,
          totalCrafts: prev.stats.totalCrafts + 1,
        },
      };
    });

    setFeedback({
      status: isNewItem ? 'new_discovery' : 'success',
      title: `Factory produced ${resultItem.name} ×${fr.resultCount}`,
      detail: fr.note,
      resultItemId: fr.result,
      resultCount: fr.resultCount,
      timestamp: Date.now(),
    });
  };

  const handleBuy = (itemId: string, qty: number) => {
    const unitPrice = getBuyPrice(itemId, currentCity, gameState.activePerks);
    if (unitPrice === null) return;
    const total = unitPrice * qty;
    if (gameState.money < total) return;

    const isNew = !gameState.discoveredItems.includes(itemId);
    soundFx.coin(gameState.soundEnabled);

    setGameState((prev) => ({
      ...prev,
      money: prev.money - total,
      inventory: {
        ...prev.inventory,
        [itemId]: (prev.inventory[itemId] ?? 0) + qty,
      },
      discoveredItems: isNew ? [...prev.discoveredItems, itemId] : prev.discoveredItems,
      stats: {
        ...prev.stats,
        totalTrades: prev.stats.totalTrades + 1,
      },
    }));
  };

  const handleSell = (itemId: string, qty: number) => {
    const owned = gameState.inventory[itemId] ?? 0;
    const actualQty = Math.min(owned, qty);
    if (actualQty <= 0) return;

    const unitPrice = getSellPrice(itemId, currentCity, gameState.activePerks);
    const total = unitPrice * actualQty;

    soundFx.coin(gameState.soundEnabled);

    setGameState((prev) => {
      const nextInv = { ...prev.inventory };
      nextInv[itemId] = Math.max(0, (nextInv[itemId] ?? 0) - actualQty);
      if (nextInv[itemId] <= 0) delete nextInv[itemId];
      return {
        ...prev,
        money: prev.money + total,
        inventory: nextInv,
        stats: {
          ...prev.stats,
          totalTrades: prev.stats.totalTrades + 1,
          totalEarned: prev.stats.totalEarned + total,
        },
      };
    });
  };

  const handleOddJob = () => {
    soundFx.coin(gameState.soundEnabled);
    setGameState((prev) => ({
      ...prev,
      money: prev.money + 15,
      stats: {
        ...prev.stats,
        totalEarned: prev.stats.totalEarned + 15,
      },
    }));
  };

  const handleCompleteObjective = (cityId: string) => {
    const city = CITIES_BY_ID[cityId];
    if (!city || cityId !== gameState.currentCityId) return;
    if (gameState.completedObjectives.includes(city.objective.id)) return;

    const ev = evaluateObjective(city.objective, gameState.inventory);
    if (!ev.allSatisfied) return;

    soundFx.objectiveComplete(gameState.soundEnabled);

    const nextCompleted = [...gameState.completedObjectives, city.objective.id];
    const allDone = nextCompleted.length >= CITIES.length;

    setGameState((prev) => {
      const nextInv = consumeObjectiveItems(city.objective, prev.inventory);
      const nextPerks = city.objective.passEffect
        ? Array.from(new Set([...prev.activePerks, city.objective.passEffect.id]))
        : prev.activePerks;
      const nextHints = city.objective.unlockHints
        ? Array.from(new Set([...prev.unlockedHints, ...city.objective.unlockHints]))
        : prev.unlockedHints;

      return {
        ...prev,
        phase: allDone ? 'VICTORY' : prev.phase,
        money: prev.money + city.objective.rewardMoney,
        inventory: nextInv,
        completedObjectives: nextCompleted,
        activePerks: nextPerks,
        unlockedHints: nextHints,
        stats: {
          ...prev.stats,
          totalEarned: prev.stats.totalEarned + city.objective.rewardMoney,
        },
      };
    });

    setBannerNotice({
      title: `${city.objective.title} Complete (+£${city.objective.rewardMoney})`,
      body: `${city.objective.rewardTitle}: ${city.objective.rewardDescription}`,
    });
  };

  const handleLoadRecipeOnWorkbench = (a: string, b: string) => {
    setActiveTab('workbench');
    executeCraft(a, b);
  };

  const handleFocusCityFromObjectives = (cityId: string) => {
    setSelectedCityId(cityId);
  };

  const readyObjectiveHere = useMemo(() => {
    if (gameState.completedObjectives.includes(currentCity.objective.id)) return false;
    return evaluateObjective(currentCity.objective, gameState.inventory).allSatisfied;
  }, [currentCity, gameState.completedObjectives, gameState.inventory]);

  if (gameState.phase === 'TITLE_MENU') {
    return (
      <TitleMenu
        hasSavedGame={savedExists}
        onStartNew={handleStartNewGame}
        onContinue={handleContinueGame}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#1C1B18] flex flex-col">
      {/* Top Bar Contract: 3 zones (Brand wordmark — 4 concise single-line nav links — 1 primary action) */}
      <header className="bg-white border-b border-[#DDD8CE] px-4 sm:px-6 h-14 flex items-center justify-between gap-8 shrink-0">
        <button
          type="button"
          onClick={() => setGameState((prev) => ({ ...prev, phase: 'TITLE_MENU' }))}
          className="font-display text-lg font-bold tracking-tight text-[#1C1B18] whitespace-nowrap shrink-0 cursor-pointer hover:text-[#14532D] transition-colors"
        >
          Albion Craft
        </button>

        <nav className="flex items-center gap-4 sm:gap-6 overflow-x-auto">
          {(
            [
              { id: 'workbench', label: 'Workbench' },
              { id: 'market', label: 'Market' },
              {
                id: 'objectives',
                label: readyObjectiveHere ? 'Objectives (Ready)' : 'Objectives',
              },
              { id: 'recipes', label: 'Recipe Book' },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-4 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#14532D] text-[#14532D]'
                    : 'border-transparent text-[#57534E] hover:text-[#1C1B18]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={handleStartNewGame}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#14532D] text-white text-xs font-semibold hover:bg-[#0F3F22] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw size={13} />
            New Game
          </button>
        </div>
      </header>

      {/* Compact Game HUD Strip */}
      <div className="bg-[#FAF9F6] border-b border-[#E6E2D8] px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#3F3D37]">
          <span>
            Location: <strong className="text-[#1C1B18]">{currentCity.name}</strong>
          </span>
          <span aria-hidden="true" className="text-[#B8B2A6]">·</span>
          <span>
            Treasury:{' '}
            <strong className="font-mono-num text-[#14532D]">£{gameState.money}</strong>
          </span>
          <span aria-hidden="true" className="text-[#B8B2A6]">·</span>
          <span>
            Discoveries:{' '}
            <strong className="font-mono-num text-[#1C1B18]">
              {gameState.discoveredItems.length}/{TOTAL_DISCOVERABLE_COUNT}
            </strong>
          </span>
          <span aria-hidden="true" className="text-[#B8B2A6]">·</span>
          <span>
            Objectives:{' '}
            <strong className="font-mono-num text-[#1C1B18]">
              {gameState.completedObjectives.length}/{CITIES.length}
            </strong>
          </span>
          {gameState.activePerks.length > 0 && (
            <>
              <span aria-hidden="true" className="text-[#B8B2A6]">·</span>
              <span className="text-[#92400E] font-medium">
                {gameState.activePerks.length} Active Pass{gameState.activePerks.length > 1 ? 'es' : ''}
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() =>
            setGameState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
          }
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1B18] whitespace-nowrap cursor-pointer"
        >
          {gameState.soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
          <span>{gameState.soundEnabled ? 'Sound On' : 'Muted'}</span>
        </button>
      </div>

      {/* Dismissible Arrival / Milestone Notice */}
      {bannerNotice && (
        <div className="bg-[#FEF9EC] border-b border-[#E7CFA0] px-4 sm:px-6 py-2 flex items-center justify-between gap-3 text-xs text-[#78350F]">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles size={14} className="text-[#B45309] shrink-0" />
            <span className="font-semibold shrink-0">{bannerNotice.title}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{bannerNotice.body}</span>
          </div>
          <button
            type="button"
            onClick={() => setBannerNotice(null)}
            aria-label="Dismiss notice"
            className="text-[#92400E] hover:text-[#451A03] p-0.5 cursor-pointer shrink-0"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Main Split Workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Interactive UK Map */}
        <section className="lg:col-span-7 flex flex-col min-h-[480px] lg:min-h-[680px]">
          <UkMap
            gameState={gameState}
            selectedCityId={selectedCityId}
            onSelectCity={setSelectedCityId}
            onTravel={handleTravel}
          />
        </section>

        {/* Right: Active Game Panel */}
        <section className="lg:col-span-5 flex flex-col min-h-[480px]">
          {activeTab === 'workbench' && (
            <CraftingWorkbench
              gameState={gameState}
              slotA={slotA}
              slotB={slotB}
              lastCraftPair={lastCraftPair}
              feedback={feedback}
              onSetSlotA={handleSetSlotA}
              onSetSlotB={handleSetSlotB}
              onPickItem={handlePickItem}
              onClearSlots={() => {
                setSlotA(null);
                setSlotB(null);
              }}
              onRepeatLast={() => {
                if (lastCraftPair) {
                  executeCraft(lastCraftPair[0], lastCraftPair[1]);
                }
              }}
              onPlaceFactory={handlePlaceFactory}
              onRunFactoryRecipe={handleRunFactoryRecipe}
            />
          )}

          {activeTab === 'market' && (
            <MarketPanel
              gameState={gameState}
              onBuy={handleBuy}
              onSell={handleSell}
              onOddJob={handleOddJob}
            />
          )}

          {activeTab === 'objectives' && (
            <ObjectivesPanel
              gameState={gameState}
              onCompleteObjective={handleCompleteObjective}
              onFocusCity={handleFocusCityFromObjectives}
            />
          )}

          {activeTab === 'recipes' && (
            <RecipeBookPanel
              gameState={gameState}
              onLoadRecipeOnWorkbench={handleLoadRecipeOnWorkbench}
            />
          )}
        </section>
      </main>

      {/* Grand Tour Victory Modal */}
      {gameState.phase === 'VICTORY' && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#DDD8CE] rounded-2xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#B45309] mb-1">
              <Trophy size={15} />
              All 12 British Commissions Fulfilled
            </div>
            <h2 className="text-2xl font-bold text-[#1C1B18]">Grand Master of Albion Craft</h2>
            <p className="text-sm text-[#57534E] mt-2 leading-relaxed">
              You united Britain’s ports, farmlands, steelworks, and textile mills — completing
              every regional objective from London to Edinburgh.
            </p>

            <div className="mt-4 pt-4 border-t border-[#ECEAE3] grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-[#6B675E]">Final Treasury</div>
                <div className="text-base font-bold font-mono-num text-[#14532D]">
                  £{gameState.money}
                </div>
              </div>
              <div>
                <div className="text-[#6B675E]">Discoveries</div>
                <div className="text-base font-bold font-mono-num text-[#1C1B18]">
                  {gameState.discoveredItems.length}/{TOTAL_DISCOVERABLE_COUNT}
                </div>
              </div>
              <div>
                <div className="text-[#6B675E]">Items Crafted</div>
                <div className="text-base font-bold font-mono-num text-[#1C1B18]">
                  {gameState.stats.totalCrafts}
                </div>
              </div>
              <div>
                <div className="text-[#6B675E]">Total Earned</div>
                <div className="text-base font-bold font-mono-num text-[#1C1B18]">
                  £{gameState.stats.totalEarned}
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={handleStartNewGame}
                className="flex-1 px-4 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22] transition-colors cursor-pointer whitespace-nowrap"
              >
                Play Again
              </button>
              <button
                type="button"
                onClick={() => setGameState((prev) => ({ ...prev, phase: 'PLAYING' }))}
                className="px-4 py-2.5 rounded-lg border border-[#DDD8CE] text-sm font-medium text-[#1C1B18] hover:bg-[#FAF9F6] transition-colors cursor-pointer whitespace-nowrap"
              >
                Keep Exploring
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
