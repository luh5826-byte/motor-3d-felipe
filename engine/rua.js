// Rua da vila como módulo do motor: calçada de concreto gasto com junta de
// placas, meio-fio pintado gasto, postes de madeira com cruzeta e 3 fios com
// barriga (catenária), muros de pedra/concreto na linha do lote com pilares
// e vãos de portão. Portado da v7 do Descida do Sol (melhoria já fechada do
// jogo entra no motor — regra do Felipe) e estendido com muros da meta.
// Tudo instanciado/faixa: poucos draw calls. Nada atravessa pista/calçada:
// calçada 4,6–7,3 m, poste a 6,55 m, muro/cerca na linha do lote (7,35+ m).
import * as THREE from 'three';
import { mulberry32 } from './util.js';
import { texturaCanvas } from './materiais.js';
import { instanciar } from './vegetacao.js';

function texCalcada(rng) {
  return texturaCanvas(256, 256, (g, w, h) => {
    g.fillStyle = '#a79c8d'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 16000; i++) { const v = 140 + rng() * 70;
      g.fillStyle = `rgba(${v},${v - 8},${v - 24},0.55)`; g.fillRect(rng() * w, rng() * h, 2, 2); }
    for (let i = 0; i < 22; i++) { g.fillStyle = `rgba(90,78,62,${0.10 + rng() * 0.2})`;
      g.beginPath(); g.ellipse(rng() * w, rng() * h, 10 + rng() * 44, 6 + rng() * 20, rng() * 3, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(70,62,52,0.85)'; g.fillRect(0, 0, w, 5); g.fillRect(0, 0, 5, h); // junta das placas
    for (let i = 0; i < 46; i++) { g.fillStyle = `rgba(${60 + rng() * 40},${48 + rng() * 30},${30 + rng() * 22},${0.16 + rng() * 0.3})`;
      g.beginPath(); g.ellipse(rng() * w, rng() * h, 6 + rng() * 38, 4 + rng() * 16, rng() * 3, 0, 7); g.fill(); } // sujeira/umidade
    g.strokeStyle = 'rgba(52,46,38,0.55)'; g.lineWidth = 1.3; // trincas
    for (let i = 0; i < 10; i++) { g.beginPath(); let x = rng() * w, y = rng() * h; g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (rng() - 0.5) * 60; y += rng() * 40; g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 130; i++) { g.fillStyle = `rgba(${120 + rng() * 70},${78 + rng() * 40},${30 + rng() * 26},${0.35 + rng() * 0.45})`;
      g.beginPath(); g.ellipse(rng() * w, rng() * h, 2 + rng() * 3.4, 1.2 + rng() * 2, rng() * 3, 0, 7); g.fill(); } // folhas secas
  });
}

function texMeioFio(rng) {
  return texturaCanvas(128, 64, (g, w, h) => { // pintura branca/preta gasta (meta)
    for (let x = 0; x < w; x += 32) { g.fillStyle = (x / 32) % 2 ? '#3a3733' : '#ddd6c6'; g.fillRect(x, 0, 32, h); }
    for (let i = 0; i < 2600; i++) { const v = 70 + rng() * 110;
      g.fillStyle = `rgba(${v},${v - 6},${v - 18},${0.25 + rng() * 0.55})`;
      g.fillRect(rng() * w, rng() * h, 2.4, 2.4); }
  });
}

function texMuro(rng) {
  // pedra irregular assentada com argamassa, musgo e sujeira na base
  return texturaCanvas(256, 256, (g, w, h) => {
    g.fillStyle = '#6f6357'; g.fillRect(0, 0, w, h);
    const fileiras = 6;
    for (let f = 0; f < fileiras; f++) {
      let x = -rng() * 30;
      const y = f * (h / fileiras), alt = h / fileiras;
      while (x < w) {
        const larg = 34 + rng() * 52, v = 108 + rng() * 62;
        g.fillStyle = `rgb(${v},${v - 10 - rng() * 14},${v - 30 - rng() * 20})`;
        g.beginPath(); g.roundRect(x + 2, y + 2, larg - 4, alt - 4, 7); g.fill();
        for (let i = 0; i < 260; i++) { const vv = v - 34 + rng() * 68;
          g.fillStyle = `rgba(${vv},${vv - 12},${vv - 28},0.5)`;
          g.fillRect(x + 3 + rng() * (larg - 6), y + 3 + rng() * (alt - 6), 2, 2); }
        x += larg;
      }
    }
    for (let i = 0; i < 90; i++) { // musgo/umidade, mais na base
      const y = h * (0.45 + rng() * 0.55);
      g.fillStyle = `rgba(${52 + rng() * 30},${78 + rng() * 36},${34 + rng() * 20},${0.12 + rng() * 0.3})`;
      g.beginPath(); g.ellipse(rng() * w, y, 6 + rng() * 26, 4 + rng() * 12, rng() * 3, 0, 7); g.fill(); }
    const grad = g.createLinearGradient(0, h * 0.7, 0, h);
    grad.addColorStop(0, 'rgba(40,34,24,0)'); grad.addColorStop(1, 'rgba(40,34,24,0.45)');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
  });
}

export function criarRuaVila(scene, estrada, mats, opcoes = {}) {
  const rng = mulberry32(opcoes.semente ?? 777);
  const L = estrada.comprimento;
  const dummy = new THREE.Object3D();
  const matriz = (p, escala, rotY = 0) => {
    dummy.position.copy(p); dummy.rotation.set(0, rotY, 0);
    dummy.scale.copy(escala); dummy.updateMatrix();
    return dummy.matrix.clone();
  };

  // ---- calçada + meio-fio (lado da vila/morro) ----
  const texCal = texCalcada(rng);
  estrada.faixa(scene, 2.7, 0.025, new THREE.MeshStandardMaterial({
    map: texCal, color: 0x97876f, roughness: 0.98, bumpMap: texCal, bumpScale: 0.4 }), 2.7, 5.95);
  const texMF = texMeioFio(rng);
  estrada.faixa(scene, 0.30, 0.055, new THREE.MeshStandardMaterial({
    map: texMF, roughness: 0.95, bumpMap: texMF, bumpScale: 0.2 }), 1.6, 4.55);

  // ---- postes com cruzeta e fios (catenária) ----
  const topos = [], postes = [], cruzetas = [], isoladores = [];
  for (let s = 8; s < L - 10; s += 30) {
    const f = estrada.frame(s), t = 6.55;
    const base = new THREE.Vector3(f.pos.x + f.right.x * t, f.pos.y, f.pos.z + f.right.z * t);
    const yaw = Math.atan2(f.tan.x, f.tan.z);
    postes.push(matriz(base.clone().add(new THREE.Vector3(0, 3.7, 0)), new THREE.Vector3(1, 1, 1), yaw));
    cruzetas.push(matriz(base.clone().add(new THREE.Vector3(0, 6.95, 0)), new THREE.Vector3(1, 1, 1), yaw));
    cruzetas.push(matriz(base.clone().add(new THREE.Vector3(0, 6.32, 0)), new THREE.Vector3(0.78, 0.9, 1), yaw)); // cruzeta baixa
    for (const d of [-0.85, 0, 0.85]) {
      const p = base.clone().addScaledVector(f.right, d).add(new THREE.Vector3(0, 7.08, 0));
      isoladores.push(matriz(p, new THREE.Vector3(1, 1, 1), yaw));
    }
    topos.push({ base, right: f.right.clone() });
  }
  instanciar(scene, new THREE.CylinderGeometry(0.115, 0.175, 7.4, 9), mats.madeira, postes);
  instanciar(scene, new THREE.BoxGeometry(2.0, 0.12, 0.12), mats.madeira, cruzetas);
  instanciar(scene, new THREE.CylinderGeometry(0.045, 0.06, 0.14, 7),
    new THREE.MeshStandardMaterial({ color: 0x8d99a0, roughness: 0.35, metalness: 0.1 }), isoladores, null, false);
  const pontosFio = [];
  for (let i = 0; i < topos.length - 1; i++) {
    for (const [d, alt] of [[-0.85, 7.15], [0, 7.15], [0.85, 7.15], [-0.6, 6.5], [0.6, 6.5]]) {
      const a = topos[i].base.clone().addScaledVector(topos[i].right, d).add(new THREE.Vector3(0, alt, 0));
      const b = topos[i + 1].base.clone().addScaledVector(topos[i + 1].right, d).add(new THREE.Vector3(0, alt, 0));
      let ant = a;
      for (let k = 1; k <= 10; k++) {
        const u = k / 10, p = a.clone().lerp(b, u);
        p.y -= Math.sin(u * Math.PI) * 0.85; // barriga do fio
        pontosFio.push(ant.x, ant.y, ant.z, p.x, p.y, p.z); ant = p;
      }
    }
  }
  const segmentos = [];
  const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), meioSeg = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  for (let i = 0; i < pontosFio.length; i += 6) {
    const a = new THREE.Vector3(pontosFio[i], pontosFio[i + 1], pontosFio[i + 2]);
    const b = new THREE.Vector3(pontosFio[i + 3], pontosFio[i + 4], pontosFio[i + 5]);
    dir.subVectors(b, a); const comp = dir.length();
    quat.setFromUnitVectors(up, dir.normalize());
    meioSeg.addVectors(a, b).multiplyScalar(0.5);
    dummy.position.copy(meioSeg); dummy.quaternion.copy(quat);
    dummy.scale.set(1, comp, 1); dummy.updateMatrix();
    segmentos.push(dummy.matrix.clone());
  }
  dummy.quaternion.identity();
  instanciar(scene, new THREE.CylinderGeometry(0.03, 0.03, 1, 5),
    new THREE.MeshBasicMaterial({ color: 0x120e0a }), segmentos, null, false); // fio legível contra céu/copa

  // ---- muros na linha do lote, com pilares e vãos de portão ----
  const texMu = texMuro(rng); texMu.repeat.set(7, 1);
  const matMuro = new THREE.MeshStandardMaterial({
    map: texMu, roughness: 0.97, bumpMap: texMu, bumpScale: 0.5 });
  const matConcreto = new THREE.MeshStandardMaterial({ color: 0x7d7060, roughness: 0.95 });
  const muros = [], capas = [], pilares = [], coresMuro = [];
  const corTmp = new THREE.Color();
  let s = 10;
  while (s < L - 16) {
    const comp = 9 + rng() * 15;              // trecho de muro
    const vao = 3.2 + rng() * 2.6;            // vão de portão/entrada
    const alt = 0.75 + rng() * 0.55;
    const meio = s + comp / 2, f = estrada.frame(meio), t = 7.6;
    const centro = new THREE.Vector3(f.pos.x + f.right.x * t, f.pos.y + alt / 2 - 0.12,
                                     f.pos.z + f.right.z * t);
    const yaw = Math.atan2(f.tan.x, f.tan.z);
    muros.push(matriz(centro, new THREE.Vector3(0.32, alt, comp), yaw));
    capas.push(matriz(centro.clone().add(new THREE.Vector3(0, alt / 2 + 0.045, 0)),
                      new THREE.Vector3(0.46, 0.09, comp + 0.06), yaw));
    corTmp.setHSL(0.08 + rng() * 0.02, 0.16 + rng() * 0.12, 0.40 + rng() * 0.2);
    coresMuro.push(corTmp.clone());
    for (const ds of [0, comp]) { // pilar nas pontas do trecho
      const fp = estrada.frame(s + ds);
      pilares.push(matriz(
        new THREE.Vector3(fp.pos.x + fp.right.x * t, fp.pos.y + (alt + 0.22) / 2 - 0.12,
                          fp.pos.z + fp.right.z * t),
        new THREE.Vector3(0.44, alt + 0.22, 0.44), Math.atan2(fp.tan.x, fp.tan.z)));
    }
    s += comp + vao;
  }
  instanciar(scene, new THREE.BoxGeometry(1, 1, 1), matMuro, muros, coresMuro);
  instanciar(scene, new THREE.BoxGeometry(1, 1, 1), matConcreto, capas);
  instanciar(scene, new THREE.BoxGeometry(1, 1, 1), matMuro, pilares);

  return { postes: postes.length, muros: muros.length };
}
