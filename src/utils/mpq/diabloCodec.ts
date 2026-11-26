// Pure TypeScript port of DevilutionX sha.cpp, codec.cpp, and pfile.cpp password selection

const BLOCK_SIZE = 16; // uint32s
const SHA1_HASH_SIZE = 5;
const BLOCK_SIZE_BYTES = BLOCK_SIZE * 4; // 64
const SIGNATURE_SIZE = 8;

const PASSWORD_SPAWN_SINGLE = 'adslhfb1';
const PASSWORD_SPAWN_MULTI = 'lshbkfg1';
const PASSWORD_SINGLE = 'xrgyrkj1';
const PASSWORD_MULTI = 'szqnlsk1';

export function getDevilutionPassword(
  multiplayer: boolean,
  spawn = false
): string {
  if (spawn) {
    return multiplayer ? PASSWORD_SPAWN_MULTI : PASSWORD_SPAWN_SINGLE;
  }
  return multiplayer ? PASSWORD_MULTI : PASSWORD_SINGLE;
}

interface Sha1Context {
  state: Uint32Array; // len 5
  buffer: Uint32Array; // len 16
}

function createSha1Context(): Sha1Context {
  return {
    state: new Uint32Array([
      0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0,
    ]),
    buffer: new Uint32Array(BLOCK_SIZE),
  };
}

// DevilutionX's flawed SHA-1 circular shift (sign-extends MSB)
function sha1CircularShift(word: number, bits: number): number {
  const w = word >>> 0;
  if ((w & 0x80000000) !== 0) {
    return (((0xffffffff << bits) >>> 0) | (w >>> (32 - bits))) >>> 0;
  }
  return (((w << bits) >>> 0) | (w >>> (32 - bits))) >>> 0;
}

function sha1ProcessMessageBlock(ctx: Sha1Context): void {
  const w = new Uint32Array(80);
  w.set(ctx.buffer, 0);
  for (let i = 16; i < 80; i++) {
    w[i] = (w[i - 16] ^ w[i - 14] ^ w[i - 8] ^ w[i - 3]) >>> 0;
  }

  let a = ctx.state[0];
  let b = ctx.state[1];
  let c = ctx.state[2];
  let d = ctx.state[3];
  let e = ctx.state[4];

  for (let i = 0; i < 20; i++) {
    const temp =
      (sha1CircularShift(a, 5) +
        ((b & c) | (~b & d)) +
        e +
        w[i] +
        0x5a827999) >>>
      0;
    e = d;
    d = c;
    c = sha1CircularShift(b, 30);
    b = a;
    a = temp;
  }

  for (let i = 20; i < 40; i++) {
    const temp =
      (sha1CircularShift(a, 5) + (b ^ c ^ d) + e + w[i] + 0x6ed9eba1) >>> 0;
    e = d;
    d = c;
    c = sha1CircularShift(b, 30);
    b = a;
    a = temp;
  }

  for (let i = 40; i < 60; i++) {
    const temp =
      (sha1CircularShift(a, 5) +
        ((b & c) | (b & d) | (c & d)) +
        e +
        w[i] +
        0x8f1bbcdc) >>>
      0;
    e = d;
    d = c;
    c = sha1CircularShift(b, 30);
    b = a;
    a = temp;
  }

  for (let i = 60; i < 80; i++) {
    const temp =
      (sha1CircularShift(a, 5) + (b ^ c ^ d) + e + w[i] + 0xca62c1d6) >>> 0;
    e = d;
    d = c;
    c = sha1CircularShift(b, 30);
    b = a;
    a = temp;
  }

  ctx.state[0] = (ctx.state[0] + a) >>> 0;
  ctx.state[1] = (ctx.state[1] + b) >>> 0;
  ctx.state[2] = (ctx.state[2] + c) >>> 0;
  ctx.state[3] = (ctx.state[3] + d) >>> 0;
  ctx.state[4] = (ctx.state[4] + e) >>> 0;
}

function sha1Calculate(ctx: Sha1Context, data: Uint32Array): void {
  ctx.buffer.set(data.subarray(0, BLOCK_SIZE), 0);
  sha1ProcessMessageBlock(ctx);
}

function sha1Result(ctx: Sha1Context): Uint32Array {
  return ctx.state.slice();
}

