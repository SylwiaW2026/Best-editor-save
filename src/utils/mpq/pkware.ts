// Pure TypeScript port of PKWare DCL explode & implode (derived from 3p/PKWare + encrypt.cpp)

const CMP_BINARY = 0;
const CMP_ASCII = 1;
const MAX_REP_LENGTH = 0x204;

const DIST_BITS = new Uint8Array([
  0x02, 0x04, 0x04, 0x05, 0x05, 0x05, 0x05, 0x06, 0x06, 0x06, 0x06, 0x06, 0x06, 0x06, 0x06, 0x06,
  0x06, 0x06, 0x06, 0x06, 0x06, 0x06, 0x07, 0x07, 0x07, 0x07, 0x07, 0x07, 0x07, 0x07, 0x07, 0x07,
  0x07, 0x07, 0x07, 0x07, 0x07, 0x07, 0x07, 0x07, 0x07, 0x07, 0x07, 0x07, 0x07, 0x07, 0x07, 0x07,
  0x08, 0x08, 0x08, 0x08, 0x08, 0x08, 0x08, 0x08, 0x08, 0x08, 0x08, 0x08, 0x08, 0x08, 0x08, 0x08,
]);

const DIST_CODE = new Uint8Array([
  0x03, 0x0d, 0x05, 0x19, 0x09, 0x11, 0x01, 0x3e, 0x1e, 0x2e, 0x0e, 0x36, 0x16, 0x26, 0x06, 0x3a,
  0x1a, 0x2a, 0x0a, 0x32, 0x12, 0x22, 0x42, 0x02, 0x7c, 0x3c, 0x5c, 0x1c, 0x6c, 0x2c, 0x4c, 0x0c,
  0x74, 0x34, 0x54, 0x14, 0x64, 0x24, 0x44, 0x04, 0x78, 0x38, 0x58, 0x18, 0x68, 0x28, 0x48, 0x08,
  0xf0, 0x70, 0xb0, 0x30, 0xd0, 0x50, 0x90, 0x10, 0xe0, 0x60, 0xa0, 0x20, 0xc0, 0x40, 0x80, 0x00,
]);

const EX_LEN_BITS = new Uint8Array([
  0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08,
]);

const LEN_BASE = new Uint16Array([
  0x0000, 0x0001, 0x0002, 0x0003, 0x0004, 0x0005, 0x0006, 0x0007,
  0x0008, 0x000a, 0x000e, 0x0016, 0x0026, 0x0046, 0x0086, 0x0106,
]);

const LEN_BITS = new Uint8Array([
  0x03, 0x02, 0x03, 0x03, 0x04, 0x04, 0x04, 0x05, 0x05, 0x05, 0x05, 0x06, 0x06, 0x06, 0x07, 0x07,
]);

const LEN_CODE = new Uint8Array([
  0x05, 0x03, 0x01, 0x06, 0x0a, 0x02, 0x0c, 0x14, 0x04, 0x18, 0x08, 0x30, 0x10, 0x20, 0x40, 0x00,
]);

const CH_BITS_ASC = new Uint8Array([
  0x0b, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x08, 0x07, 0x0c, 0x0c, 0x07, 0x0c, 0x0c,
  0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0d, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c,
  0x04, 0x0a, 0x08, 0x0c, 0x0a, 0x0c, 0x0a, 0x08, 0x07, 0x07, 0x08, 0x09, 0x07, 0x06, 0x07, 0x08,
  0x07, 0x06, 0x07, 0x07, 0x07, 0x07, 0x08, 0x07, 0x07, 0x08, 0x08, 0x0c, 0x0b, 0x07, 0x09, 0x0b,
  0x0c, 0x06, 0x07, 0x06, 0x06, 0x05, 0x07, 0x08, 0x08, 0x06, 0x0b, 0x09, 0x06, 0x07, 0x06, 0x06,
  0x07, 0x0b, 0x06, 0x06, 0x06, 0x07, 0x09, 0x08, 0x09, 0x09, 0x0b, 0x08, 0x0b, 0x09, 0x0c, 0x08,
  0x0c, 0x05, 0x06, 0x06, 0x06, 0x05, 0x06, 0x06, 0x06, 0x05, 0x0b, 0x07, 0x05, 0x06, 0x05, 0x05,
  0x06, 0x0a, 0x05, 0x05, 0x05, 0x05, 0x08, 0x07, 0x08, 0x08, 0x0a, 0x0b, 0x0b, 0x0c, 0x0c, 0x0c,
  0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d,
  0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d,
  0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d,
  0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c,
  0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c,
  0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c,
  0x0d, 0x0c, 0x0d, 0x0d, 0x0d, 0x0c, 0x0d, 0x0d, 0x0d, 0x0c, 0x0d, 0x0d, 0x0d, 0x0d, 0x0c, 0x0d,
  0x0d, 0x0d, 0x0c, 0x0c, 0x0c, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d,
]);

