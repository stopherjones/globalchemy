import React from 'react';
import {
  Flame,
  Droplets,
  Mountain,
  Wind,
  CloudFog,
  Layers,
  CircleDot,
  Sparkles,
  Box,
  Grid,
  Building2,
  Factory,
  Square,
  FlaskConical,
  Pickaxe,
  Trees,
  ScrollText,
  Anvil,
  Wrench,
  TrainFront,
  Clock,
  Utensils,
  Leaf,
  Coffee,
  Candy,
  Shirt,
  Scissors,
  Wheat,
  Egg,
  Milk,
  Croissant,
  Sandwich,
  Cake,
  Cherry,
  CupSoda,
  AlertTriangle,
  Fish,
  Ham,
  Slice,
  Soup,
} from 'lucide-react';
import { ITEMS } from '../data/items';
import { ItemDef } from '../types/game';

interface ItemIconProps {
  itemId: string;
  item?: ItemDef;
  size?: number;
  className?: string;
}

const CATEGORY_COLORS: Record<string, string> = {
  element: 'bg-[#EEF2F6] text-[#1E3A5F] border-[#CBD5E1]',
  base: 'bg-[#EEF2F6] text-[#1E3A5F] border-[#CBD5E1]',
  crop: 'bg-[#ECF3EC] text-[#14532D] border-[#C6DBC8]',
  import: 'bg-[#F5EFE6] text-[#92400E] border-[#E4D4BE]',
  mineral: 'bg-[#EAECEF] text-[#334155] border-[#CBD5E1]',
  material: 'bg-[#F2EFE9] text-[#574C3D] border-[#DDD6C9]',
  tool: 'bg-[#ECEFF3] text-[#1E293B] border-[#CBD5E1]',
  food: 'bg-[#F7F0E6] text-[#854D0E] border-[#E6D7BE]',
  beverage: 'bg-[#F3ECE6] text-[#7C2D12] border-[#E3CFC1]',
  textile: 'bg-[#EFEFF5] text-[#3730A3] border-[#D4D4E8]',
  curiosity: 'bg-[#F4ECEC] text-[#991B1B] border-[#E5CACA]',
};

