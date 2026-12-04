export enum ItemQuality {
  NORMAL = 'NORMAL',
  MAGIC = 'MAGIC',
  UNIQUE = 'UNIQUE',
}

export const ITEM_QUALITY_LABELS: Record<ItemQuality, string> = {
  [ItemQuality.NORMAL]: 'Normal',
  [ItemQuality.MAGIC]: 'Magic',
  [ItemQuality.UNIQUE]: 'Unique',
};

export enum EquipSlot {
  HEAD = 'HEAD',
  NECK = 'NECK',
  TORSO = 'TORSO',
  LEFT_HAND = 'LEFT_HAND',
  RIGHT_HAND = 'RIGHT_HAND',
  LEFT_RING = 'LEFT_RING',
  RIGHT_RING = 'RIGHT_RING',
}

export const EQUIP_SLOT_META: Record<
  EquipSlot,
  { displayName: string; shortLabel: string }
> = {
  [EquipSlot.HEAD]: { displayName: 'Head', shortLabel: 'Helm' },
  [EquipSlot.NECK]: { displayName: 'Neck', shortLabel: 'Amulet' },
  [EquipSlot.TORSO]: { displayName: 'Torso', shortLabel: 'Armor' },
  [EquipSlot.LEFT_HAND]: { displayName: 'Left Hand', shortLabel: 'Main Hand' },
  [EquipSlot.RIGHT_HAND]: {
    displayName: 'Right Hand',
    shortLabel: 'Off Hand / Shield',
  },
  [EquipSlot.LEFT_RING]: { displayName: 'Left Finger', shortLabel: 'Ring 1' },
  [EquipSlot.RIGHT_RING]: { displayName: 'Right Finger', shortLabel: 'Ring 2' },
};

export enum GameMod {
  VANILLA_DIABLO = 'VANILLA_DIABLO',
  HELLFIRE = 'HELLFIRE',
  VKD_MOD = 'VKD_MOD',
  MIDDLE_EARTH = 'MIDDLE_EARTH',
}

export interface GameModConfig {
  enumKey: GameMod;
  id: string;
  displayName: string;
  shortName: string;
  subtitle: string;
  description: string;
  defaultSaveExtension: 'sv' | 'hsv';
  maxLevel: number;
  isMod: boolean;
}

export const GAME_MOD_CONFIGS: Record<GameMod, GameModConfig> = {
  [GameMod.VANILLA_DIABLO]: {
    enumKey: GameMod.VANILLA_DIABLO,
    id: 'vanilla',
    displayName: 'Diablo 1 (Vanilla)',
    shortName: 'Diablo 1',
    subtitle: 'Classic 1996 Tristram',
    description:
      'Original Diablo 1 game with Warrior, Rogue, and Sorcerer. Single and multiplayer hero support.',
    defaultSaveExtension: 'sv',
    maxLevel: 50,
    isMod: false,
  },
  [GameMod.HELLFIRE]: {
    enumKey: GameMod.HELLFIRE,
    id: 'hellfire',
    displayName: 'Hellfire Expansion',
    shortName: 'Hellfire',
    subtitle: 'Sierra 1997 Expansion',
    description:
      'Adds Monk, Bard, Barbarian, Hive & Crypt dungeon depths, Hellfire spells, runes, and oils.',
    defaultSaveExtension: 'hsv',
    maxLevel: 50,
    isMod: false,
  },
  [GameMod.VKD_MOD]: {
    enumKey: GameMod.VKD_MOD,
    id: 'vkd',
    displayName: 'VKDMod Overhaul',
    shortName: 'VKDMod',
    subtitle: 'DevilutionX Rebalance',
    description:
      'Enhanced DevilutionX balance mod with high-tier boss drop affixes, level 50 cap, and custom unique armaments.',
    defaultSaveExtension: 'sv',
    maxLevel: 50,
    isMod: true,
  },
  [GameMod.MIDDLE_EARTH]: {
    enumKey: GameMod.MIDDLE_EARTH,
    id: 'middle_earth',
    displayName: 'Middle Earth Mod',
    shortName: 'Middle Earth',
    subtitle: 'Lord of the Rings Mod',
    description:
      'Total conversion mod for DevilutionX featuring LOTR lore, The One Ring, Narsil, Mithril Mail, and Moria depths.',
    defaultSaveExtension: 'sv',
    maxLevel: 50,
    isMod: true,
  },
};