const CH_CODE_ASC = new Uint16Array([
  0x0490, 0x0fe0, 0x07e0, 0x0be0, 0x03e0, 0x0de0, 0x05e0, 0x09e0,
  0x01e0, 0x00b8, 0x0062, 0x0ee0, 0x06e0, 0x0022, 0x0ae0, 0x02e0,
  0x0ce0, 0x04e0, 0x08e0, 0x00e0, 0x0f60, 0x0760, 0x0b60, 0x0360,
  0x0d60, 0x0560, 0x1240, 0x0960, 0x0160, 0x0e60, 0x0660, 0x0a60,
  0x000f, 0x0250, 0x0038, 0x0260, 0x0050, 0x0c60, 0x0390, 0x00d8,
  0x0042, 0x0002, 0x0058, 0x01b0, 0x007c, 0x0029, 0x003c, 0x0098,
  0x005c, 0x0009, 0x001c, 0x006c, 0x002c, 0x004c, 0x0018, 0x000c,
  0x0074, 0x00e8, 0x0068, 0x0460, 0x0090, 0x0034, 0x00b0, 0x0710,
  0x0860, 0x0031, 0x0054, 0x0011, 0x0021, 0x0017, 0x0014, 0x00a8,
  0x0028, 0x0001, 0x0310, 0x0130, 0x003e, 0x0064, 0x001e, 0x002e,
  0x0024, 0x0510, 0x000e, 0x0036, 0x0016, 0x0044, 0x0030, 0x00c8,
  0x01d0, 0x00d0, 0x0110, 0x0048, 0x0610, 0x0150, 0x0060, 0x0088,
  0x0fa0, 0x0007, 0x0026, 0x0006, 0x003a, 0x001b, 0x001a, 0x002a,
  0x000a, 0x000b, 0x0210, 0x0004, 0x0013, 0x0032, 0x0003, 0x001d,
  0x0012, 0x0190, 0x000d, 0x0015, 0x0005, 0x0019, 0x0008, 0x0078,
  0x00f0, 0x0070, 0x0290, 0x0410, 0x0010, 0x07a0, 0x0ba0, 0x03a0,
  0x0240, 0x1c40, 0x0c40, 0x1440, 0x0440, 0x1840, 0x0840, 0x1040,
  0x0040, 0x1f80, 0x0f80, 0x1780, 0x0780, 0x1b80, 0x0b80, 0x1380,
  0x0380, 0x1d80, 0x0d80, 0x1580, 0x0580, 0x1980, 0x0980, 0x1180,
  0x0180, 0x1e80, 0x0e80, 0x1680, 0x0680, 0x1a80, 0x0a80, 0x1280,
  0x0280, 0x1c80, 0x0c80, 0x1480, 0x0480, 0x1880, 0x0880, 0x1080,
  0x0080, 0x1f00, 0x0f00, 0x1700, 0x0700, 0x1b00, 0x0b00, 0x1300,
  0x0da0, 0x05a0, 0x09a0, 0x01a0, 0x0ea0, 0x06a0, 0x0aa0, 0x02a0,
  0x0ca0, 0x04a0, 0x08a0, 0x00a0, 0x0f20, 0x0720, 0x0b20, 0x0320,
  0x0d20, 0x0520, 0x0920, 0x0120, 0x0e20, 0x0620, 0x0a20, 0x0220,
  0x0c20, 0x0420, 0x0820, 0x0020, 0x0fc0, 0x07c0, 0x0bc0, 0x03c0,
  0x0dc0, 0x05c0, 0x09c0, 0x01c0, 0x0ec0, 0x06c0, 0x0ac0, 0x02c0,
  0x0cc0, 0x04c0, 0x08c0, 0x00c0, 0x0f40, 0x0740, 0x0b40, 0x0340,
  0x0300, 0x0d40, 0x1d00, 0x0d00, 0x1500, 0x0540, 0x0500, 0x1900,
  0x0900, 0x0940, 0x1100, 0x0100, 0x1e00, 0x0e00, 0x0140, 0x1600,
  0x0600, 0x1a00, 0x0e40, 0x0640, 0x0a40, 0x0a00, 0x1200, 0x0200,
  0x1c00, 0x0c00, 0x1400, 0x0400, 0x1800, 0x0800, 0x1000, 0x0000,
]);

