import React, { useMemo } from 'react';
import { Coins, TrendingUp, TrendingDown, ShoppingBag, Briefcase } from 'lucide-react';
import { GameCatalog, GameState } from '../types/game';
import {
  getBuyPrice,
  getCityById,
  getMarketStockIds,
  getPriceBadge,
  getSellPrice,
  getTotalCargoValue,
} from '../utils/economy';
import { ItemIcon } from './ItemIcon';

interface MarketPanelProps {
  catalog: GameCatalog;
  gameState: GameState;
  onBuy: (itemId: string, qty: number) => void;
  onSell: (itemId: string, qty: number) => void;
  onOddJob: () => void;
}

export const MarketPanel: React.FC<MarketPanelProps> = ({
  catalog,
  gameState,
  onBuy,
  onSell,
  onOddJob,
}) => {
  const city = getCityById(catalog.cities, gameState.currentCityId) ?? catalog.cities[0];
  const stockIds = useMemo(
    () => (city ? getMarketStockIds(city, catalog.items) : []),
    [city, catalog.items]
  );

  const sellableItems = useMemo(() => {
    if (!city) return [];
    return Object.entries(gameState.inventory)
      .filter(([id, qty]) => qty > 0 && catalog.items[id] && !catalog.items[id].unlimited)
      .map(([id, qty]) => ({
        item: catalog.items[id],
        qty,
        sellPrice: getSellPrice(id, city, catalog.items, gameState.activePerks),
        badge: getPriceBadge(id, city, catalog.items),
      }))
      .sort((a, b) => b.sellPrice - a.sellPrice);
  }, [gameState.inventory, city, catalog.items, gameState.activePerks]);

  const cargoValue = useMemo(
    () => getTotalCargoValue(gameState, catalog),
    [gameState, catalog]
  );
  const needsEmergencyShift = gameState.money < 12 && cargoValue < 12;

  if (!city) {
    return (
      <div className="bg-white border border-[#DDD8CE] rounded-xl p-6 text-xs text-[#6B675E]">
        No locations configured. Add a location in the Admin tab.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 h-full">
      <div className="bg-white border border-[#DDD8CE] rounded-xl p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#1C1B18]">{city.name} Exchange</h2>
            <p className="text-xs text-[#6B675E] mt-0.5">
              Buy abundant local goods cheaply and sell crafted or scarce wares for profit.
            </p>
          </div>
          <div className="text-right shrink-0">
            <div className="text-xs text-[#6B675E]">Cargo Value Here</div>
            <div className="text-sm font-bold font-mono-num text-[#14532D]">£{cargoValue}</div>
          </div>
        </div>

        {needsEmergencyShift && (
          <div className="mt-3 pt-3 border-t border-[#ECEAE3] flex items-center justify-between gap-3">
            <span className="text-xs text-[#78350F]">
              Low on funds for rail fare? Take a quick porter shift at {city.name} Station.
            </span>
            <button
              type="button"
              onClick={onOddJob}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#B45309] text-white text-xs font-semibold whitespace-nowrap cursor-pointer hover:bg-[#92400E] transition-colors"
            >
              <Briefcase size={13} />
              Station Shift (+£15)
            </button>
          </div>
        )}
      </div>

      {/* Buy Section */}
      <div className="bg-white border border-[#DDD8CE] rounded-xl p-4">
        <div className="flex items-center gap-2 mb-3">
          <ShoppingBag size={15} className="text-[#14532D]" />
          <h3 className="text-sm font-bold text-[#1C1B18]">Local Goods for Sale</h3>
        </div>

        <div className="divide-y divide-[#EFECE4]">
          {stockIds.length === 0 && (
            <div className="py-6 text-center text-xs text-[#6B675E]">
              No goods stocked in {city.name}. Assign items to this location in Admin.
            </div>
          )}
          {stockIds.map((itemId) => {
            const item = catalog.items[itemId];
            const buyPrice = getBuyPrice(itemId, city, catalog.items, gameState.activePerks);
            if (!item || buyPrice === null) return null;
            const isSurplus = city.surplus.includes(itemId) || item.locationId === city.id;
            const owned = gameState.inventory[itemId] ?? 0;

            return (
              <div key={itemId} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <ItemIcon itemId={itemId} item={item} size={16} />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#1C1B18] truncate">
                      {item.name}
                    </div>
                    <div className="text-[11px] text-[#6B675E] flex items-center gap-1.5">
                      <span className={isSurplus ? 'text-[#14532D] font-medium' : ''}>
                        {isSurplus ? 'Local Surplus' : 'Standard Stock'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">In satchel: {owned}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onBuy(itemId, 1)}
                    disabled={gameState.money < buyPrice}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold font-mono-num whitespace-nowrap transition-colors ${
                      gameState.money >= buyPrice
                        ? 'bg-[#14532D] text-white hover:bg-[#0F3F22] cursor-pointer'
                        : 'bg-[#ECEAE3] text-[#8C877D] cursor-not-allowed'
                    }`}
                  >
                    Buy £{buyPrice}
                  </button>
                  <button
                    type="button"
                    onClick={() => onBuy(itemId, 5)}
                    disabled={gameState.money < buyPrice * 5}
                    className={`px-2 py-1.5 rounded-lg text-xs font-semibold font-mono-num whitespace-nowrap border transition-colors ${
                      gameState.money >= buyPrice * 5
                        ? 'border-[#C6DBC8] text-[#14532D] hover:bg-[#ECF3EC] cursor-pointer'
                        : 'border-[#E6E2D8] text-[#A8A29E] cursor-not-allowed'
                    }`}
                  >
                    ×5
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sell Section */}
      <div className="bg-white border border-[#DDD8CE] rounded-xl p-4 flex-1 flex flex-col min-h-[220px]">
        <div className="flex items-center gap-2 mb-3">
          <Coins size={15} className="text-[#B45309]" />
          <h3 className="text-sm font-bold text-[#1C1B18]">Sell from Your Satchel</h3>
        </div>

        {sellableItems.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#6B675E]">
            Your satchel holds only universal elements. Buy local goods or craft items to trade!
          </div>
        ) : (
          <div className="divide-y divide-[#EFECE4] overflow-y-auto max-h-[280px] pr-1">
            {sellableItems.map(({ item, qty, sellPrice, badge }) => {
              const isHighDemand = badge === 'Scarce (High Demand)';
              const isSurplus = badge === 'Surplus (Cheap)';
              return (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ItemIcon itemId={item.id} item={item} size={16} />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#1C1B18] truncate">
                        {item.name} <span className="font-mono-num text-[#6B675E]">×{qty}</span>
                      </div>
                      <div className="text-[11px] flex items-center gap-1.5">
                        {item.isBadValue ? (
                          <span className="inline-flex items-center gap-1 text-[#991B1B]">
                            <TrendingDown size={11} /> Spoiled / Low Utility
                          </span>
                        ) : isHighDemand ? (
                          <span className="inline-flex items-center gap-1 text-[#14532D] font-semibold">
                            <TrendingUp size={11} /> Scarce Here (+55%)
                          </span>
                        ) : isSurplus ? (
                          <span className="text-[#78716C]">Plentiful Here (Low Offer)</span>
                        ) : (
                          <span className="text-[#57534E]">Fair Market Rate</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onSell(item.id, 1)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#DDD8CE] bg-[#FAF9F6] hover:bg-[#ECEAE3] text-xs font-semibold font-mono-num text-[#1C1B18] whitespace-nowrap cursor-pointer transition-colors"
                    >
                      Sell £{sellPrice}
                    </button>
                    {qty > 1 && (
                      <button
                        type="button"
                        onClick={() => onSell(item.id, qty)}
                        className="px-2 py-1.5 rounded-lg border border-[#E7CFA0] bg-[#FEF9EC] hover:bg-[#FDEFC7] text-xs font-semibold font-mono-num text-[#92400E] whitespace-nowrap cursor-pointer transition-colors"
                      >
                        All (£{sellPrice * qty})
                      </button>
                    )}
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
