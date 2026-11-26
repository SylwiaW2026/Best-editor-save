import {
  DiabloItem,
  DifficultyMode,
  EquipSlot,
  GameMod,
  HERO_CLASS_CONFIGS,
  HeroCharacter,
  ItemQuality,
  gameModFromId,
  heroClassFromString,
  randomISeed,
} from '../types/diablo';
import { FULL_ITEM_LIBRARY } from '../data/armory';

function itemToJsonObject(item: DiabloItem): Record<string, unknown> {
  return {
    id: item.id,
    itemId: item.itemId,
    name: item.name,
    baseType: item.baseType,
    quality: item.quality,
    prefix: item.prefix,
    suffix: item.suffix,
    durability: item.durability,
    maxDurability: item.maxDurability,
    isIndestructible: item.isIndestructible,
    charges: item.charges,
    maxCharges: item.maxCharges,
    armorClass: item.armorClass,
    minDamage: item.minDamage,
    maxDamage: item.maxDamage,
    toHitBonus: item.toHitBonus,
    damageBonus: item.damageBonus,
    strengthReq: item.strengthReq,
    magicReq: item.magicReq,
    dexterityReq: item.dexterityReq,
    fireResist: item.fireResist,
    lightningResist: item.lightningResist,
    magicResist: item.magicResist,
    allAttributesBonus: item.allAttributesBonus,
    hitPointsBonus: item.hitPointsBonus,
    manaBonus: item.manaBonus,
    extraDescription: item.extraDescription,
    gridWidth: item.gridWidth,
    gridHeight: item.gridHeight,
    gridX: item.gridX,
    gridY: item.gridY,
  };
}

function parseItem(obj: Record<string, unknown>): DiabloItem {
  const rawQuality = String(obj.quality ?? 'NORMAL').toUpperCase();
  const quality =
    rawQuality === ItemQuality.UNIQUE
      ? ItemQuality.UNIQUE
      : rawQuality === ItemQuality.MAGIC
        ? ItemQuality.MAGIC
        : ItemQuality.NORMAL;

  const rawId = typeof obj.id === 'string' ? obj.id : '';
  const name = typeof obj.name === 'string' ? obj.name : 'Unknown Item';
  const catalogMatch = FULL_ITEM_LIBRARY.find(
    (it) =>
      (rawId && it.id === rawId) ||
      it.name.toLowerCase() === name.toLowerCase()
  );

  const num = (v: unknown, fallback: number): number =>
    typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  const bool = (v: unknown, fallback: boolean): boolean =>
    typeof v === 'boolean' ? v : fallback;
  const str = (v: unknown, fallback: string): string =>
    typeof v === 'string' ? v : fallback;

  return {
    id:
      rawId ||
      (typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `item_${randomISeed()}`),
    itemId: num(obj.itemId, catalogMatch?.itemId ?? 100),
    name,
    baseType: str(obj.baseType, catalogMatch?.baseType ?? 'Item'),
    quality,
    prefix: str(obj.prefix, catalogMatch?.prefix ?? ''),
    suffix: str(obj.suffix, catalogMatch?.suffix ?? ''),
    durability: num(obj.durability, catalogMatch?.durability ?? 50),
    maxDurability: num(obj.maxDurability, catalogMatch?.maxDurability ?? 50),
    isIndestructible: bool(
      obj.isIndestructible,
      catalogMatch?.isIndestructible ?? false
    ),
    charges: num(obj.charges, catalogMatch?.charges ?? 0),
    maxCharges: num(obj.maxCharges, catalogMatch?.maxCharges ?? 0),
    armorClass: num(obj.armorClass, catalogMatch?.armorClass ?? 0),
    minDamage: num(obj.minDamage, catalogMatch?.minDamage ?? 0),
    maxDamage: num(obj.maxDamage, catalogMatch?.maxDamage ?? 0),
    toHitBonus: num(obj.toHitBonus, catalogMatch?.toHitBonus ?? 0),
    damageBonus: num(obj.damageBonus, catalogMatch?.damageBonus ?? 0),
    strengthReq: num(obj.strengthReq, catalogMatch?.strengthReq ?? 0),
    magicReq: num(obj.magicReq, catalogMatch?.magicReq ?? 0),
    dexterityReq: num(obj.dexterityReq, catalogMatch?.dexterityReq ?? 0),
    fireResist: num(obj.fireResist, catalogMatch?.fireResist ?? 0),
    lightningResist: num(obj.lightningResist, catalogMatch?.lightningResist ?? 0),
    magicResist: num(obj.magicResist, catalogMatch?.magicResist ?? 0),
    allAttributesBonus: num(
      obj.allAttributesBonus,
      catalogMatch?.allAttributesBonus ?? 0
    ),
    hitPointsBonus: num(obj.hitPointsBonus, catalogMatch?.hitPointsBonus ?? 0),
    manaBonus: num(obj.manaBonus, catalogMatch?.manaBonus ?? 0),
    extraDescription: str(
      obj.extraDescription,
      catalogMatch?.extraDescription ?? ''
    ),
    gridWidth: num(obj.gridWidth, catalogMatch?.gridWidth ?? 1),
    gridHeight: num(obj.gridHeight, catalogMatch?.gridHeight ?? 1),
    gridX: num(obj.gridX, -1),
    gridY: num(obj.gridY, -1),
    modOrigin: catalogMatch?.modOrigin ?? GameMod.VANILLA_DIABLO,
    recommendedClasses: catalogMatch?.recommendedClasses ?? [],
    defaultSlot: catalogMatch?.defaultSlot,
    iSeed: catalogMatch?.iSeed || randomISeed(),
    itemIndex: num(obj.itemId, catalogMatch?.itemIndex ?? 100),
    bId: 1,
    wValue: 0,
    dwBuff: 0,
  };
}

