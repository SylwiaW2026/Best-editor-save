import {
  DiabloItem,
  DifficultyMode,
  EquipSlot,
  GameMod,
  HERO_CLASS_CONFIGS,
  HeroCharacter,
  ItemQuality,
  heroClassFromIndex,
  randomISeed,
} from '../../types/diablo';
import {
  BINARY_SPELL_INDEX_TO_ID,
  SPELL_ID_TO_BINARY_INDEX,
} from '../../data/spells';
import { getItemById } from '../../data/armory';
import {
  codecDecode,
  codecEncode,
  getDevilutionPassword,
} from './diabloCodec';
import { readFileFromMpq, writeHeroToMpq } from './mpqArchive';

export const PLAYER_PACK_SIZE = 1266;
export const ITEM_PACK_SIZE = 19;
export const HP_MANA_SCALE_FACTOR = 64;

// Exact InvBody[7] slot order matching DevilutionX / pack.h
export const INV_BODY_SLOT_ORDER: readonly EquipSlot[] = [
  EquipSlot.HEAD,
  EquipSlot.LEFT_RING,
  EquipSlot.RIGHT_RING,
  EquipSlot.NECK,
  EquipSlot.LEFT_HAND,
  EquipSlot.RIGHT_HAND,
  EquipSlot.TORSO,
];

const OFFSET_PLR_LEVEL = 0x0b; // 11
const OFFSET_PX = 0x0c; // 12
const OFFSET_PY = 0x0d; // 13
const OFFSET_TARGX = 0x0e; // 14
const OFFSET_TARGY = 0x0f; // 15
const OFFSET_NAME = 0x10; // char pName[32]
const OFFSET_CLASS = 0x30; // 48
const OFFSET_BASE_STR = 0x31; // 49
const OFFSET_BASE_MAG = 0x32; // 50
const OFFSET_BASE_DEX = 0x33; // 51
const OFFSET_BASE_VIT = 0x34; // 52
const OFFSET_LEVEL = 0x35; // 53
const OFFSET_STAT_PTS = 0x36; // 54
const OFFSET_EXPERIENCE = 0x37; // 55
const OFFSET_GOLD = 0x3b; // 59
const OFFSET_HP_BASE = 0x3f; // 63
const OFFSET_MAX_HP_BASE = 0x43; // 67
const OFFSET_MANA_BASE = 0x47; // 71
const OFFSET_MAX_MANA_BASE = 0x4b; // 75
const OFFSET_SPL_LVL = 0x4f; // 79 (37 bytes)
const OFFSET_MEM_SPELLS = 0x74; // 116 (uint64)
const OFFSET_INV_BODY = 0x7c; // 124 (7 * 19 = 133 bytes)
const OFFSET_INV_LIST = 0x101; // 257 (40 * 19 = 760 bytes)
const OFFSET_INV_GRID = 0x3f9; // 1017 (40 bytes)
const OFFSET_NUM_INV = 0x421; // 1057
const OFFSET_SPD_LIST = 0x422; // 1058 (8 * 19 = 152 bytes)
const OFFSET_BATTLE_NET = 0x4bd; // 1213
const OFFSET_MANA_SHIELD = 0x4be; // 1214
const OFFSET_IS_HELLFIRE = 0x4c0; // 1216
const OFFSET_SPL_LVL2 = 0x4c4; // 1220 (10 bytes)
const OFFSET_DIFFICULTY = 0x4d6; // 1238

