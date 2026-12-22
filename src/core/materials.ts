import * as THREE from 'three';
import { tex, cardTex } from './textures.ts';

/** 모든 재질이 공유하는 전역 유니폼: 바람·눈·젖음·대기 원근 */
export const G = {
  uTime: { value: 0 }, uWind: { value: 0.5 }, uSnow: { value: 0 }, uWet: { value: 0 }, uNight: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0.4, 0.6, 0.3) }, uFogSun: { value: new THREE.Color(1, 0.9, 0.7) }, uFogFall: { value: 0.012 }, uFogBase: { value: 0 },
};
const FOG_V = `#ifdef USE_FOG\n vFogDepth = - mvPosition.z;\n vFogW = (inverse(viewMatrix) * mvPosition).xyz;\n#endif`;
const FOG_F = `#ifdef USE_FOG
 { vec3 fr = vFogW - cameraPosition; float fd = length(fr); vec3 fdir = fr / max(fd, 1e-3);
   float k = uFogFall; float dy = fr.y; float h0 = exp(-k * max(cameraPosition.y - uFogBase, 0.0));
   float integ = abs(dy) > 0.01 ? (1.0 - exp(clamp(-k * dy, -20.0, 20.0))) / (k * dy) : 1.0;
   float amt = 1.0 - exp(-fogDensity * fd * h0 * clamp(integ, 0.0, 6.0));
   float s = pow(max(dot(fdir, uSunDir), 0.0), 6.0);
   gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, uFogSun, s * 0.65), clamp(amt, 0.0, 1.0)); }
#endif`;
export interface PatchOpt { wind?: 'leaf' | 'grass' | 'flag'; noSnow?: boolean; person?: boolean; windows?: boolean; translucent?: boolean }
/** 표준 PBR 재질에 높이안개·눈덮임·젖음·바람을 주입한다. */
export function patch<T extends THREE.Material>(m: T, o: PatchOpt = {}, extra?: (s: THREE.WebGLProgramParametersWithUniforms) => void): T {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, G);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime; uniform float uWind;\n#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif\nvarying vec3 vWN; ${o.person ? 'attribute vec3 aMat; varying vec3 vMat; varying vec2 vPUv;' : ''}`).replace('#include <fog_vertex>', FOG_V)
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>\n vWN = normalize((vec4(transformedNormal, 0.0) * viewMatrix).xyz);${o.person ? ' vMat = aMat; vPUv = uv;' : ''}`);
    if (o.wind) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 wp = position;
      #ifdef USE_INSTANCING
        wp = (instanceMatrix * vec4(position, 1.0)).xyz;
      #endif
      ${o.wind === 'grass' ? `float b = max(position.y, 0.0); float g = sin(uTime * 1.7 + wp.x * 0.35 + wp.z * 0.22) + 0.5 * sin(uTime * 3.9 + wp.x * 1.3); transformed.x += g * uWind * 0.16 * b * b * 3.0; transformed.z += g * uWind * 0.07 * b * b * 3.0;`
        : o.wind === 'flag' ? `float b = uv.x; transformed.z += sin(uTime * 5.0 - uv.x * 7.0 + uv.y * 1.5) * 0.16 * b * (0.4 + uWind); transformed.y -= b * b * 0.12 * (1.2 - min(uWind, 1.0));`
        : `float g = sin(uTime * 1.3 + wp.x * 0.6 + wp.z * 0.5 + position.y) * 0.6 + sin(uTime * 3.1 + position.x * 3.0 + wp.z) * 0.25; transformed += vec3(g, g * 0.3, g * 0.6) * uWind * 0.09;`} }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uTime; uniform float uSnow; uniform float uWet; uniform float uNight; uniform vec3 uSunDir; uniform vec3 uFogSun; uniform float uFogFall; uniform float uFogBase;\n#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif\nvarying vec3 vWN; ${o.person ? 'varying vec3 vMat; varying vec2 vPUv;' : ''}`).replace('#include <fog_fragment>', FOG_F);
    if (o.person) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', `float roughnessFactor = vMat.x;
      float pt = floor(vMat.z + 0.5);
      if (pt == 1.0) { vec2 q = vPUv * vec2(26.0, 19.0); q.x += mod(floor(q.y), 2.0) * 0.5; vec2 f = fract(q); float e = smoothstep(0.02, 0.16, min(min(f.x, 1.0 - f.x), f.y)); diffuseColor.rgb *= mix(0.22, 0.8 + 0.4 * f.y, e); roughnessFactor = mix(0.9, roughnessFactor, e); }
      else if (pt == 2.0) { vec2 q = fract(vPUv * 7.0 + vec2(0.0, 0.5 * floor(mod(vPUv.x * 7.0, 2.0)))) - 0.5; float r = length(q); float pet = step(r, 0.26 + 0.1 * cos(atan(q.y, q.x) * 5.0)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.35 + 0.05, pet * 0.6); }
      else if (pt == 3.0) { float sL = step(0.5, fract(vPUv.x * 9.0)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.76, 0.64), sL * 0.85); }
      else if (pt == 4.0) { float n = fract(sin(dot(floor(vPUv * vec2(240.0, 9.0)), vec2(12.9898, 78.233))) * 43758.5453); diffuseColor.rgb *= 0.6 + 0.7 * n; }
      else if (pt == 5.0) { vec2 f = fract(vPUv * vec2(26.0, 17.0)); float e = smoothstep(0.07, 0.17, length(f - 0.5)); diffuseColor.rgb = mix(vec3(0.42, 0.33, 0.15), diffuseColor.rgb, e); roughnessFactor = mix(0.35, roughnessFactor, e); }`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y;');
    if (o.windows) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n { vec2 c = floor(vMapUv * WSCALE); float r = fract(sin(dot(c, vec2(41.3, 17.7))) * 9137.31); float isW = step(roughnessFactorW(vMapUv), 0.3); totalEmissiveRadiance += vec3(1.0, 0.72, 0.42) * isW * step(0.48, r) * uNight * (0.6 + r); }`).replace('void main() {', `float roughnessFactorW(vec2 u) { return texture2D(roughnessMap, u).g; }\nvoid main() {`);
    if (!o.noSnow) s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', `{ float up = smoothstep(0.35, 0.75, vWN.y * (gl_FrontFacing ? 1.0 : -1.0)); float sn = up * uSnow; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.89, 0.94), sn); roughnessFactor = mix(roughnessFactor, 0.85, sn); metalnessFactor *= 1.0 - sn; float wt = uWet * (1.0 - sn); diffuseColor.rgb *= 1.0 - 0.35 * wt * (1.0 - metalnessFactor); roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.45, wt * (0.35 + 0.65 * max(vWN.y, 0.0))); }\n#include <lights_physical_fragment>`);
    if (o.translucent) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 vd = normalize(vFogW - cameraPosition); float b = pow(max(dot(vd, uSunDir), 0.0), 3.0); outgoingLight += diffuseColor.rgb * uFogSun * b * 0.7; }\n#include <opaque_fragment>`);
    extra?.(s);
  };
  m.customProgramCacheKey = () => JSON.stringify(o) + (extra ? extra.toString().length : 0); return m;
}
interface Def { t?: string; c: number; rough?: number; metal?: number; scale?: number; norm?: number; side?: THREE.Side; em?: number; emi?: number; o?: PatchOpt; opacity?: number }
const D = THREE.DoubleSide;
const defs: Record<string, Def> = {
  wood: { t: 'wood', c: 0x7a5536 }, woodDark: { t: 'wood', c: 0x4a3222 }, woodRed: { t: 'wood', c: 0x8a3b28 }, woodOld: { t: 'wood', c: 0x8b7a66 }, woodLight: { t: 'wood', c: 0xb08a5c }, woodGreen: { t: 'wood', c: 0x3d6b58 },
  planks: { t: 'planks', c: 0x7d5a3c }, planksOld: { t: 'planks', c: 0x857460 }, planksRed: { t: 'planks', c: 0x7c3424 }, log: { t: 'bark', c: 0x7a6248 }, bamboo: { t: 'wood', c: 0xa89a55 },
  granite: { t: 'granite', c: 0xc9c2b6 }, graniteDark: { t: 'granite', c: 0x8f8a80 }, marble: { t: 'granite', c: 0xe6dfd2, rough: 0.7 }, ashlar: { t: 'ashlar', c: 0xcbbfa9 }, ashlarGrey: { t: 'ashlar', c: 0xb2ada2 }, rubble: { t: 'rubble', c: 0xb0a48f }, rock: { t: 'rock', c: 0x8d8678 }, rockDark: { t: 'rock', c: 0x5d5a55 }, stele: { t: 'rock', c: 0x7f7f74 },
  brick: { t: 'brick', c: 0xa4533c }, brickGrey: { t: 'brick', c: 0x81817c }, plaster: { t: 'plaster', c: 0xe9dfca }, plasterRed: { t: 'plaster', c: 0x9c4a34 }, plasterYellow: { t: 'plaster', c: 0xd9c083 }, mud: { t: 'mud', c: 0xa8845a }, mudDark: { t: 'mud', c: 0x6d5138 },
  thatch: { t: 'thatch', c: 0xb79a63 }, thatchOld: { t: 'thatch', c: 0x82745b }, reedMat: { t: 'thatch', c: 0xa88f5e, side: D }, tile: { t: 'tile', c: 0x565a5e }, tileGreen: { t: 'tile', c: 0x3f6a50, rough: 0.5 }, tileBlue: { t: 'tile', c: 0x355d6b, rough: 0.5 }, slate: { t: 'tile', c: 0x74502f },
  lattice: { t: 'lattice', c: 0xffffff, scale: 1 }, dancheong: { t: 'dancheong', c: 0xffffff }, paving: { t: 'paving', c: 0xc7bda9 }, paper: { t: 'paper', c: 0xf0e6cf, side: D }, cloth: { t: 'fabric', c: 0xffffff, side: D }, hide: { t: 'mud', c: 0x9a7650, side: D },
  concrete: { t: 'concrete', c: 0xb1aea6 }, concreteDark: { t: 'concrete', c: 0x716f6a }, asphalt: { t: 'asphalt', c: 0x46474a }, windowsA: { t: 'windows', c: 0xd3cab9, o: { windows: true } }, windowsB: { t: 'windows', c: 0xa9aeb0, o: { windows: true } }, windowsC: { t: 'windows', c: 0xb98d72, o: { windows: true } }, glassTower: { t: 'glassTower', c: 0xffffff, metal: 0.35, o: { windows: true } },
  iron: { t: 'metal', c: 0x55565a, metal: 0.85 }, rust: { t: 'metal', c: 0x7a4a30, metal: 0.4 }, steel: { t: 'metal', c: 0xb9bec2, metal: 0.9 }, bronze: { t: 'metal', c: 0x9c7034, metal: 0.85 }, bronzeOld: { t: 'metal', c: 0x4f6f5c, metal: 0.5 }, gold: { t: 'metal', c: 0xe6b34a, metal: 1 }, copper: { t: 'metal', c: 0xb46a42, metal: 0.9 },
  celadon: { c: 0x86a893, rough: 0.16 }, porcelain: { c: 0xeeeae0, rough: 0.2 }, clay: { t: 'mud', c: 0x9a6040 }, clayGrey: { t: 'mud', c: 0x77736c }, onggi: { c: 0x4a2a1c, rough: 0.3 }, lacquer: { c: 0x2c1410, rough: 0.25 }, glass: { c: 0x8fb0bd, rough: 0.05, metal: 0.1, opacity: 0.35 }, black: { c: 0x171719, rough: 0.5 }, white: { c: 0xf1eee7, rough: 0.6 }, paint: { c: 0xffffff, rough: 0.38 }, matte: { c: 0xffffff, rough: 0.9 }, rubber: { c: 0x1b1b1c, rough: 0.9 }, rope: { t: 'fabric', c: 0xb79c6a }, soil: { t: 'ground', c: 0x7b5f43 }, grass: { t: 'grassy', c: 0x6e8448 }, leaf: { t: 'leaves', c: 0x4e6a35 }, charcoal: { t: 'rock', c: 0x222020 },
  ember: { c: 0x5a1a08, em: 0xff5a14, emi: 3 }, lamp: { c: 0xffe2b0, em: 0xffb45a, emi: 2.2 }, screen: { c: 0x0c1820, em: 0x5fb4e8, emi: 1.2 }, molten: { c: 0xff7a20, em: 0xff6a10, emi: 5 }, led: { c: 0xffffff, em: 0xdfeaff, emi: 2.4 }, redlight: { c: 0xff3020, em: 0xff2010, emi: 3 },
};
const mats = new Map<string, THREE.MeshStandardMaterial>();
export const materialNames = Object.keys(defs);
/** 이름[#색상] 으로 재질을 얻는다. 예: mat('cloth#a03020') */
export function mat(key: string): THREE.MeshStandardMaterial {
  const hit = mats.get(key); if (hit) return hit; const [name, col] = key.split('#'); const d = defs[name]; if (!d) throw new Error('재질 정의 없음: ' + key);
  const m = new THREE.MeshStandardMaterial({ color: col ? parseInt(col, 16) : d.c, roughness: d.rough ?? 1, metalness: d.metal ?? 0, side: d.side ?? THREE.FrontSide, vertexColors: true });
  if (d.t) { const t = tex(d.t); const r = d.scale ?? 1 / t.metres; const cl = (x: THREE.Texture) => { x.repeat.set(r, r); return x; }; if (d.scale !== 1 && t.map.repeat.x === 1) { cl(t.map); cl(t.normalMap); cl(t.roughnessMap); } m.map = t.map; m.normalMap = t.normalMap; m.roughnessMap = t.roughnessMap; m.normalScale.setScalar(d.norm ?? 1); }
  if (d.em) { m.emissive.set(d.em); m.emissiveIntensity = d.emi ?? 1; } if (d.opacity) { m.transparent = true; m.opacity = d.opacity; m.depthWrite = false; }
  if (d.o?.windows) m.defines = { ...m.defines, WSCALE: name === 'glassTower' ? 'vec2(8.0,4.0)' : '4.0' };
  patch(m, d.o); m.name = key; mats.set(key, m); return m;
}
export function foliageMat(kind: 'pine' | 'leaf' | 'bare' | 'blossom' | 'reed', color: number): THREE.MeshStandardMaterial {
  const k = 'fol-' + kind + color; const h = mats.get(k); if (h) return h;
  const m = new THREE.MeshStandardMaterial({ map: cardTex(kind), color, alphaTest: 0.42, side: D, roughness: 0.9, vertexColors: true }); patch(m, { wind: kind === 'reed' ? 'grass' : 'leaf', translucent: true }); m.name = k; mats.set(k, m); return m;
}
export function disposeMaterials() { mats.forEach(m => m.dispose()); mats.clear(); }
export const materialCount = () => mats.size;