export function toNoctonicJson(hero: HeroCharacter): string {
  const equipmentObj: Record<string, unknown> = {};
  for (const [slot, item] of Object.entries(hero.equipment)) {
    if (item) {
      equipmentObj[slot] = itemToJsonObject(item);
    }
  }

  const payload = {
    name: hero.name,
    class: HERO_CLASS_CONFIGS[hero.heroClass].displayName,
    level: hero.level,
    experience: hero.experience,
    gold: hero.gold,
    difficulty: hero.difficulty,
    dungeonLevel: hero.dungeonLevel,
    questsCompleted: hero.questsCompleted,
    isMultiplayer: hero.isMultiplayer,
    multiplayerSlot: hero.multiplayerSlot,
    gameMod: hero.gameMod,
    unlockedNightmare: hero.unlockedNightmare,
    unlockedHell: hero.unlockedHell,
    pvpKills: hero.pvpKills,
    deaths: hero.deaths,
    stats: {
      strength: hero.strength,
      baseStrength: hero.baseStrength,
      magic: hero.magic,
      baseMagic: hero.baseMagic,
      dexterity: hero.dexterity,
      baseDexterity: hero.baseDexterity,
      vitality: hero.vitality,
      baseVitality: hero.baseVitality,
      statPoints: hero.statPoints,
      life: hero.life,
      maxLife: hero.maxLife,
      baseLife: hero.baseLife,
      mana: hero.mana,
      maxMana: hero.maxMana,
      baseMana: hero.baseMana,
      manaShieldActive: hero.manaShieldActive,
    },
    spells: { ...hero.spellLevels },
    equipment: equipmentObj,
    inventory: hero.inventory.map(itemToJsonObject),
    belt: hero.belt.map((item) => (item ? itemToJsonObject(item) : null)),
  };

  return JSON.stringify(payload, null, 2);
}

