import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mat } from './materials.ts';

export type V3 = [number, number, number];
export const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const q = new THREE.Quaternion(), e = new THREE.Euler();
export function M(p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: V3 | number = 1) { return new THREE.Matrix4().compose(v3(...p), q.setFromEuler(e.set(r[0], r[1], r[2], 'YXZ')).clone(), typeof s === 'number' ? v3(s, s, s) : v3(...s)); }

/** UV가 미터 단위인, 모서리를 깎은 상자. 완전한 직각 모서리가 없어 빛을 자연스럽게 받는다. */
export function boxGeo(w: number, h: number, d: number, bevel = Math.min(w, h, d) * 0.06): THREE.BufferGeometry {
  const b = Math.min(bevel, w / 3, h / 3, d / 3), pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const X = w / 2, Y = h / 2, Z = d / 2; const faces: [THREE.Vector3, THREE.Vector3, THREE.Vector3, number, number, number][] = [[v3(0, 0, 1), v3(1, 0, 0), v3(0, 1, 0), X, Y, Z], [v3(0, 0, -1), v3(-1, 0, 0), v3(0, 1, 0), X, Y, Z], [v3(1, 0, 0), v3(0, 0, -1), v3(0, 1, 0), Z, Y, X], [v3(-1, 0, 0), v3(0, 0, 1), v3(0, 1, 0), Z, Y, X], [v3(0, 1, 0), v3(1, 0, 0), v3(0, 0, -1), X, Z, Y], [v3(0, -1, 0), v3(1, 0, 0), v3(0, 0, 1), X, Z, Y]];
  const quad = (a: THREE.Vector3[], n: THREE.Vector3[], u: number[][]) => { const i = pos.length / 3; for (let k = 0; k < 4; k++) { pos.push(a[k].x, a[k].y, a[k].z); nor.push(n[k].x, n[k].y, n[k].z); uv.push(u[k][0], u[k][1]); } idx.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  for (const [n, u, v, hu, hv, hn] of faces) { const P = (a: number, c: number) => n.clone().multiplyScalar(hn).addScaledVector(u, a * (hu - b)).addScaledVector(v, c * (hv - b)); quad([P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)], [n, n, n, n], [[-hu, -hv], [hu, -hv], [hu, hv], [-hu, hv]]); }
  if (b > 0) for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) { const [n, , , , , hn] = faces[i], [m, , , , , hm] = faces[j]; if (Math.abs(n.dot(m)) > 0.5) continue; const t = n.clone().cross(m); const ht = Math.abs(t.x) * X + Math.abs(t.y) * Y + Math.abs(t.z) * Z - b; const A = n.clone().multiplyScalar(hn).addScaledVector(m, hm - b), B = m.clone().multiplyScalar(hm).addScaledVector(n, hn - b); quad([A.clone().addScaledVector(t, -ht), B.clone().addScaledVector(t, -ht), B.clone().addScaledVector(t, ht), A.clone().addScaledVector(t, ht)].reverse(), [n, m, m, n], [[0, -ht], [b, -ht], [b, ht], [0, ht]]); const g = pos.length / 3 - 4; // 감김 방향 보정
    const p0 = v3(pos[g * 3], pos[g * 3 + 1], pos[g * 3 + 2]), p1 = v3(pos[g * 3 + 3], pos[g * 3 + 4], pos[g * 3 + 5]), p2 = v3(pos[g * 3 + 6], pos[g * 3 + 7], pos[g * 3 + 8]); if (p1.sub(p0).cross(p2.sub(p0)).dot(n.clone().add(m)) < 0) { const l = idx.length; const a = idx[l - 5]; idx[l - 5] = idx[l - 4]; idx[l - 4] = a; const c = idx[l - 2]; idx[l - 2] = idx[l - 1]; idx[l - 1] = c; } }
  return mk(pos, nor, uv, idx);
}
export function mk(pos: number[], nor: number[] | null, uv: number[], idx: number[], col?: number[]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals(); return g; }
/** 매개변수 곡면 (u,v)->점. UV는 미터 근사. */
export function surf(nu: number, nv: number, f: (u: number, v: number, o: THREE.Vector3) => void, um = 1, vm = 1, flip = false) { const pos: number[] = [], uv: number[] = [], idx: number[] = [], o = v3(); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { f(i / nu, j / nv, o); pos.push(o.x, o.y, o.z); uv.push(i / nu * um, j / nv * vm); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); } return mk(pos, null, uv, idx); }
/** 회전체: [반지름, 높이] 윤곽 */
export function lathe(pts: [number, number][], seg = 20) { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg); const u = g.attributes.uv as THREE.BufferAttribute; const R = Math.max(...pts.map(p => p[0])); let L = 0; const acc = pts.map((p, i) => (i ? (L += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1])) : 0)); for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * R * 6.28, acc[i % pts.length]); return g; }
export function cyl(r0: number, r1: number, h: number, seg = 12, open = false) { const g = new THREE.CylinderGeometry(r1, r0, h, seg, 1, open); const u = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 6.28 * Math.max(r0, r1), u.getY(i) * h); return g; }
export function tube(pts: V3[], r: number | ((t: number) => number), seg = 8, steps = 12, closed = false) { const c = new THREE.CatmullRomCurve3(pts.map(p => v3(...p)), closed); const L = c.getLength(); const fr = c.computeFrenetFrames(steps, closed); const p = v3(); const rf = typeof r === 'number' ? () => r : r; const R0 = rf(0); return surf(seg, steps, (u, v, o) => { c.getPointAt(v, p); const i = Math.round(v * steps), a = u * Math.PI * 2, rr = rf(v); o.copy(p).addScaledVector(fr.normals[i], Math.cos(a) * rr).addScaledVector(fr.binormals[i], Math.sin(a) * rr); }, 6.28 * R0, L); }
export function sphere(r: number, w = 16, h = 12) { return new THREE.SphereGeometry(r, w, h); }
export function extrude(pts: [number, number][], depth: number, bevel = 0) { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 8 }); g.translate(0, 0, -depth / 2); return g; }

