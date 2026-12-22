import * as THREE from 'three';
import { clamp, fbm, hash2, lerp, noise2, Rng, smooth, voronoi } from './noise.ts';

/** 절차적 타일 텍스처. 화소 함수가 색·높이·거칠기를 돌려주면 알베도/노멀/거칠기 맵을 만든다. */
export type Px = { r: number; g: number; b: number; h: number; rough: number };
export interface TexSet { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture; metres: number }
export const texConfig = { size: 512, aniso: 8 };

function finish(t: THREE.Texture, srgb: boolean) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = texConfig.aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
export function makeTex(fn: (u: number, v: number, o: Px) => void, metres: number, bump: number, size = texConfig.size): TexSet {
  const n = size, col = new Uint8Array(n * n * 4), nor = new Uint8Array(n * n * 4), rou = new Uint8Array(n * n * 4), H = new Float32Array(n * n); const o: Px = { r: 0, g: 0, b: 0, h: 0, rough: 0.8 };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { o.rough = 0.85; fn(x / n, y / n, o); const i = (y * n + x) * 4; H[y * n + x] = o.h; col[i] = clamp(o.r) * 255; col[i + 1] = clamp(o.g) * 255; col[i + 2] = clamp(o.b) * 255; col[i + 3] = 255; rou[i] = 255; rou[i + 1] = clamp(o.rough) * 255; rou[i + 2] = 0; rou[i + 3] = 255; }
  const k = bump * n / metres;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; const dx = (H[y * n + ((x + 1) % n)] - H[y * n + ((x + n - 1) % n)]) * 0.5 * k, dy = (H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x]) * 0.5 * k; const l = 1 / Math.hypot(dx, dy, 1); nor[i * 4] = (-dx * l * 0.5 + 0.5) * 255; nor[i * 4 + 1] = (-dy * l * 0.5 + 0.5) * 255; nor[i * 4 + 2] = (l * 0.5 + 0.5) * 255; nor[i * 4 + 3] = 255; }
  const mk = (d: Uint8Array, s: boolean) => finish(new THREE.DataTexture(d, n, n, THREE.RGBAFormat), s);
  return { map: mk(col, true), normalMap: mk(nor, false), roughnessMap: mk(rou, false), metres };
}
const set = (o: Px, c: number, k = 1) => { o.r = ((c >> 16) & 255) / 255 * k; o.g = ((c >> 8) & 255) / 255 * k; o.b = (c & 255) / 255 * k; };
const mixc = (o: Px, c: number, t: number, k = 1) => { o.r = lerp(o.r, ((c >> 16) & 255) / 255 * k, t); o.g = lerp(o.g, ((c >> 8) & 255) / 255 * k, t); o.b = lerp(o.b, (c & 255) / 255 * k, t); };

