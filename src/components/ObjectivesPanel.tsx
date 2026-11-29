import React from 'react';
import { Award, CheckCircle2, Circle, Ticket, MapPin } from 'lucide-react';
import { GameCatalog, GameState } from '../types/game';
import { evaluateObjective, getCityById } from '../utils/economy';

interface ObjectivesPanelProps {
  catalog: GameCatalog;
  gameState: GameState;
  onCompleteObjective: (cityId: string) => void;
  onFocusCity: (cityId: string) => void;
}

export const ObjectivesPanel: React.FC<ObjectivesPanelProps> = ({
  catalog,
  gameState,
  onCompleteObjective,
  onFocusCity,
}) => {
  const currentCity = getCityById(catalog.cities, gameState.currentCityId) ?? catalog.cities[0];

  if (!currentCity) {
    return (
      <div className="bg-white border border-[#DDD8CE] rounded-xl p-6 text-xs text-[#6B675E]">
        No locations configured. Add a location in the Admin tab.
      </div>
    );
  }

  const currentDone = gameState.completedObjectives.includes(currentCity.objective.id);
  const currentEval = evaluateObjective(currentCity.objective, gameState.inventory, catalog.items);

  const earnedPerks = catalog.cities
    .filter(
      (c) => gameState.completedObjectives.includes(c.objective.id) && c.objective.passEffect
    )
    .map((c) => ({
      cityName: c.name,
      rewardTitle: c.objective.rewardTitle,
      rewardDescription: c.objective.rewardDescription,
    }));

  return (
    <div className="flex flex-col gap-4 h-full">
      <div className="bg-white border border-[#DDD8CE] rounded-xl p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-[#6B675E] mb-1">
          <span className="inline-flex items-center gap-1 font-medium text-[#14532D]">
            <MapPin size={13} /> {currentCity.name} Commission
          </span>
          <span className="font-mono-num">
            {gameState.completedObjectives.length}/{catalog.cities.length} Complete
          </span>
        </div>

        <h2 className="text-lg font-bold text-[#1C1B18]">{currentCity.objective.title}</h2>
        <p className="text-xs text-[#57534E] mt-1 leading-relaxed">
          {currentCity.objective.description}
        </p>

        <div className="mt-3 pt-3 border-t border-[#ECEAE3] space-y-2">
          {currentEval.rows.length === 0 ? (
            <p className="text-xs text-[#6B675E]">No requirements configured for this objective.</p>
          ) : (
            currentEval.rows.map((row, idx) => (
              <div key={idx} className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  {currentDone || row.satisfied ? (
                    <CheckCircle2 size={15} className="text-[#14532D] shrink-0" />
                  ) : (
                    <Circle size={15} className="text-[#A8A29E] shrink-0" />
                  )}
                  <span
                    className={`truncate ${
                      currentDone || row.satisfied
                        ? 'text-[#1C1B18] font-medium'
                        : 'text-[#57534E]'
                    }`}
                  >
                    {row.requirement.label}
                  </span>
                </div>
                <span className="font-mono-num text-xs text-[#6B675E] shrink-0">
                  {currentDone ? `${row.target}/${row.target}` : `${row.current}/${row.target}`}
                </span>
              </div>
            ))
          )}
        </div>

        <div className="mt-4 pt-3 border-t border-[#ECEAE3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs">
            <div className="font-semibold text-[#92400E]">
              Reward: <span className="font-mono-num">£{currentCity.objective.rewardMoney}</span> ·{' '}
              {currentCity.objective.rewardTitle}
            </div>
            <div className="text-[11px] text-[#6B675E] mt-0.5">
              {currentCity.objective.rewardDescription}
            </div>
          </div>

          {currentDone ? (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ECF3EC] text-[#14532D] text-xs font-semibold whitespace-nowrap shrink-0">
              <CheckCircle2 size={14} />
              Delivered
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onCompleteObjective(currentCity.id)}
              disabled={!currentEval.allSatisfied}
              className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                currentEval.allSatisfied
                  ? 'bg-[#14532D] text-white hover:bg-[#0F3F22] cursor-pointer'
                  : 'bg-[#ECEAE3] text-[#8C877D] cursor-not-allowed'
              }`}
            >
              Deliver & Claim
            </button>
          )}
        </div>
      </div>

      {/* Active Travel Passes & Charters */}
      <div className="bg-white border border-[#DDD8CE] rounded-xl p-4">
        <div className="flex items-center gap-2 mb-2.5">
          <Ticket size={15} className="text-[#B45309]" />
          <h3 className="text-sm font-bold text-[#1C1B18]">Active Passes & Charters</h3>
        </div>

        {earnedPerks.length === 0 ? (
          <p className="text-xs text-[#6B675E]">
            Complete town objectives to earn rail passes, trade charters, and recipe folios.
          </p>
        ) : (
          <div className="divide-y divide-[#EFECE4]">
            {earnedPerks.map((perk) => (
              <div key={perk.rewardTitle} className="py-2 text-xs">
                <div className="font-semibold text-[#1C1B18]">
                  {perk.rewardTitle}{' '}
                  <span className="font-normal text-[#6B675E]">· {perk.cityName}</span>
                </div>
                <div className="text-[11px] text-[#57534E]">{perk.rewardDescription}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* All Town Commissions */}
      <div className="bg-white border border-[#DDD8CE] rounded-xl p-4 flex-1 flex flex-col min-h-[200px]">
        <div className="flex items-center gap-2 mb-2.5">
          <Award size={15} className="text-[#14532D]" />
          <h3 className="text-sm font-bold text-[#1C1B18]">All Town Objectives</h3>
        </div>

        <div className="divide-y divide-[#EFECE4] overflow-y-auto max-h-[260px] pr-1">
          {catalog.cities.map((city) => {
            const done = gameState.completedObjectives.includes(city.objective.id);
            const ev = evaluateObjective(city.objective, gameState.inventory, catalog.items);
            const isHere = city.id === gameState.currentCityId;

            return (
              <button
                key={city.id}
                type="button"
                onClick={() => onFocusCity(city.id)}
                className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9F6] px-1.5 rounded-md transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-[#1C1B18]">{city.name}</span>
                    <span aria-hidden="true" className="text-[#A8A29E]">·</span>
                    <span className="text-[#57534E] truncate">{city.objective.title}</span>
                  </div>
                  <div className="text-[11px] text-[#6B675E] truncate mt-0.5">
                    {city.objective.requirements.map((r) => r.label).join(' · ') || 'No requirements'}
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  {done ? (
                    <span className="text-xs font-semibold text-[#15803D] whitespace-nowrap">
                      ✓ Complete
                    </span>
                  ) : ev.allSatisfied ? (
                    <span className="text-xs font-semibold text-[#B45309] whitespace-nowrap">
                      Ready{isHere ? ' Here' : ''}
                    </span>
                  ) : (
                    <span className="text-xs font-mono-num text-[#6B675E] whitespace-nowrap">
                      £{city.objective.rewardMoney}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
