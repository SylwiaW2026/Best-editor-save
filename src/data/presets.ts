import {
  DiabloItem,
  EquipSlot,
  GameMod,
  HERO_CLASS_CONFIGS,
  HeroCharacter,
  HeroClass,
  ItemQuality,
  SavedVaultHero,
  randomISeed,
  xpForLevel,
} from '../types/diablo';
import { DIABLO_SPELLS_CATALOG } from './spells';
import { FULL_ITEM_LIBRARY, getFullRecommendedLoadout } from './armory';

function godlyItem(
  nameFragment: String,
  fallbackBaseType: string,
  slot?: EquipSlot
): DiabloItem {
  const frag = nameFragment.toLowerCase();
  const found = FULL_ITEM_LIBRARY.find((it) =>
    it.name.toLowerCase().includes(frag)
  );
  if (found) {
    return {
      ...found,
      id: `${found.id}_${slot || Math.random().toString(36).substring(2, 6)}`,
      iSeed: found.iSeed || randomISeed(),
    };
  }
  return {
    id: `fallback_${frag.replace(/[^a-z0-9]+/g, '_')}`,
    itemId: 100,
    name: `Fallback ${nameFragment}`,
    baseType: fallbackBaseType,
    quality: ItemQuality.UNIQUE,
    prefix: '',
    suffix: '',
    durability: 50,
    maxDurability: 50,
    isIndestructible: false,
    charges: 0,
    maxCharges: 0,
    armorClass: 0,
    minDamage: 0,
    maxDamage: 0,
    toHitBonus: 0,
    damageBonus: 0,
    strengthReq: 0,
    magicReq: 0,
    dexterityReq: 0,
    fireResist: 0,
    lightningResist: 0,
    magicResist: 0,
    allAttributesBonus: 0,
    hitPointsBonus: 0,
    manaBonus: 0,
    extraDescription: '',
    gridWidth: 1,
    gridHeight: 1,
    gridX: -1,
    gridY: -1,
    modOrigin: GameMod.VANILLA_DIABLO,
    recommendedClasses: [],
    defaultSlot: slot,
    iSeed: randomISeed(),
    itemIndex: 100,
    bId: 1,
    wValue: 0,
    dwBuff: 0,
  };
}

export function createStarterHero(
  heroClass: HeroClass,
  name = 'Hero'
): HeroCharacter {
  const cfg = HERO_CLASS_CONFIGS[heroClass];
  const starterSpells: Record<string, number> =
    heroClass === HeroClass.SORCERER
      ? { firebolt: 1, charged_bolt: 1 }
      : heroClass === HeroClass.ROGUE
        ? { identify: 1 }
        : heroClass === HeroClass.WARRIOR
          ? { healing: 1 }
          : {};

  return {
    name,
    heroClass,
    level: 1,
    experience: 0,
    gold: 250,
    difficulty: 'Normal',
    dungeonLevel: 0,
    isMultiplayer: false,
    multiplayerSlot: 0,
    gameMod: GameMod.HELLFIRE,
    unlockedNightmare: true,
    unlockedHell: true,
    pvpKills: 0,
    deaths: 0,
    strength: cfg.baseStrength,
    baseStrength: cfg.baseStrength,
    magic: cfg.baseMagic,
    baseMagic: cfg.baseMagic,
    dexterity: cfg.baseDexterity,
    baseDexterity: cfg.baseDexterity,
    vitality: cfg.baseVitality,
    baseVitality: cfg.baseVitality,
    statPoints: 0,
    life: cfg.baseHp,
    maxLife: cfg.baseHp,
    baseLife: cfg.baseHp,
    mana: cfg.baseMana,
    maxMana: cfg.baseMana,
    baseMana: cfg.baseMana,
    manaShieldActive: false,
    spellLevels: starterSpells,
    equipment: {},
    inventory: [],
    belt: Array<DiabloItem | null>(8).fill(null),
    questsCompleted: 0,
  };
}

