// Parolalı yedek: PBKDF2-HMAC-SHA256 ile anahtar, HMAC-SHA256 sayaç akışıyla şifreleme,
// ayrı anahtarla HMAC doğrulaması (önce şifrele, sonra imzala). Saf JS; internet ve yerel modül gerekmez.

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

export function sha256(data: Uint8Array): Uint8Array {
  const len = data.length;
  const total = ((len + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(total);
  buf.set(data);
  buf[len] = 0x80;
  const bits = len * 8;
  const dv = new DataView(buf.buffer);
  dv.setUint32(total - 4, bits >>> 0);
  dv.setUint32(total - 8, Math.floor(bits / 0x100000000));
  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const w = new Uint32Array(64);
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15], b = w[i - 2];
      const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
      const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + K[i] + w[i]) | 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
  }
  const out = new Uint8Array(32);
  const ov = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) ov.setUint32(i * 4, h[i]);
  return out;
}

function concat(...a: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(a.reduce((n, x) => n + x.length, 0));
  let o = 0;
  for (const x of a) { out.set(x, o); o += x.length; }
  return out;
}

export function hmac(key: Uint8Array, msg: Uint8Array): Uint8Array {
  let k = key.length > 64 ? sha256(key) : key;
  const kb = new Uint8Array(64); kb.set(k);
  const ip = kb.map((x) => x ^ 0x36), op = kb.map((x) => x ^ 0x5c);
  return sha256(concat(op, sha256(concat(ip, msg))));
}

/** PBKDF2-HMAC-SHA256, 32 baytlık bloklar. */
export function pbkdf2(pass: Uint8Array, salt: Uint8Array, iter: number, len: number): Uint8Array {
  const out = new Uint8Array(len);
  for (let block = 1, o = 0; o < len; block++) {
    const bi = new Uint8Array([block >>> 24, (block >>> 16) & 255, (block >>> 8) & 255, block & 255]);
    let u = hmac(pass, concat(salt, bi));
    const t = u.slice();
    for (let i = 1; i < iter; i++) { u = hmac(pass, u); for (let j = 0; j < 32; j++) t[j] ^= u[j]; }
    out.set(t.slice(0, Math.min(32, len - o)), o);
    o += 32;
  }
  return out;
}

const enc = (s: string) => new TextEncoder().encode(s);
const dec = (b: Uint8Array) => new TextDecoder().decode(b);
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function toB64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i += 3) {
    const n = (b[i] << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0);
    s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < b.length ? B64[(n >> 6) & 63] : '=') + (i + 2 < b.length ? B64[n & 63] : '=');
  }
  return s;
}
export function fromB64(s: string): Uint8Array {
  const clean = s.replace(/[^A-Za-z0-9+/]/g, '');
  const out: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const n = (B64.indexOf(clean[i]) << 18) | (B64.indexOf(clean[i + 1]) << 12) | ((B64.indexOf(clean[i + 2] ?? 'A') & 63) << 6) | (B64.indexOf(clean[i + 3] ?? 'A') & 63);
    out.push((n >> 16) & 255);
    if (i + 2 < clean.length) out.push((n >> 8) & 255);
    if (i + 3 < clean.length) out.push(n & 255);
  }
  return new Uint8Array(out);
}

function stream(key: Uint8Array, nonce: Uint8Array, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(data.length);
  for (let i = 0, c = 0; i < data.length; c++) {
    const ks = hmac(key, concat(nonce, new Uint8Array([c >>> 24, (c >>> 16) & 255, (c >>> 8) & 255, c & 255])));
    for (let j = 0; j < 32 && i < data.length; j++, i++) out[i] = data[i] ^ ks[j];
  }
  return out;
}

export const SEAL_KIND = 'acik-defter-sifreli-yedek';
const ITER = 20000;

/** Metni parolayla şifreler; JSON metni döner. random: 32 rastgele bayt (16 tuz + 16 nonce). */
export function seal(plain: string, password: string, random: Uint8Array): string {
  const salt = random.slice(0, 16), nonce = random.slice(16, 32);
  const keys = pbkdf2(enc(password), salt, ITER, 64);
  const ek = keys.slice(0, 32), mk = keys.slice(32);
  const ct = stream(ek, nonce, enc(plain));
  const tag = hmac(mk, concat(salt, nonce, ct));
  return JSON.stringify({ kind: SEAL_KIND, v: 1, iter: ITER, salt: toB64(salt), nonce: toB64(nonce), data: toB64(ct), tag: toB64(tag) });
}

export function isSealed(text: string): boolean {
  try { return JSON.parse(text).kind === SEAL_KIND; } catch { return false; }
}

/** Parola yanlışsa ya da dosya bozulmuşsa null. */
export function unseal(text: string, password: string): string | null {
  try {
    const o = JSON.parse(text);
    if (o.kind !== SEAL_KIND) return null;
    const salt = fromB64(o.salt), nonce = fromB64(o.nonce), ct = fromB64(o.data), tag = fromB64(o.tag);
    const keys = pbkdf2(enc(password), salt, Number(o.iter) || ITER, 64);
    const exp = hmac(keys.slice(32), concat(salt, nonce, ct));
    let diff = exp.length ^ tag.length;
    for (let i = 0; i < Math.min(exp.length, tag.length); i++) diff |= exp[i] ^ tag[i];
    if (diff !== 0) return null;
    return dec(stream(keys.slice(0, 32), nonce, ct));
  } catch {
    return null;
  }
}
