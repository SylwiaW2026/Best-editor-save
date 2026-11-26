import React, { useMemo, useState } from 'react';
import {
  Backpack,
  CheckCircle2,
  Package,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  DiabloItem,
  EQUIP_SLOT_META,
  EquipSlot,
  HERO_CLASS_CONFIGS,
  ITEM_QUALITY_LABELS,
  getItemFullTitle,
} from '../types/diablo';
import { getProposedItemsForClassBySlot } from '../data/armory';
import { useCharacter } from '../context/CharacterContext';
import {
  ItemInspectorModal,
  getQualityBorderColor,
  getQualityTextColor,
} from '../components/ItemInspectorModal';

const RECOMMENDED_SLOT_SECTIONS: Array<{
  slot: EquipSlot;
  label: string;
}> = [
  { slot: EquipSlot.LEFT_HAND, label: 'Weapons (Main Hand)' },
  { slot: EquipSlot.TORSO, label: 'Armor (Torso)' },
  { slot: EquipSlot.HEAD, label: 'Helms (Head)' },
  { slot: EquipSlot.RIGHT_HAND, label: 'Shields (Off Hand)' },
  { slot: EquipSlot.NECK, label: 'Amulets (Neck)' },
  { slot: EquipSlot.LEFT_RING, label: 'Rings' },
];