/** 가공석 쌓기: rows 줄, 줄마다 어긋난 이음매 */
function ashlar(u: number, v: number, rows: number, cols: number, jitter: number): [number, number, number] {
  const ry = v * rows, r = Math.floor(ry), fy = ry - r; const off = hash2(r, 3) * 0.9; const cx = (u * cols + off); const c = Math.floor(cx); const cc = ((c % cols) + cols) % cols; const j0 = (hash2(cc, r + 9) - 0.5) * jitter, j1 = (hash2((cc + 1) % cols, r + 9) - 0.5) * jitter; let fx = cx - c; fx = (fx - j0) / (1 + j1 - j0); let id = hash2(cc + 5, r + 41);
  if (fx < 0) id = hash2(((cc - 1 + cols) % cols) + 5, r + 41); if (fx > 1) id = hash2(((cc + 1) % cols) + 5, r + 41); fx = fx < 0 ? 1 + fx : fx > 1 ? fx - 1 : fx;
  return [Math.min(fx, 1 - fx) / cols, Math.min(fy, 1 - fy) / rows, id];
}
type Maker = () => TexSet;
const defs: Record<string, Maker> = {
  wood: () => makeTex((u, v, o) => { const g = fbm(u * 26, v * 2, 4, 26) * 0.5 + 0.5, w = noise2(u * 6, v * 1, 6); const ring = Math.sin((u * 34 + w * 2.4) * 6.283) * 0.5 + 0.5; const k = 0.72 + g * 0.42 - ring * 0.1; set(o, 0xffffff, k); o.b *= 0.96; const crack = smooth(0.66, 0.9, fbm(u * 40, v * 2 + 7, 3, 40) * 0.5 + 0.6); o.h = g * 0.5 - crack * 0.5; mixc(o, 0x000000, crack * 0.3); o.rough = 0.72 + g * 0.2; }, 1, 0.004),
  planks: () => makeTex((u, v, o) => { const p = u * 5, i = Math.floor(p), f = p - i; const g = fbm(u * 40, v * 3 + i * 7, 4, 40) * 0.5 + 0.5; const e = smooth(0.0, 0.05, Math.min(f, 1 - f)); set(o, 0xffffff, (0.68 + g * 0.35 + hash2(i, 5) * 0.18) * lerp(0.35, 1, e)); o.h = e + g * 0.2; o.rough = 0.7 + g * 0.2; }, 1.2, 0.008),
  granite: () => makeTex((u, v, o) => { const g = fbm(u * 90, v * 90, 2, 90), m = fbm(u * 5, v * 5, 4, 5); const s = hash2(Math.floor(u * 512), Math.floor(v * 512)); const k = 0.8 + g * 0.18 + m * 0.16 + (s > 0.93 ? -0.2 : s < 0.06 ? 0.12 : 0); set(o, 0xf3eee6, k); o.h = g * 0.4 + m * 0.6; o.rough = 0.86; }, 1.6, 0.006),
  ashlar: () => makeTex((u, v, o) => { const [dx, dy, id] = ashlar(u, v, 6, 4, 0.35); const e = smooth(0.0, 0.012, Math.min(dx, dy)); const m = fbm(u * 16, v * 16, 5, 16), g = fbm(u * 80, v * 80, 2, 80); set(o, 0xefe8dc, (0.66 + id * 0.26 + m * 0.24 + g * 0.1) * lerp(0.4, 1, e)); mixc(o, 0x5c6148, clamp(m - 0.1) * 0.45); o.h = e * (0.7 + id * 0.3) + m * 0.35 + g * 0.08; o.rough = 0.9; }, 3, 0.05),
  rubble: () => makeTex((u, v, o) => { const wx = u + fbm(u * 8, v * 8, 2, 8) * 0.02, wy = v + fbm(u * 8 + 3, v * 8, 2, 8) * 0.02; const [, e, id] = voronoi(wx * 9, wy * 13 - Math.floor(wy * 13) * 0, 117); const ed = smooth(0.02, 0.2, e), g = fbm(u * 40, v * 40, 4, 40); set(o, id > 0.6 ? 0xd9cdb9 : id > 0.3 ? 0xc4bcae : 0xb4a893, (0.72 + id * 0.25 + g * 0.24) * lerp(0.28, 1, ed)); o.h = ed * (0.7 + 0.3 * id) + g * 0.12; o.rough = 0.92; }, 2.6, 0.07),
  brick: () => makeTex((u, v, o) => { const [dx, dy, id] = ashlar(u, v, 16, 6, 0); const e = smooth(0.0, 0.006, Math.min(dx, dy) - 0.002); const g = fbm(u * 60, v * 60, 3, 60); set(o, 0xd8cfc2, 0.8); mixc(o, 0xffffff, e, 0.7 + id * 0.35 + g * 0.25); o.h = e + g * 0.1; o.rough = 0.88; }, 1.3, 0.008),
  plaster: () => makeTex((u, v, o) => { const m = fbm(u * 6, v * 6, 6, 6), g = fbm(u * 70, v * 70, 2, 70); set(o, 0xffffff, 0.9 + m * 0.12 + g * 0.04); mixc(o, 0xa58c66, smooth(0.12, 0.6, m) * 0.25); o.h = m + g * 0.25; o.rough = 0.94; }, 2.5, 0.012),
  mud: () => makeTex((u, v, o) => { const m = fbm(u * 8, v * 8, 6, 8), s = noise2(u * 120, v * 18, 120); set(o, 0xffffff, 0.8 + m * 0.25 + (s > 0.35 ? 0.12 : 0)); const c = voronoi(u * 7, v * 7, 7)[1]; const cr = smooth(0.0, 0.035, c + m * 0.04); o.r *= lerp(0.7, 1, cr); o.g *= lerp(0.7, 1, cr); o.b *= lerp(0.7, 1, cr); o.h = m * 0.6 + cr * 0.4 + s * 0.12; o.rough = 0.97; }, 2.2, 0.02),
  thatch: () => makeTex((u, v, o) => { const s = noise2(u * 140, v * 7, 140) * 0.6 + noise2(u * 70 + 9, v * 5, 70) * 0.5; const layer = (v * 5) % 1; const m = fbm(u * 5, v * 5, 4, 5); const k = 0.62 + s * 0.4 + m * 0.22 + layer * 0.16; set(o, 0xffffff, k); o.h = s * 0.5 + layer * 0.6 + m * 0.3; o.rough = 0.98; }, 1.8, 0.05),
  tile: () => makeTex((u, v, o) => { const m = fbm(u * 6, v * 6, 5, 6), g = fbm(u * 60, v * 60, 2, 60); const row = (v * 5) % 1; const id = hash2(Math.floor(u * 6), Math.floor(v * 5)); set(o, 0xffffff, (0.72 + m * 0.3 + g * 0.12 + id * 0.16) * lerp(0.55, 1, smooth(0, 0.1, row))); mixc(o, 0x8a8f6c, smooth(0.18, 0.6, m) * 0.35); o.h = row * 0.8 + g * 0.1; o.rough = 0.74 + m * 0.2; }, 1.5, 0.02),
  fabric: () => makeTex((u, v, o) => { const w = Math.sin(u * 6.283 * 64), t = Math.sin(v * 6.283 * 64); const c = ((Math.floor(u * 128) + Math.floor(v * 128)) & 1) ? w * w : t * t; const m = fbm(u * 6, v * 6, 4, 6); set(o, 0xffffff, 0.9 + c * 0.07 + m * 0.07); o.h = c * 0.4 + m * 0.8; o.rough = 0.88; }, 0.16, 0.0009, 256),
  bark: () => makeTex((u, v, o) => { const [, e, id] = voronoi(u * 7 + fbm(u * 4, v * 4, 3, 4) * 0.5, v * 5, 35); const g = fbm(u * 30, v * 30, 4, 30); const ed = smooth(0.03, 0.3, e); set(o, 0xffffff, lerp(0.35, 0.85 + id * 0.25, ed) + g * 0.2); o.h = ed + g * 0.3; o.rough = 0.95; }, 0.9, 0.04),
  rock: () => makeTex((u, v, o) => { const m = fbm(u * 4, v * 4, 7, 4), n = 1 - Math.abs(fbm(u * 7 + 3, v * 7, 5, 7)) * 2; const g = fbm(u * 64, v * 64, 2, 64); set(o, 0xffffff, 0.72 + m * 0.4 + g * 0.12 - smooth(0.86, 1, n) * 0.25); o.h = m * 1.4 + n * 0.4 + g * 0.1; o.rough = 0.92; }, 4, 0.16),
  concrete: () => makeTex((u, v, o) => { const m = fbm(u * 5, v * 5, 6, 5), st = fbm(u * 24, v * 2, 3, 24); const j = smooth(0, 0.004, Math.min(u, 1 - u, Math.abs(v - 0.5), v, 1 - v)); set(o, 0xffffff, (0.82 + m * 0.16 + st * 0.08) * lerp(0.6, 1, j)); o.h = m * 0.4 + j * 0.4; o.rough = 0.88; }, 3, 0.01),
  asphalt: () => makeTex((u, v, o) => { const g = hash2(Math.floor(u * 256), Math.floor(v * 256)), m = fbm(u * 5, v * 5, 5, 5); set(o, 0xffffff, 0.75 + g * 0.3 + m * 0.2); o.h = g * 0.5; o.rough = 0.9; }, 2, 0.006, 256),
  metal: () => makeTex((u, v, o) => { const m = fbm(u * 8, v * 8, 5, 8), s = noise2(u * 80, v * 3, 80); set(o, 0xffffff, 0.86 + m * 0.18 + s * 0.05); o.h = m * 0.5 + s * 0.1; o.rough = 0.42 + m * 0.35; }, 1, 0.003),
  paper: () => makeTex((u, v, o) => { const f = noise2(u * 50, v * 90, 90) * noise2(u * 30, v * 20, 30); set(o, 0xffffff, 0.95 + f * 0.18); o.h = f; o.rough = 0.95; }, 0.7, 0.001, 256),
  ground: () => makeTex((u, v, o) => { const m = fbm(u * 5, v * 5, 6, 5), [d, , id] = voronoi(u * 26, v * 26, 26); const peb = id > 0.86 ? smooth(0.26, 0.12, d) * 0.8 : 0; const g = fbm(u * 70, v * 70, 2, 70); set(o, 0xffffff, 0.76 + m * 0.3 + g * 0.16 + peb * 0.12); o.h = m * 0.6 + peb * 0.6 + g * 0.15; o.rough = 0.95; }, 2.4, 0.035),
  grassy: () => makeTex((u, v, o) => { const s = noise2(u * 60, v * 60, 60), t = noise2(u * 110 + 4, v * 40, 110), m = fbm(u * 4, v * 4, 5, 4); set(o, 0xffffff, 0.68 + s * 0.26 + t * 0.2 + m * 0.25); o.h = s * 0.7 + t * 0.6 + m; o.rough = 0.96; }, 2.8, 0.05),
  leaves: () => makeTex((u, v, o) => { const [d, e, id] = voronoi(u * 16, v * 16, 16); const m = fbm(u * 5, v * 5, 4, 5); set(o, 0xffffff, (0.55 + id * 0.5 + m * 0.25) * lerp(0.4, 1, smooth(0, 0.3, e))); o.h = (1 - d) + id * 0.4; o.rough = 0.85; }, 2.6, 0.2),
  /** 창호지 살문 */
  lattice: () => makeTex((u, v, o) => { const fx = (u * 6) % 1, fy = (v * 8) % 1; const bar = Math.min(Math.min(fx, 1 - fx) / 6, Math.min(fy, 1 - fy) / 8); const fr = Math.min(u, 1 - u, v, 1 - v); const wood = fr < 0.05 || bar < 0.011 || v < 0.24; const g = fbm(u * 40, v * 4, 3, 40); if (wood) { set(o, 0x6a452c, 0.85 + g * 0.35); const pn = v < 0.24 && v > 0.07 && u > 0.1 && u < 0.9; o.h = pn ? 0.5 : 1; } else { set(o, 0xeee4cd, 0.93 + fbm(u * 20, v * 20, 3, 20) * 0.1); o.h = 0; } o.rough = 0.85; }, 1, 0.02),
  /** 근현대 창: 짙은 유리와 창틀 */
  windows: () => makeTex((u, v, o) => { const fx = (u * 4) % 1, fy = (v * 4) % 1, id = hash2(Math.floor(u * 4), Math.floor(v * 4)); const win = fx > 0.16 && fx < 0.84 && fy > 0.24 && fy < 0.84; const mull = Math.abs(fx - 0.5) < 0.02; if (win && !mull) { set(o, 0x53646e, 0.55 + id * 0.75 + (fy - 0.5) * 0.3); o.h = 0; o.rough = 0.12; } else { set(o, 0xffffff, 0.88 + fbm(u * 12, v * 12, 4, 12) * 0.14 - (fy < 0.24 && fx > 0.16 && fx < 0.84 ? 0.08 : 0)); o.h = 1; o.rough = 0.85; } }, 12, 0.18),
  glassTower: () => makeTex((u, v, o) => { const fx = (u * 8) % 1, fy = (v * 4) % 1, id = hash2(Math.floor(u * 8), Math.floor(v * 4)); const f = Math.min(fx, 1 - fx) < 0.03 || fy < 0.12; if (f) { set(o, 0xa9b3b8); o.h = 1; o.rough = 0.35; } else { set(o, 0x4d6a7d, 0.75 + id * 0.35); o.h = 0; o.rough = 0.07; } }, 14, 0.08),
  /** 단청: 뇌록 바탕, 머리초 문양 */
  dancheong: () => makeTex((u, v, o) => { const d = Math.min(u, 1 - u); set(o, 0x3f7a63); const y = Math.abs(v - 0.5) * 2; const b = d * 9 - Math.sin((1 - y) * 3.1416) * 0.55; if (b < 1.7) { const k = Math.floor((b + 1) * 3.2); set(o, [0x8c2f22, 0xe9dcc0, 0x24527a, 0xd9893a, 0x2f6e55, 0xe9dcc0, 0xa33e2a, 0x1f3f5e, 0xd9893a][((k % 9) + 9) % 9]); } const fl = Math.hypot((d - 0.09) * 5, y * 0.9); if (fl < 0.4) { const a = Math.atan2(y * Math.sign(v - 0.5), (d - 0.09) * 5); set(o, fl < 0.12 ? 0xd9893a : Math.cos(a * 6) > 0 ? 0xb14432 : 0xf0e4cc); } if (y > 0.9) set(o, 0xe9dcc0); const g = fbm(u * 20, v * 20, 4, 20); o.r *= 0.88 + g * 0.2; o.g *= 0.88 + g * 0.2; o.b *= 0.88 + g * 0.2; o.h = g * 0.2; o.rough = 0.8; }, 1, 0.002),
  paving: () => makeTex((u, v, o) => { const [dx, dy, id] = ashlar(u, v, 5, 4, 0.5); const e = smooth(0.0, 0.016, Math.min(dx, dy)); const m = fbm(u * 14, v * 14, 5, 14); set(o, 0xf1ebdd, (0.72 + id * 0.2 + m * 0.2) * lerp(0.5, 1, e)); mixc(o, 0x7d8357, (1 - e) * 0.5); o.h = e + m * 0.25; o.rough = 0.92; }, 4, 0.03),
};
const cache = new Map<string, TexSet>();
export function tex(name: string): TexSet { let t = cache.get(name); if (!t) { const d = defs[name]; if (!d) throw new Error('텍스처 정의 없음: ' + name); t = d(); cache.set(name, t); } return t; }
export const textureNames = Object.keys(defs);
export function disposeTextures() { cache.forEach(t => { t.map.dispose(); t.normalMap.dispose(); t.roughnessMap.dispose(); }); cache.clear(); }

