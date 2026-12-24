// Detalhe de rua 2 instanciado por parte (orelhão brasileiro, hidrante,
// bicicleta encostada na cerca) — portado da v16 fechada do Descida do
// Sol, sem editar o jogo. Tudo na calçada (t 5,15–6,82), sem cruzar
// cerca/muro/pista e fora dos postes de luz (s=8+30k no rua.js) e do
// mobiliário (ponto/banca/placa). "Filtro nosso": fibra com escorrido de
// chuva, vermelho descascado com ferrugem, cor gasta por instância,
// sombra de contato em cada peça, mesma luz quente da cena.
// 1 InstancedMesh por material (~13 calls). Eixo local: +x pra rua.
import * as THREE from 'three';
import { instanciar } from './vegetacao.js';
import { texturaCanvas } from './materiais.js';
import { mulberry32 } from './util.js';

export function criarDetalheRua(scene, estrada, mats, opcoes = {}) {
  const rng = mulberry32(opcoes.semente ?? 16016);
  const L = estrada.comprimento;
  const texFibra = texturaCanvas(128, 128, (g, w, h) => {
    g.fillStyle = '#e8e2d6'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) { const v = rng() * 36 - 18;
      g.fillStyle = `rgba(${232 + v},${226 + v},${214 + v},0.6)`; g.fillRect(rng() * w, rng() * h, 2, 2); }
    for (let i = 0; i < 34; i++) { g.strokeStyle = `rgba(70,58,44,${0.10 + rng() * 0.22})`; g.lineWidth = 0.8 + rng() * 1.8;
      const x = rng() * w; g.beginPath(); g.moveTo(x, rng() * h * 0.35); g.lineTo(x + (rng() - 0.5) * 10, h); g.stroke(); } // escorrido de chuva
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(96,74,50,${0.10 + rng() * 0.24})`; // sujeira/poeira
      g.beginPath(); g.ellipse(rng() * w, h - rng() * 30, 3 + rng() * 12, 2 + rng() * 5, 0, 0, 7); g.fill(); }
  });
  const texVermelho = texturaCanvas(128, 128, (g, w, h) => {
    g.fillStyle = '#a83a2c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) { const v = rng() * 34 - 17;
      g.fillStyle = `rgba(${168 + v},${58 + v * 0.5},${44 + v * 0.4},0.6)`; g.fillRect(rng() * w, rng() * h, 2, 2); }
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(60,44,36,${0.14 + rng() * 0.3})`; // tinta descascada/ferrugem
      g.beginPath(); g.ellipse(rng() * w, rng() * h, 2 + rng() * 9, 1.5 + rng() * 4, 0, 0, 7); g.fill(); }
  });

  const pf = { orelha: [], orelhaPoste: [], telefone: [], hidrante: [], hidranteDomo: [], hidranteTampa: [],
    bikeQuadro: [], bikePneu: [], bikeAro: [], bikeMetal: [], bikeSelim: [], bikeCaixote: [], contato: [],
    cone: [], coneFaixa: [], coneBase: [] };
  const coresOrelha = [], coresBike = []; let corBike = null;
  const d = new THREE.Object3D(); let baseMat = null;
  function peca(lista, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
    d.position.set(x, y, z); d.rotation.set(rx, ry, rz); d.scale.set(sx, sy, sz); d.updateMatrix();
    pf[lista].push(baseMat.clone().multiply(d.matrix));
  }
  function tubo(lista, ax, ay, az, bx, by, bz, r) {
    const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz);
    const dir = new THREE.Vector3().subVectors(b, a), len = dir.length();
    d.position.copy(a).addScaledVector(dir, 0.5);
    d.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    d.scale.set(r * 2, len, r * 2); d.updateMatrix();
    pf[lista].push(baseMat.clone().multiply(d.matrix));
    d.rotation.set(0, 0, 0);
    if (lista === 'bikeQuadro') coresBike.push(corBike);
  }
  function base(s, t, raioContato) {
    const f = estrada.frame(s);
    d.position.set(f.pos.x + f.right.x * t, f.pos.y + 0.03, f.pos.z + f.right.z * t);
    d.rotation.set(0, Math.atan2(f.tan.x, f.tan.z), 0); d.scale.setScalar(1); d.updateMatrix();
    baseMat = d.matrix.clone();
    peca('contato', 0, 0.02, 0, raioContato * 2, 1, raioContato * 2);
  }
  function orelhao(s, cor) {
    base(s, 6.45, 0.85);
    peca('orelhaPoste', -0.10, 0.78, 0, 0.13, 1.56, 0.13);        // tubo de ferro
    peca('orelhaPoste', -0.10, 0.05, 0, 0.42, 0.10, 0.42);        // base
    peca('orelha', -0.02, 1.72, 0, 1.12, 1.42, 1.12, 0, Math.PI, 0); // concha ovo, abertura pra rua
    coresOrelha.push(new THREE.Color(cor));
    peca('telefone', -0.30, 1.42, 0, 0.20, 0.52, 0.34);           // aparelho no fundo da concha
    peca('telefone', -0.17, 1.58, 0.10, 0.07, 0.20, 0.07);        // visor/teclado
    peca('telefone', -0.20, 1.40, -0.24, 0.08, 0.30, 0.09, 0.25); // fone pendurado
    tubo('bikeMetal', -0.20, 1.26, -0.24, -0.26, 0.98, -0.16, 0.012); // fio do fone
    peca('orelhaPoste', -0.05, 1.08, 0, 0.55, 0.045, 0.62);       // prateleirinha
  }
  function hidrante(s) {
    base(s, 5.15, 0.55);
    peca('hidrante', 0, 0.34, 0, 0.34, 0.68, 0.34);               // corpo
    peca('hidrante', 0, 0.045, 0, 0.52, 0.09, 0.52);              // flange da base
    peca('hidrante', 0, 0.66, 0, 0.42, 0.09, 0.42);               // anel
    peca('hidranteDomo', 0, 0.78, 0, 0.34, 0.30, 0.34);           // domo
    peca('hidranteTampa', 0, 0.97, 0, 0.13, 0.10, 0.13);          // porca do topo
    for (const lado of [1, -1]) {
      peca('hidranteTampa', 0.21 * lado, 0.52, 0, 0.13, 0.20, 0.20, 0, 0, Math.PI / 2); // bocais laterais
      peca('hidranteTampa', 0, 0.46, 0.21 * lado, 0.20, 0.20, 0.13, Math.PI / 2);      // bocais frente/trás
    }
  }
  function bicicleta(s, cor) {
    base(s, 6.82, 1.05); // encostada na cerca/muro, topo inclinado pra dentro
    corBike = new THREE.Color(cor);
    const tras = [0, 0.34, -0.52], frente = [0, 0.34, 0.52], selim = [-0.14, 0.94, -0.28],
      guidao = [-0.14, 0.90, 0.38], centro = [-0.06, 0.30, -0.02];
    for (const roda of [tras, frente]) {
      peca('bikePneu', roda[0], roda[1], roda[2], 1, 1, 1, 0, Math.PI / 2);
      peca('bikeAro', roda[0], roda[1], roda[2], 1, 1, 1, 0, Math.PI / 2);
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3;
        tubo('bikeMetal', roda[0], roda[1], roda[2], roda[0], roda[1] + Math.sin(a) * 0.30, roda[2] + Math.cos(a) * 0.30, 0.006); }
      tubo('bikeMetal', -0.07, roda[1], roda[2], 0.07, roda[1], roda[2], 0.020); // cubo
    }
    tubo('bikeQuadro', ...tras, ...selim, 0.021);                   // seat stay
    tubo('bikeQuadro', ...tras, ...centro, 0.021);                  // chain stay
    tubo('bikeQuadro', ...centro, ...selim, 0.026);                 // seat tube
    tubo('bikeQuadro', ...selim, ...guidao, 0.026);                 // top tube
    tubo('bikeQuadro', ...centro, ...guidao, 0.028);                // down tube
    tubo('bikeQuadro', ...guidao, ...frente, 0.020);                // garfo
    tubo('bikeMetal', -0.14, 0.90, 0.38, -0.16, 1.00, 0.40, 0.018); // mesa
    tubo('bikeMetal', -0.38, 1.01, 0.40, 0.06, 1.01, 0.40, 0.016);  // guidão (barra)
    tubo('bikeMetal', -0.14, 0.94, -0.28, -0.15, 1.00, -0.29, 0.018); // canote
    peca('bikeSelim', -0.15, 1.03, -0.30, 0.17, 0.055, 0.27);       // selim de couro
    peca('bikeCaixote', -0.04, 0.74, 0.66, 0.40, 0.30, 0.34);       // caixote de madeira na frente
    tubo('bikeMetal', -0.10, 0.30, -0.02, -0.22, 0.18, -0.02, 0.014); // pedivela
    tubo('bikeMetal', -0.02, 0.30, -0.02, 0.10, 0.42, -0.02, 0.014);
    peca('bikeSelim', -0.24, 0.17, -0.02, 0.16, 0.035, 0.11);       // pedais
    peca('bikeSelim', 0.12, 0.43, -0.02, 0.16, 0.035, 0.11);
    tubo('bikeMetal', -0.06, 0.34, -0.52, -0.13, 0.80, -0.34, 0.012); // bagageiro (apoios)
    tubo('bikeMetal', -0.06, 0.34, -0.52, -0.13, 0.80, -0.62, 0.012);
    peca('bikeMetal', -0.13, 0.82, -0.48, 0.26, 0.03, 0.34);        // bagageiro
  }
  // ritmo ao longo da vila, fora dos postes (s=8+30k) e do mobiliário;
  // um conjunto no trecho do quadro padrão (s≈210-245, lado direito)
  const em = (lista) => lista.filter((s) => s > 20 && s < L - 30);
  const coresOrelhaPadrao = [0xd86a28, 0x2e6a9a, 0xd86a28, 0x3a7a6a, 0x2e6a9a];
  const colisores = [], cones = [];
  em(opcoes.orelhoes ?? [84, 240, 470, 700, 820]).forEach((s, i) => { orelhao(s, coresOrelhaPadrao[i % 5]);
    colisores.push({ s, t: 6.45, meiaS: 0.65, meiaT: 0.65, tipo: 'orelhao' }); });
  for (const s of em(opcoes.hidrantes ?? [122, 222, 410, 610, 790])) { hidrante(s);
    colisores.push({ s, t: 5.15, meiaS: 0.35, meiaT: 0.35, tipo: 'hidrante' }); }
  const coresBikePadrao = [0x2e6a72, 0xa83a2c, 0xc7a23a, 0x3d5a8a, 0x2e6a72];
  em(opcoes.bicicletas ?? [160, 214, 430, 640, 760]).forEach((s, i) => { bicicleta(s, coresBikePadrao[i % 5]);
    colisores.push({ s, t: 6.82, meiaS: 0.85, meiaT: 0.4, tipo: 'bicicleta' }); });
  // cones de obra na pista (obstáculo de verdade: bater derruba)
  for (const [s, t] of (opcoes.cones ?? [[186, -1.4], [318, 1.2], [520, -0.8], [730, 1.6]]).filter(([cs]) => cs > 20 && cs < L - 30)) {
    base(s, t, 0.42);
    peca('cone', 0, 0.30, 0, 0.62, 0.62, 0.62);
    peca('coneFaixa', 0, 0.34, 0, 0.44, 0.16, 0.44);
    peca('coneBase', 0, 0.03, 0, 0.58, 0.06, 0.58);
    const colisorCone = { s, t, meiaS: 0.38, meiaT: 0.38, tipo: 'cone' };
    colisores.push(colisorCone);
    cones.push({ s, t, indice: cones.length, tombado: false, colisor: colisorCone,
      matrizBase: baseMat.clone() });
  }

  const geoCaixa = new THREE.BoxGeometry(1, 1, 1);
  const geoCil = new THREE.CylinderGeometry(0.5, 0.44, 1, 12);
  const geoOrelha = new THREE.SphereGeometry(0.5, 20, 14, Math.PI * 0.5, Math.PI);
  { const pos = geoOrelha.attributes.position; // ovo: afina em cima, não esfera
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i), f = 1 - Math.max(y, 0) * 0.34;
      pos.setX(i, pos.getX(i) * f); pos.setZ(i, pos.getZ(i) * f); }
    geoOrelha.computeVertexNormals(); }
  const geoTubo = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
  const geoPneu = new THREE.TorusGeometry(0.34, 0.026, 8, 24);
  const geoAro = new THREE.TorusGeometry(0.305, 0.010, 6, 24);
  const geoDomo = new THREE.SphereGeometry(0.5, 14, 10);
  const geoContato = new THREE.PlaneGeometry(1, 1); geoContato.rotateX(-Math.PI / 2);
  instanciar(scene, geoOrelha, new THREE.MeshStandardMaterial(
    { map: texFibra, color: 0xffffff, roughness: 0.58, bumpMap: texFibra, bumpScale: 0.12, side: THREE.DoubleSide }), pf.orelha, coresOrelha);
  instanciar(scene, geoCil, new THREE.MeshStandardMaterial(
    { color: 0x4a4d4a, roughness: 0.62, metalness: 0.5 }), pf.orelhaPoste);
  instanciar(scene, geoCaixa, new THREE.MeshStandardMaterial(
    { color: 0x1e2024, roughness: 0.55, metalness: 0.3 }), pf.telefone);
  instanciar(scene, geoCil, new THREE.MeshStandardMaterial(
    { map: texVermelho, roughness: 0.66, metalness: 0.25, bumpMap: texVermelho, bumpScale: 0.18 }), pf.hidrante);
  instanciar(scene, geoDomo, new THREE.MeshStandardMaterial(
    { map: texVermelho, roughness: 0.66, metalness: 0.25 }), pf.hidranteDomo);
  instanciar(scene, geoCil, new THREE.MeshStandardMaterial(
    { color: 0x7a2e22, roughness: 0.6, metalness: 0.4 }), pf.hidranteTampa);
  instanciar(scene, geoTubo, new THREE.MeshStandardMaterial(
    { color: 0xffffff, roughness: 0.42, metalness: 0.55 }), pf.bikeQuadro, coresBike);
  instanciar(scene, geoPneu, new THREE.MeshStandardMaterial(
    { color: 0x1c1c1e, roughness: 0.95 }), pf.bikePneu);
  instanciar(scene, geoAro, new THREE.MeshStandardMaterial(
    { color: 0xb9b2a4, roughness: 0.4, metalness: 0.7 }), pf.bikeAro, null, false);
  instanciar(scene, geoTubo, new THREE.MeshStandardMaterial(
    { color: 0x9aa0a2, roughness: 0.45, metalness: 0.65 }), pf.bikeMetal, null, false);
  instanciar(scene, geoCaixa, new THREE.MeshStandardMaterial(
    { color: 0x4a3220, roughness: 0.85 }), pf.bikeSelim);
  instanciar(scene, geoCaixa, mats.madeira, pf.bikeCaixote);
  const malhasCone = [
    instanciar(scene, new THREE.ConeGeometry(0.5, 1, 14), new THREE.MeshStandardMaterial(
      { color: 0xd85a28, roughness: 0.72 }), pf.cone),
    instanciar(scene, new THREE.CylinderGeometry(0.42, 0.5, 1, 14), new THREE.MeshStandardMaterial(
      { color: 0xf0ead8, roughness: 0.6 }), pf.coneFaixa, null, false),
    instanciar(scene, geoCaixa, new THREE.MeshStandardMaterial(
      { color: 0x8a3a20, roughness: 0.9 }), pf.coneBase)];
  // cone atingido tomba de verdade: gira a instância em volta da base
  // e o colisor desliga (dá pra passar por cima do cone caído)
  function tombarCone(colisor) {
    const cone = cones.find((c) => c.colisor === colisor);
    if (!cone || cone.tombado) return false;
    cone.tombado = true; colisor.meiaS = -10; colisor.meiaT = -10; // caído não colide
    const giro = new THREE.Matrix4().makeRotationX(-1.38);
    const desloc = new THREE.Matrix4().makeTranslation(0, 0.05, 0.34);
    for (const [malha, lista] of [[malhasCone[0], pf.cone], [malhasCone[1], pf.coneFaixa], [malhasCone[2], pf.coneBase]]) {
      const m = cone.matrizBase.clone().multiply(desloc).multiply(giro)
        .multiply(new THREE.Matrix4().copy(lista[cone.indice]).premultiply(
          new THREE.Matrix4().copy(cone.matrizBase).invert()));
      malha.setMatrixAt(cone.indice, m);
      malha.instanceMatrix.needsUpdate = true;
    }
    return true;
  }
  const contato = instanciar(scene, geoContato, new THREE.MeshBasicMaterial(
    { color: 0x140f08, transparent: true, opacity: 0.30, depthWrite: false }), pf.contato, null, false);
  contato.renderOrder = 1; contato.receiveShadow = false;
  return { pecas: Object.values(pf).reduce((a, l) => a + l.length, 0), colisores, cones, tombarCone };
}