export function createGodlyHero(
  heroClass: HeroClass,
  name = 'Archon'
): HeroCharacter {
  const cfg = HERO_CLASS_CONFIGS[heroClass];
  const allSpellsMax: Record<string, number> = {};
  for (const s of DIABLO_SPELLS_CATALOG) {
    allSpellsMax[s.id] = 15;
  }

  let godlyItems: Partial<Record<EquipSlot, DiabloItem>>;
  if (heroClass === HeroClass.WARRIOR) {
    godlyItems = {
      [EquipSlot.HEAD]: godlyItem('Royal Crest', 'Crown', EquipSlot.HEAD),
      [EquipSlot.TORSO]: godlyItem(
        'Godly Plate',
        'Full Plate Mail',
        EquipSlot.TORSO
      ),
      [EquipSlot.LEFT_HAND]: godlyItem(
        'Grandfather',
        'Great Sword',
        EquipSlot.LEFT_HAND
      ),
      [EquipSlot.RIGHT_HAND]: godlyItem(
        'Stormshield',
        'Gothic Shield',
        EquipSlot.RIGHT_HAND
      ),
      [EquipSlot.NECK]: godlyItem('Obsidian Amulet', 'Amulet', EquipSlot.NECK),
      [EquipSlot.LEFT_RING]: godlyItem(
        'Obsidian Ring',
        'Ring',
        EquipSlot.LEFT_RING
      ),
      [EquipSlot.RIGHT_RING]: godlyItem(
        "Dragon's Ring",
        'Ring',
        EquipSlot.RIGHT_RING
      ),
    };
  } else if (heroClass === HeroClass.ROGUE) {
    godlyItems = {
      [EquipSlot.HEAD]: godlyItem('Veil of Steel', 'Great Helm', EquipSlot.HEAD),
      [EquipSlot.TORSO]: godlyItem(
        'Demonspike',
        'Full Plate Mail',
        EquipSlot.TORSO
      ),
      [EquipSlot.LEFT_HAND]: godlyItem(
        'Windforce',
        'Long War Bow',
        EquipSlot.LEFT_HAND
      ),
      [EquipSlot.NECK]: godlyItem('Obsidian Amulet', 'Amulet', EquipSlot.NECK),
      [EquipSlot.LEFT_RING]: godlyItem(
        'Obsidian Ring',
        'Ring',
        EquipSlot.LEFT_RING
      ),
      [EquipSlot.RIGHT_RING]: godlyItem(
        'Obsidian Ring',
        'Ring',
        EquipSlot.RIGHT_RING
      ),
    };
  } else if (heroClass === HeroClass.SORCERER) {
    godlyItems = {
      [EquipSlot.HEAD]: godlyItem('Thinking Cap', 'Skull Cap', EquipSlot.HEAD),
      [EquipSlot.TORSO]: godlyItem(
        "Naj's Light Plate",
        'Light Plate',
        EquipSlot.TORSO
      ),
      [EquipSlot.LEFT_HAND]: godlyItem(
        "Arch-Angel's",
        'War Staff',
        EquipSlot.LEFT_HAND
      ),
      [EquipSlot.NECK]: godlyItem('Obsidian Amulet', 'Amulet', EquipSlot.NECK),
      [EquipSlot.LEFT_RING]: godlyItem(
        "Dragon's Ring",
        'Ring',
        EquipSlot.LEFT_RING
      ),
      [EquipSlot.RIGHT_RING]: godlyItem(
        'Obsidian Ring',
        'Ring',
        EquipSlot.RIGHT_RING
      ),
    };
  } else {
    godlyItems = getFullRecommendedLoadout(heroClass, GameMod.HELLFIRE);
  }

  return {
    name,
    heroClass,
    level: 50,
    experience: xpForLevel(50),
    gold: 999999,
    difficulty: 'Hell',
    dungeonLevel: 16,
    isMultiplayer: false,
    multiplayerSlot: 0,
    gameMod: GameMod.HELLFIRE,
    unlockedNightmare: true,
    unlockedHell: true,
    pvpKills: 0,
    deaths: 0,
    strength: cfg.maxStrength,
    baseStrength: cfg.maxStrength,
    magic: cfg.maxMagic,
    baseMagic: cfg.maxMagic,
    dexterity: cfg.maxDexterity,
    baseDexterity: cfg.maxDexterity,
    vitality: cfg.maxVitality,
    baseVitality: cfg.maxVitality,
    statPoints: 50,
    life: 650,
    maxLife: 650,
    baseLife: 450,
    mana: 700,
    maxMana: 700,
    baseMana: 500,
    manaShieldActive: true,
    spellLevels: allSpellsMax,
    equipment: godlyItems,
    inventory: [
      godlyItem("King's Sword", 'Bastard Sword', EquipSlot.LEFT_HAND),
      godlyItem("Naj's Puzzler", 'Long Staff', EquipSlot.LEFT_HAND),
      godlyItem('Full Rejuvenation', 'Potion'),
    ],
    belt: [
      godlyItem('Full Rejuvenation', 'Potion'),
      godlyItem('Full Rejuvenation', 'Potion'),
      null,
      null,
      null,
      null,
      null,
      null,
    ],
    questsCompleted: 16,
  };
}

export const DEFAULT_VAULT_HEROES: SavedVaultHero[] = [
  {
    id: 'preset_mp_warrior',
    label: 'Godly MP Warrior Lv50 (multi_0.sv)',
    character: {
      ...createGodlyHero(HeroClass.WARRIOR, 'Sir Aidan'),
      isMultiplayer: true,
      multiplayerSlot: 0,
      gameMod: GameMod.VANILLA_DIABLO,
    },
    timestamp: 'Multiplayer Preset',
  },
  {
    id: 'preset_aragorn',
    label: 'Aragorn (Middle Earth Mod)',
    character: {
      ...createGodlyHero(HeroClass.WARRIOR, 'Aragorn'),
      gameMod: GameMod.MIDDLE_EARTH,
      equipment: getFullRecommendedLoadout(
        HeroClass.WARRIOR,
        GameMod.MIDDLE_EARTH
      ),
    },
    timestamp: 'Middle Earth Preset',
  },
  {
    id: 'preset_vkd_barbarian',
    label: 'VKD Berserker Lv60 (VKDMod)',
    character: {
      ...createGodlyHero(HeroClass.BARBARIAN, 'Kragor'),
      level: 60,
      gameMod: GameMod.VKD_MOD,
      equipment: getFullRecommendedLoadout(
        HeroClass.BARBARIAN,
        GameMod.VKD_MOD
      ),
    },
    timestamp: 'VKDMod Preset',
  },
  {
    id: 'preset_archmage',
    label: 'Archmage Sorcerer Lv50',
    character: createGodlyHero(HeroClass.SORCERER, 'Jazreth'),
    timestamp: 'Hellfire Preset',
  },
  {
    id: 'preset_shadow_rogue',
    label: 'Shadow Rogue Lv50',
    character: {
      ...createGodlyHero(HeroClass.ROGUE, 'Moreina'),
      gameMod: GameMod.VANILLA_DIABLO,
    },
    timestamp: 'Classic Preset',
  },
];
