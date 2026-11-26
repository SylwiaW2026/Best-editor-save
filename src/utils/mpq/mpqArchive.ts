import { MpqHeaderInfo } from '../../types/diablo';
import { pkwareCompress, pkwareDecompress } from './pkware';

const MPQ_MAGIC = 0x1a51504d; // "MPQ\x1A"
const HASH_ENTRIES_COUNT = 2048;
const BLOCK_ENTRIES_COUNT = 2048;
const MPQ_HEADER_PAD_SIZE = 104; // sizeof(MpqFileHeader) in mpq_common.hpp
const BLOCK_TABLE_BYTE_SIZE = BLOCK_ENTRIES_COUNT * 16;
const HASH_TABLE_BYTE_SIZE = HASH_ENTRIES_COUNT * 16;
const DATA_START_OFFSET = MPQ_HEADER_PAD_SIZE + BLOCK_TABLE_BYTE_SIZE + HASH_TABLE_BYTE_SIZE; // 65640
const BLOCK_SIZE_FACTOR = 3;
const SECTOR_SIZE = 512 << BLOCK_SIZE_FACTOR; // 4096

const HASH_NULL_BLOCK = 0xffffffff;
const HASH_DELETED_BLOCK = 0xfffffffe;

const FLAG_IMPLODE = 0x00000100;
const FLAG_COMPRESS = 0x00000200;
const FLAG_ENCRYPTED = 0x00010000;
const FLAG_FIX_KEY = 0x00020000;
const FLAG_SINGLE_UNIT = 0x01000000;
const FLAG_EXISTS = 0x80000000;

let stormCryptTable: Uint32Array | null = null;

function getStormCryptTable(): Uint32Array {
  if (stormCryptTable) return stormCryptTable;
  const table = new Uint32Array(0x500);
  let seed = 0x00100001;
  for (let index1 = 0; index1 < 0x100; index1++) {
    let index2 = index1;
    for (let i = 0; i < 5; i++, index2 += 0x100) {
      seed = (seed * 125 + 3) % 0x2aaaab;
      const temp1 = ((seed & 0xffff) << 0x10) >>> 0;
      seed = (seed * 125 + 3) % 0x2aaaab;
      const temp2 = seed & 0xffff;
      table[index2] = (temp1 | temp2) >>> 0;
    }
  }
  stormCryptTable = table;
  return table;
}

export function mpqHashString(str: string, hashType: number): number {
  const table = getStormCryptTable();
  let seed1 = 0x7fed7fed >>> 0;
  let seed2 = 0xeeeeeeee >>> 0;

  for (let i = 0; i < str.length; i++) {
    let ch = str.charCodeAt(i) & 0xff;
    if (ch >= 0x61 && ch <= 0x7a) {
      ch -= 0x20; // ASCII uppercase
    }
    seed1 = (table[(hashType << 8) + ch] ^ ((seed1 + seed2) >>> 0)) >>> 0;
    seed2 = (ch + seed1 + seed2 + ((seed2 << 5) >>> 0) + 3) >>> 0;
  }
  return seed1 >>> 0;
}

function decryptU32Block(data: Uint32Array, key: number): void {
  const table = getStormCryptTable();
  let seed1 = key >>> 0;
  let seed2 = 0xeeeeeeee >>> 0;

  for (let i = 0; i < data.length; i++) {
    seed2 = (seed2 + table[0x400 + (seed1 & 0xff)]) >>> 0;
    const ch = (data[i] ^ ((seed1 + seed2) >>> 0)) >>> 0;
    seed1 =
      ((((((~seed1 << 0x15) >>> 0) + 0x11111111) >>> 0) |
        (seed1 >>> 0x0b)) >>>
      0);
    seed2 = (ch + seed2 + ((seed2 << 5) >>> 0) + 3) >>> 0;
    data[i] = ch;
  }
}