export const GAME_MODS_LIST: GameModConfig[] = [
  GAME_MOD_CONFIGS[GameMod.VANILLA_DIABLO],
  GAME_MOD_CONFIGS[GameMod.HELLFIRE],
  GAME_MOD_CONFIGS[GameMod.VKD_MOD],
  GAME_MOD_CONFIGS[GameMod.MIDDLE_EARTH],
];

export function gameModFromId(id: string): GameMod {
  const lower = id.trim().toLowerCase();
  const found = GAME_MODS_LIST.find(
    (m) =>
      m.id.toLowerCase() === lower ||
      m.enumKey.toLowerCase() === lower ||
      m.shortName.toLowerCase() === lower
  );
  return found ? found.enumKey : GameMod.HELLFIRE;
}

export enum HeroClass {
  WARRIOR = 'WARRIOR',
  ROGUE = 'ROGUE',
  SORCERER = 'SORCERER',
  MONK = 'MONK',
  BARD = 'BARD',
  BARBARIAN = 'BARBARIAN',
}

export interface HeroClassConfig {
  enumKey: HeroClass;
  index: number;
  displayName: string;
  title: string;
  maxStrength: number;
  maxMagic: number;
  maxDexterity: number;
  maxVitality: number;
  baseStrength: number;
  baseMagic: number;
  baseDexterity: number;
  baseVitality: number;
  baseHp: number;
  baseMana: number;
  isHellfire: boolean;
}

export const HERO_CLASS_CONFIGS: Record<HeroClass, HeroClassConfig> = {
  [HeroClass.WARRIOR]: {
    enumKey: HeroClass.WARRIOR,
    index: 0,
    displayName: 'Warrior',
    title: 'Knight of Khanduras',
    maxStrength: 250,
    maxMagic: 50,
    maxDexterity: 60,
    maxVitality: 100,
    baseStrength: 30,
    baseMagic: 10,
    baseDexterity: 20,
    baseVitality: 25,
    baseHp: 70,
    baseMana: 10,
    isHellfire: false,
  },
  [HeroClass.ROGUE]: {
    enumKey: HeroClass.ROGUE,
    index: 1,
    displayName: 'Rogue',
    title: 'Sightless Eye Archer',
    maxStrength: 55,
    maxMagic: 70,
    maxDexterity: 250,
    maxVitality: 80,
    baseStrength: 20,
    baseMagic: 15,
    baseDexterity: 30,
    baseVitality: 20,
    baseHp: 45,
    baseMana: 22,
    isHellfire: false,
  },
  [HeroClass.SORCERER]: {
    enumKey: HeroClass.SORCERER,
    index: 2,
    displayName: 'Sorcerer',
    title: 'Vizjerei Mage',
    maxStrength: 45,
    maxMagic: 250,
    maxDexterity: 85,
    maxVitality: 80,
    baseStrength: 15,
    baseMagic: 35,
    baseDexterity: 15,
    baseVitality: 20,
    baseHp: 30,
    baseMana: 70,
    isHellfire: false,
  },
  [HeroClass.MONK]: {
    enumKey: HeroClass.MONK,
    index: 3,
    displayName: 'Monk',
    title: 'Staff Master',
    maxStrength: 150,
    maxMagic: 80,
    maxDexterity: 150,
    maxVitality: 80,
    baseStrength: 25,
    baseMagic: 15,
    baseDexterity: 25,
    baseVitality: 20,
    baseHp: 50,
    baseMana: 30,
    isHellfire: true,
  },
  [HeroClass.BARD]: {
    enumKey: HeroClass.BARD,
    index: 4,
    displayName: 'Bard',
    title: 'Dual Wield Jack-of-all-trades',
    maxStrength: 120,
    maxMagic: 120,
    maxDexterity: 120,
    maxVitality: 100,
    baseStrength: 20,
    baseMagic: 20,
    baseDexterity: 20,
    baseVitality: 20,
    baseHp: 45,
    baseMana: 35,
    isHellfire: true,
  },
  [HeroClass.BARBARIAN]: {
    enumKey: HeroClass.BARBARIAN,
    index: 5,
    displayName: 'Barbarian',
    title: 'Northern Berserker',
    maxStrength: 270,
    maxMagic: 0,
    maxDexterity: 40,
    maxVitality: 150,
    baseStrength: 40,
    baseMagic: 0,
    baseDexterity: 15,
    baseVitality: 30,
    baseHp: 80,
    baseMana: 0,
    isHellfire: true,
  },
};