export const InventoryScreen: React.FC = () => {
  const {
    character,
    equipItem,
    unequipItem,
    equipRecommendedLoadout,
    addItemToInventory,
    removeItemFromInventory,
    setBeltSlot,
  } = useCharacter();

  const [inspected, setInspected] = useState<{
    item: DiabloItem;
    slot: EquipSlot | null;
  } | null>(null);

  const proposedBySlot = useMemo(
    () =>
      getProposedItemsForClassBySlot(character.heroClass, character.gameMod),
    [character.heroClass, character.gameMod]
  );

  const classCfg = HERO_CLASS_CONFIGS[character.heroClass];
  const equippedCount = Object.values(character.equipment).filter(Boolean).length;

  const renderSlotCard = (slot: EquipSlot) => {
    const item = character.equipment[slot];
    const meta = EQUIP_SLOT_META[slot];
    const borderCls = item
      ? getQualityBorderColor(item.quality)
      : 'border-[#3B2F2A]';
    const textCls = item
      ? getQualityTextColor(item.quality)
      : 'text-[#3B2F2A]';

    return (
      <button
        key={slot}
        type="button"
        disabled={!item}
        onClick={() => item && setInspected({ item, slot })}
        className={`w-full h-24 rounded-lg bg-[#221B18] border ${borderCls} p-2.5 flex flex-col items-center justify-center text-center transition-colors ${
          item ? 'hover:bg-[#2C221F] cursor-pointer' : 'cursor-default'
        }`}
      >
        <span className="text-[10px] uppercase tracking-wider text-[#A59B93] mb-1">
          {meta.shortLabel}
        </span>
        {item ? (
          <>
            <span
              className={`text-xs font-bold leading-tight line-clamp-2 ${textCls}`}
            >
              {getItemFullTitle(item)}
            </span>
            <span className="text-[10px] text-[#A59B93] mt-0.5 truncate max-w-full">
              {item.baseType}
            </span>
          </>
        ) : (
          <span className="text-[11px] text-[#A59B93]/50">Empty</span>
        )}
      </button>
    );
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: 7-Slot Equipment Paperdoll + Belt */}
        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-xl bg-[#161210] border border-[#9E7422]/70 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#E5B044]">
                Equipped Gear
              </h2>
              <span className="text-xs text-[#A59B93] tabular-nums">
                {equippedCount} / 7 Slots
              </span>
            </div>

            {/* Paperdoll Layout matching Diablo 1 */}
            <div className="space-y-3">
              {/* Row 1: Head & Neck */}
              <div className="grid grid-cols-2 gap-3 max-w-xs mx-auto">
                {renderSlotCard(EquipSlot.HEAD)}
                {renderSlotCard(EquipSlot.NECK)}
              </div>

              {/* Row 2: Main Hand, Torso, Off Hand */}
              <div className="grid grid-cols-3 gap-2.5">
                {renderSlotCard(EquipSlot.LEFT_HAND)}
                {renderSlotCard(EquipSlot.TORSO)}
                {renderSlotCard(EquipSlot.RIGHT_HAND)}
              </div>

              {/* Row 3: Ring 1 & Ring 2 */}
              <div className="grid grid-cols-2 gap-3 max-w-xs mx-auto">
                {renderSlotCard(EquipSlot.LEFT_RING)}
                {renderSlotCard(EquipSlot.RIGHT_RING)}
              </div>
            </div>

            <p className="text-[11px] text-[#A59B93] text-center">
              Click any equipped item to inspect stats or move it to your
              backpack.
            </p>
          </section>

          {/* 8-Slot Belt / Speed Bar */}
          <section className="rounded-xl bg-[#161210] border border-[#3B2F2A] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#E5B044]">
                Belt / Speed Bar
              </h2>
              <span className="text-xs text-[#A59B93]">8 Slots (Keys 1–8)</span>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
              {Array.from({ length: 8 }, (_, idx) => {
                const item = character.belt[idx] ?? null;
                return (
                  <div
                    key={idx}
                    className={`relative h-12 rounded-md bg-[#221B18] border flex items-center justify-center p-1 text-center ${
                      item
                        ? getQualityBorderColor(item.quality)
                        : 'border-[#3B2F2A]'
                    }`}
                  >
                    {item ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setInspected({ item, slot: null })}
                          className={`text-[10px] font-semibold leading-tight line-clamp-2 ${getQualityTextColor(item.quality)}`}
                          title={getItemFullTitle(item)}
                        >
                          {item.name.slice(0, 8)}
                        </button>
                        <button
                          type="button"
                          onClick={() => setBeltSlot(idx, null)}
                          aria-label={`Clear belt slot ${idx + 1}`}
                          className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#751212] text-white text-[9px] flex items-center justify-center hover:bg-[#C82323]"
                        >
                          ×
                        </button>
                      </>
                    ) : (
                      <span className="text-[10px] text-[#A59B93]/40 font-mono">
                        {idx + 1}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right: Backpack Inventory + Recommended Gear */}
        <div className="lg:col-span-7 space-y-6">
          {/* Recommended Gear for Class */}
          <section className="rounded-xl bg-[#221B18] border border-[#E5B044]/70 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#FFD464]" />
                <div>
                  <h2 className="font-display text-base font-bold text-[#FFD464]">
                    Recommended Gear for {classCfg.displayName}
                  </h2>
                  <p className="text-xs text-[#A59B93]">
                    Quick-equip curated items or send them to your backpack.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={equipRecommendedLoadout}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#9E7422] hover:bg-[#E5B044] text-[#0C0908] transition-colors"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Equip Full Set</span>
              </button>
            </div>

            <div className="space-y-3">
              {RECOMMENDED_SLOT_SECTIONS.map(({ slot, label }) => {
                const items = proposedBySlot[slot] ?? [];
                if (items.length === 0) return null;
                return (
                  <div key={slot}>
                    <div className="text-[11px] font-bold text-[#E5B044] mb-1.5">
                      {label}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {items.map((pItem) => (
                        <div
                          key={pItem.id}
                          className={`rounded-lg bg-[#161210] border ${getQualityBorderColor(pItem.quality)} p-2.5 flex flex-col justify-between gap-2`}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setInspected({ item: pItem, slot: null })
                            }
                            className="text-left"
                          >
                            <div
                              className={`text-xs font-bold truncate ${getQualityTextColor(pItem.quality)}`}
                            >
                              {pItem.name}
                            </div>
                            <div className="text-[10px] text-[#A59B93] truncate">
                              {pItem.baseType}
                            </div>
                          </button>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => equipItem(slot, pItem)}
                              className="flex-1 py-1 rounded text-[10px] font-bold bg-[#751212] hover:bg-[#C82323] text-white transition-colors"
                            >
                              Equip
                            </button>
                            <button
                              type="button"
                              onClick={() => addItemToInventory(pItem)}
                              className="flex-1 py-1 rounded text-[10px] font-semibold bg-[#221B18] hover:bg-[#2C221F] border border-[#3B2F2A] text-[#E8E0D5] transition-colors"
                            >
                              Backpack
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

          {/* Backpack Inventory (40 Slots) */}
          <section className="rounded-xl bg-[#161210] border border-[#3B2F2A] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Backpack className="w-4 h-4 text-[#E5B044]" />
                <h2 className="font-display text-base font-bold text-[#E5B044]">
                  Backpack Inventory
                </h2>
              </div>
              <span className="text-xs text-[#A59B93] tabular-nums">
                {character.inventory.length} / 40 Items
              </span>
            </div>

            {character.inventory.length === 0 ? (
              <div className="py-10 text-center space-y-2 border border-dashed border-[#3B2F2A] rounded-lg">
                <Package className="w-8 h-8 text-[#3B2F2A] mx-auto" />
                <p className="text-sm text-[#A59B93]">Backpack is empty</p>
                <p className="text-xs text-[#9E7422]">
                  Add legendary or mod items from the Armory tab
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {character.inventory.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-lg bg-[#221B18] border ${getQualityBorderColor(item.quality)} px-3.5 py-2.5 flex items-center justify-between gap-3`}
                  >
                    <button
                      type="button"
                      onClick={() => setInspected({ item, slot: null })}
                      className="text-left flex-1 min-w-0"
                    >
                      <div
                        className={`text-sm font-bold truncate ${getQualityTextColor(item.quality)}`}
                      >
                        {getItemFullTitle(item)}
                      </div>
                      <div className="text-xs text-[#A59B93]">
                        {item.baseType} · {ITEM_QUALITY_LABELS[item.quality]}
                        {item.armorClass > 0 ? ` · AC ${item.armorClass}` : ''}
                        {item.maxDamage > 0
                          ? ` · Dmg ${item.minDamage}–${item.maxDamage}`
                          : ''}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => removeItemFromInventory(item.id)}
                      aria-label={`Delete ${item.name}`}
                      className="p-1.5 rounded text-[#EE3535] hover:bg-[#751212]/40 transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <ItemInspectorModal
        item={inspected?.item ?? null}
        equippedSlot={inspected?.slot ?? null}
        onEquip={equipItem}
        onUnequip={unequipItem}
        onDrop={removeItemFromInventory}
        onClose={() => setInspected(null)}
      />
    </div>
  );
};
