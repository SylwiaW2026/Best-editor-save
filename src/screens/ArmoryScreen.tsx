import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Plus,
  Search,
  Shield,
  Star,
  X,
} from 'lucide-react';
import {
  EQUIP_SLOT_META,
  EquipSlot,
  GAME_MOD_CONFIGS,
  GameMod,
  HERO_CLASS_CONFIGS,
  ITEM_QUALITY_LABELS,
  getInferredSlot,
  getItemFullTitle,
} from '../types/diablo';
import {
  FULL_ITEM_LIBRARY,
  getProposedItemsForClassBySlot,
} from '../data/armory';
import { useCharacter } from '../context/CharacterContext';
import {
  getQualityBorderColor,
  getQualityTextColor,
} from '../components/ItemInspectorModal';

const CATEGORIES = [
  'All',
  'Weapons',
  'Armor',
  'Helms',
  'Shields',
  'Jewelry',
  'Consumables',
  'Middle Earth',
  'VKDMod',
] as const;

type CategoryFilter = (typeof CATEGORIES)[number];

const PROPOSED_SLOTS: Array<{ slot: EquipSlot; label: string }> = [
  { slot: EquipSlot.LEFT_HAND, label: 'Weapons' },
  { slot: EquipSlot.TORSO, label: 'Armor' },
  { slot: EquipSlot.HEAD, label: 'Helms' },
  { slot: EquipSlot.RIGHT_HAND, label: 'Shields' },
  { slot: EquipSlot.NECK, label: 'Amulets' },
  { slot: EquipSlot.LEFT_RING, label: 'Rings' },
];

