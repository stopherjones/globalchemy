import React, { useState } from 'react';
import { Compass, Factory, MapPin, Award, Play, RotateCcw } from 'lucide-react';
import bannerImg from '../assets/images/albion_craft_banner_1795956865900.jpg';

interface TitleMenuProps {
  hasSavedGame: boolean;
  onStartNew: () => void;
  onContinue: () => void;
}

export const TitleMenu: React.FC<TitleMenuProps> = ({
  hasSavedGame,
  onStartNew,
  onContinue,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#1C1B18] flex items-center justify-center p-4 sm:p-8">
      <div className="max-w-5xl w-full bg-white border border-[#DDD8CE] rounded-2xl overflow-hidden shadow-sm grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Artwork Column */}
        <div className="lg:col-span-6 relative min-h-[260px] lg:min-h-full bg-[#ECEAE3]">
          {!imgFailed ? (
            <img
              src={bannerImg}
              alt="British railway atlas, teapot, Victoria sponge cake, Sheffield butter knife, and elemental phials on oak workbench"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-[#EAE6DC] to-[#D6D0C4] text-[#3F3D37]">
              <Compass size={48} className="text-[#14532D] mb-3" />
              <div className="font-display text-2xl font-bold">Albion Craft</div>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent pointer-events-none" />
          <div className="absolute bottom-4 left-4 right-4 text-white text-xs">
            <span className="font-semibold">Great Britain Atlas</span>
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span className="opacity-90">12 Cities · Regional Factories · Market Arbitrage</span>
          </div>
        </div>

        {/* Instructions & Start Column */}
        <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div>
            <div className="text-xs font-medium text-[#14532D] mb-1">
              UK Travel &amp; Alchemy Game
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-[#1C1B18] tracking-tight text-balance">
              Albion Craft
            </h1>
            <p className="text-sm text-[#57534E] mt-2 leading-relaxed">
              Begin in London with four universal elements and a modest purse. Travel across
              Britain to unlock regional harvests and port imports, deploy factories in industrial
              cities, craft high-value wares, and fulfil local commissions.
            </p>

            <div className="mt-6 space-y-3 border-t border-[#ECEAE3] pt-5 text-xs text-[#3F3D37]">
              <div className="flex items-start gap-2.5">
                <Compass size={16} className="text-[#14532D] shrink-0 mt-0.5" />
                <div>
                  <strong className="text-[#1C1B18]">Combine Elements:</strong> Mix Fire, Water,
                  Earth, and Air into Steam, Brick, Wall, Building, and Factories.
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Factory size={16} className="text-[#14532D] shrink-0 mt-0.5" />
                <div>
                  <strong className="text-[#1C1B18]">Build Regional Factories:</strong> Place a
                  Factory in Sheffield to forge Knives, Forks, and Spoons from Steel, or in
                  Manchester to weave Cotton and Wool into clothing.
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin size={16} className="text-[#B45309] shrink-0 mt-0.5" />
                <div>
                  <strong className="text-[#1C1B18]">Buy Low, Craft Smart, Sell High:</strong>{' '}
                  Ports import Tea, Coffee, and Cotton; Norfolk and Lincoln grow Wheat, Eggs, and
                  Butter. Beware ruined combinations worth less than their ingredients.
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Award size={16} className="text-[#B45309] shrink-0 mt-0.5" />
                <div>
                  <strong className="text-[#1C1B18]">Complete Town Objectives:</strong> Earn cash
                  rewards, Rail Passes that cut travel fares, and Recipe Book hints.
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {hasSavedGame ? (
              <>
                <button
                  type="button"
                  onClick={onContinue}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Play size={15} />
                  Continue Journey
                </button>
                <button
                  type="button"
                  onClick={onStartNew}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#DDD8CE] bg-[#FAF9F6] text-[#1C1B18] text-sm font-medium hover:bg-[#ECEAE3] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw size={14} />
                  Start New Game
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onStartNew}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play size={15} />
                Start Game
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