function encryptU32Block(data: Uint32Array, key: number): void {
  const table = getStormCryptTable();
  let seed1 = key >>> 0;
  let seed2 = 0xeeeeeeee >>> 0;

  for (let i = 0; i < data.length; i++) {
    seed2 = (seed2 + table[0x400 + (seed1 & 0xff)]) >>> 0;
    const ch = data[i] >>> 0;
    data[i] = (ch ^ ((seed1 + seed2) >>> 0)) >>> 0;
    seed1 =
      ((((((~seed1 << 0x15) >>> 0) + 0x11111111) >>> 0) |
        (seed1 >>> 0x0b)) >>>
      0);
    seed2 = (ch + seed2 + ((seed2 << 5) >>> 0) + 3) >>> 0;
  }
}

function bytesToU32LE(bytes: Uint8Array): Uint32Array {
  const len = Math.floor(bytes.length / 4);
  const view = new DataView(bytes.buffer, bytes.byteOffset, len * 4);
  const out = new Uint32Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = view.getUint32(i * 4, true);
  }
  return out;
}

function u32LEToBytes(u32: Uint32Array): Uint8Array {
  const out = new Uint8Array(u32.length * 4);
  const view = new DataView(out.buffer);
  for (let i = 0; i < u32.length; i++) {
    view.setUint32(i * 4, u32[i], true);
  }
  return out;
}

const HASH_TABLE_KEY = () => mpqHashString('(hash table)', 3);
const BLOCK_TABLE_KEY = () => mpqHashString('(block table)', 3);

interface ParsedHashEntry {
  hashA: number;
  hashB: number;
  locale: number;
  platform: number;
  block: number;
}

interface ParsedBlockEntry {
  offset: number;
  packedSize: number;
  unpackedSize: number;
  flags: number;
}

interface ParsedMpqTables {
  sectorSize: number;
  hashTable: ParsedHashEntry[];
  blockTable: ParsedBlockEntry[];
}

function parseMpqTables(mpqBytes: Uint8Array): ParsedMpqTables {
  if (mpqBytes.length < 32) {
    throw new Error('Archive too small to contain MPQ header.');
  }
  const view = new DataView(
    mpqBytes.buffer,
    mpqBytes.byteOffset,
    mpqBytes.byteLength
  );
  const magic = view.getUint32(0, true);
  if (magic !== MPQ_MAGIC) {
    throw new Error('Invalid MPQ signature (expected MPQ\\x1A).');
  }

  const blockSizeFactor = view.getUint16(14, true);
  const sectorSize = 512 << blockSizeFactor;
  const hashEntriesOffset = view.getUint32(16, true);
  const blockEntriesOffset = view.getUint32(20, true);
  const hashEntriesCount = view.getUint32(24, true);
  const blockEntriesCount = view.getUint32(28, true);

  if (
    hashEntriesOffset + hashEntriesCount * 16 > mpqBytes.length ||
    blockEntriesOffset + blockEntriesCount * 16 > mpqBytes.length
  ) {
    throw new Error('MPQ hash/block table extends beyond archive size.');
  }

  const rawHash = mpqBytes.slice(
    hashEntriesOffset,
    hashEntriesOffset + hashEntriesCount * 16
  );
  const hashU32 = bytesToU32LE(rawHash);
  decryptU32Block(hashU32, HASH_TABLE_KEY());
  const decHash = u32LEToBytes(hashU32);
  const hashView = new DataView(decHash.buffer);

  const hashTable: ParsedHashEntry[] = [];
  for (let i = 0; i < hashEntriesCount; i++) {
    const off = i * 16;
    hashTable.push({
      hashA: hashView.getUint32(off, true),
      hashB: hashView.getUint32(off + 4, true),
      locale: hashView.getUint16(off + 8, true),
      platform: hashView.getUint16(off + 10, true),
      block: hashView.getUint32(off + 12, true),
    });
  }

  const rawBlock = mpqBytes.slice(
    blockEntriesOffset,
    blockEntriesOffset + blockEntriesCount * 16
  );
  const blockU32 = bytesToU32LE(rawBlock);
  decryptU32Block(blockU32, BLOCK_TABLE_KEY());
  const decBlock = u32LEToBytes(blockU32);
  const blockView = new DataView(decBlock.buffer);

  const blockTable: ParsedBlockEntry[] = [];
  for (let i = 0; i < blockEntriesCount; i++) {
    const off = i * 16;
    blockTable.push({
      offset: blockView.getUint32(off, true),
      packedSize: blockView.getUint32(off + 4, true),
      unpackedSize: blockView.getUint32(off + 8, true),
      flags: blockView.getUint32(off + 12, true),
    });
  }

  return { sectorSize, hashTable, blockTable };
}