export const HERO_CLASSES_LIST: HeroClassConfig[] = [
  HERO_CLASS_CONFIGS[HeroClass.WARRIOR],
  HERO_CLASS_CONFIGS[HeroClass.ROGUE],
  HERO_CLASS_CONFIGS[HeroClass.SORCERER],
  HERO_CLASS_CONFIGS[HeroClass.MONK],
  HERO_CLASS_CONFIGS[HeroClass.BARD],
  HERO_CLASS_CONFIGS[HeroClass.BARBARIAN],
];

export function heroClassFromString(name: string): HeroClass {
  const lower = name.trim().toLowerCase();
  const found = HERO_CLASSES_LIST.find(
    (c) =>
      c.enumKey.toLowerCase() === lower || c.displayName.toLowerCase() === lower
  );
  return found ? found.enumKey : HeroClass.WARRIOR;
}

export function heroClassFromIndex(index: number): HeroClass {
  return HERO_CLASSES_LIST[index]?.enumKey ?? HeroClass.WARRIOR;
}

export function getHeroRoleTitle(heroClass: HeroClass, mod: GameMod): string {
  if (mod === GameMod.MIDDLE_EARTH) {
    switch (heroClass) {
      case HeroClass.WARRIOR:
        return 'Knight of Gondor';
      case HeroClass.ROGUE:
        return 'Dúnedain Ranger / Elven Archer';
      case HeroClass.SORCERER:
        return 'Istari Wizard';
      case HeroClass.MONK:
        return 'Elven Lore-master';
      case HeroClass.BARD:
        return 'Minstrel of Rivendell';
      case HeroClass.BARBARIAN:
        return 'Dwarf Warrior of Erebor';
    }
  }
  if (mod === GameMod.VKD_MOD) {
    switch (heroClass) {
      case HeroClass.WARRIOR:
        return 'VKD Champion Knight';
      case HeroClass.ROGUE:
        return 'VKD Shadow Stalker';
      case HeroClass.SORCERER:
        return 'VKD Archon Mage';
      case HeroClass.MONK:
        return 'VKD Martial Master';
      case HeroClass.BARD:
        return 'VKD Blade Dancer';
      case HeroClass.BARBARIAN:
        return 'VKD Juggernaut Berserker';
    }
  }
  return HERO_CLASS_CONFIGS[heroClass].title;
}

export interface DiabloItem {
  id: string;
  itemId: number;
  name: string;
  baseType: string;
  quality: ItemQuality;
  prefix: string;
  suffix: string;
  durability: number;
  maxDurability: number;
  isIndestructible: boolean;
  charges: number;
  maxCharges: number;
  armorClass: number;
  minDamage: number;
  maxDamage: number;
  toHitBonus: number;
  damageBonus: number;
  strengthReq: number;
  magicReq: number;
  dexterityReq: number;
  fireResist: number;
  lightningResist: number;
  magicResist: number;
  allAttributesBonus: number;
  hitPointsBonus: number;
  manaBonus: number;
  extraDescription: string;
  gridWidth: number;
  gridHeight: number;
  gridX: number;
  gridY: number;
  modOrigin: GameMod;
  recommendedClasses: HeroClass[];
  defaultSlot?: EquipSlot;
  iSeed: number;
  itemIndex: number;
  bId: number;
  wValue: number;
  dwBuff: number;
}

export function randomISeed(): number {
  return Math.floor(Math.random() * 0x7ffffffe) + 1;
}

export function getItemFullTitle(item: DiabloItem): string {
  if (item.quality === ItemQuality.UNIQUE) {
    return item.name;
  }
  if (item.quality === ItemQuality.MAGIC) {
    const pre = item.prefix.trim() ? `${item.prefix} ` : '';
    const suf = item.suffix.trim() ? ` ${item.suffix}` : '';
    const combined = `${pre}${item.baseType}${suf}`.trim();
    return combined || item.name;
  }
  return item.name || item.baseType;
}

