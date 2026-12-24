// Mobiliário de rua instanciado por parte (ponto de ônibus, banca, placa
// de rua, banco, lixeira, faixa de pedestre, tampa de bueiro) — portado
// da v15 fechada do Descida do Sol, sem editar o jogo. Tudo na calçada
// (t 4,6–7,3, faixa do mobiliário; faixa de circulação livre), sem cruzar
// cerca/muro/pista e fora dos postes de luz (s=8+30k no rua.js).
// "Filtro nosso": metal verde com escorrido/ferrugem no pé, placa em
// esmalte gasto, tinta da faixa gasta, sombra de contato em cada peça,
// mesma luz quente da cena. 1 InstancedMesh por material (~14 calls).
// Eixo local: +x aponta pra rua, z ao longo da pista.
import * as THREE from 'three';
import { instanciar } from './vegetacao.js';
import { texturaCanvas } from './materiais.js';
import { mulberry32 } from './util.js';

export function criarMobiliario(scene, estrada, mats, opcoes = {}) {
  const rng = mulberry32(opcoes.semente ?? 15015);
  const L = estrada.comprimento;
  const texMetalVerde = texturaCanvas(128, 128, (g, w, h) => {
    g.fillStyle = '#2e5a50'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) { const v = rng() * 34 - 17;
      g.fillStyle = `rgba(${46 + v},${90 + v},${80 + v},0.55)`; g.fillRect(rng() * w, rng() * h, 2, 2); }
    for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(20,34,30,${0.14 + rng() * 0.24})`; g.lineWidth = 0.8 + rng() * 1.6;
      const x = rng() * w; g.beginPath(); g.moveTo(x, rng() * h * 0.4); g.lineTo(x + (rng() - 0.5) * 8, h); g.stroke(); } // escorrido
    for (let i = 0; i < 52; i++) { g.fillStyle = `rgba(122,78,44,${0.12 + rng() * 0.30})`; // ferrugem no pé
      g.beginPath(); g.ellipse(rng() * w, h - rng() * 22, 3 + rng() * 13, 2 + rng() * 4, 0, 0, 7); g.fill(); }
  });
  const texCartaz = texturaCanvas(256, 340, (g, w, h) => {
    g.fillStyle = '#f2e4c4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e8641e'; g.beginPath(); g.arc(w / 2, 118, 58, 0, 7); g.fill(); // sol do cartaz
    g.fillStyle = '#2e6a72'; g.beginPath(); g.moveTo(0, 196);
    g.quadraticCurveTo(w * 0.35, 158, w * 0.62, 190); g.quadraticCurveTo(w * 0.85, 214, w, 196);
    g.lineTo(w, 232); g.lineTo(0, 232); g.fill(); // morro/mar
    g.fillStyle = '#3d2c1e'; g.textAlign = 'center';
    g.font = '700 40px Georgia,serif'; g.fillText('FESTA DA', w / 2, 272); g.fillText('VILA', w / 2, 312);
    g.font = '700 19px Georgia,serif'; g.fillStyle = '#7a2e22'; g.fillText('SABADO · BEIRA-MAR', w / 2, 38);
    for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(90,70,44,${0.05 + rng() * 0.16})`;
      g.fillRect(rng() * w, rng() * h, 2.2, 2.2); } // papel gasto
  });
  const texRevista = texturaCanvas(384, 192, (g, w, h) => {
    g.fillStyle = '#4a3a2a'; g.fillRect(0, 0, w, h);
    const coresCapa = ['#c23b2e', '#1f6a8a', '#e8a13a', '#3d7a44', '#7a4a8a', '#d8d3c8', '#2e8a7a', '#b85a7a'];
    for (let fy = 0; fy < 2; fy++) for (let fx = 0; fx < 8; fx++) {
      const x = 6 + fx * 47, y = 6 + fy * 93;
      g.fillStyle = coresCapa[(fx + fy * 3) % 8]; g.fillRect(x, y, 41, 84);
      g.fillStyle = 'rgba(246,240,226,0.92)'; g.fillRect(x + 4, y + 5, 33, 11); // título
      g.fillStyle = 'rgba(20,16,12,0.55)';
      for (let ln = 0; ln < 4; ln++) g.fillRect(x + 5, y + 26 + ln * 12, 20 + rng() * 12, 4);
      g.beginPath(); g.arc(x + 20, y + 62, 11, 0, 7);
      g.fillStyle = 'rgba(246,240,226,0.75)'; g.fill(); // foto da capa
    }
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(30,22,14,${0.06 + rng() * 0.16})`;
      g.fillRect(rng() * w, rng() * h, 2, 2); }
  });
  function texPlacaRua(nome) { return texturaCanvas(512, 112, (g, w, h) => {
    g.fillStyle = '#1d4e89'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#eef2f4'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#eef2f4'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 52px Arial,sans-serif'; g.fillText(nome, w / 2, h / 2 + 2);
    for (let i = 0; i < 800; i++) { g.fillStyle = `rgba(24,30,36,${0.05 + rng() * 0.18})`;
      g.fillRect(rng() * w, rng() * h, 2.4, 2.4); } // esmalte gasto
  }); }
  const texPlacaOnibus = texturaCanvas(256, 176, (g, w, h) => {
    g.fillStyle = '#eef2f4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1d4e89'; g.fillRect(0, 0, w, 58);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.font = '700 38px Arial,sans-serif';
    g.fillText('ONIBUS', w / 2, 42);
    g.fillStyle = '#2e6a72'; g.fillRect(38, 78, 180, 52); // carroceria
    g.fillStyle = '#cfe2ea'; for (let i = 0; i < 4; i++) g.fillRect(48 + i * 44, 86, 34, 24); // janelas
    g.fillStyle = '#22262e';
    for (const x of [72, 184]) { g.beginPath(); g.arc(x, 134, 15, 0, 7); g.fill(); }
    for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(60,52,40,${0.05 + rng() * 0.15})`;
      g.fillRect(rng() * w, rng() * h, 2.2, 2.2); }
  });
  const texPlacaBanca = texturaCanvas(512, 96, (g, w, h) => {
    g.fillStyle = '#7a2e22'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#f6e3c2'; g.lineWidth = 5; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#f6e3c2'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 46px Georgia,serif'; g.fillText('BANCA DO SOL', w / 2, h / 2 + 2);
    for (let i = 0; i < 800; i++) { g.fillStyle = `rgba(30,20,12,${0.05 + rng() * 0.16})`;
      g.fillRect(rng() * w, rng() * h, 2.4, 2.4); }
  });
  const texFaixa = texturaCanvas(128, 128, (g, w, h) => { // tinta branca gasta da faixa
    g.fillStyle = '#e6e0d0'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = 52 + rng() * 60;
      g.fillStyle = `rgba(${v},${v - 4},${v - 10},${0.18 + rng() * 0.5})`; g.fillRect(rng() * w, rng() * h, 2.2, 2.2); }
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(48,44,40,${0.16 + rng() * 0.3})`;
      g.beginPath(); g.ellipse(rng() * w, rng() * h, 4 + rng() * 18, 3 + rng() * 9, rng() * 3, 0, 7); g.fill(); } // pneu/sujeira
  });

  const pf = { metalVerde: [], metalCinza: [], madeiraRua: [], vidroParada: [], placaRua0: [], placaRua1: [],
    placaOnibus: [], placaBanca: [], cartaz: [], revista: [], lixeira: [], faixaPedestre: [], tampaBueiro: [], contato: [] };
  const d = new THREE.Object3D(); let baseMat = null;
  function peca(lista, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
    d.position.set(x, y, z); d.rotation.set(rx, ry, rz); d.scale.set(sx, sy, sz); d.updateMatrix();
    pf[lista].push(baseMat.clone().multiply(d.matrix));
  }
  function base(s, t, raioContato = 1.7) {
    const f = estrada.frame(s);
    d.position.set(f.pos.x + f.right.x * t, f.pos.y + 0.03, f.pos.z + f.right.z * t);
    d.rotation.set(0, Math.atan2(f.tan.x, f.tan.z), 0); d.scale.setScalar(1); d.updateMatrix();
    baseMat = d.matrix.clone();
    if (raioContato > 0.1) peca('contato', 0, 0.02, 0, raioContato * 2, 1, raioContato * 2);
  }
  function lixeiraEm(x, z) {
    peca('lixeira', x, 0.37, z, 0.44, 0.74, 0.44);
    peca('metalCinza', x, 0.76, z, 0.48, 0.06, 0.48); // aro
    peca('metalCinza', x, 0.80, z, 0.36, 0.07, 0.36); // saco escuro por cima
  }
  function pontoOnibus(s) {
    base(s, 6.35, 2.5);
    for (const x of [0.68, -0.68]) for (const z of [1.95, -1.95])
      peca('metalVerde', x, 1.22, z, 0.09, 2.45, 0.09); // postes
    peca('metalVerde', 0, 2.52, 0, 1.78, 0.07, 4.35, 0, 0, -0.10); // cobertura inclinada pra rua
    peca('metalVerde', 0.87, 2.40, 0, 0.06, 0.17, 4.35); // testeira
    peca('vidroParada', -0.68, 1.28, 0, 0.03, 1.42, 3.82); // vidro do fundo
    for (const z of [1.95, -1.95]) peca('vidroParada', -0.06, 1.28, z, 1.24, 1.42, 0.03); // laterais
    peca('metalVerde', -0.68, 2.02, 0, 0.06, 0.08, 3.9);
    peca('metalVerde', -0.68, 0.55, 0, 0.06, 0.08, 3.9); // trilhos do vidro
    for (const x of [-0.52, -0.38, -0.24]) peca('madeiraRua', x, 0.56, 0, 0.11, 0.045, 3.4); // banco: assento
    for (const y of [0.86, 1.06]) peca('madeiraRua', -0.63, y, 0, 0.04, 0.12, 3.4); // encosto
    for (const z of [1.4, -1.4]) peca('metalCinza', -0.38, 0.27, z, 0.52, 0.54, 0.07); // pés
    peca('cartaz', -0.64, 1.32, 1.12, 1.02, 1.34, 1, 0, Math.PI / 2); // cartaz da festa
    peca('metalCinza', 0.55, 1.45, 2.48, 0.07, 2.9, 0.07); // poste da placa
    peca('placaOnibus', 0.55, 2.52, 2.48, 0.88, 0.60, 1, 0, Math.PI / 2);
    lixeiraEm(0.45, -2.55);
  }
  function banca(s) {
    base(s, 6.15, 2.2);
    peca('metalVerde', 0, 0.55, 0, 1.7, 1.05, 3.0); // corpo/balcão
    peca('madeiraRua', 0, 1.10, 0, 1.86, 0.06, 3.16); // tampo
    peca('metalVerde', -0.81, 1.62, 0, 0.08, 1.24, 3.0); // fundo
    for (const z of [1.46, -1.46]) peca('metalVerde', 0, 1.62, z, 1.7, 1.24, 0.08); // laterais
    peca('metalVerde', 0, 2.34, 0, 2.06, 0.07, 3.36, 0, 0, -0.13); // telhado inclinado
    peca('placaBanca', 0.94, 2.06, 0, 2.62, 0.44, 1, 0, Math.PI / 2);
    peca('revista', 0.87, 0.72, 0, 2.56, 0.92, 0.05, 0, Math.PI / 2); // revistas na frente
    for (const y of [0.34, 0.66, 0.98]) peca('madeiraRua', 0.88, y, 0, 0.07, 0.04, 2.62); // prateleiras
    for (const z of [0.82, -0.82]) peca('revista', 0.42, 1.20, z, 0.52, 0.13, 0.72); // pilhas no balcão
    peca('madeiraRua', 0.15, 0.26, 2.02, 0.72, 0.52, 0.72); // caixote ao lado
    peca('revista', 0.15, 0.60, 2.02, 0.6, 0.16, 0.6);
    peca('madeiraRua', 1.02, 0.46, -1.15, 0.42, 0.05, 0.42); // banquinho
    for (const dx of [0.16, -0.16]) for (const dz of [0.16, -0.16])
      peca('metalCinza', 1.02 + dx, 0.22, -1.15 + dz, 0.05, 0.44, 0.05);
    lixeiraEm(0.72, 1.95);
  }
  function placaRua(s) {
    base(s, 6.85, 0.5);
    peca('metalCinza', 0, 1.35, 0, 0.07, 2.7, 0.07);
    peca('placaRua0', 0, 2.48, 0, 1.55, 0.34, 1, 0, Math.PI / 2); // RUA DO SOL (pra rua)
    peca('placaRua1', 0, 2.10, 0, 1.55, 0.34, 1); // BEIRA-MAR (ao longo da pista)
  }
  function bancoRua(s) {
    base(s, 6.55, 1.3);
    for (const x of [0.16, 0.02, -0.12]) peca('madeiraRua', x, 0.47, 0, 0.11, 0.045, 1.95);
    for (const y of [0.76, 0.96]) peca('madeiraRua', -0.24, y, 0, 0.04, 0.12, 1.95);
    for (const z of [0.8, -0.8]) {
      peca('metalVerde', 0, 0.23, z, 0.52, 0.46, 0.08); // pés de ferro
      peca('metalVerde', -0.20, 0.72, z, 0.07, 0.62, 0.08, 0, 0, 0.18); // apoio do encosto
    }
  }
  // ritmo ao longo da vila, fora dos postes (s=8+30k); um conjunto no
  // trecho do quadro padrão (s≈210-270: placa, banca, faixa, ônibus)
  const em = (lista) => lista.filter((s) => s > 20 && s < L - 30);
  const colisores = [];
  for (const s of em(opcoes.onibus ?? [62, 262, 452, 642, 812])) { pontoOnibus(s);
    colisores.push({ s, t: 6.35, meiaS: 2.2, meiaT: 0.95, tipo: 'ponto-onibus' }); }
  for (const s of em(opcoes.bancas ?? [142, 232, 532, 722])) { banca(s);
    colisores.push({ s, t: 6.15, meiaS: 1.7, meiaT: 1.0, tipo: 'banca' }); }
  for (const s of em(opcoes.placas ?? [96, 226, 386, 576, 766])) { placaRua(s);
    colisores.push({ s, t: 6.85, meiaS: 0.25, meiaT: 0.25, tipo: 'placa' }); }
  for (const s of em(opcoes.bancos ?? [112, 292, 492, 682])) { bancoRua(s);
    colisores.push({ s, t: 6.55, meiaS: 1.05, meiaT: 0.4, tipo: 'banco' }); }
  for (const s of em([100, 228, 300, 470, 660, 780])) { base(s, 6.75, 0.45); lixeiraEm(0, 0); }
  for (const s of em(opcoes.faixas ?? [245, 560])) { // faixa de pedestre gasta
    base(s, 0, 0);
    for (let x = -3.6; x <= 3.61; x += 1.2) peca('faixaPedestre', x, 0.018, 0, 0.62, 0.02, 2.8);
  }
  for (const s of em([52, 202, 342, 502, 702, 842])) { // tampa de bueiro + grelha
    base(s, 1.7, 0); peca('tampaBueiro', 0, 0.015, 0, 0.86, 0.03, 0.86);
    base(s + 7, 3.95, 0); peca('tampaBueiro', 0, 0.015, 0, 0.52, 0.03, 0.95);
  }

  const geoCaixa = new THREE.BoxGeometry(1, 1, 1);
  const geoPlano = new THREE.PlaneGeometry(1, 1);
  const geoCil = new THREE.CylinderGeometry(0.5, 0.44, 1, 12);
  const geoContato = new THREE.PlaneGeometry(1, 1); geoContato.rotateX(-Math.PI / 2);
  instanciar(scene, geoCaixa, new THREE.MeshStandardMaterial(
    { map: texMetalVerde, roughness: 0.62, metalness: 0.35, bumpMap: texMetalVerde, bumpScale: 0.25 }), pf.metalVerde);
  instanciar(scene, geoCaixa, new THREE.MeshStandardMaterial(
    { color: 0x8b9094, roughness: 0.48, metalness: 0.65 }), pf.metalCinza);
  instanciar(scene, geoCaixa, mats.madeira, pf.madeiraRua);
  const vidro = instanciar(scene, geoCaixa, new THREE.MeshStandardMaterial(
    { color: 0xa8c8ce, roughness: 0.14, metalness: 0.4, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide }), pf.vidroParada, null, false);
  vidro.renderOrder = 3; vidro.receiveShadow = false;
  const matPlacaRua = (nome) => { const tex = texPlacaRua(nome);
    return new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.32, roughness: 0.55, side: THREE.DoubleSide }); };
  instanciar(scene, geoPlano, matPlacaRua('RUA DO SOL'), pf.placaRua0, null, false);
  instanciar(scene, geoPlano, matPlacaRua('BEIRA-MAR'), pf.placaRua1, null, false);
  instanciar(scene, geoPlano, new THREE.MeshStandardMaterial(
    { map: texPlacaOnibus, emissive: 0xffffff, emissiveMap: texPlacaOnibus, emissiveIntensity: 0.32, roughness: 0.55, side: THREE.DoubleSide }), pf.placaOnibus, null, false);
  instanciar(scene, geoPlano, new THREE.MeshStandardMaterial(
    { map: texPlacaBanca, emissive: 0xffffff, emissiveMap: texPlacaBanca, emissiveIntensity: 0.38, roughness: 0.6, side: THREE.DoubleSide }), pf.placaBanca, null, false);
  instanciar(scene, geoPlano, new THREE.MeshStandardMaterial(
    { map: texCartaz, emissive: 0xffffff, emissiveMap: texCartaz, emissiveIntensity: 0.22, roughness: 0.9, side: THREE.DoubleSide }), pf.cartaz, null, false);
  instanciar(scene, geoCaixa, new THREE.MeshStandardMaterial(
    { map: texRevista, roughness: 0.85, bumpMap: texRevista, bumpScale: 0.2 }), pf.revista);
  instanciar(scene, geoCil, new THREE.MeshStandardMaterial(
    { map: texMetalVerde, color: 0xb9c9a8, roughness: 0.7, metalness: 0.3 }), pf.lixeira);
  const faixa = instanciar(scene, geoCaixa, new THREE.MeshStandardMaterial(
    { map: texFaixa, roughness: 0.94, transparent: true, opacity: 0.88, polygonOffset: true, polygonOffsetFactor: -2 }), pf.faixaPedestre, null, false);
  faixa.renderOrder = 2;
  instanciar(scene, geoCil, new THREE.MeshStandardMaterial(
    { color: 0x3c3a36, roughness: 0.72, metalness: 0.55 }), pf.tampaBueiro, null, false);
  const contato = instanciar(scene, geoContato, new THREE.MeshBasicMaterial(
    { color: 0x140f08, transparent: true, opacity: 0.30, depthWrite: false }), pf.contato, null, false);
  contato.renderOrder = 1; contato.receiveShadow = false;
  return { pecas: Object.values(pf).reduce((a, l) => a + l.length, 0), colisores };
}