function findHashIndex(
  hashTable: ParsedHashEntry[],
  filename: string
): number {
  const count = hashTable.length;
  if (count === 0) return -1;
  const h0 = mpqHashString(filename, 0);
  const hA = mpqHashString(filename, 1);
  const hB = mpqHashString(filename, 2);

  let idx = h0 % count;
  for (let i = 0; i < count; i++) {
    const entry = hashTable[idx];
    if (entry.block === HASH_NULL_BLOCK) break;
    if (
      entry.block !== HASH_DELETED_BLOCK &&
      entry.hashA === hA &&
      entry.hashB === hB
    ) {
      return idx;
    }
    idx = (idx + 1) % count;
  }
  return -1;
}

export function readFileFromMpq(
  mpqBytes: Uint8Array,
  filename: string
): Uint8Array {
  const { sectorSize, hashTable, blockTable } = parseMpqTables(mpqBytes);
  const hIdx = findHashIndex(hashTable, filename);
  if (hIdx < 0) {
    throw new Error(`MPQ entry '${filename}' was not found.`);
  }
  const blockIdx = hashTable[hIdx].block;
  const block = blockTable[blockIdx];
  if (!block || (block.flags & FLAG_EXISTS) === 0) {
    throw new Error(`MPQ block for '${filename}' does not exist.`);
  }
  if (block.unpackedSize === 0) {
    return new Uint8Array(0);
  }
  if (block.offset + block.packedSize > mpqBytes.length) {
    throw new Error(`MPQ block for '${filename}' exceeds file bounds.`);
  }

  const blockBytes = mpqBytes.subarray(
    block.offset,
    block.offset + block.packedSize
  );
  const isEncrypted = (block.flags & FLAG_ENCRYPTED) !== 0;
  let fileKey = 0;
  if (isEncrypted) {
    const slash = Math.max(
      filename.lastIndexOf('\\'),
      filename.lastIndexOf('/')
    );
    const baseName = slash >= 0 ? filename.slice(slash + 1) : filename;
    fileKey = mpqHashString(baseName, 3);
    if ((block.flags & FLAG_FIX_KEY) !== 0) {
      fileKey = (((fileKey + block.offset) >>> 0) ^ block.unpackedSize) >>> 0;
    }
  }

  const decompressSector = (
    sectorRaw: Uint8Array,
    expectedSize: number,
    compressedFlag: boolean
  ): Uint8Array => {
    if (!compressedFlag || sectorRaw.length >= expectedSize) {
      return sectorRaw.slice(0, expectedSize);
    }
    if ((block.flags & FLAG_IMPLODE) !== 0) {
      const dec = pkwareDecompress(sectorRaw, expectedSize);
      if (!dec) {
        throw new Error(`PKWare explode failed for '${filename}'.`);
      }
      return dec;
    }
    if ((block.flags & FLAG_COMPRESS) !== 0) {
      const compType = sectorRaw[0];
      if (compType === 0x08) {
        const dec = pkwareDecompress(sectorRaw.subarray(1), expectedSize);
        if (!dec) {
          throw new Error(`PKWare multi-compress explode failed for '${filename}'.`);
        }
        return dec;
      }
      throw new Error(`Unsupported MPQ compression byte 0x${compType.toString(16)}.`);
    }
    return sectorRaw.slice(0, expectedSize);
  };

  if ((block.flags & FLAG_SINGLE_UNIT) !== 0) {
    const unit = blockBytes.slice();
    if (isEncrypted && unit.length >= 4) {
      const u32 = bytesToU32LE(unit);
      decryptU32Block(u32, fileKey);
      unit.set(u32LEToBytes(u32), 0);
    }
    const isCompressed =
      (block.flags & (FLAG_IMPLODE | FLAG_COMPRESS)) !== 0 &&
      block.packedSize < block.unpackedSize;
    return decompressSector(unit, block.unpackedSize, isCompressed);
  }

  const isCompressed = (block.flags & (FLAG_IMPLODE | FLAG_COMPRESS)) !== 0;
  if (!isCompressed && block.packedSize === block.unpackedSize) {
    const out = blockBytes.slice();
    if (isEncrypted) {
      const numSectors = Math.ceil(block.unpackedSize / sectorSize);
      for (let s = 0; s < numSectors; s++) {
        const start = s * sectorSize;
        const end = Math.min(start + sectorSize, out.length);
        const slice = out.subarray(start, end);
        if (slice.length >= 4) {
          const u32 = bytesToU32LE(slice);
          decryptU32Block(u32, (fileKey + s) >>> 0);
          out.set(u32LEToBytes(u32), start);
        }
      }
    }
    return out;
  }

  const numSectors = Math.ceil(block.unpackedSize / sectorSize);
  const offsetTableSize = (numSectors + 1) * 4;
  if (blockBytes.length < offsetTableSize) {
    throw new Error(`MPQ sector offset table truncated for '${filename}'.`);
  }

  const rawOffsets = blockBytes.slice(0, offsetTableSize);
  const offsetU32 = bytesToU32LE(rawOffsets);
  if (isEncrypted) {
    decryptU32Block(offsetU32, (fileKey - 1) >>> 0);
  }

  const out = new Uint8Array(block.unpackedSize);
  let writePos = 0;
  for (let s = 0; s < numSectors; s++) {
    const sStart = offsetU32[s];
    const sEnd = offsetU32[s + 1];
    if (sEnd < sStart || sEnd > blockBytes.length) {
      throw new Error(`Invalid sector offset in '${filename}' sector ${s}.`);
    }
    const expectedUnpacked = Math.min(
      sectorSize,
      block.unpackedSize - s * sectorSize
    );
    const sectorRaw = blockBytes.slice(sStart, sEnd);
    if (isEncrypted && sectorRaw.length >= 4) {
      const u32 = bytesToU32LE(sectorRaw);
      decryptU32Block(u32, (fileKey + s) >>> 0);
      sectorRaw.set(u32LEToBytes(u32), 0);
    }
    const dec = decompressSector(sectorRaw, expectedUnpacked, isCompressed);
    out.set(dec, writePos);
    writePos += dec.length;
  }
  return out;
}