function genDecodeTabs(
  positions: Uint8Array,
  startIndexes: Uint8Array,
  lengthBits: Uint8Array
): void {
  for (let i = 0; i < lengthBits.length; i++) {
    const length = 1 << lengthBits[i];
    for (let index = startIndexes[i]; index < 0x100; index += length) {
      positions[index] = i;
    }
  }
}

interface ExplodeState {
  ctype: number;
  outputPos: number;
  dsizeBits: number;
  dsizeMask: number;
  bitBuff: number;
  extraBits: number;
  inPos: number;
  inData: Uint8Array;
  outBuff: Uint8Array;
  outChunks: Uint8Array[];
  outBytesTotal: number;
  maxBytes: number;
  distPosCodes: Uint8Array;
  lengthCodes: Uint8Array;
  offs2C34: Uint8Array;
  offs2D34: Uint8Array;
  offs2E34: Uint8Array;
  offs2EB4: Uint8Array;
  chBitsAsc: Uint8Array;
}

function genAscTabs(st: ExplodeState): void {
  for (let count = 0x00ff; count >= 0; count--) {
    let bitsAsc = st.chBitsAsc[count];
    const code = CH_CODE_ASC[count];

    if (bitsAsc <= 8) {
      const add = 1 << bitsAsc;
      let acc = code;
      do {
        st.offs2C34[acc] = count;
        acc += add;
      } while (acc < 0x100);
    } else {
      let acc = code & 0xff;
      if (acc !== 0) {
        st.offs2C34[acc] = 0xff;
        if (code & 0x3f) {
          bitsAsc -= 4;
          st.chBitsAsc[count] = bitsAsc;
          const add = 1 << bitsAsc;
          acc = code >>> 4;
          do {
            st.offs2D34[acc] = count;
            acc += add;
          } while (acc < 0x100);
        } else {
          bitsAsc -= 6;
          st.chBitsAsc[count] = bitsAsc;
          const add = 1 << bitsAsc;
          acc = code >>> 6;
          do {
            st.offs2E34[acc] = count;
            acc += add;
          } while (acc < 0x80);
        }
      } else {
        bitsAsc -= 8;
        st.chBitsAsc[count] = bitsAsc;
        const add = 1 << bitsAsc;
        acc = code >>> 8;
        do {
          st.offs2EB4[acc] = count;
          acc += add;
        } while (acc < 0x100);
      }
    }
  }
}

function wasteBits(st: ExplodeState, nBits: number): number {
  if (nBits <= st.extraBits) {
    st.extraBits -= nBits;
    st.bitBuff >>>= nBits;
    return 0;
  }

  st.bitBuff >>>= st.extraBits;
  if (st.inPos >= st.inData.length) {
    return 1;
  }
  st.bitBuff = (st.bitBuff | (st.inData[st.inPos++] << 8)) >>> 0;
  st.bitBuff >>>= nBits - st.extraBits;
  st.extraBits = st.extraBits - nBits + 8;
  return 0;
}