function parseItemPack(
  bytes: Uint8Array,
  view: DataView,
  offset: number,
  slotHint?: EquipSlot
): DiabloItem | null {
  if (offset + ITEM_PACK_SIZE > bytes.length) return null;
  const iSeed = view.getUint32(offset, true);
  const idx = view.getUint16(offset + 6, true);
  if (iSeed === 0 || idx === 0xffff) return null;
  const bId = bytes[offset + 8];
  const bDur = bytes[offset + 9];
  const bMDur = bytes[offset + 10];
  const bCh = bytes[offset + 11];
  const bMCh = bytes[offset + 12];
  const wValue = view.getUint16(offset + 13, true);
  const dwBuff = view.getUint32(offset + 15, true);

  const catalog = getItemById(idx);
  if (catalog && idx <= 170) {
    return {
      ...catalog,
      iSeed,
      bId,
      durability: bDur || catalog.durability,
      maxDurability: bMDur || catalog.maxDurability,
      charges: bCh,
      maxCharges: bMCh,
      wValue,
      dwBuff,
      defaultSlot: slotHint ?? catalog.defaultSlot,
    };
  }

  return {
    id: `native_item_${idx}_${iSeed.toString(16)}`,
    itemId: idx > 170 ? 0 : idx,
    name: `Item #${idx}`,
    baseType: slotHint ? slotHint : 'Gear',
    quality: ItemQuality.NORMAL,
    prefix: '',
    suffix: '',
    durability: bDur,
    maxDurability: bMDur,
    isIndestructible: bMDur === 255,
    charges: bCh,
    maxCharges: bMCh,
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
    extraDescription: `Binary ItemPack (ID ${idx}, Seed 0x${iSeed.toString(16)})`,
    gridWidth: 1,
    gridHeight: 1,
    gridX: -1,
    gridY: -1,
    modOrigin: GameMod.VANILLA_DIABLO,
    recommendedClasses: [],
    defaultSlot: slotHint,
    iSeed,
    itemIndex: idx,
    bId,
    wValue,
    dwBuff,
  };
}

function serializeItemPack(
  item: DiabloItem | null | undefined,
  out: Uint8Array,
  view: DataView,
  offset: number
): void {
  if (!item) {
    out.fill(0, offset, offset + ITEM_PACK_SIZE);
    view.setUint16(offset + 6, 0xffff, true);
    return;
  }

  out.fill(0, offset, offset + ITEM_PACK_SIZE);
  const seed = item.iSeed && item.iSeed !== 0 ? item.iSeed : randomISeed();
  view.setUint32(offset, seed >>> 0, true);

  let itemLevel = 1;
  let createInfo = (itemLevel & 0x3F);
  if (item.quality === ItemQuality.UNIQUE) {
    createInfo |= 0x200; // CF_UNIQUE
  }
  view.setUint16(offset + 4, createInfo, true);
  view.setUint16(offset + 6, item.itemId & 0xffff, true);
  out[offset + 8] = 1; // bId = 1 (Always identified so items never show up as unindentified/red garbage in game)
  
  const isInd = item.isIndestructible || item.maxDurability === 255;
  const dur = isInd ? 255 : (item.durability > 0 ? item.durability : 50);
  const mDur = isInd ? 255 : (item.maxDurability > 0 ? item.maxDurability : 50);
  out[offset + 9] = dur & 0xff;
  out[offset + 10] = mDur & 0xff;
  out[offset + 11] = item.charges & 0xff;
  out[offset + 12] = item.maxCharges & 0xff;
  view.setUint16(offset + 13, item.wValue & 0xffff, true);
  let dwBuff = item.dwBuff || 0;
  if (item.modOrigin === GameMod.HELLFIRE || item.modOrigin === GameMod.MIDDLE_EARTH || item.modOrigin === GameMod.VKD_MOD) {
      dwBuff |= 0x1; // CF_HELLFIRE
  }
  view.setUint32(offset + 15, dwBuff >>> 0, true);
}

