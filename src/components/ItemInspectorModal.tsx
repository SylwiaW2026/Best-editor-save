import React from 'react';
import { X, Shield, Swords, Sparkles } from 'lucide-react';
import {
  DiabloItem,
  EquipSlot,
  ITEM_QUALITY_LABELS,
  ItemQuality,
  getInferredSlot,
  getItemFullTitle,
} from '../types/diablo';

interface ItemInspectorModalProps {
  item: DiabloItem | null;
  equippedSlot?: EquipSlot | null;
  onEquip?: (slot: EquipSlot, item: DiabloItem) => void;
  onUnequip?: (slot: EquipSlot) => void;
  onDrop?: (itemId: string) => void;
  onClose: () => void;
}

export function getQualityTextColor(quality: ItemQuality): string {
  switch (quality) {
    case ItemQuality.UNIQUE:
      return 'text-[#FFCC33]';
    case ItemQuality.MAGIC:
      return 'text-[#4C8CFF]';
    case ItemQuality.NORMAL:
      return 'text-[#E8E0D5]';
  }
}

export function getQualityBorderColor(quality: ItemQuality): string {
  switch (quality) {
    case ItemQuality.UNIQUE:
      return 'border-[#FFCC33]/60';
    case ItemQuality.MAGIC:
      return 'border-[#4C8CFF]/60';
    case ItemQuality.NORMAL:
      return 'border-[#3B2F2A]';
  }
}

export const ItemInspectorModal: React.FC<ItemInspectorModalProps> = ({
  item,
  equippedSlot,
  onEquip,
  onUnequip,
  onDrop,
  onClose,
}) => {
  if (!item) return null;

  const inferred = getInferredSlot(item);
  const titleColor = getQualityTextColor(item.quality);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-xl bg-[#161210] border border-[#9E7422] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[#3B2F2A] bg-[#221B18]">
          <div>
            <h3 className={`font-display text-lg font-bold ${titleColor}`}>
              {getItemFullTitle(item)}
            </h3>
            <p className="text-xs text-[#A59B93] mt-0.5">
              {ITEM_QUALITY_LABELS[item.quality]} {item.baseType} · Item ID #
              {item.itemId}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            className="text-[#A59B93] hover:text-white p-1 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-2.5 text-sm">
          {item.armorClass > 0 && (
            <div className="flex items-center gap-2 text-[#E8E0D5]">
              <Shield className="w-4 h-4 text-[#E5B044]" />
              <span className="tabular-nums">Armor Class: {item.armorClass}</span>
            </div>
          )}

          {(item.minDamage > 0 || item.maxDamage > 0) && (
            <div className="flex items-center gap-2 text-[#E8E0D5]">
              <Swords className="w-4 h-4 text-[#EE3535]" />
              <span className="tabular-nums">
                Damage: {item.minDamage} – {item.maxDamage}
                {item.damageBonus > 0 ? ` (+${item.damageBonus}%)` : ''}
              </span>
            </div>
          )}

          {item.toHitBonus > 0 && (
            <p className="text-[#E8E0D5] tabular-nums">
              To Hit: +{item.toHitBonus}%
            </p>
          )}

          {item.isIndestructible ? (
            <p className="text-[#FFD464]">Indestructible</p>
          ) : (
            item.maxDurability > 0 && (
              <p className="text-[#E8E0D5] tabular-nums">
                Durability: {item.durability} / {item.maxDurability}
              </p>
            )
          )}

          {item.maxCharges > 0 && (
            <p className="text-[#5AA1FF] tabular-nums">
              Charges: {item.charges} / {item.maxCharges}
            </p>
          )}

          {item.allAttributesBonus > 0 && (
            <p className="text-[#FFD464] tabular-nums">
              +{item.allAttributesBonus} to All Attributes
            </p>
          )}

          {item.hitPointsBonus !== 0 && (
            <p className="text-[#EE3535] tabular-nums">
              {item.hitPointsBonus > 0 ? '+' : ''}
              {item.hitPointsBonus} Hit Points
            </p>
          )}

          {item.manaBonus !== 0 && (
            <p className="text-[#5AA1FF] tabular-nums">
              {item.manaBonus > 0 ? '+' : ''}
              {item.manaBonus} Mana
            </p>
          )}

          {(item.fireResist > 0 ||
            item.lightningResist > 0 ||
            item.magicResist > 0) && (
            <p className="text-[#E8E0D5] tabular-nums">
              Resistances: Fire +{item.fireResist}% · Lightning +
              {item.lightningResist}% · Magic +{item.magicResist}%
            </p>
          )}

          {(item.strengthReq > 0 ||
            item.magicReq > 0 ||
            item.dexterityReq > 0) && (
            <p className="text-xs text-[#A59B93] tabular-nums">
              Requirements:{' '}
              {[
                item.strengthReq > 0 ? `STR ${item.strengthReq}` : '',
                item.magicReq > 0 ? `MAG ${item.magicReq}` : '',
                item.dexterityReq > 0 ? `DEX ${item.dexterityReq}` : '',
              ]
                .filter(Boolean)
                .join(', ')}
            </p>
          )}

          {item.extraDescription && (
            <div className="pt-2 border-t border-[#3B2F2A] flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-[#E5B044] shrink-0 mt-0.5" />
              <p className="text-xs text-[#E5B044] italic leading-relaxed">
                {item.extraDescription}
              </p>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 bg-[#120E0D] border-t border-[#3B2F2A] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-md text-xs font-semibold text-[#A59B93] hover:text-white transition-colors"
          >
            Close
          </button>

          {equippedSlot && onUnequip ? (
            <button
              type="button"
              onClick={() => {
                onUnequip(equippedSlot);
                onClose();
              }}
              className="px-4 py-1.5 rounded-md text-xs font-bold bg-[#751212] hover:bg-[#C82323] text-white transition-colors"
            >
              Unequip to Backpack
            </button>
          ) : inferred && onEquip ? (
            <button
              type="button"
              onClick={() => {
                onEquip(inferred, item);
                onClose();
              }}
              className="px-4 py-1.5 rounded-md text-xs font-bold bg-[#9E7422] hover:bg-[#E5B044] text-[#0C0908] transition-colors"
            >
              Equip Item
            </button>
          ) : (
            onDrop && (
              <button
                type="button"
                onClick={() => {
                  onDrop(item.id);
                  onClose();
                }}
                className="px-4 py-1.5 rounded-md text-xs font-bold bg-[#751212] hover:bg-[#C82323] text-white transition-colors"
              >
                Drop Item
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
};