function decodeLit(st: ExplodeState): number {
  if (st.bitBuff & 1) {
    if (wasteBits(st, 1)) return 0x306;
    let lengthCode = st.lengthCodes[st.bitBuff & 0xff];
    if (wasteBits(st, LEN_BITS[lengthCode])) return 0x306;

    const extraLenBits = EX_LEN_BITS[lengthCode];
    if (extraLenBits !== 0) {
      const extraLength = st.bitBuff & ((1 << extraLenBits) - 1);
      if (wasteBits(st, extraLenBits)) {
        if (lengthCode + extraLength !== 0x10e) return 0x306;
      }
      lengthCode = LEN_BASE[lengthCode] + extraLength;
    }
    return lengthCode + 0x100;
  }

  if (wasteBits(st, 1)) return 0x306;

  if (st.ctype === CMP_BINARY) {
    const uncompressedByte = st.bitBuff & 0xff;
    if (wasteBits(st, 8)) return 0x306;
    return uncompressedByte;
  }

  let value: number;
  if (st.bitBuff & 0xff) {
    value = st.offs2C34[st.bitBuff & 0xff];
    if (value === 0xff) {
      if (st.bitBuff & 0x3f) {
        if (wasteBits(st, 4)) return 0x306;
        value = st.offs2D34[st.bitBuff & 0xff];
      } else {
        if (wasteBits(st, 6)) return 0x306;
        value = st.offs2E34[st.bitBuff & 0x7f];
      }
    }
  } else {
    if (wasteBits(st, 8)) return 0x306;
    value = st.offs2EB4[st.bitBuff & 0xff];
  }

  return wasteBits(st, st.chBitsAsc[value]) ? 0x306 : value;
}

function decodeDist(st: ExplodeState, repLength: number): number {
  const distPosCode = st.distPosCodes[st.bitBuff & 0xff];
  const distPosBits = DIST_BITS[distPosCode];
  if (wasteBits(st, distPosBits)) return 0;

  let distance: number;
  if (repLength === 2) {
    distance = (distPosCode << 2) | (st.bitBuff & 0x03);
    if (wasteBits(st, 2)) return 0;
  } else {
    distance =
      (distPosCode << st.dsizeBits) | (st.bitBuff & st.dsizeMask);
    if (wasteBits(st, st.dsizeBits)) return 0;
  }
  return distance + 1;
}

function writeExplodeChunk(st: ExplodeState, count: number): void {
  if (count <= 0) return;
  const remaining = st.maxBytes - st.outBytesTotal;
  const toCopy = Math.min(count, Math.max(0, remaining));
  if (toCopy > 0) {
    st.outChunks.push(st.outBuff.slice(0x1000, 0x1000 + toCopy));
    st.outBytesTotal += toCopy;
  }
}