export function parseNativePlayerPack(
  raw: Uint8Array,
  currentHero: HeroCharacter
): HeroCharacter {
  if (raw.length < PLAYER_PACK_SIZE) {
    throw new Error(
      `Hero payload too small: ${raw.length} bytes (expected >= ${PLAYER_PACK_SIZE}).`
    );
  }
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);

  // pName (0x10, 32 bytes null-terminated ASCII)
  let nameEnd = 0;
  while (nameEnd < 32 && raw[OFFSET_NAME + nameEnd] !== 0) {
    nameEnd++;
  }
  const parsedName = new TextDecoder('ascii')
    .decode(raw.subarray(OFFSET_NAME, OFFSET_NAME + nameEnd))
    .trim();

  const classIdx = raw[OFFSET_CLASS];
  const heroClass = heroClassFromIndex(classIdx);

  const baseStrength = raw[OFFSET_BASE_STR];
  const baseMagic = raw[OFFSET_BASE_MAG];
  const baseDexterity = raw[OFFSET_BASE_DEX];
  const baseVitality = raw[OFFSET_BASE_VIT];
  const level = Math.max(1, raw[OFFSET_LEVEL]);
  const statPoints = raw[OFFSET_STAT_PTS];
  const experience = view.getUint32(OFFSET_EXPERIENCE, true);
  const gold = Math.max(0, view.getInt32(OFFSET_GOLD, true));

  const hpBase = Math.max(1, Math.floor(view.getInt32(OFFSET_HP_BASE, true) / HP_MANA_SCALE_FACTOR));
  const maxHpBase = Math.max(1, Math.floor(view.getInt32(OFFSET_MAX_HP_BASE, true) / HP_MANA_SCALE_FACTOR));
  const manaBase = Math.max(0, Math.floor(view.getInt32(OFFSET_MANA_BASE, true) / HP_MANA_SCALE_FACTOR));
  const maxManaBase = Math.max(0, Math.floor(view.getInt32(OFFSET_MAX_MANA_BASE, true) / HP_MANA_SCALE_FACTOR));

  const spellLevels: Record<string, number> = {};
  for (let i = 0; i < 37; i++) {
    const lvl = raw[OFFSET_SPL_LVL + i];
    if (lvl > 0) {
      const id = BINARY_SPELL_INDEX_TO_ID[i];
      if (id) {
        spellLevels[id] = Math.max(1, Math.min(15, lvl));
      }
    }
  }

  const equipment: Partial<Record<EquipSlot, DiabloItem>> = {};
  for (let i = 0; i < INV_BODY_SLOT_ORDER.length; i++) {
    const slot = INV_BODY_SLOT_ORDER[i];
    const item = parseItemPack(raw, view, OFFSET_INV_BODY + i * ITEM_PACK_SIZE, slot);
    if (item) {
      equipment[slot] = item;
    }
  }

  const inventory: DiabloItem[] = [];
  for (let i = 0; i < 40; i++) {
    const item = parseItemPack(raw, view, OFFSET_INV_LIST + i * ITEM_PACK_SIZE);
    if (item) {
      inventory.push(item);
    }
  }

  const belt: (DiabloItem | null)[] = Array(8).fill(null);
  for (let i = 0; i < 8; i++) {
    belt[i] = parseItemPack(raw, view, OFFSET_SPD_LIST + i * ITEM_PACK_SIZE);
  }

  const dungeonLevel = Math.max(0, Math.min(24, raw[OFFSET_PLR_LEVEL]));
  const manaShieldActive = raw[OFFSET_MANA_SHIELD] !== 0;
  const isHellfireFlag = raw[OFFSET_IS_HELLFIRE] !== 0;
  const diffVal = view.getUint32(OFFSET_DIFFICULTY, true);
  const difficulty: DifficultyMode =
    diffVal === 2 ? 'Hell' : diffVal === 1 ? 'Nightmare' : 'Normal';

  return {
    ...currentHero,
    name: parsedName || 'Unnamed',
    heroClass,
    level,
    experience,
    gold,
    statPoints,
    strength: baseStrength,
    baseStrength,
    magic: baseMagic,
    baseMagic,
    dexterity: baseDexterity,
    baseDexterity,
    vitality: baseVitality,
    baseVitality,
    life: hpBase,
    maxLife: maxHpBase,
    baseLife: maxHpBase,
    mana: manaBase,
    maxMana: maxManaBase,
    baseMana: maxManaBase,
    manaShieldActive,
    dungeonLevel,
    difficulty,
    gameMod: isHellfireFlag ? GameMod.HELLFIRE : currentHero.gameMod,
    spellLevels,
    equipment,
    inventory,
    belt,
  };
}