export const ItemIcon: React.FC<ItemIconProps> = ({ itemId, item: itemProp, size = 18, className = '' }) => {
  const item = itemProp ?? ITEMS[itemId];
  const categoryKey = String(item?.category ?? 'material').toLowerCase();
  const colorClass = CATEGORY_COLORS[categoryKey] ?? CATEGORY_COLORS.material;

  const renderGlyph = () => {
    switch (itemId) {
      case 'fire':
        return <Flame size={size} strokeWidth={1.9} className="text-[#B45309]" />;
      case 'water':
        return <Droplets size={size} strokeWidth={1.9} className="text-[#0369A1]" />;
      case 'earth':
        return <Mountain size={size} strokeWidth={1.9} className="text-[#574C3D]" />;
      case 'air':
        return <Wind size={size} strokeWidth={1.9} className="text-[#475569]" />;
      case 'steam':
        return <CloudFog size={size} strokeWidth={1.9} className="text-[#64748B]" />;
      case 'mud':
      case 'clay':
        return <Layers size={size} strokeWidth={1.9} />;
      case 'stone':
      case 'sand':
        return <CircleDot size={size} strokeWidth={1.9} />;
      case 'brick':
        return <Box size={size} strokeWidth={1.9} className="text-[#9A3412]" />;
      case 'wall':
        return <Grid size={size} strokeWidth={1.9} className="text-[#9A3412]" />;
      case 'building':
        return <Building2 size={size} strokeWidth={1.9} />;
      case 'factory':
        return <Factory size={size} strokeWidth={1.9} className="text-[#14532D]" />;
      case 'glass':
        return <Square size={size} strokeWidth={1.9} className="text-[#0284C7]" />;
      case 'jar':
        return <FlaskConical size={size} strokeWidth={1.9} className="text-[#0284C7]" />;
      case 'iron_ore':
      case 'coal':
        return <Pickaxe size={size} strokeWidth={1.9} />;
      case 'timber':
        return <Trees size={size} strokeWidth={1.9} className="text-[#14532D]" />;
      case 'paper':
        return <ScrollText size={size} strokeWidth={1.9} />;
      case 'steel':
        return <Anvil size={size} strokeWidth={1.9} />;
      case 'tools':
        return <Wrench size={size} strokeWidth={1.9} />;
      case 'steam_engine':
        return <TrainFront size={size} strokeWidth={1.9} className="text-[#B45309]" />;
      case 'pocket_watch':
        return <Clock size={size} strokeWidth={1.9} className="text-[#B45309]" />;
      case 'knife':
      case 'fork':
      case 'spoon':
      case 'tableware_set':
        return <Utensils size={size} strokeWidth={1.9} />;
      case 'tea_leaves':
      case 'cucumber':
        return <Leaf size={size} strokeWidth={1.9} className="text-[#15803D]" />;
      case 'coffee_beans':
      case 'coffee':
        return <Coffee size={size} strokeWidth={1.9} className="text-[#78350F]" />;
      case 'sugar':
      case 'spices':
        return <Candy size={size} strokeWidth={1.9} />;
      case 'cotton':
      case 'wool':
      case 'thread':
        return <Scissors size={size} strokeWidth={1.9} />;
      case 'cotton_shirt':
      case 'cotton_apron':
      case 'wool_scarf':
      case 'tweed_coat':
      case 'tailored_suit':
        return <Shirt size={size} strokeWidth={1.9} />;
      case 'wheat':
      case 'flour':
        return <Wheat size={size} strokeWidth={1.9} className="text-[#A16207]" />;
      case 'eggs':
        return <Egg size={size} strokeWidth={1.9} />;
      case 'milk':
        return <Milk size={size} strokeWidth={1.9} />;
      case 'butter':
      case 'cheese':
      case 'dough':
      case 'bread':
      case 'toast':
      case 'buttered_toast':
        return <Croissant size={size} strokeWidth={1.9} className="text-[#B45309]" />;
      case 'sliced_bread':
        return <Slice size={size} strokeWidth={1.9} className="text-[#B45309]" />;
      case 'cake_batter':
      case 'pastry_dough':
      case 'rich_batter':
        return <Soup size={size} strokeWidth={1.9} />;
      case 'cake':
      case 'victoria_sponge':
        return <Cake size={size} strokeWidth={1.9} className="text-[#9F1239]" />;
      case 'strawberry':
      case 'jam':
        return <Cherry size={size} strokeWidth={1.9} className="text-[#BE123C]" />;
      case 'tea':
      case 'milk_tea':
      case 'spiced_tea':
        return <CupSoda size={size} strokeWidth={1.9} className="text-[#7C2D12]" />;
      case 'ham':
        return <Ham size={size} strokeWidth={1.9} className="text-[#9F1239]" />;
      case 'smoked_salmon':
        return <Fish size={size} strokeWidth={1.9} className="text-[#C2410C]" />;
      case 'cucumber_sandwich':
      case 'ham_sandwich':
      case 'cheese_sandwich':
      case 'salmon_sandwich':
      case 'egg_sandwich':
      case 'jam_sandwich':
        return <Sandwich size={size} strokeWidth={1.9} className="text-[#14532D]" />;
      case 'soggy_bread':
      case 'burnt_ash':
      case 'charcoal':
      case 'rusty_scrap':
      case 'mushy_pudding':
      case 'wet_brick':
      case 'scorched_milk':
      case 'muddy_tea':
        return <AlertTriangle size={size} strokeWidth={1.9} className="text-[#991B1B]" />;
      default:
        return <Sparkles size={size} strokeWidth={1.9} />;
    }
  };

  return (
    <span
      className={`inline-flex items-center justify-center rounded-md border shrink-0 ${colorClass} ${className}`}
      style={{ width: size + 14, height: size + 14 }}
      aria-hidden="true"
    >
      {renderGlyph()}
    </span>
  );
};
