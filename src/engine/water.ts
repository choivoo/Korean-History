import * as THREE from 'three';
import { G } from '../core/materials.ts';
import { tex } from '../core/textures.ts';
/** 물결 노멀 2겹 + 프레넬 + (중간 품질 이상) 평면 반사 렌더링 */
export class Water {
  mesh: THREE.Mesh; rt: THREE.WebGLRenderTarget | null = null; private cam = new THREE.PerspectiveCamera(); private plane = new THREE.Plane(); private U: Record<string, THREE.IUniform>; private busy = false;
  constructor(public y: number, o: { size?: number; color?: number; reflect?: number; waves?: number; shape?: THREE.BufferGeometry; sky: THREE.Color; zen: THREE.Color; fog: THREE.FogExp2 }) {
    if (o.reflect) this.rt = new THREE.WebGLRenderTarget(o.reflect, o.reflect, { type: THREE.HalfFloatType });
    this.U = { ...G, tN: { value: tex('rock').normalMap }, tR: { value: this.rt?.texture ?? null }, uM: { value: new THREE.Matrix4() }, cD: { value: new THREE.Color(o.color ?? 0x24453f) }, cH: { value: o.sky }, cZ: { value: o.zen }, cF: { value: o.fog.color }, uFD: { value: o.fog.density }, uW: { value: o.waves ?? 1 } };
    const s = o.size ?? 6000; const g = o.shape ?? new THREE.PlaneGeometry(s, s, (o.waves ?? 0) > 1 ? 200 : 1, (o.waves ?? 0) > 1 ? 200 : 1).rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, uniforms: this.U, defines: this.rt ? { REFL: 1 } : {}, vertexShader: `varying vec3 vW; varying vec4 vP; uniform mat4 uM; uniform float uTime,uW; void main(){ vec4 w=modelMatrix*vec4(position,1.); ${(o.waves ?? 0) > 1 ? 'w.y+=(sin(w.x*.06+uTime*.8)+sin(w.z*.08-uTime*.7+w.x*.03))*.22*uW;' : ''} vW=w.xyz; vP=uM*w; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `varying vec3 vW; varying vec4 vP; uniform sampler2D tN; uniform vec3 cD,cH,cZ,cF,uSunDir,uFogSun; uniform float uTime,uFD,uW,uNight; 
#ifdef REFL
uniform sampler2D tR;
#endif
void main(){ vec3 V=cameraPosition-vW; float d=length(V); V/=d; vec2 u=vW.xz; vec3 a=texture2D(tN,u*.045+uTime*vec2(.012,.02)).xyz*2.-1.,b=texture2D(tN,u*.13-uTime*vec2(.03,.014)).xyz*2.-1.,c=texture2D(tN,u*.011+uTime*.004).xyz*2.-1.; vec2 n2=(a.xy*.5+b.xy*.4+c.xy*.4)*.32*(.4+.6*uW)*(1./(1.+d*.004)); vec3 N=normalize(vec3(n2.x,1.,n2.y)); float f=.03+.97*pow(1.-max(dot(N,V),0.),5.); vec3 R=reflect(-V,N); R.y=abs(R.y); vec3 sk=mix(cH,cZ,1.-pow(1.-R.y,3.));
#ifdef REFL
 vec2 ru=vP.xy/vP.w+n2*.22; sk=texture2D(tR,clamp(ru,.002,.998)).rgb;
#endif
 vec3 col=mix(cD*(.35+.9*max(uSunDir.y,.12))*mix(1.,.3,uNight),sk,clamp(f*1.05+.05,0.,1.)); float sp=pow(max(dot(R,uSunDir),0.),260.); col+=uFogSun*sp*4.; float foam=smoothstep(.72,.95,a.x*b.y*4.+.4)*.0; col+=foam; float fg=1.-exp(-uFD*d*.9); float sg=pow(max(dot(-V,uSunDir),0.),6.); col=mix(col,mix(cF,uFogSun,sg*.65),fg); gl_FragColor=vec4(col,mix(.86,1.,f)); }` })); this.mesh.position.y = y; this.mesh.name = 'water'; this.mesh.renderOrder = 1;
  }
  /** 반사 텍스처 갱신 (three.js Reflector 와 같은 경사 근평면 기법) */
  render(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera) { if (!this.rt || this.busy || cam.position.y < this.y) return; this.busy = true; const v = this.cam; const p = new THREE.Vector3(), t = new THREE.Vector3(); p.setFromMatrixPosition(cam.matrixWorld); cam.getWorldDirection(t).add(p); v.position.set(p.x, 2 * this.y - p.y, p.z); v.up.set(0, 1, 0).applyQuaternion(cam.quaternion); v.up.y *= -1; v.up.multiplyScalar(-1); v.up.set(v.up.x, Math.abs(v.up.y), v.up.z); t.y = 2 * this.y - t.y; v.lookAt(t); v.near = cam.near; v.far = cam.far; v.updateMatrixWorld(); v.projectionMatrix.copy(cam.projectionMatrix);
    (this.U.uM.value as THREE.Matrix4).set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse); this.plane.set(new THREE.Vector3(0, 1, 0), -this.y).applyMatrix4(v.matrixWorldInverse); const c = new THREE.Vector4(this.plane.normal.x, this.plane.normal.y, this.plane.normal.z, this.plane.constant), P = v.projectionMatrix.elements; const q = new THREE.Vector4((Math.sign(c.x) + P[8]) / P[0], (Math.sign(c.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); c.multiplyScalar(2 / c.dot(q)); P[2] = c.x; P[6] = c.y; P[10] = c.z + 1; P[14] = c.w;
    this.mesh.visible = false; const au = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; const old = r.getRenderTarget(); r.setRenderTarget(this.rt); r.clear(); r.render(scene, v); r.setRenderTarget(old); r.shadowMap.autoUpdate = au; this.mesh.visible = true; this.busy = false; }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.rt?.dispose(); }
}