function codecInitKey(password: string): Sha1Context {
  const pwBytes = new Uint8Array(password.length + 4);
  for (let i = 0; i < password.length; i++) {
    pwBytes[i] = password.charCodeAt(i) & 0xff;
  }

  const pw = new Uint32Array(BLOCK_SIZE);
  let j = 0;
  for (let i = 0; i < BLOCK_SIZE; i++) {
    if (j >= password.length || pwBytes[j] === 0) j = 0;
    const b0 = j < password.length ? pwBytes[j] : 0;
    const b1 = j + 1 < password.length ? pwBytes[j + 1] : 0;
    const b2 = j + 2 < password.length ? pwBytes[j + 2] : 0;
    const b3 = j + 3 < password.length ? pwBytes[j + 3] : 0;
    pw[i] = (b0 | (b1 << 8) | (b2 << 16) | (b3 << 24)) >>> 0;
    j += 4;
  }

  const digestCtx = createSha1Context();
  sha1Calculate(digestCtx, pw);
  const digest = sha1Result(digestCtx);

  const key = new Uint32Array([
    2908958655, 4146550480, 658981742, 1113311088, 3927878744, 679301322,
    1760465731, 3305370375, 2269115995, 3928541685, 580724401, 2607446661,
    2233092279, 2416822349, 4106933702, 3046442503,
  ]);

  for (let i = 0; i < BLOCK_SIZE; i++) {
    key[i] = (key[i] ^ digest[(i + 3) % SHA1_HASH_SIZE]) >>> 0;
  }

  const ctx = createSha1Context();
  sha1Calculate(ctx, key);
  return ctx;
}

function xorBlock(shaResult: Uint32Array, out: Uint32Array): void {
  for (let i = 0; i < BLOCK_SIZE; i++) {
    out[i] = (out[i] ^ shaResult[i % SHA1_HASH_SIZE]) >>> 0;
  }
}

export function codecDecode(
  encoded: Uint8Array,
  password: string
): Uint8Array | null {
  if (encoded.length <= SIGNATURE_SIZE) return null;
  const encryptedSize = encoded.length - SIGNATURE_SIZE;
  if (encryptedSize === 0 || encryptedSize % BLOCK_SIZE_BYTES !== 0) {
    return null;
  }

  const work = encoded.slice();
  const view = new DataView(work.buffer, work.byteOffset, work.byteLength);
  const buf = new Uint32Array(BLOCK_SIZE);
  const ctx = codecInitKey(password);

  for (let i = 0; i < encryptedSize; i += BLOCK_SIZE_BYTES) {
    for (let w = 0; w < BLOCK_SIZE; w++) {
      buf[w] = view.getUint32(i + w * 4, true);
    }
    const dst = sha1Result(ctx);
    xorBlock(dst, buf);
    sha1Calculate(ctx, buf);
    for (let w = 0; w < BLOCK_SIZE; w++) {
      view.setUint32(i + w * 4, buf[w], true);
    }
  }

  const checksum = view.getUint32(encryptedSize, true);
  const error = work[encryptedSize + 4];
  const lastChunkSize = work[encryptedSize + 5];

  if (error !== 0 || lastChunkSize === 0 || lastChunkSize > BLOCK_SIZE_BYTES) {
    return null;
  }

  const finalDigest = sha1Result(ctx);
  if (checksum !== finalDigest[0]) {
    return null;
  }

  const decodedSize = encryptedSize - (BLOCK_SIZE_BYTES - lastChunkSize);
  return work.slice(0, decodedSize);
}

export function codecGetEncodedLen(srcBytes: number): number {
  let aligned = srcBytes;
  if (aligned % BLOCK_SIZE_BYTES !== 0) {
    aligned += BLOCK_SIZE_BYTES - (aligned % BLOCK_SIZE_BYTES);
  }
  return aligned + SIGNATURE_SIZE;
}

export function codecEncode(
  src: Uint8Array,
  password: string
): Uint8Array {
  if (src.length === 0) {
    throw new Error('Invalid encode input.');
  }

  const encodedLen = codecGetEncodedLen(src.length);
  const out = new Uint8Array(encodedLen);
  const view = new DataView(out.buffer, out.byteOffset, out.byteLength);
  const buf = new Uint32Array(BLOCK_SIZE);
  const chunkBytes = new Uint8Array(BLOCK_SIZE_BYTES);
  const ctx = codecInitKey(password);

  let remaining = src.length;
  let offset = 0;
  let lastChunk = 0;

  while (remaining > 0) {
    const chunk = Math.min(remaining, BLOCK_SIZE_BYTES);
    chunkBytes.fill(0);
    chunkBytes.set(src.subarray(offset, offset + chunk), 0);
    const chunkView = new DataView(chunkBytes.buffer);
    for (let w = 0; w < BLOCK_SIZE; w++) {
      buf[w] = chunkView.getUint32(w * 4, true);
    }

    const dst = sha1Result(ctx);
    sha1Calculate(ctx, buf);
    xorBlock(dst, buf);

    for (let w = 0; w < BLOCK_SIZE; w++) {
      view.setUint32(offset + w * 4, buf[w], true);
    }

    offset += BLOCK_SIZE_BYTES;
    lastChunk = chunk;
    remaining -= chunk;
  }

  const tmp = sha1Result(ctx);
  view.setUint32(offset, tmp[0], true);
  out[offset + 4] = 0; // error
  out[offset + 5] = lastChunk;
  out[offset + 6] = 0;
  out[offset + 7] = 0;

  return out;
}