export function createDefaultRawHero(hero: HeroCharacter): Uint8Array {
  const raw = new Uint8Array(PLAYER_PACK_SIZE);
  const view = new DataView(raw.buffer);
  // Town spawn defaults matching DevilutionX newbie template
  raw[OFFSET_PLR_LEVEL] = hero.dungeonLevel & 0xff;
  raw[OFFSET_PX] = 60;
  raw[OFFSET_PY] = 67;
  raw[OFFSET_TARGX] = 60;
  raw[OFFSET_TARGY] = 67;
  // Set empty item idx=0xFFFF across InvBody, InvList, and SpdList
  for (let i = 0; i < 7; i++) {
    view.setUint16(OFFSET_INV_BODY + i * ITEM_PACK_SIZE + 6, 0xffff, true);
  }
  for (let i = 0; i < 40; i++) {
    view.setUint16(OFFSET_INV_LIST + i * ITEM_PACK_SIZE + 6, 0xffff, true);
  }
  for (let i = 0; i < 8; i++) {
    view.setUint16(OFFSET_SPD_LIST + i * ITEM_PACK_SIZE + 6, 0xffff, true);
  }
  return patchNativePlayerPack(raw, hero);
}

export function patchNativePlayerPack(
  originalRaw: Uint8Array,
  hero: HeroCharacter
): Uint8Array {
  const raw =
    originalRaw.length >= PLAYER_PACK_SIZE
      ? originalRaw.slice()
      : new Uint8Array(PLAYER_PACK_SIZE);
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);

  // Raw Data Rule: only patch explicit fields; preserve all unknown/padding bytes
  // 1. pName (0x10, 32 bytes)
  raw.fill(0, OFFSET_NAME, OFFSET_NAME + 32);
  const cleanName = hero.name.slice(0, 31);
  for (let i = 0; i < cleanName.length; i++) {
    raw[OFFSET_NAME + i] = cleanName.charCodeAt(i) & 0x7f;
  }

  // 2. Class & Base stats
  const clsIdx = HERO_CLASS_CONFIGS[hero.heroClass].index;
  raw[OFFSET_CLASS] = clsIdx & 0xff;
  raw[OFFSET_BASE_STR] = Math.max(0, Math.min(255, hero.baseStrength));
  raw[OFFSET_BASE_MAG] = Math.max(0, Math.min(255, hero.baseMagic));
  raw[OFFSET_BASE_DEX] = Math.max(0, Math.min(255, hero.baseDexterity));
  raw[OFFSET_BASE_VIT] = Math.max(0, Math.min(255, hero.baseVitality));
  raw[OFFSET_LEVEL] = Math.max(1, Math.min(255, hero.level));
  raw[OFFSET_STAT_PTS] = Math.max(0, Math.min(255, hero.statPoints));

  view.setUint32(OFFSET_EXPERIENCE, hero.experience >>> 0, true);
  view.setInt32(OFFSET_GOLD, Math.max(0, Math.min(2147483647, hero.gold)), true);

  // 3. Fixed-point HP & Mana (* 64)
  view.setInt32(
    OFFSET_HP_BASE,
    Math.max(1, hero.life) * HP_MANA_SCALE_FACTOR,
    true
  );
  view.setInt32(
    OFFSET_MAX_HP_BASE,
    Math.max(1, hero.maxLife) * HP_MANA_SCALE_FACTOR,
    true
  );
  view.setInt32(
    OFFSET_MANA_BASE,
    Math.max(0, hero.mana) * HP_MANA_SCALE_FACTOR,
    true
  );
  view.setInt32(
    OFFSET_MAX_MANA_BASE,
    Math.max(0, hero.maxMana) * HP_MANA_SCALE_FACTOR,
    true
  );

  // 4. Spells & Memorized spell bitmask
  let memMask = 0n;
  raw.fill(0, OFFSET_SPL_LVL, OFFSET_SPL_LVL + 37);
  for (const [spellId, lvl] of Object.entries(hero.spellLevels)) {
    const binIdx = SPELL_ID_TO_BINARY_INDEX[spellId];
    if (binIdx !== undefined && binIdx >= 0 && binIdx < 37 && lvl > 0) {
      raw[OFFSET_SPL_LVL + binIdx] = Math.max(1, Math.min(15, lvl));
      memMask |= (1n << BigInt(binIdx));
    }
  }
  const memLo = Number(memMask & 0xffffffffn) >>> 0;
  const memHi = Number((memMask >> 32n) & 0xffffffffn) >>> 0;
  view.setUint32(OFFSET_MEM_SPELLS, memLo, true);
  view.setUint32(OFFSET_MEM_SPELLS + 4, memHi, true);

  // 5. InvBody[7]
  for (let i = 0; i < INV_BODY_SLOT_ORDER.length; i++) {
    const slot = INV_BODY_SLOT_ORDER[i];
    serializeItemPack(
      hero.equipment[slot],
      raw,
      view,
      OFFSET_INV_BODY + i * ITEM_PACK_SIZE
    );
  }

  // 6. InvList[40] & InvGrid[40] (10 cols x 4 rows)
  const invCount = Math.min(40, hero.inventory.length);
  const grid = new Int8Array(40);
  for (let i = 0; i < 40; i++) {
    const item = i < invCount ? hero.inventory[i] : null;
    serializeItemPack(
      item,
      raw,
      view,
      OFFSET_INV_LIST + i * ITEM_PACK_SIZE
    );
    if (item) {
      const w = Math.max(1, Math.min(2, item.gridWidth || 1));
      const h = Math.max(1, Math.min(3, item.gridHeight || 1));
      let placed = false;
      const tryPlace = (gx: number, gy: number): boolean => {
        if (gx < 0 || gy < 0 || gx + w > 10 || gy + h > 4) return false;
        for (let dy = 0; dy < h; dy++) {
          for (let dx = 0; dx < w; dx++) {
            if (grid[(gy + dy) * 10 + (gx + dx)] !== 0) return false;
          }
        }
        for (let dy = 0; dy < h; dy++) {
          for (let dx = 0; dx < w; dx++) {
            // Top-left anchor cell uses +(i+1), remaining cells use -(i+1)
            const isAnchor = dx === 0 && dy === h - 1;
            grid[(gy + dy) * 10 + (gx + dx)] = isAnchor ? i + 1 : -(i + 1);
          }
        }
        return true;
      };
      if (item.gridX >= 0 && item.gridY >= 0) {
        placed = tryPlace(item.gridX, item.gridY);
      }
      if (!placed) {
        outer: for (let gy = 0; gy <= 4 - h; gy++) {
          for (let gx = 0; gx <= 10 - w; gx++) {
            if (tryPlace(gx, gy)) {
              placed = true;
              break outer;
            }
          }
        }
      }
    }
  }
  for (let c = 0; c < 40; c++) {
    raw[OFFSET_INV_GRID + c] = grid[c] & 0xff;
  }
  raw[OFFSET_NUM_INV] = invCount;

  // 7. Belt SpdList[8]
  for (let i = 0; i < 8; i++) {
    serializeItemPack(
      hero.belt[i],
      raw,
      view,
      OFFSET_SPD_LIST + i * ITEM_PACK_SIZE
    );
  }

  // 8. Flags & difficulty
  raw[OFFSET_PLR_LEVEL] = Math.max(0, Math.min(24, hero.dungeonLevel));
  raw[OFFSET_BATTLE_NET] = hero.isMultiplayer ? 1 : 0;
  raw[OFFSET_MANA_SHIELD] = hero.manaShieldActive ? 1 : 0;
  raw[OFFSET_IS_HELLFIRE] = hero.gameMod === GameMod.HELLFIRE ? 1 : 0;
  const diffCode =
    hero.difficulty === 'Hell' ? 2 : hero.difficulty === 'Nightmare' ? 1 : 0;
  view.setUint32(OFFSET_DIFFICULTY, diffCode, true);

  return raw;
}

