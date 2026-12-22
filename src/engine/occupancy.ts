import * as THREE from 'three';
/** 정적 메시를 담은 복셀 격자. 카메라 가림 검사를 삼각형마다 하지 않고 격자를 따라가며 한다. */
export class Occupancy {
  private bits: Uint8Array; private nx: number; private ny: number; private nz: number; private x0: number; private y0: number; private z0: number;
  constructor(meshes: THREE.Mesh[], private cell: number, half: number, y0: number, y1: number, c: { x: number; z: number } = { x: 0, z: 0 }) {
    this.x0 = c.x - half; this.z0 = c.z - half; this.y0 = y0; this.nx = this.nz = Math.ceil(half * 2 / cell); this.ny = Math.ceil((y1 - y0) / cell); this.bits = new Uint8Array(this.nx * this.ny * this.nz);
    const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3(); const step = cell * 0.7;
    for (const m of meshes) { m.updateWorldMatrix(true, false); const P = m.geometry.attributes.position, I = m.geometry.index, M = m.matrixWorld, n = I ? I.count : P.count; for (let i = 0; i < n; i += 3) { const [p, q, r] = I ? [I.getX(i), I.getX(i + 1), I.getX(i + 2)] : [i, i + 1, i + 2]; a.fromBufferAttribute(P, p).applyMatrix4(M); ab.fromBufferAttribute(P, q).applyMatrix4(M).sub(a); ac.fromBufferAttribute(P, r).applyMatrix4(M).sub(a); const L = Math.max(ab.length(), ac.length(), b.copy(ab).sub(ac).length()); const k = Math.min(400, Math.max(1, Math.ceil(L / step))); if (k === 1) { this.set(a.x + (ab.x + ac.x) / 3, a.y + (ab.y + ac.y) / 3, a.z + (ab.z + ac.z) / 3); continue; } for (let u = 0; u <= k; u++) for (let v = 0; v <= k - u; v++) { d.copy(a).addScaledVector(ab, u / k).addScaledVector(ac, v / k); this.set(d.x, d.y, d.z); } } }
  }
  private idx(x: number, y: number, z: number) { const i = Math.floor((x - this.x0) / this.cell), j = Math.floor((y - this.y0) / this.cell), k = Math.floor((z - this.z0) / this.cell); return i < 0 || j < 0 || k < 0 || i >= this.nx || j >= this.ny || k >= this.nz ? -1 : (j * this.nz + k) * this.nx + i; }
  private set(x: number, y: number, z: number) { const i = this.idx(x, y, z); if (i >= 0) this.bits[i] = 1; }
  /** o에서 d(단위 벡터) 방향으로 처음 막히는 거리. 없으면 Infinity */
  cast(o: THREE.Vector3, d: THREE.Vector3, far: number) { const s = this.cell * 0.5; for (let t = 0; t <= far; t += s) { const i = this.idx(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t); if (i >= 0 && this.bits[i]) return t; } return Infinity; }
}
