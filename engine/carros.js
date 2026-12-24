// Carros estacionados com "filtro nosso" (regra do Felipe): mesma luz
// quente de fim de tarde, sombra projetada e de contato, poeira na parte
// baixa, vidro refletindo o céu — pertence à cena, não parece colado.
// Portado da v13/v14 fechadas do Descida do Sol: instanciado por peça
// (1 InstancedMesh por material, cor por instância na pintura), 8 carros
// por ~10 draw calls. GLB futuro entra pelo mesmo filtro.
import * as THREE from 'three';
import { instanciar } from './vegetacao.js';
import { mulberry32 } from './util.js';

const CORES = [0xb8433a, 0x3a6a8a, 0xc7a23a, 0x7a8a5a, 0xd8d3c8, 0x5a4a72, 0x9a4a2e, 0x4a6a72];

export function criarCarros(scene, estrada, opcoes = {}) {
  const rng = mulberry32(opcoes.semente ?? 31415);
  const L = estrada.comprimento;
  // posições ao longo da pista (um amarelo em destaque no trecho da vila,
  // como na meta); t=3,35: carro inteiro na borda do asfalto, antes da
  // calçada/cerca — nada atravessando
  const posicoes = opcoes.posicoes ?? [34, 150 + rng() * 40, 238, 352, 410 + rng() * 40,
    545 + rng() * 40, 670 + rng() * 40, Math.min(L - 60, 805 + rng() * 40)];
  const pc = { pintura: [], vidro: [], escuro: [], farol: [], lanterna: [],
               placa: [], roda: [], calota: [], poeira: [], contato: [] };
  const pcCores = [];
  const d = new THREE.Object3D();
  let carroMat = null, corCarro = null;
  function peca(lista, x, y, z, sx, sy, sz, rx = 0) {
    d.position.set(x, y, z); d.rotation.set(rx, 0, 0); d.scale.set(sx, sy, sz);
    d.updateMatrix();
    pc[lista].push(carroMat.clone().multiply(d.matrix));
    if (lista === 'pintura') pcCores.push(corCarro);
  }
  posicoes.forEach((s, i) => {
    const f = estrada.frame(s), t = 3.35;
    d.position.set(f.pos.x + f.right.x * t, f.pos.y, f.pos.z + f.right.z * t);
    d.rotation.set(0, Math.atan2(f.tan.x, f.tan.z) + (i % 3 === 2 ? Math.PI : 0), 0);
    d.scale.setScalar(0.95 + (i % 4) * 0.035); d.updateMatrix();
    carroMat = d.matrix.clone();
    corCarro = new THREE.Color(CORES[i % CORES.length]);
    peca('pintura', 0, 0.56, 0, 1.75, 0.52, 4.1);            // corpo
    peca('pintura', 0, 0.86, 1.42, 1.68, 0.16, 1.15, 0.10);  // capô inclinado
    peca('pintura', 0, 1.35, -0.28, 1.58, 0.07, 1.7);       // teto
    peca('vidro', 0, 1.06, -0.22, 1.55, 0.52, 1.95);         // cabine
    peca('vidro', 0, 1.08, 0.82, 1.5, 0.62, 0.05, -0.52);    // para-brisa
    peca('vidro', 0, 1.08, -1.18, 1.45, 0.55, 0.05, 0.48);   // vidro traseiro
    for (const z of [2.06, -2.06]) peca('escuro', 0, 0.38, z, 1.78, 0.22, 0.14);
    for (const x of [-0.58, 0.58]) {
      peca('farol', x, 0.68, 2.06, 0.42, 0.16, 0.05);
      peca('lanterna', x, 0.70, -2.06, 0.42, 0.15, 0.05);
      peca('pintura', x * 1.55, 1.08, 0.62, 0.16, 0.11, 0.05); // retrovisor
      peca('escuro', x * 1.42, 0.52, 0, 0.05, 0.10, 3.4);      // friso lateral
    }
    peca('placa', 0, 0.52, -2.14, 0.62, 0.2, 0.03);
    peca('placa', 0, 0.50, 2.14, 0.62, 0.2, 0.03);
    for (const [x, z] of [[-0.82, 1.35], [0.82, 1.35], [-0.82, -1.35], [0.82, -1.35]]) {
      peca('roda', x, 0.34, z, 0.24, 0.68, 0.68);
      peca('calota', x, 0.34, z, 0.26, 0.34, 0.34);
      peca('escuro', x * 1.02, 0.52, z, 0.1, 0.42, 0.86);      // caixa de roda
    }
    peca('poeira', 0, 0.30, 0, 1.77, 0.2, 4.12);            // poeira na parte baixa
    peca('contato', 0, 0.03, 0, 2.3, 1, 4.7);               // sombra de contato
  });

  const geoCaixa = new THREE.BoxGeometry(1, 1, 1);
  const geoRoda = new THREE.CylinderGeometry(0.5, 0.5, 1, 16); geoRoda.rotateZ(Math.PI / 2);
  const geoCalota = new THREE.CylinderGeometry(0.5, 0.5, 1, 12); geoCalota.rotateZ(Math.PI / 2);
  const geoContato = new THREE.PlaneGeometry(1, 1); geoContato.rotateX(-Math.PI / 2);
  instanciar(scene, geoCaixa, new THREE.MeshStandardMaterial(
    { color: 0xffffff, roughness: 0.42, metalness: 0.35 }), pc.pintura, pcCores);
  instanciar(scene, geoCaixa, new THREE.MeshStandardMaterial(
    { color: 0x2c4252, roughness: 0.12, metalness: 0.55 }), pc.vidro);
  instanciar(scene, geoCaixa, new THREE.MeshStandardMaterial(
    { color: 0x24211e, roughness: 0.9 }), pc.escuro);
  instanciar(scene, geoCaixa, new THREE.MeshStandardMaterial(
    { color: 0xffe6b8, emissive: 0xffc978, emissiveIntensity: 0.55, roughness: 0.3 }), pc.farol, null, false);
  instanciar(scene, geoCaixa, new THREE.MeshStandardMaterial(
    { color: 0x8a1f1f, emissive: 0xb02a22, emissiveIntensity: 0.5, roughness: 0.35 }), pc.lanterna, null, false);
  instanciar(scene, geoCaixa, new THREE.MeshStandardMaterial(
    { color: 0xe8e4da, roughness: 0.6 }), pc.placa, null, false);
  instanciar(scene, geoRoda, new THREE.MeshStandardMaterial(
    { color: 0x1c1c1e, roughness: 0.95 }), pc.roda);
  instanciar(scene, geoCalota, new THREE.MeshStandardMaterial(
    { color: 0xb9b2a4, roughness: 0.45, metalness: 0.6 }), pc.calota, null, false);
  const poeira = instanciar(scene, geoCaixa, new THREE.MeshStandardMaterial(
    { color: 0x8a7458, roughness: 1, transparent: true, opacity: 0.38 }), pc.poeira, null, false);
  poeira.receiveShadow = false;
  const contato = instanciar(scene, geoContato, new THREE.MeshBasicMaterial(
    { color: 0x140f08, transparent: true, opacity: 0.34, depthWrite: false }), pc.contato, null, false);
  contato.renderOrder = 1; contato.receiveShadow = false;
  return { quantidade: posicoes.length, posicoes,
    colisores: posicoes.map((s) => ({ s, t: 3.35, meiaS: 2.35, meiaT: 1.05, tipo: 'carro' })) };
}
