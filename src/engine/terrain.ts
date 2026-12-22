import * as THREE from 'three';
import { clamp, fbm, lerp, noise2, ridged, smooth } from '../core/noise.ts';
import { G } from '../core/materials.ts';
import { tex } from '../core/textures.ts';

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export interface TerrainSpec { seed?: number; flat?: number; hills?: number; mountains?: number; river?: { z: number; w: number; bend?: number } | null; sea?: { z: number; bay?: number } | null; season?: Season; ground?: 'grass' | 'soil' | 'paving' | 'sand' | 'snow' | 'asphalt' | 'mud'; groundR?: number; forest?: number; platform?: (x: number, z: number) => number }
const GRASS: Record<Season, number> = { spring: 0xa3b066, summer: 0x84994c, autumn: 0xbfa463, winter: 0xab9a74 }, FOREST: Record<Season, number> = { spring: 0x7f9450, summer: 0x567038, autumn: 0xa86e36, winter: 0x7a705a };
export const WATER_Y = -1.1;

/** 산맥·하천·해안선·평지를 하나의 높이 함수로 정의하고, 중심이 촘촘한 격자로 메시화한다. */
export class Terrain {
  mesh!: THREE.Mesh; mask: HTMLCanvasElement; private mctx: CanvasRenderingContext2D; maskTex: THREE.CanvasTexture; readonly maskSize = 320; s: Required<Omit<TerrainSpec, 'river' | 'sea' | 'platform'>> & TerrainSpec;
  constructor(spec: TerrainSpec) { this.s = { seed: 1, flat: 90, hills: 26, mountains: 260, season: 'summer', ground: 'grass', groundR: 0, forest: 1, ...spec } as Terrain['s']; this.mask = document.createElement('canvas'); this.mask.width = this.mask.height = 1024; this.mctx = this.mask.getContext('2d', { willReadFrequently: false })!; this.mctx.fillStyle = '#000'; this.mctx.fillRect(0, 0, 1024, 1024); this.maskTex = new THREE.CanvasTexture(this.mask); this.maskTex.colorSpace = THREE.NoColorSpace; this.maskTex.anisotropy = 4; }
  riverZ(x: number) { const r = this.s.river!; return r.z + (r.bend ?? 18) * Math.sin(x * 0.006 + this.s.seed) + 8 * Math.sin(x * 0.019 + this.s.seed * 2); }
  shoreZ(x: number) { const s = this.s.sea!; return s.z + (s.bay ?? 30) * Math.sin(x * 0.004 + this.s.seed) * smooth(40, 300, Math.abs(x)) + 10 * noise2(x * 0.02, this.s.seed * 3.1); }
  height(x: number, z: number): number {
    const s = this.s, d = Math.hypot(x, z), o = s.seed * 13.7; let h = fbm(x * 0.03 + o, z * 0.03, 3) * 0.7 * smooth(s.flat * 0.6, s.flat * 1.2, d);
    const back = smooth(0.6, -0.9, z / Math.max(d, 1)); // 북쪽(-Z)이 높은 배산임수 구도
    const hk = smooth(s.flat, s.flat + 190, d); h += hk * s.hills * (0.55 + 0.75 * back) * Math.max(0, fbm(x * 0.0065 + o, z * 0.0065 - o, 5) * 1.5 + 0.42);
    const mk = smooth(s.flat + 160, s.flat + 900, d); h += mk * s.mountains * (0.3 + 0.85 * back) * (ridged(x * 0.00125 + o, z * 0.00125 + o * 0.3, 6) * 1.15 + 0.08 + 0.2 * fbm(x * 0.004, z * 0.004 + o, 4));
    if (s.river) { const rz = this.riverZ(x), q = Math.abs(z - rz), w = s.river.w / 2; const bank = smooth(w + 34, w + 2, q); h = lerp(h, Math.min(h, 0.2), bank * 0.95); h = lerp(h, -4.2, smooth(w + 5, w * 0.5, q)); const beyond = smooth(w + 60, w + 420, q) ; if (z * Math.sign(s.river.z) > Math.abs(rz)) h *= 0.35 + 0.65 * beyond; }
    if (s.sea) { const sz = this.shoreZ(x); const q = (z - sz) * Math.sign(s.sea.z || 1); h = lerp(h, Math.min(h, 0.4), smooth(-55, -8, q)); h = lerp(h, -1.1, smooth(-10, 6, q)); h = lerp(h, -9, smooth(4, 60, q)); if (q > 60) { const isl = Math.max(0, ridged(x * 0.0021 + o, z * 0.0021, 5) - 0.42) * 300 * smooth(260, 900, q); h += isl; } }
    if (s.platform) h = Math.max(h, 0) * 0 + (s.platform(x, z) || h); return h;
  }
  private px(x: number) { return (x / this.maskSize + 0.5) * 1024; }
  /** 마스크 칠하기: path=흙길(R) field=논밭(G) paving=박석/포장(B) */
  paintPath(pts: [number, number][], w: number, ch: 'path' | 'paving' | 'field' = 'path', a = 1) { const g = this.mctx; g.globalCompositeOperation = 'lighter'; g.strokeStyle = this.col(ch, a); g.lineCap = 'round'; g.lineJoin = 'round'; for (const [ww, al] of [[w * 1.35, 0.35], [w, 1]] as const) { g.globalAlpha = al; g.lineWidth = ww / this.maskSize * 1024; g.beginPath(); pts.forEach((p, i) => { const X = this.px(p[0]), Y = this.px(p[1]); if (!i) g.moveTo(X, Y); else { const q = pts[i - 1]; g.quadraticCurveTo(this.px(q[0]), this.px(q[1]), (this.px(q[0]) + X) / 2, (this.px(q[1]) + Y) / 2); if (i === pts.length - 1) g.lineTo(X, Y); } }); g.stroke(); } g.globalAlpha = 1; this.maskTex.needsUpdate = true; return this; }
  paintRect(x: number, z: number, w: number, d: number, ch: 'path' | 'paving' | 'field' = 'paving', a = 1, rot = 0) { const g = this.mctx; g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = this.col(ch, a); g.translate(this.px(x), this.px(z)); g.rotate(rot); const k = 1024 / this.maskSize; g.fillRect(-w / 2 * k, -d / 2 * k, w * k, d * k); g.restore(); this.maskTex.needsUpdate = true; return this; }
  paintDisc(x: number, z: number, r: number, ch: 'path' | 'paving' | 'field' = 'path', a = 1) { const g = this.mctx; g.globalCompositeOperation = 'lighter'; const X = this.px(x), Y = this.px(z), R = r / this.maskSize * 1024; const gr = g.createRadialGradient(X, Y, R * 0.55, X, Y, R); const c = ch === 'path' ? '255,0,0' : ch === 'field' ? '0,255,0' : '0,0,255'; gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(X - R, Y - R, R * 2, R * 2); this.maskTex.needsUpdate = true; return this; }
  private col(ch: string, a: number) { const v = Math.round(a * 255); return ch === 'path' ? `rgb(${v},0,0)` : ch === 'field' ? `rgb(0,${v},0)` : `rgb(0,0,${v})`; }
  build(quality: number): THREE.Mesh {
    const n = Math.round(150 + quality * 45), half = 3000, a = 0.05; const map = (i: number) => { const t = i / n * 2 - 1, u = Math.abs(t); return Math.sign(t) * (a * u + (1 - a) * Math.pow(u, 3.3)) * half; };
    const xs = Array.from({ length: n + 1 }, (_, i) => map(i)), pos = new Float32Array((n + 1) ** 2 * 3), nor = new Float32Array((n + 1) ** 2 * 3), idx: number[] = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const k = (j * (n + 1) + i) * 3, x = xs[i], z = xs[j]; const e = Math.max(0.6, Math.abs(x) * 0.012, Math.abs(z) * 0.012); const h = this.height(x, z); pos[k] = x; pos[k + 1] = h; pos[k + 2] = z; const hx = this.height(x + e, z) - this.height(x - e, z), hz = this.height(x, z + e) - this.height(x, z - e); const l = 1 / Math.hypot(hx, 2 * e, hz); nor[k] = -hx * l; nor[k + 1] = 2 * e * l; nor[k + 2] = -hz * l; }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const p = j * (n + 1) + i; idx.push(p, p + n + 1, p + 1, p + 1, p + n + 1, p + n + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx); g.computeBoundingSphere();
    this.mesh = new THREE.Mesh(g, this.material()); this.mesh.receiveShadow = true; this.mesh.name = 'terrain'; return this.mesh;
  }
  private material() {
    const s = this.s, m = new THREE.MeshStandardMaterial({ roughness: 0.95 }); const T = { grass: tex('grassy'), soil: tex('ground'), rock: tex('rock'), pave: tex(s.ground === 'asphalt' ? 'asphalt' : 'paving'), forest: tex('leaves') };
    const gc: Record<string, number> = { grass: GRASS[s.season], soil: 0xb99a6e, paving: 0xb9ae9a, sand: 0xd0b98c, snow: 0xe4e9f0, asphalt: 0x4a4b4e, mud: 0x6d5742 }; const wet = s.sea ? this.s.sea!.z : 1e9;
    const U = { tG: { value: T.grass.map }, tGn: { value: T.grass.normalMap }, tS: { value: T.soil.map }, tSn: { value: T.soil.normalMap }, tR: { value: T.rock.map }, tRn: { value: T.rock.normalMap }, tP: { value: T.pave.map }, tPn: { value: T.pave.normalMap }, tF: { value: T.forest.map }, tMask: { value: this.maskTex }, cG: { value: new THREE.Color(GRASS[s.season]) }, cF: { value: new THREE.Color(FOREST[s.season]) }, cC: { value: new THREE.Color(gc[s.ground]) }, cP: { value: new THREE.Color(s.ground === 'asphalt' ? 0x55575a : 0xc3b8a3) }, uCR: { value: s.ground === 'grass' ? 0 : s.groundR || s.flat }, uForest: { value: s.forest }, uCk: { value: s.ground === 'paving' || s.ground === 'asphalt' ? 1 : 0 } }; void wet;
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, G, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN2;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = position; vN2 = normal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vW; varying vec3 vN2; uniform sampler2D tG,tGn,tS,tSn,tR,tRn,tP,tPn,tF,tMask; uniform vec3 cG,cF,cC,cP; uniform float uCR,uForest,uCk,uSnow,uWet,uFogFall,uFogBase; uniform vec3 uSunDir,uFogSun;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return vn(p)*.5+vn(p*2.1+3.)*.25+vn(p*4.3+7.)*.13+vn(p*8.7+1.)*.07; }
vec3 nmix = vec3(0.0); float rmix = 0.95;`)
        .replace('#include <map_fragment>', `{ vec3 N = normalize(vN2); vec2 w = vW.xz; float dist = length(vW - cameraPosition);
 float mac = fb(w * 0.035), mac2 = fb(w * 0.21 + 5.0); vec4 mk = vec4(0.0); vec2 mu = w / ${this.maskSize.toFixed(1)} + 0.5; if (mu.x > 0. && mu.x < 1. && mu.y > 0. && mu.y < 1.) mk = texture2D(tMask, vec2(mu.x, 1.0 - mu.y));
 float r = length(w); float slope = 1.0 - N.y;
 vec3 g = texture2D(tG, w / 2.8).rgb * mix(1.0, texture2D(tG, w / 11.0).g * 1.5, 0.6); vec3 col = cG * g * (0.62 + mac * 0.95); col = mix(col, cG * vec3(1.18, 1.0, 0.72) * g, smoothstep(0.45, 0.75, mac2) * 0.5); vec3 nn = texture2D(tGn, w / 2.8).xyz * 2. - 1.;
 vec3 soil = mix(texture2D(tS, w / 2.4).rgb, texture2D(tS, w.yx / 9.7 + 0.37).rgb, 0.5) * (0.75 + mac2 * 0.6); vec3 sn = texture2D(tSn, w / 2.4).xyz * 2. - 1.;
 float forest = uForest * smoothstep(2.5, 9.0, vW.y + (mac - 0.5) * 6.0) * smoothstep(0.02, 0.09, slope + mac * 0.05 + smoothstep(120., 500., r) * 0.1);
 vec3 fc = cF * (texture2D(tF, w / 19.0).rgb * 0.7 + texture2D(tF, w / 61.0).rgb * 0.6) * (0.55 + mac * 0.95); col = mix(col, fc, forest * 0.93);
 float bare = smoothstep(0.62, 0.8, mac2 + slope * 0.6) * (1.0 - forest); col = mix(col, vec3(0.42, 0.32, 0.21) * soil * 1.35, bare * 0.7); nn = mix(nn, sn, bare);
 if (uCR > 0.0) { float c = 1.0 - smoothstep(uCR * 0.72, uCR, r + (mac2 - 0.5) * 26.0 * (1.0 - uCk)); vec3 cc = uCk > 0.5 ? cC * texture2D(tP, w / 4.0).rgb * 1.25 : cC * soil * 1.2; col = mix(col, cc, c); nn = mix(nn, uCk > 0.5 ? texture2D(tPn, w / 4.0).xyz * 2. - 1. : sn, c); }
 float pth = clamp(mk.r + (mac2 - 0.5) * 0.7 * step(0.05, mk.r), 0., 1.); pth = smoothstep(0.25, 0.65, pth); col = mix(col, vec3(0.56, 0.44, 0.3) * soil * 1.45, pth); nn = mix(nn, sn, pth);
 float fl = smoothstep(0.3, 0.6, mk.g); vec3 fcol = vec3(0.3, 0.22, 0.14) * soil * 1.5; col = mix(col, fcol, fl); nn = mix(nn, sn, fl);
 float pv = smoothstep(0.35, 0.6, mk.b); col = mix(col, cP * texture2D(tP, w / 4.0).rgb * 1.2, pv); nn = mix(nn, texture2D(tPn, w / 4.0).xyz * 2. - 1., pv);
 float rk = smoothstep(0.34, 0.55, slope + (mac - 0.5) * 0.22); vec2 rv = abs(N.x) > abs(N.z) ? vW.zy : vW.xy; vec3 rc = mix(texture2D(tR, rv / 7.0).rgb, texture2D(tR, rv / 83.0).rgb, smoothstep(60.0, 420.0, dist) * 0.75) * mix(vec3(1.0), texture2D(tR, rv / 29.0).rgb * 1.5, 0.6) * vec3(0.52, 0.49, 0.44) * (0.7 + mac * 0.8); col = mix(col, rc, rk); nn = mix(nn, texture2D(tRn, rv / 7.0).xyz * 2. - 1., rk * 0.8);
 float shore = smoothstep(0.9, -0.5, vW.y + mac2 * 0.7) * step(0.001, ${s.river || s.sea ? '1.0' : '0.0'}); col = mix(col, ${s.sea ? 'vec3(0.62,0.53,0.38)' : 'vec3(0.43,0.37,0.28)'} * soil * 1.3, shore * (1.0 - rk) * (1.0 - pv)); col *= mix(1.0, 0.55, smoothstep(-0.55, -1.2, vW.y));
 float sn2 = uSnow * smoothstep(0.5, 0.78, N.y + (mac2 - 0.5) * 0.25) * (1.0 - 0.35 * forest); col = mix(col, vec3(0.84, 0.88, 0.94) * (0.88 + 0.16 * mac2), sn2); nn = mix(nn, vec3(0., 0., 1.), sn2 * 0.6);
 col *= 1.0 - 0.32 * uWet; rmix = mix(0.96, 0.4, uWet * smoothstep(0.35, 0.65, mac2) * (1.0 - sn2)); nmix = nn * (1.0 - smoothstep(30.0, 160.0, dist)); diffuseColor.rgb = col; }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rmix;')
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(normalize(vN2) + vec3(nmix.x, 0.0, nmix.y) * 0.75), 0.0)).xyz);')
        .replace('#include <fog_fragment>', `#ifdef USE_FOG
 { vec3 fr = vW - cameraPosition; float fd = length(fr); vec3 fdir = fr / max(fd, 1e-3); float k = uFogFall; float h0 = exp(-k * max(cameraPosition.y - uFogBase, 0.0)); float integ = abs(fr.y) > 0.01 ? (1.0 - exp(clamp(-k * fr.y, -20.0, 20.0))) / (k * fr.y) : 1.0; float amt = 1.0 - exp(-fogDensity * fd * h0 * clamp(integ, 0.0, 6.0)); float sg = pow(max(dot(fdir, uSunDir), 0.0), 6.0); gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, uFogSun, sg * 0.65), clamp(amt, 0.0, 1.0)); }
#endif`); };
    m.customProgramCacheKey = () => `terrain${s.sea ? 's' : s.river ? 'r' : 'n'}`; return m;
  }
  dispose() { this.mesh?.geometry.dispose(); (this.mesh?.material as THREE.Material)?.dispose(); this.maskTex.dispose(); }
  static slope(t: Terrain, x: number, z: number) { return Math.hypot(t.height(x + 1, z) - t.height(x - 1, z), t.height(x, z + 1) - t.height(x, z - 1)) / 2; }
}
export { clamp };