export function fromNoctonicJson(jsonStr: string): HeroCharacter {
  const root = JSON.parse(jsonStr) as Record<string, unknown>;
  if (!root || typeof root !== 'object' || Array.isArray(root)) {
    throw new Error('Root JSON must be an object.');
  }

  const name =
    typeof root.name === 'string' && root.name.trim()
      ? root.name.slice(0, 15)
      : 'Hero';
  const className =
    typeof root.class === 'string' ? root.class : 'Warrior';
  const heroClass = heroClassFromString(className);
  const cfg = HERO_CLASS_CONFIGS[heroClass];

  const level =
    typeof root.level === 'number' ? Math.max(1, Math.min(60, Math.floor(root.level))) : 1;
  const experience =
    typeof root.experience === 'number' ? Math.max(0, Math.floor(root.experience)) : 0;
  const gold =
    typeof root.gold === 'number'
      ? Math.max(0, Math.min(999999, Math.floor(root.gold)))
      : 100;

  const rawDiff = typeof root.difficulty === 'string' ? root.difficulty : 'Normal';
  const difficulty: DifficultyMode =
    rawDiff === 'Hell' || rawDiff === 'Nightmare' ? rawDiff : 'Normal';

  const dungeonLevel =
    typeof root.dungeonLevel === 'number'
      ? Math.max(0, Math.min(24, Math.floor(root.dungeonLevel)))
      : 0;
  const questsCompleted =
    typeof root.questsCompleted === 'number' ? Math.floor(root.questsCompleted) : 0;

  const statsObj =
    root.stats && typeof root.stats === 'object'
      ? (root.stats as Record<string, unknown>)
      : {};

  const numStat = (k: string, fb: number): number =>
    typeof statsObj[k] === 'number' ? Math.floor(statsObj[k] as number) : fb;

  const strength = numStat('strength', cfg.baseStrength);
  const baseStrength = numStat('baseStrength', strength);
  const magic = numStat('magic', cfg.baseMagic);
  const baseMagic = numStat('baseMagic', magic);
  const dexterity = numStat('dexterity', cfg.baseDexterity);
  const baseDexterity = numStat('baseDexterity', dexterity);
  const vitality = numStat('vitality', cfg.baseVitality);
  const baseVitality = numStat('baseVitality', vitality);
  const statPoints = numStat('statPoints', 0);

  const life = numStat('life', cfg.baseHp);
  const maxLife = numStat('maxLife', cfg.baseHp);
  const baseLife = numStat('baseLife', maxLife);
  const mana = numStat('mana', cfg.baseMana);
  const maxMana = numStat('maxMana', cfg.baseMana);
  const baseMana = numStat('baseMana', maxMana);
  const manaShieldActive = Boolean(statsObj.manaShieldActive ?? false);

  const spellLevels: Record<string, number> = {};
  if (root.spells && typeof root.spells === 'object') {
    for (const [k, v] of Object.entries(
      root.spells as Record<string, unknown>
    )) {
      if (typeof v === 'number' && v > 0) {
        spellLevels[k] = Math.max(1, Math.min(15, Math.floor(v)));
      }
    }
  }

  const equipment: Partial<Record<EquipSlot, DiabloItem>> = {};
  if (root.equipment && typeof root.equipment === 'object') {
    const validSlots = new Set(Object.values(EquipSlot));
    for (const [slotKey, itemVal] of Object.entries(
      root.equipment as Record<string, unknown>
    )) {
      if (
        validSlots.has(slotKey as EquipSlot) &&
        itemVal &&
        typeof itemVal === 'object'
      ) {
        const parsed = parseItem(itemVal as Record<string, unknown>);
        parsed.defaultSlot = slotKey as EquipSlot;
        equipment[slotKey as EquipSlot] = parsed;
      }
    }
  }

  const inventory: DiabloItem[] = [];
  if (Array.isArray(root.inventory)) {
    for (const rawItem of root.inventory.slice(0, 40)) {
      if (rawItem && typeof rawItem === 'object') {
        inventory.push(parseItem(rawItem as Record<string, unknown>));
      }
    }
  }

  const belt: (DiabloItem | null)[] = Array(8).fill(null);
  if (Array.isArray(root.belt)) {
    for (let i = 0; i < Math.min(8, root.belt.length); i++) {
      const rawItem = root.belt[i];
      if (rawItem && typeof rawItem === 'object') {
        belt[i] = parseItem(rawItem as Record<string, unknown>);
      }
    }
  }

  const isMultiplayer = Boolean(root.isMultiplayer ?? false);
  const multiplayerSlot =
    typeof root.multiplayerSlot === 'number'
      ? Math.max(0, Math.min(3, Math.floor(root.multiplayerSlot)))
      : 0;
  const gameMod = gameModFromId(
    typeof root.gameMod === 'string' ? root.gameMod : 'HELLFIRE'
  );
  const unlockedNightmare =
    typeof root.unlockedNightmare === 'boolean'
      ? root.unlockedNightmare
      : true;
  const unlockedHell =
    typeof root.unlockedHell === 'boolean' ? root.unlockedHell : true;
  const pvpKills =
    typeof root.pvpKills === 'number' ? Math.floor(root.pvpKills) : 0;
  const deaths =
    typeof root.deaths === 'number' ? Math.floor(root.deaths) : 0;

  return {
    name,
    heroClass,
    level,
    experience,
    gold,
    difficulty,
    dungeonLevel,
    isMultiplayer,
    multiplayerSlot,
    gameMod,
    unlockedNightmare,
    unlockedHell,
    pvpKills,
    deaths,
    questsCompleted,
    strength,
    baseStrength,
    magic,
    baseMagic,
    dexterity,
    baseDexterity,
    vitality,
    baseVitality,
    statPoints,
    life,
    maxLife,
    baseLife,
    mana,
    maxMana,
    baseMana,
    manaShieldActive,
    spellLevels,
    equipment,
    inventory,
    belt,
  };
}