export interface ImportedSaveResult {
  rawHero: Uint8Array;
  isMultiplayer: boolean;
  isHellfire: boolean;
}

export function decodeHeroFromSaveBytes(
  bytes: Uint8Array,
  filename: string
): ImportedSaveResult {
  const lower = filename.toLowerCase();
  const isHellfire =
    lower.endsWith('.hsv') ||
    lower.includes('hellfire') ||
    lower.includes('hf');
  const isMultiplayer = lower.includes('multi');
  const isSpawn = lower.includes('spawn');

  const extracted = readFileFromMpq(bytes, 'hero');
  if (extracted.length === 0) {
    throw new Error("MPQ entry 'hero' is empty.");
  }

  // Try likely password first, then fallback across all DevilutionX password profiles
  const candidates: Array<{ mp: boolean; spawn: boolean }> = [
    { mp: isMultiplayer, spawn: isSpawn },
    { mp: !isMultiplayer, spawn: isSpawn },
    { mp: isMultiplayer, spawn: !isSpawn },
    { mp: !isMultiplayer, spawn: !isSpawn },
  ];

  for (const cand of candidates) {
    const pwd = getDevilutionPassword(cand.mp, cand.spawn);
    const decoded = codecDecode(extracted, pwd);
    if (decoded && decoded.length >= PLAYER_PACK_SIZE) {
      return {
        rawHero: decoded.slice(0, PLAYER_PACK_SIZE),
        isMultiplayer: cand.mp,
        isHellfire,
      };
    }
  }

  throw new Error(
    "Could not decode 'hero' entry (checksum mismatch across single/multiplayer profiles)."
  );
}