export function pkwareDecompress(
  input: Uint8Array,
  maxBytes: number
): Uint8Array | null {
  if (input.length <= 4) return null;

  const ctype = input[0];
  const dsizeBits = input[1];
  if (dsizeBits < 4 || dsizeBits > 6) return null;
  if (ctype !== CMP_BINARY && ctype !== CMP_ASCII) return null;

  const st: ExplodeState = {
    ctype,
    outputPos: 0x1000,
    dsizeBits,
    dsizeMask: 0xffff >>> (0x10 - dsizeBits),
    bitBuff: input[2],
    extraBits: 0,
    inPos: 3,
    inData: input,
    outBuff: new Uint8Array(0x2204),
    outChunks: [],
    outBytesTotal: 0,
    maxBytes,
    distPosCodes: new Uint8Array(0x100),
    lengthCodes: new Uint8Array(0x100),
    offs2C34: new Uint8Array(0x100),
    offs2D34: new Uint8Array(0x100),
    offs2E34: new Uint8Array(0x80),
    offs2EB4: new Uint8Array(0x100),
    chBitsAsc: new Uint8Array(CH_BITS_ASC),
  };

  if (ctype === CMP_ASCII) {
    genAscTabs(st);
  }
  genDecodeTabs(st.lengthCodes, LEN_CODE, LEN_BITS);
  genDecodeTabs(st.distPosCodes, DIST_CODE, DIST_BITS);

  let nextLiteral: number;
  while ((nextLiteral = decodeLit(st)) < 0x305) {
    if (nextLiteral >= 0x100) {
      const repLength = nextLiteral - 0xfe;
      const minusDist = decodeDist(st, repLength);
      if (minusDist === 0) {
        return null;
      }
      let target = st.outputPos;
      let source = target - minusDist;
      st.outputPos += repLength;
      for (let i = 0; i < repLength; i++) {
        st.outBuff[target++] = st.outBuff[source++];
      }
    } else {
      st.outBuff[st.outputPos++] = nextLiteral;
    }

    if (st.outputPos >= 0x2000) {
      writeExplodeChunk(st, 0x1000);
      st.outBuff.copyWithin(0, 0x1000, st.outputPos);
      st.outputPos -= 0x1000;
    }
  }

  if (nextLiteral === 0x306) {
    return null;
  }

  writeExplodeChunk(st, st.outputPos - 0x1000);

  const result = new Uint8Array(st.outBytesTotal);
  let offset = 0;
  for (const chunk of st.outChunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}

// --- Implode (Compression, matching DevilutionX PkwareCompress: CMP_BINARY, dsize = 4096) ---

interface ImplodeState {
  distance: number;
  outBytes: number;
  outBits: number;
  dsizeBits: number;
  dsizeMask: number;
  dsizeBytes: number;
  ctype: number;
  nChBits: Uint8Array;
  nChCodes: Uint16Array;
  offs09BC: Uint16Array;
  phashToIndex: Uint16Array;
  outBuff: Uint8Array;
  workBuff: Uint8Array;
  phashOffs: Uint16Array;
  outChunks: Uint8Array[];
}

function bytePairHash(buf: Uint8Array, idx: number): number {
  return buf[idx] * 4 + buf[idx + 1] * 5;
}

function sortBuffer(
  st: ImplodeState,
  beginIdx: number,
  endIdx: number
): void {
  st.phashToIndex.fill(0);

  for (let i = beginIdx; i < endIdx; i++) {
    st.phashToIndex[bytePairHash(st.workBuff, i)]++;
  }

  let totalSum = 0;
  for (let i = 0; i < st.phashToIndex.length; i++) {
    totalSum = (totalSum + st.phashToIndex[i]) & 0xffff;
    st.phashToIndex[i] = totalSum;
  }

  for (let i = endIdx - 1; i >= beginIdx; i--) {
    const hash = bytePairHash(st.workBuff, i);
    st.phashToIndex[hash]--;
    st.phashOffs[st.phashToIndex[hash]] = i;
  }
}

function flushOutBuf(st: ImplodeState): void {
  st.outChunks.push(st.outBuff.slice(0, 0x800));
  const saveCh1 = st.outBuff[0x800];
  const saveCh2 = st.outBuff[st.outBytes];
  st.outBytes -= 0x800;
  st.outBuff.fill(0);
  if (st.outBytes !== 0) {
    st.outBuff[0] = saveCh1;
  }
  if (st.outBits !== 0) {
    st.outBuff[st.outBytes] = saveCh2;
  }
}

function outputBits(
  st: ImplodeState,
  nbits: number,
  bitBuff: number
): void {
  if (nbits > 8) {
    outputBits(st, 8, bitBuff);
    bitBuff >>>= 8;
    nbits -= 8;
  }

  const outBits = st.outBits;
  st.outBuff[st.outBytes] |= (bitBuff << outBits) & 0xff;
  st.outBits += nbits;

  if (st.outBits > 8) {
    st.outBytes++;
    st.outBuff[st.outBytes] = (bitBuff >>> (8 - outBits)) & 0xff;
    st.outBits &= 7;
  } else {
    st.outBits &= 7;
    if (st.outBits === 0) {
      st.outBytes++;
    }
  }

  if (st.outBytes >= 0x800) {
    flushOutBuf(st);
  }
}

function findRep(st: ImplodeState, inputIdx: number): number {
  const wb = st.workBuff;
  const hashIdx = bytePairHash(wb, inputIdx);
  const minPhashOffs = (inputIdx - st.dsizeBytes + 1) & 0xffff;
  let phashOffsIndex = st.phashToIndex[hashIdx];

  while (st.phashOffs[phashOffsIndex] < minPhashOffs) {
    phashOffsIndex++;
  }
  st.phashToIndex[hashIdx] = phashOffsIndex;

  let prevRepIdx = st.phashOffs[phashOffsIndex];
  const repLimitIdx = inputIdx - 1;
  if (prevRepIdx >= repLimitIdx) {
    return 0;
  }

  let repLength = 1;
  let equalByteCount = 0;

  for (;;) {
    let curInIdx = inputIdx;
    if (
      wb[curInIdx] === wb[prevRepIdx] &&
      wb[curInIdx + repLength - 1] === wb[prevRepIdx + repLength - 1]
    ) {
      prevRepIdx++;
      curInIdx++;
      equalByteCount = 2;

      while (equalByteCount < MAX_REP_LENGTH) {
        prevRepIdx++;
        curInIdx++;
        if (wb[prevRepIdx] !== wb[curInIdx]) break;
        equalByteCount++;
      }

      if (equalByteCount >= repLength) {
        st.distance = (inputIdx - prevRepIdx + equalByteCount - 1) >>> 0;
        repLength = equalByteCount;
        if (repLength > 10) break;
      }
    }

    phashOffsIndex++;
    prevRepIdx = st.phashOffs[phashOffsIndex];
    if (prevRepIdx >= repLimitIdx) {
      return repLength >= 2 ? repLength : 0;
    }
  }

  if (equalByteCount === MAX_REP_LENGTH) {
    st.distance--;
    return equalByteCount;
  }

  if (st.phashOffs[phashOffsIndex + 1] >= repLimitIdx) {
    return repLength;
  }

  st.offs09BC[0] = 0xffff;
  st.offs09BC[1] = 0x0000;
  let diVal = 0;
  let offsInRep = 1;
  while (offsInRep < repLength) {
    if (wb[inputIdx + offsInRep] !== wb[inputIdx + diVal]) {
      diVal = st.offs09BC[diVal];
      if (diVal !== 0xffff) continue;
    }
    offsInRep++;
    diVal = (diVal + 1) & 0xffff;
    st.offs09BC[offsInRep] = diVal;
  }

  prevRepIdx = st.phashOffs[phashOffsIndex];
  let prevRepEndIdx = prevRepIdx + repLength;
  let repLength2 = repLength;

  for (;;) {
    repLength2 = st.offs09BC[repLength2];
    if (repLength2 === 0xffff) repLength2 = 0;

    do {
      phashOffsIndex++;
      prevRepIdx = st.phashOffs[phashOffsIndex];
      if (prevRepIdx >= repLimitIdx) return repLength;
    } while (prevRepIdx + repLength2 < prevRepEndIdx);

    const preLastByte = wb[inputIdx + repLength - 2];
    if (preLastByte === wb[prevRepIdx + repLength - 2]) {
      if (prevRepIdx + repLength2 !== prevRepEndIdx) {
        prevRepEndIdx = prevRepIdx;
        repLength2 = 0;
      }
    } else {
      do {
        phashOffsIndex++;
        prevRepIdx = st.phashOffs[phashOffsIndex];
        if (prevRepIdx >= repLimitIdx) return repLength;
      } while (
        wb[prevRepIdx + repLength - 2] !== preLastByte ||
        wb[prevRepIdx] !== wb[inputIdx]
      );
      prevRepEndIdx = prevRepIdx + 2;
      repLength2 = 2;
    }

    while (wb[prevRepEndIdx] === wb[inputIdx + repLength2]) {
      if (++repLength2 >= MAX_REP_LENGTH) break;
      prevRepEndIdx++;
    }

    if (repLength2 >= repLength) {
      st.distance = (inputIdx - prevRepIdx - 1) >>> 0;
      repLength = repLength2;
      if (repLength === MAX_REP_LENGTH) return repLength;

      while (offsInRep < repLength2) {
        if (wb[inputIdx + offsInRep] !== wb[inputIdx + diVal]) {
          diVal = st.offs09BC[diVal];
          if (diVal !== 0xffff) continue;
        }
        offsInRep++;
        diVal = (diVal + 1) & 0xffff;
        st.offs09BC[offsInRep] = diVal;
      }
    }
  }
}

export function pkwareCompress(srcData: Uint8Array): Uint8Array {
  const size = srcData.length;
  if (size === 0) return srcData;

  const dsize = 4096;
  const st: ImplodeState = {
    distance: 0,
    outBytes: 2,
    outBits: 0,
    dsizeBits: 6,
    dsizeMask: 0x3f,
    dsizeBytes: dsize,
    ctype: CMP_BINARY,
    nChBits: new Uint8Array(0x306),
    nChCodes: new Uint16Array(0x306),
    offs09BC: new Uint16Array(0x204),
    phashToIndex: new Uint16Array(0x900),
    outBuff: new Uint8Array(0x802),
    workBuff: new Uint8Array(0x2204),
    phashOffs: new Uint16Array(0x2204),
    outChunks: [],
  };

  let nChCode = 0;
  let nCount = 0;
  for (; nCount < 0x100; nCount++) {
    st.nChBits[nCount] = 9;
    st.nChCodes[nCount] = nChCode & 0xffff;
    nChCode = (nChCode & 0xffff) + 2;
  }

  for (let i = 0; i < 0x10; i++) {
    const count = 1 << EX_LEN_BITS[i];
    for (let nCount2 = 0; nCount2 < count; nCount2++) {
      st.nChBits[nCount] = EX_LEN_BITS[i] + LEN_BITS[i] + 1;
      st.nChCodes[nCount] =
        ((nCount2 << (LEN_BITS[i] + 1)) | (LEN_CODE[i] * 2) | 1) & 0xffff;
      nCount++;
    }
  }

  st.outBuff[0] = CMP_BINARY;
  st.outBuff[1] = 6; // dsize = 4096

  let srcPos = 0;
  let inputIdx = st.dsizeBytes + 0x204;
  let inputEnded = false;
  let phase = 0;

  while (!inputEnded) {
    const avail = Math.min(0x1000, size - srcPos);
    if (avail > 0) {
      st.workBuff.set(
        srcData.subarray(srcPos, srcPos + avail),
        st.dsizeBytes + 0x204
      );
      srcPos += avail;
    }
    if (avail < 0x1000 || srcPos >= size) {
      inputEnded = true;
    }

    let inputEndIdx = st.dsizeBytes + avail;
    if (inputEnded) {
      inputEndIdx += 0x204;
    }

    if (avail === 0 && phase === 0) break;

    if (phase === 0) {
      sortBuffer(st, inputIdx, inputEndIdx + 1);
      phase++;
    } else if (phase === 1) {
      sortBuffer(st, inputIdx - st.dsizeBytes + 0x204, inputEndIdx + 1);
      phase++;
    } else {
      sortBuffer(st, inputIdx - st.dsizeBytes, inputEndIdx + 1);
    }

    while (inputIdx < inputEndIdx) {
      let repLength = findRep(st, inputIdx);
      let emittedRep = false;

      while (repLength !== 0) {
        if (repLength === 2 && st.distance >= 0x100) {
          break;
        }

        if (inputEnded && inputIdx + repLength > inputEndIdx) {
          repLength = inputEndIdx - inputIdx;
          if (repLength < 2) break;
          if (repLength === 2 && st.distance >= 0x100) break;
        } else if (repLength < 8 && inputIdx + 1 < inputEndIdx) {
          const saveRepLen = repLength;
          const saveDist = st.distance;
          repLength = findRep(st, inputIdx + 1);

          if (
            repLength > saveRepLen &&
            (repLength > saveRepLen + 1 || saveDist > 0x80)
          ) {
            const lit = st.workBuff[inputIdx];
            outputBits(st, st.nChBits[lit], st.nChCodes[lit]);
            inputIdx++;
            continue;
          }
          repLength = saveRepLen;
          st.distance = saveDist;
        }

        outputBits(
          st,
          st.nChBits[repLength + 0xfe],
          st.nChCodes[repLength + 0xfe]
        );
        if (repLength === 2) {
          outputBits(
            st,
            DIST_BITS[st.distance >>> 2],
            DIST_CODE[st.distance >>> 2]
          );
          outputBits(st, 2, st.distance & 3);
        } else {
          outputBits(
            st,
            DIST_BITS[st.distance >>> st.dsizeBits],
            DIST_CODE[st.distance >>> st.dsizeBits]
          );
          outputBits(st, st.dsizeBits, st.dsizeMask & st.distance);
        }

        inputIdx += repLength;
        emittedRep = true;
        break;
      }

      if (!emittedRep) {
        const lit = st.workBuff[inputIdx];
        outputBits(st, st.nChBits[lit], st.nChCodes[lit]);
        inputIdx++;
      }
    }

    if (!inputEnded) {
      inputIdx -= 0x1000;
      st.workBuff.copyWithin(0, 0x1000, 0x1000 + st.dsizeBytes + 0x204);
    }
  }

  outputBits(st, st.nChBits[0x305], st.nChCodes[0x305]);
  if (st.outBits !== 0) {
    st.outBytes++;
  }
  if (st.outBytes > 0) {
    st.outChunks.push(st.outBuff.slice(0, st.outBytes));
  }

  let totalLen = 0;
  for (const c of st.outChunks) totalLen += c.length;

  // Match encrypt.cpp: only keep compressed output if strictly smaller than original
  if (totalLen >= size) {
    return srcData.slice();
  }

  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of st.outChunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}