export function getInferredSlot(item: DiabloItem): EquipSlot | undefined {
  if (item.defaultSlot) return item.defaultSlot;
  const bt = item.baseType.toLowerCase();
  if (
    bt.includes('helm') ||
    bt.includes('cap') ||
    bt.includes('crown') ||
    bt.includes('hood')
  ) {
    return EquipSlot.HEAD;
  }
  if (
    bt.includes('mail') ||
    bt.includes('plate') ||
    bt.includes('armor') ||
    bt.includes('robe') ||
    bt.includes('cloak') ||
    bt.includes('leather')
  ) {
    return EquipSlot.TORSO;
  }
  if (bt.includes('shield') || bt.includes('buckler')) {
    return EquipSlot.RIGHT_HAND;
  }
  if (bt.includes('amulet') || bt.includes('phial')) {
    return EquipSlot.NECK;
  }
  if (bt.includes('ring')) {
    return EquipSlot.LEFT_RING;
  }
  if (
    bt.includes('potion') ||
    bt.includes('scroll') ||
    bt.includes('oil') ||
    bt.includes('rune')
  ) {
    return undefined;
  }
  return EquipSlot.LEFT_HAND;
}

export enum SpellSchool {
  FIRE = 'FIRE',
  LIGHTNING = 'LIGHTNING',
  ARCANE = 'ARCANE',
  FORBIDDEN = 'FORBIDDEN',
  HELLFIRE = 'HELLFIRE',
}

export const SPELL_SCHOOL_LABELS: Record<SpellSchool, string> = {
  [SpellSchool.FIRE]: 'Fire Magic',
  [SpellSchool.LIGHTNING]: 'Lightning Magic',
  [SpellSchool.ARCANE]: 'Arcane & Utility',
  [SpellSchool.FORBIDDEN]: 'Forbidden Arts',
  [SpellSchool.HELLFIRE]: 'Hellfire Spells',
};

export interface DiabloSpell {
  id: string;
  binaryIndex: number;
  name: string;
  school: SpellSchool;
  minLevel: number;
  maxLevel: number;
  manaCost: string;
  description: string;
}

export type DifficultyMode = 'Normal' | 'Nightmare' | 'Hell';

export interface HeroCharacter {
  name: string;
  heroClass: HeroClass;
  level: number;
  experience: number;
  gold: number;
  difficulty: DifficultyMode;
  dungeonLevel: number;

  isMultiplayer: boolean;
  multiplayerSlot: number;
  gameMod: GameMod;
  unlockedNightmare: boolean;
  unlockedHell: boolean;
  pvpKills: number;
  deaths: number;

  strength: number;
  baseStrength: number;
  magic: number;
  baseMagic: number;
  dexterity: number;
  baseDexterity: number;
  vitality: number;
  baseVitality: number;
  statPoints: number;

  life: number;
  maxLife: number;
  baseLife: number;
  mana: number;
  maxMana: number;
  baseMana: number;
  manaShieldActive: boolean;

  spellLevels: Record<string, number>;
  equipment: Partial<Record<EquipSlot, DiabloItem>>;
  inventory: DiabloItem[];
  belt: (DiabloItem | null)[];
  questsCompleted: number;
}

export enum EditorTab {
  HERO = 'HERO',
  STATS = 'STATS',
  SPELLS = 'SPELLS',
  INVENTORY = 'INVENTORY',
  ARMORY = 'ARMORY',
  SAVES = 'SAVES',
  AI_VAULT = 'AI_VAULT',
}

export interface SavedVaultHero {
  id: string;
  label: string;
  character: HeroCharacter;
  timestamp: string;
}

export interface MpqHeaderInfo {
  signature: string;
  headerSize: number;
  archiveSize: number;
  formatVersion: number;
  sectorSize: number;
  hashTableOffset: number;
  blockTableOffset: number;
  hashTableEntries: number;
  blockTableEntries: number;
  isValidMpq: boolean;
  detectedInternalFiles: string[];
}

export const LEVEL_XP_TABLE: readonly number[] = [
  0, 0, 2000, 4620, 8040, 12489, 18258, 25712, 35309, 47622,
  63364, 83419, 108879, 141086, 181683, 231075, 313656, 424067, 571190, 766569,
  1025156, 1366227, 1814568, 2401895, 3168651, 4166271, 5459523, 7130496, 9281874, 12042092,
  15571031, 20066900, 25774405, 32994399, 42095202, 53525811, 67831218, 85683411, 107909214, 135517105,
  169726868, 211996515, 264104272, 328221808, 406963404, 503417531, 621376848, 765419981, 940802380, 1154091557,
  1413867624,
];

export function xpForLevel(lvl: number): number {
  const clamped = Math.max(1, Math.min(50, lvl));
  return LEVEL_XP_TABLE[clamped] ?? 0;
}

export function levelForXp(xp: number): number {
  for (let i = 50; i >= 1; i--) {
    if (xp >= LEVEL_XP_TABLE[i]) return i;
  }
  return 1;
}
