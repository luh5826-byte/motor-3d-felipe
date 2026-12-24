// Estrada em spline com terreno lateral contínuo (sem fresta), acostamento,
// guard-rail metálico gasto e cerca de madeira com postes.
// Convenção: t<0 lado do mar/baixo, t>0 lado do morro/alto.
import * as THREE from 'three';
import { clamp, lerp, smooth, noise2, fbm2, ridged2, mulberry32 } from './util.js';

export class Estrada {
  constructor(pontosControle) {
    this.curva = new THREE.CatmullRomCurve3(pontosControle, false, 'catmullrom', 0.35);
    this.comprimento = this.curva.getLength();
    this.passo = 2;
    const n = Math.ceil(this.comprimento / this.passo) + 1;
    this.amostras = [];
    let yawAnt = null;
    for (let i = 0; i < n; i++) {
      const s = Math.min(i * this.passo, this.comprimento), u = s / this.comprimento;
      const pos = this.curva.getPointAt(u), tan = this.curva.getTangentAt(u).normalize();
      const right = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 1, 0)).normalize();
      const yaw = Math.atan2(tan.x, tan.z);
      let curv = 0;
      if (yawAnt !== null) { let d = yaw - yawAnt;
        while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
        curv = d / this.passo; }
      yawAnt = yaw;
      this.amostras.push({ s, pos, tan, right, slope: tan.y, curv, yaw });
    }
    for (let i = 1; i < n - 1; i++)
      this.amostras[i].curv = (this.amostras[i - 1].curv + this.amostras[i].curv * 2 + this.amostras[i + 1].curv) / 4;
    this._f = { pos: new THREE.Vector3(), tan: new THREE.Vector3(), right: new THREE.Vector3(), slope: 0, curv: 0, yaw: 0 };
  }
  frame(s, out = this._f) {
    s = clamp(s, 0, this.comprimento - 0.01);
    const i = Math.floor(s / this.passo), t = (s - i * this.passo) / this.passo;
    const a = this.amostras[i], b = this.amostras[Math.min(i + 1, this.amostras.length - 1)];
    out.pos.lerpVectors(a.pos, b.pos, t);
    out.tan.lerpVectors(a.tan, b.tan, t).normalize();
    out.right.lerpVectors(a.right, b.right, t).normalize();
    out.slope = lerp(a.slope, b.slope, t); out.curv = lerp(a.curv, b.curv, t);
    out.yaw = Math.atan2(out.tan.x, out.tan.z);
    return out;
  }
  // altura do terreno a uma distância lateral t (zero junto ao acostamento)
  terrenoY(s, t, roadY) {
    const at = Math.abs(t);
    if (at <= 6) return roadY - 0.06;
    const f = this.frame(s, { pos: new THREE.Vector3(), tan: new THREE.Vector3(), right: new THREE.Vector3() });
    const wx = f.pos.x + f.right.x * t, wz = f.pos.z + f.right.z * t;
    const n = noise2(f.pos.x + t * 0.7, f.pos.z) * 0.5 + noise2(f.pos.x * 0.23 + t, f.pos.z * 0.23) * 0.5;
    const relevo = (fbm2(wx * 0.016, wz * 0.016, 4) - 0.5) * 2 * 3.4
                 + (ridged2(wx * 0.03 + 31, wz * 0.03, 3) - 0.45) * 3.0
                 + (fbm2(wx * 0.09 + 7, wz * 0.09, 3) - 0.5) * 2 * 0.55;
    if (t < 0) {
      const k = Math.pow(smooth(6, 85, at), 0.75);
      return lerp(roadY, -3.5, k) + (n * 3.2 + relevo * 0.55) * smooth(10, 45, at) * (1 - k * 0.7);
    }
    const k = Math.pow(smooth(6, 95, at), 1.25);
    return roadY + k * 42 + (n * 5.5 + relevo * smooth(14, 60, at) * 1.6) * smooth(10, 50, at);
  }
  pontoLateral(s, t, dy = 0) {
    const f = this.frame(s, { pos: new THREE.Vector3(), tan: new THREE.Vector3(), right: new THREE.Vector3() });
    return new THREE.Vector3(f.pos.x + f.right.x * t, this.terrenoY(s, t, f.pos.y) + dy, f.pos.z + f.right.z * t);
  }
  // faixa (ribbon) ao longo da pista
  faixa(scene, largura, dy, material, uvEscalaV = 12, desloc = 0) {
    const seg = Math.ceil(this.comprimento / 3), posArr = [], uvArr = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const s = Math.min(i * 3, this.comprimento), f = this.frame(s);
      for (const lado of [-1, 1]) {
        const t = desloc + lado * largura / 2;
        posArr.push(f.pos.x + f.right.x * t, f.pos.y + dy, f.pos.z + f.right.z * t);
        uvArr.push(lado < 0 ? 0 : 1, s / uvEscalaV);
      }
      if (i < seg) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    mesh.receiveShadow = true; scene.add(mesh);
    return mesh;
  }
  trilho(scene, t, y0, y1, material, uvEscala) {
    const seg = Math.ceil(this.comprimento / 3), posArr = [], uvArr = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const s = Math.min(i * 3, this.comprimento), f = this.frame(s);
      const x = f.pos.x + f.right.x * t, z = f.pos.z + f.right.z * t;
      posArr.push(x, f.pos.y + y0, z, x, f.pos.y + y1, z);
      uvArr.push(s / uvEscala, 0, s / uvEscala, 1);
      if (i < seg) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, material);
    m.castShadow = false; m.receiveShadow = true; scene.add(m); // fita fina: sombra vira risco longo no sol baixo; postes projetam
    return m;
  }
}

// Estrada costeira padrão do motor (descendo, curvas, ~900 m)
export function criarEstradaCosteira(scene, mats, opcoes = {}) {
  const pontos = [];
  const trechos = opcoes.trechos ?? 16;
  for (let i = 0; i <= trechos; i++) {
    pontos.push(new THREE.Vector3(
      30 * Math.sin(i * 0.55) + 15 * Math.sin(i * 1.13 + 1.0),
      76 - 4.0 * i + 2.2 * Math.sin(i * 0.6),
      -55 * i));
  }
  const estrada = new Estrada(pontos);
  estrada.faixa(scene, 11.5, -0.045, mats.acostamento, 7);
  estrada.faixa(scene, 8.4, 0, mats.asfalto, 12);
  estrada.trilho(scene, -4.85, 0.34, 0.68, mats.metal, 3.2);   // guard-rail lado do mar
  estrada.trilho(scene, 7.35, 0.52, 0.70, mats.madeira, 2.4);  // cerca na linha do lote: tábua de cima
  estrada.trilho(scene, 7.35, 0.20, 0.36, mats.madeira, 2.4);  // cerca na linha do lote: tábua de baixo
  // postes de madeira da cerca
  const rng = mulberry32(4242);
  const n = Math.floor(estrada.comprimento / 4.5);
  const postes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.15, 0.92, 0.15), mats.madeira, n);
  const d = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    const s = 3 + i * 4.5, f = estrada.frame(s), t = 7.35;
    d.position.set(f.pos.x + f.right.x * t, f.pos.y + 0.40, f.pos.z + f.right.z * t);
    d.rotation.set((rng() - 0.5) * 0.05, Math.atan2(f.tan.x, f.tan.z), (rng() - 0.5) * 0.05);
    d.scale.setScalar(0.94 + rng() * 0.12); d.updateMatrix();
    postes.setMatrixAt(i, d.matrix);
  }
  postes.castShadow = true; postes.receiveShadow = true; scene.add(postes);
  return estrada;
}