export function encodeSaveToMpqBytes(
  existingMpqBytes: Uint8Array | null,
  originalRawHero: Uint8Array | null,
  hero: HeroCharacter
): { mpqBytes: Uint8Array; patchedRawHero: Uint8Array } {
  const baseRaw =
    originalRawHero && originalRawHero.length >= PLAYER_PACK_SIZE
      ? originalRawHero
      : createDefaultRawHero(hero);

  const patchedRawHero = patchNativePlayerPack(baseRaw, hero);
  const password = getDevilutionPassword(hero.isMultiplayer, false);
  const encodedHero = codecEncode(patchedRawHero, password);
  const roundTrip = codecDecode(encodedHero, password);
  if (!roundTrip || roundTrip.length !== patchedRawHero.length) {
    throw new Error(
      'Hero save verification failed: the generated player data could not be decoded correctly.'
    );
  }
  for (let i = 0; i < roundTrip.length; i++) {
    if (roundTrip[i] !== patchedRawHero[i]) {
      throw new Error(
        'Hero save verification failed: encoded player data changed during verification.'
      );
    }
  }
  const mpqBytes = writeHeroToMpq(existingMpqBytes, encodedHero);

  return { mpqBytes, patchedRawHero };
}
0; i < roundTrip.length; i++) {
    if (roundTrip[i] !== patchedRawHero[i]) {
      throw new Error(
        'Hero save verification failed: encoded player data changed during verification.'
      );
    }
  }
  const mpqBytes = writeHeroToMpq(existingMpqBytes, encodedHero);

  return { mpqBytes, patchedRawHero };
}