/** 잎·솔잎·풀 카드(알파 컷아웃) */
const cards = new Map<string, THREE.Texture>();
export function cardTex(kind: 'pine' | 'leaf' | 'bare' | 'blossom' | 'reed' | 'smoke' | 'fire'): THREE.Texture {
  const hit = cards.get(kind); if (hit) return hit;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; const r = new Rng(kind); g.lineCap = 'round';
  if (kind === 'pine') { for (let k = 0; k < 26; k++) { const x = r.range(40, 216), y = r.range(40, 216); for (let i = 0; i < 34; i++) { const a = r.range(0, 6.283), l = r.range(16, 36); const v = r.int(90, 235); g.strokeStyle = `rgb(${v * 0.92},${v},${v * 0.8})`; g.lineWidth = r.range(1.2, 2.4); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.8); g.stroke(); } } }
  else if (kind === 'leaf' || kind === 'blossom') { g.strokeStyle = '#6b5a48'; g.lineWidth = 2; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(128, 236); g.quadraticCurveTo(r.range(60, 200), 150, r.range(20, 236), r.range(20, 200)); g.stroke(); } const n = kind === 'leaf' ? 210 : 300; for (let i = 0; i < n; i++) { const a = r.range(0, 6.283), d = Math.sqrt(r.next()) * 108; const x = 128 + Math.cos(a) * d, y = 124 + Math.sin(a) * d; const v = r.int(120, 250); g.save(); g.translate(x, y); g.rotate(r.range(0, 6.283)); g.fillStyle = kind === 'leaf' ? `rgb(${v},${v},${v * 0.86})` : `rgb(255,${v * 0.25 + 190},${v * 0.2 + 200})`; g.beginPath(); g.ellipse(0, 0, kind === 'leaf' ? 10 : 6, kind === 'leaf' ? 5.5 : 5, 0, 0, 6.3); g.fill(); g.restore(); } }
  else if (kind === 'bare') { const br = (x: number, y: number, a: number, l: number, w: number) => { if (w < 0.6) return; const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; g.strokeStyle = '#c4b8ab'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); const n = r.int(2, 3); for (let i = 0; i < n; i++) br(x2, y2, a + r.range(-0.7, 0.7), l * r.range(0.62, 0.86), w * 0.64); }; br(128, 256, -1.57, 46, 7); br(128, 230, -2.2, 40, 4); br(128, 230, -0.9, 40, 4); }
  else if (kind === 'reed') { for (let i = 0; i < 26; i++) { const x = r.range(70, 186), v = r.int(130, 240); g.strokeStyle = `rgb(${v},${v},${v * 0.75})`; g.lineWidth = r.range(2.5, 5); g.beginPath(); g.moveTo(x, 256); g.quadraticCurveTo(x + r.range(-10, 10), 130, x + r.range(-60, 60), r.range(6, 90)); g.stroke(); } }
  else { for (let i = 0; i < 26; i++) { const a = r.range(0, 6.283), d = r.range(0, 58), R = r.range(28, 62); const x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d; const gr = g.createRadialGradient(x, y, 0, x, y, R); const al = kind === 'fire' ? 0.24 : 0.13; gr.addColorStop(0, `rgba(255,255,255,${al})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (kind === 'pine' || kind === 'leaf' || kind === 'bare' || kind === 'blossom' || kind === 'reed') { // 투명 화소로 배경색이 번지지 않게 색을 채운다
    const d = g.getImageData(0, 0, 256, 256); for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 3] < 8) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 150; } g.putImageData(d, 0, 0);
  }
  cards.set(kind, t); return t;
}
/** 글자가 있는 현판·깃발·간판 */
export function signTex(text: string, o: { bg?: string; fg?: string; border?: string; w?: number; h?: number; vertical?: boolean; font?: string; weight?: number } = {}): THREE.Texture {
  const w = o.w ?? 512, h = o.h ?? 192, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; g.fillStyle = o.bg ?? '#14110f'; g.fillRect(0, 0, w, h); if (o.border) { g.strokeStyle = o.border; g.lineWidth = Math.min(w, h) * 0.07; g.strokeRect(0, 0, w, h); }
  const chars = [...text], n = chars.length; g.fillStyle = o.fg ?? '#e8d9a8'; g.textAlign = 'center'; g.textBaseline = 'middle'; const fam = o.font ?? '"Noto Serif KR", "Noto Sans KR Variable", serif';
  const s = o.vertical ? Math.min(w * 0.72, h * 0.84 / n) : Math.min(h * 0.62, w * 0.84 / n); g.font = `${o.weight ?? 700} ${s}px ${fam}`;
  chars.forEach((ch, i) => o.vertical ? g.fillText(ch, w / 2, h / 2 + (i - (n - 1) / 2) * s * 1.08) : g.fillText(ch, w / 2 + (i - (n - 1) / 2) * s * 1.12, h / 2 + s * 0.04));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