const tmpC = new THREE.Color();
/** 재질별로 기하를 모아 마지막에 하나의 메시로 병합하는 조립기 */
export class Kit {
  parts = new Map<string, THREE.BufferGeometry[]>(); stack: THREE.Matrix4[] = [new THREE.Matrix4()]; extras: THREE.Object3D[] = [];
  get top() { return this.stack[this.stack.length - 1]; }
  push(p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: V3 | number = 1) { this.stack.push(this.top.clone().multiply(M(p, r, s))); return this; }
  pop() { this.stack.pop(); return this; }
  at(p: V3, r: V3 | number, fn: () => void, s: V3 | number = 1) { this.push(p, typeof r === 'number' ? [0, r, 0] : r, s); fn(); this.pop(); return this; }
  add(m: string, g: THREE.BufferGeometry, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: V3 | number = 1, tint = 0xffffff) {
    let geo = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) geo.deleteAttribute(k); geo.morphAttributes = {}; geo.clearGroups();
    geo.applyMatrix4(this.top.clone().multiply(M(p, r, s))); const n = geo.attributes.position.count;
    if (!geo.attributes.color) { tmpC.set(tint); const c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = tmpC.r; c[i * 3 + 1] = tmpC.g; c[i * 3 + 2] = tmpC.b; } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
    let a = this.parts.get(m); if (!a) this.parts.set(m, a = []); a.push(geo); return this;
  }
  box(m: string, w: number, h: number, d: number, x = 0, y = 0, z = 0, ry = 0, bevel?: number) { return this.add(m, boxGeo(w, h, d, bevel), [x, y, z], [0, ry, 0]); }
  cyl(m: string, r0: number, r1: number, h: number, x = 0, y = 0, z = 0, seg = 12, r: V3 = [0, 0, 0]) { return this.add(m, cyl(r0, r1, h, seg), [x, y, z], r); }
  sph(m: string, r: number, x = 0, y = 0, z = 0, s: V3 | number = 1) { return this.add(m, sphere(r), [x, y, z], [0, 0, 0], s); }
  tube(m: string, pts: V3[], r: number | ((t: number) => number), seg = 8, steps = 12) { return this.add(m, tube(pts, r, seg, steps)); }
  /** 두 점을 잇는 막대 */
  bar(m: string, a: V3, b: V3, r: number, r1 = r, seg = 7) { const A = v3(...a), B = v3(...b), L = A.distanceTo(B); const g = cyl(r, r1, L, seg); const qq = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), B.clone().sub(A).normalize()); g.applyQuaternion(qq); const c = A.add(B).multiplyScalar(0.5); return this.add(m, g, [c.x, c.y, c.z]); }
  sign(t: THREE.Texture, w: number, h: number, p: V3, ry = 0, rx = 0, emissive = 0) { const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, side: THREE.DoubleSide }); if (emissive) { m.emissive.set(0xffffff); m.emissiveMap = t; m.emissiveIntensity = emissive; } const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.applyMatrix4(this.top.clone().multiply(M(p, [rx, ry, 0]))); o.userData.own = true; this.extras.push(o); return o; }
  addObj(o: THREE.Object3D, p: V3 = [0, 0, 0], ry = 0, s = 1) { o.applyMatrix4(this.top.clone().multiply(M(p, [0, ry, 0], s))); this.extras.push(o); return o; }
  geometries() { const out: [string, THREE.BufferGeometry][] = []; this.parts.forEach((a, m) => { const g = mergeGeometries(a, false); if (g) { g.computeBoundingSphere(); g.computeBoundingBox(); out.push([m, g]); } }); return out; }
  build(name = 'kit'): THREE.Group { const grp = new THREE.Group(); grp.name = name; for (const [m, g] of this.geometries()) { const o = new THREE.Mesh(g, mat(m)); o.castShadow = m !== 'glass'; o.receiveShadow = true; o.name = m; grp.add(o); } this.extras.forEach(o => { o.traverse(c => { c.castShadow = c.receiveShadow = true; }); grp.add(o); }); return grp; }
  /** 같은 조립품을 여러 곳에 GPU 인스턴싱으로 놓는다 */
  instance(mts: THREE.Matrix4[], name = 'inst', tints?: THREE.Color[]): THREE.Group { const grp = new THREE.Group(); grp.name = name; if (!mts.length) return grp; for (const [m, g] of this.geometries()) { const o = new THREE.InstancedMesh(g, mat(m), mts.length); mts.forEach((x, i) => { o.setMatrixAt(i, x); if (tints) o.setColorAt(i, tints[i % tints.length]); }); o.castShadow = o.receiveShadow = true; o.computeBoundingSphere(); grp.add(o); } return grp; }
}