function packDevilutionFile(fileData: Uint8Array): Uint8Array {
  const fileSize = fileData.length;
  const numSectors = Math.ceil(fileSize / SECTOR_SIZE);
  const offsetTableByteSize = (numSectors + 1) * 4;
  const offsets = new Uint32Array(numSectors + 1);
  const compressedSectors: Uint8Array[] = [];

  let destSize = offsetTableByteSize;
  for (let s = 0; s < numSectors; s++) {
    const start = s * SECTOR_SIZE;
    const end = Math.min(start + SECTOR_SIZE, fileSize);
    const sector = fileData.subarray(start, end);
    const compressed = pkwareCompress(sector);
    offsets[s] = destSize >>> 0;
    compressedSectors.push(compressed);
    destSize += compressed.length;
  }
  offsets[numSectors] = destSize >>> 0;

  const out = new Uint8Array(destSize);
  const outView = new DataView(out.buffer);
  for (let i = 0; i <= numSectors; i++) {
    outView.setUint32(i * 4, offsets[i], true);
  }
  let pos = offsetTableByteSize;
  for (const sec of compressedSectors) {
    out.set(sec, pos);
    pos += sec.length;
  }
  return out;
}

export function writeHeroToMpq(
  existingMpqBytes: Uint8Array | null,
  encodedHeroBytes: Uint8Array
): Uint8Array {
  const hashTable = Array.from({ length: HASH_ENTRIES_COUNT }, () => ({
    hashA: 0xffffffff,
    hashB: 0xffffffff,
    locale: 0xffff,
    platform: 0xffff,
    block: HASH_NULL_BLOCK,
  }));

  const blockTable = Array.from({ length: BLOCK_ENTRIES_COUNT }, () => ({
    offset: 0,
    packedSize: 0,
    unpackedSize: 0,
    flags: 0,
  }));

  const dataSegments: Uint8Array[] = [];
  let cursor = DATA_START_OFFSET;

  // Preserve all non-"hero" blocks from the imported MPQ archive (game, quests, etc.)
  if (existingMpqBytes && existingMpqBytes.length >= 32) {
    try {
      const parsed = parseMpqTables(existingMpqBytes);
      const heroHashA = mpqHashString('hero', 1);
      const heroHashB = mpqHashString('hero', 2);
      const blockRemap = new Map<number, number>();
      let nextBlockIdx = 0;

      for (let h = 0; h < Math.min(parsed.hashTable.length, HASH_ENTRIES_COUNT); h++) {
        const entry = parsed.hashTable[h];
        if (entry.block === HASH_NULL_BLOCK) continue;
        if (entry.block === HASH_DELETED_BLOCK) {
          hashTable[h].block = HASH_DELETED_BLOCK;
          continue;
        }
        // Skip old "hero" entry (we will write the updated one below)
        if (entry.hashA === heroHashA && entry.hashB === heroHashB) {
          hashTable[h].block = HASH_DELETED_BLOCK;
          continue;
        }
        const oldBlk = parsed.blockTable[entry.block];
        if (
          !oldBlk ||
          (oldBlk.flags & FLAG_EXISTS) === 0 ||
          oldBlk.offset + oldBlk.packedSize > existingMpqBytes.length
        ) {
          continue;
        }

        let mappedIdx = blockRemap.get(entry.block);
        if (mappedIdx === undefined) {
          mappedIdx = nextBlockIdx++;
          if (mappedIdx >= BLOCK_ENTRIES_COUNT - 2) break;
          const payload = existingMpqBytes.slice(
            oldBlk.offset,
            oldBlk.offset + oldBlk.packedSize
          );
          blockTable[mappedIdx] = {
            offset: cursor,
            packedSize: payload.length,
            unpackedSize: oldBlk.unpackedSize,
            flags: oldBlk.flags,
          };
          dataSegments.push(payload);
          cursor += payload.length;
          blockRemap.set(entry.block, mappedIdx);
        }

        hashTable[h] = {
          hashA: entry.hashA,
          hashB: entry.hashB,
          locale: entry.locale,
          platform: entry.platform,
          block: mappedIdx,
        };
      }
    } catch {
      // Fallback to clean DevilutionX MPQ container if imported bytes had non-standard layout
    }
  }

  // Write the updated "hero" entry
  const packedHero = packDevilutionFile(encodedHeroBytes);
  let heroBlockIdx = -1;
  for (let i = 0; i < BLOCK_ENTRIES_COUNT; i++) {
    const b = blockTable[i];
    if (b.offset === 0 && b.packedSize === 0 && b.unpackedSize === 0 && b.flags === 0) {
      heroBlockIdx = i;
      break;
    }
  }
  if (heroBlockIdx < 0) {
    throw new Error('Out of free MPQ block entries.');
  }

  blockTable[heroBlockIdx] = {
    offset: cursor,
    packedSize: packedHero.length,
    unpackedSize: encodedHeroBytes.length,
    flags: FLAG_EXISTS | FLAG_IMPLODE,
  };
  dataSegments.push(packedHero);
  cursor += packedHero.length;

  const h0 = mpqHashString('hero', 0);
  const hA = mpqHashString('hero', 1);
  const hB = mpqHashString('hero', 2);
  let hIdx = h0 & 0x7ff;
  let placed = false;
  for (let i = 0; i < HASH_ENTRIES_COUNT; i++) {
    if (
      hashTable[hIdx].block === HASH_NULL_BLOCK ||
      hashTable[hIdx].block === HASH_DELETED_BLOCK
    ) {
      hashTable[hIdx] = {
        hashA: hA,
        hashB: hB,
        locale: 0,
        platform: 0,
        block: heroBlockIdx,
      };
      placed = true;
      break;
    }
    hIdx = (hIdx + 1) & 0x7ff;
  }
  if (!placed) {
    throw new Error('Out of MPQ hash table space.');
  }

  // Assemble final archive bytes
  const out = new Uint8Array(cursor);
  const hdrView = new DataView(out.buffer);
  hdrView.setUint32(0, MPQ_MAGIC, true);
  hdrView.setUint32(4, 32, true); // headerSize
  hdrView.setUint32(8, cursor, true); // fileSize
  hdrView.setUint16(12, 0, true); // version
  hdrView.setUint16(14, BLOCK_SIZE_FACTOR, true);
  hdrView.setUint32(16, MPQ_HEADER_PAD_SIZE + BLOCK_TABLE_BYTE_SIZE, true); // hashEntriesOffset
  hdrView.setUint32(20, MPQ_HEADER_PAD_SIZE, true); // blockEntriesOffset
  hdrView.setUint32(24, HASH_ENTRIES_COUNT, true);
  hdrView.setUint32(28, BLOCK_ENTRIES_COUNT, true);

  // Serialize & encrypt block table
  const blkBytes = new Uint8Array(BLOCK_TABLE_BYTE_SIZE);
  const blkView = new DataView(blkBytes.buffer);
  for (let i = 0; i < BLOCK_ENTRIES_COUNT; i++) {
    const off = i * 16;
    const b = blockTable[i];
    blkView.setUint32(off, b.offset, true);
    blkView.setUint32(off + 4, b.packedSize, true);
    blkView.setUint32(off + 8, b.unpackedSize, true);
    blkView.setUint32(off + 12, b.flags, true);
  }
  const blkU32 = bytesToU32LE(blkBytes);
  encryptU32Block(blkU32, BLOCK_TABLE_KEY());
  out.set(u32LEToBytes(blkU32), MPQ_HEADER_PAD_SIZE);

  // Serialize & encrypt hash table
  const hshBytes = new Uint8Array(HASH_TABLE_BYTE_SIZE);
  const hshView = new DataView(hshBytes.buffer);
  for (let i = 0; i < HASH_ENTRIES_COUNT; i++) {
    const off = i * 16;
    const h = hashTable[i];
    hshView.setUint32(off, h.hashA, true);
    hshView.setUint32(off + 4, h.hashB, true);
    hshView.setUint16(off + 8, h.locale, true);
    hshView.setUint16(off + 10, h.platform, true);
    hshView.setUint32(off + 12, h.block, true);
  }
  const hshU32 = bytesToU32LE(hshBytes);
  encryptU32Block(hshU32, HASH_TABLE_KEY());
  out.set(u32LEToBytes(hshU32), MPQ_HEADER_PAD_SIZE + BLOCK_TABLE_BYTE_SIZE);

  // Write data blocks
  let writePos = DATA_START_OFFSET;
  for (const seg of dataSegments) {
    out.set(seg, writePos);
    writePos += seg.length;
  }

  return out;
}

