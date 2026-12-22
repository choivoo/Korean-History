/** 결정론적 난수와 노이즈. 같은 시드는 항상 같은 지형·마을·인물을 만든다. */
export class Rng {
  private s: number;
  constructor(seed: number | string) {
    if (typeof seed === 'string') { let h = 2166136261; for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619); seed = h; }
    this.s = seed >>> 0 || 1;
  }
  next() { let t = (this.s += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  int(a: number, b: number) { return Math.floor(this.range(a, b + 1)); }
  pick<T>(a: readonly T[]): T { return a[Math.floor(this.next() * a.length)]; }
  sign() { return this.next() < 0.5 ? -1 : 1; }
}
const P = new Uint8Array(512);
{ const r = new Rng(20260101); const p = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = r.int(0, i); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const grad = (h: number, x: number, y: number) => { switch (h & 7) { case 0: return x + y; case 1: return x - y; case 2: return -x + y; case 3: return -x - y; case 4: return x * 1.414; case 5: return -x * 1.414; case 6: return y * 1.414; default: return -y * 1.414; } };
/** 2D 그래디언트 노이즈(-1..1). period 를 주면 타일링된다. */
export function noise2(x: number, y: number, period = 256) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const m = (n: number) => ((n % period) + period) % period & 255;
  const x0 = m(xi), x1 = m(xi + 1), y0 = m(yi), y1 = m(yi + 1), u = fade(xf), v = fade(yf);
  const a = grad(P[P[x0] + y0], xf, yf), b = grad(P[P[x1] + y0], xf - 1, yf), c = grad(P[P[x0] + y1], xf, yf - 1), d = grad(P[P[x1] + y1], xf - 1, yf - 1);
  return (a + (b - a) * u + (c + (d - c) * u - (a + (b - a) * u)) * v) * 0.75;
}
export function fbm(x: number, y: number, oct = 5, period = 256, gain = 0.5) { let a = 1, s = 0, n = 0, f = 1; for (let i = 0; i < oct; i++) { s += a * noise2(x * f + i * 17, y * f + i * 31, period * f); n += a; a *= gain; f *= 2; } return s / n; }
export function ridged(x: number, y: number, oct = 5) { let a = 1, s = 0, n = 0, f = 1, w = 1; for (let i = 0; i < oct; i++) { let v = 1 - Math.abs(noise2(x * f + i * 9.1, y * f - i * 5.7)) * 1.6; v = Math.max(0, v); v *= v * w; w = Math.min(1, Math.max(0, v * 1.6)); s += v * a; n += a; a *= 0.5; f *= 2.03; } return s / n; }
export const hash2 = (x: number, y: number) => P[(P[x & 255] + y) & 255] / 255;
/** 타일링되는 보로노이: [최근접 거리, 두번째-첫번째, 셀 해시] */
export function voronoi(x: number, y: number, period: number): [number, number, number] {
  const xi = Math.floor(x), yi = Math.floor(y); let d1 = 9, d2 = 9, id = 0; const m = (n: number) => ((n % period) + period) % period;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = m(xi + i), cy = m(yi + j); const px = xi + i + 0.12 + 0.76 * hash2(cx, cy), py = yi + j + 0.12 + 0.76 * hash2(cx + 57, cy + 113); const d = Math.hypot(px - x, py - y); if (d < d1) { d2 = d1; d1 = d; id = hash2(cx + 91, cy + 7); } else if (d < d2) d2 = d; }
  return [d1, d2 - d1, id];
}
export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