export const ArmoryScreen: React.FC = () => {
  const {
    character,
    equipItem,
    addItemToInventory,
    equipRecommendedLoadout,
  } = useCharacter();

  const [selectedCategory, setSelectedCategory] =
    useState<CategoryFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const proposedBySlot = useMemo(
    () =>
      getProposedItemsForClassBySlot(character.heroClass, character.gameMod),
    [character.heroClass, character.gameMod]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return FULL_ITEM_LIBRARY.filter((item) => {
      const bt = item.baseType.toLowerCase();
      let matchCat = true;
      switch (selectedCategory) {
        case 'Weapons':
          matchCat =
            bt.includes('sword') ||
            bt.includes('bow') ||
            bt.includes('staff') ||
            bt.includes('axe') ||
            bt.includes('mace') ||
            bt.includes('hammer') ||
            bt.includes('maul') ||
            bt.includes('cleaver') ||
            bt.includes('blade') ||
            bt.includes('dagger');
          break;
        case 'Armor':
          matchCat =
            bt.includes('mail') ||
            bt.includes('plate') ||
            bt.includes('leather') ||
            bt.includes('cloak') ||
            bt.includes('robe');
          break;
        case 'Helms':
          matchCat =
            bt.includes('helm') ||
            bt.includes('cap') ||
            bt.includes('crown') ||
            bt.includes('hood');
          break;
        case 'Shields':
          matchCat =
            bt.includes('shield') ||
            bt.includes('buckler') ||
            bt.includes('bulwark');
          break;
        case 'Jewelry':
          matchCat =
            bt.includes('ring') ||
            bt.includes('amulet') ||
            bt.includes('phial');
          break;
        case 'Consumables':
          matchCat =
            bt.includes('potion') ||
            bt.includes('scroll') ||
            bt.includes('oil') ||
            bt.includes('rune');
          break;
        case 'Middle Earth':
          matchCat = item.modOrigin === GameMod.MIDDLE_EARTH;
          break;
        case 'VKDMod':
          matchCat = item.modOrigin === GameMod.VKD_MOD;
          break;
      }

      if (!matchCat) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        getItemFullTitle(item).toLowerCase().includes(q) ||
        item.extraDescription.toLowerCase().includes(q) ||
        item.baseType.toLowerCase().includes(q)
      );
    });
  }, [selectedCategory, searchQuery]);

  const classCfg = HERO_CLASS_CONFIGS[character.heroClass];
  const modCfg = GAME_MOD_CONFIGS[character.gameMod];

  return (
    <div className="space-y-6">
      {/* Class Recommendations Banner */}
      <section className="rounded-xl bg-[#221B18] border border-[#E5B044]/80 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Star className="w-5 h-5 text-[#FFD464] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#FFD464]">
                Recommended Items for {classCfg.displayName} ({modCfg.shortName}
                )
              </h2>
              <p className="text-xs text-[#A59B93]">
                Best-in-slot picks per equipment slot with genuine game Item IDs.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={equipRecommendedLoadout}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-[#9E7422] hover:bg-[#E5B044] text-[#0C0908] transition-colors"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Equip Full Set</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {PROPOSED_SLOTS.map(({ slot, label }) => {
            const list = proposedBySlot[slot] ?? [];
            if (list.length === 0) return null;
            return (
              <div
                key={slot}
                className="rounded-lg bg-[#161210] border border-[#3B2F2A] p-3 space-y-2"
              >
                <div className="text-xs font-bold text-[#E5B044]">{label}</div>
                <div className="space-y-2">
                  {list.map((pItem) => (
                    <div
                      key={pItem.id}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div
                          className={`font-semibold truncate ${getQualityTextColor(pItem.quality)}`}
                        >
                          {pItem.name}
                        </div>
                        <div className="text-[10px] text-[#A59B93] truncate">
                          {pItem.baseType}
                          {pItem.armorClass > 0
                            ? ` · AC ${pItem.armorClass}`
                            : ''}
                          {pItem.maxDamage > 0
                            ? ` · ${pItem.minDamage}–${pItem.maxDamage} Dmg`
                            : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => equipItem(slot, pItem)}
                          className="px-2 py-1 rounded text-[10px] font-bold bg-[#751212] hover:bg-[#C82323] text-white"
                        >
                          Equip
                        </button>
                        <button
                          type="button"
                          onClick={() => addItemToInventory(pItem)}
                          className="px-2 py-1 rounded text-[10px] font-semibold bg-[#221B18] hover:bg-[#2C221F] border border-[#3B2F2A] text-[#E8E0D5]"
                        >
                          Bag
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Search & Category Filter */}
      <section className="rounded-xl bg-[#161210] border border-[#9E7422]/70 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#FFD464]" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#FFD464]">
                Full Armory Library
              </h2>
              <p className="text-xs text-[#A59B93]">
                Unique & magic items for Diablo 1, Hellfire, VKDMod, and Middle
                Earth Mod.
              </p>
            </div>
          </div>

          <span className="text-xs font-bold text-[#E5B044] tabular-nums">
            {filteredItems.length} items shown
          </span>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#A59B93] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search items (e.g. Grandfather, Whale, Narsil, One Ring)..."
            className="w-full rounded-lg bg-[#0C0908] border border-[#3B2F2A] pl-9 pr-9 py-2 text-sm text-[#E8E0D5] placeholder:text-[#A59B93]/60 focus:outline-none focus:border-[#E5B044]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear item search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A59B93] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-[#9E7422] border-[#FFD464] text-[#0C0908]'
                    : 'bg-[#221B18] border-[#3B2F2A] text-[#A59B93] hover:text-white'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </section>

      {/* Catalog Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredItems.map((item) => {
          const targetSlot = getInferredSlot(item);
          const itemModCfg = GAME_MOD_CONFIGS[item.modOrigin];
          return (
            <article
              key={item.id}
              className={`rounded-xl bg-[#161210] border ${getQualityBorderColor(item.quality)} p-4 flex flex-col justify-between gap-3`}
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3
                      className={`text-sm font-bold leading-snug ${getQualityTextColor(item.quality)}`}
                    >
                      {getItemFullTitle(item)}
                    </h3>
                    <p className="text-[11px] text-[#A59B93]">
                      {ITEM_QUALITY_LABELS[item.quality]} · {item.baseType} ·{' '}
                      {itemModCfg.shortName} · ID #{item.itemId}
                    </p>
                  </div>
                  {itemModCfg.isMod && (
                    <span className="px-1.5 py-0.5 rounded bg-[#751212] text-[10px] font-bold text-white shrink-0">
                      {itemModCfg.shortName}
                    </span>
                  )}
                </div>

                <div className="text-xs space-y-0.5 text-[#E8E0D5] tabular-nums">
                  {item.armorClass > 0 && (
                    <div>Armor Class: {item.armorClass}</div>
                  )}
                  {(item.minDamage > 0 || item.maxDamage > 0) && (
                    <div>
                      Damage: {item.minDamage}–{item.maxDamage} (+
                      {item.damageBonus}%)
                    </div>
                  )}
                  {item.toHitBonus > 0 && <div>To Hit: +{item.toHitBonus}%</div>}
                  {item.allAttributesBonus > 0 && (
                    <div className="text-[#FFD464]">
                      +{item.allAttributesBonus} to All Attributes
                    </div>
                  )}
                  {item.hitPointsBonus !== 0 && (
                    <div className="text-[#EE3535]">
                      {item.hitPointsBonus > 0 ? '+' : ''}
                      {item.hitPointsBonus} Hit Points
                    </div>
                  )}
                  {item.manaBonus !== 0 && (
                    <div className="text-[#5AA1FF]">
                      {item.manaBonus > 0 ? '+' : ''}
                      {item.manaBonus} Mana
                    </div>
                  )}
                  {(item.fireResist > 0 ||
                    item.lightningResist > 0 ||
                    item.magicResist > 0) && (
                    <div className="text-[#5AA1FF]">
                      Resists: F +{item.fireResist}% · L +{item.lightningResist}
                      % · M +{item.magicResist}%
                    </div>
                  )}
                  {item.extraDescription && (
                    <p className="text-[11px] text-[#E5B044] pt-1 leading-relaxed">
                      {item.extraDescription}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-[#3B2F2A]">
                {targetSlot && (
                  <button
                    type="button"
                    onClick={() => equipItem(targetSlot, item)}
                    className="flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded-md text-xs font-semibold bg-[#221B18] hover:bg-[#2C221F] border border-[#9E7422]/60 text-[#FFD464] transition-colors"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      Equip ({EQUIP_SLOT_META[targetSlot].shortLabel})
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => addItemToInventory(item)}
                  className="flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded-md text-xs font-semibold bg-[#221B18] hover:bg-[#2C221F] border border-[#3B2F2A] text-[#E8E0D5] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>To Backpack</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