const KNOWN_INTERNAL_FILENAMES = [
  'hero',
  'game',
  'quests',
  'level0',
  'level1',
  'level2',
  'level3',
  'level4',
  'level5',
  'level6',
  'level7',
  'level8',
  'level9',
  'level10',
  'level11',
  'level12',
  'level13',
  'level14',
  'level15',
  'level16',
  'level17',
  'level18',
  'level19',
  'level20',
  'level21',
  'level22',
  'level23',
  'level24',
];

export function analyzeMpqHeader(bytes: Uint8Array): MpqHeaderInfo {
  if (bytes.length < 32) {
    return {
      signature: 'Too small',
      headerSize: 0,
      archiveSize: bytes.length,
      formatVersion: 0,
      sectorSize: 0,
      hashTableOffset: 0,
      blockTableOffset: 0,
      hashTableEntries: 0,
      blockTableEntries: 0,
      isValidMpq: false,
      detectedInternalFiles: [],
    };
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = view.getUint32(0, true);

  if (magic !== MPQ_MAGIC) {
    const isHero = bytes.length >= 1266;
    return {
      signature: isHero ? 'RAW_HERO' : 'UNKNOWN',
      headerSize: 0,
      archiveSize: bytes.length,
      formatVersion: 0,
      sectorSize: 0,
      hashTableOffset: 0,
      blockTableOffset: 0,
      hashTableEntries: 0,
      blockTableEntries: 0,
      isValidMpq: false,
      detectedInternalFiles: isHero ? ['hero'] : [],
    };
  }

  const headerSize = view.getUint32(4, true);
  const archiveSize = view.getUint32(8, true);
  const formatVersion = view.getUint16(12, true);
  const sectorSizeShift = view.getUint16(14, true);
  const sectorSize = 512 << sectorSizeShift;
  const hashTableOffset = view.getUint32(16, true);
  const blockTableOffset = view.getUint32(20, true);
  const hashTableEntries = view.getUint32(24, true);
  const blockTableEntries = view.getUint32(28, true);

  let detected: string[] = ['hero', 'game', 'quests'];
  try {
    const tables = parseMpqTables(bytes);
    const foundNames = KNOWN_INTERNAL_FILENAMES.filter(
      (name) => findHashIndex(tables.hashTable, name) >= 0
    );
    if (foundNames.length > 0) {
      detected = foundNames;
    }
  } catch {
    // Fallback list
  }

  return {
    signature: 'MPQ\\x1a',
    headerSize,
    archiveSize,
    formatVersion,
    sectorSize,
    hashTableOffset,
    blockTableOffset,
    hashTableEntries,
    blockTableEntries,
    isValidMpq: true,
    detectedInternalFiles: detected,
  };
}

export function formatHexDump(bytes: Uint8Array, maxLines = 32): string {
  const lines: string[] = [];
  const totalBytes = Math.min(bytes.length, maxLines * 16);

  for (let i = 0; i < totalBytes; i += 16) {
    const offsetStr = i.toString(16).toUpperCase().padStart(4, '0');
    let hexPart = '';
    let asciiPart = '';

    for (let j = 0; j < 16; j++) {
      const idx = i + j;
      if (idx < bytes.length) {
        const b = bytes[idx];
        hexPart += b.toString(16).toUpperCase().padStart(2, '0') + ' ';
        asciiPart += b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : '.';
      } else {
        hexPart += '   ';
      }
      if (j === 7) hexPart += ' ';
    }

    lines.push(`${offsetStr}  ${hexPart} |${asciiPart}|`);
  }

  if (bytes.length > totalBytes) {
    lines.push(`... (${bytes.length - totalBytes} more bytes)`);
  }

  return lines.join('\n');
}
