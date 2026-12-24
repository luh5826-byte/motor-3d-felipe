// Luz de fim de tarde: sol baixo quente x sombra fria, névoa de perspectiva
// aérea. SEM efeito/brilho de sol lavando a imagem (ordem do Felipe):
// nada de sprite de glow, bloom no sol ou halo — só luz e sombra longas.
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

export const DIRECAO_SOL = new THREE.Vector3(-0.52, 0.20, -0.83).normalize();

// Horários do dia (v15): padrão fim de tarde (o de sempre, sem regressão).
// Uso: criarCena3D({ horario: 'manha' | 'amanhecer' | 'fim-de-tarde' | 'noite' })
// Sol/ceu/névoa/luz coerentes em cada um; sem efeito de sol lavando.
export const HORARIOS = {
  'fim-de-tarde': {
    direcao: [-0.52, 0.20, -0.83], solCor: 0xffa860, solInt: 2.25,
    hemiCeu: 0x8fb4d8, hemiChao: 0x77593d, hemiInt: 0.58,
    nevoa: 0x7e9cae, densidadeNevoa: 0.00030, exposicao: 0.92, ambiente: 0.34,
    ceu: [[0, '#0d3560'], [0.20, '#356fa5'], [0.40, '#a8b6b4'], [0.485, '#ffb877'], [0.52, '#e87f4c'], [1, '#5a4636']],
  },
  amanhecer: {
    direcao: [0.62, 0.15, -0.55], solCor: 0xffb37a, solInt: 1.95,
    hemiCeu: 0xa8c4de, hemiChao: 0x7a6248, hemiInt: 0.56,
    nevoa: 0xc4b49e, densidadeNevoa: 0.00034, exposicao: 0.95, ambiente: 0.30,
    ceu: [[0, '#1c4470'], [0.22, '#5a86b4'], [0.40, '#c9b8a8'], [0.485, '#ffc490'], [0.52, '#f08a52'], [1, '#5e4a38']],
  },
  manha: {
    direcao: [0.45, 0.85, -0.35], solCor: 0xfff2dc, solInt: 2.6,
    hemiCeu: 0xbdd8ee, hemiChao: 0x8a7a5e, hemiInt: 0.78,
    nevoa: 0xb8cdd8, densidadeNevoa: 0.00017, exposicao: 1.0, ambiente: 0.42,
    ceu: [[0, '#1a5a9e'], [0.25, '#4a8ec4'], [0.42, '#a8c8dc'], [0.50, '#dce8e2'], [0.54, '#c8d4c2'], [1, '#6e6250']],
  },
  noite: {
    direcao: [-0.40, 0.65, -0.50], solCor: 0x8fb0d8, solInt: 0.55,
    hemiCeu: 0x2c3e5a, hemiChao: 0x1e1a16, hemiInt: 0.34,
    nevoa: 0x141c28, densidadeNevoa: 0.00042, exposicao: 0.92, ambiente: 0.10,
    ceu: [[0, '#060d1e'], [0.25, '#0e1e38'], [0.42, '#24344c'], [0.50, '#3c4454'], [0.54, '#2c2c30'], [1, '#12100e']],
  },
};

function texturaCeu(paradas) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  for (const [pos, cor] of paradas) grad.addColorStop(pos, cor);
  g.fillStyle = grad; g.fillRect(0, 0, 64, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function criarLuzFimDeTarde(scene, opcoes = {}) {
  const horario = HORARIOS[opcoes.horario] ? opcoes.horario : 'fim-de-tarde';
  const h = HORARIOS[horario];
  const direcao = new THREE.Vector3(...h.direcao).normalize();
  scene.fog = new THREE.FogExp2(opcoes.corNevoa ?? h.nevoa, opcoes.densidadeNevoa ?? h.densidadeNevoa);

  const ceu = new THREE.Mesh(
    new THREE.SphereGeometry(1100, 32, 18),
    new THREE.MeshBasicMaterial({ map: texturaCeu(h.ceu), side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }));
  scene.add(ceu);

  const hemi = new THREE.HemisphereLight(h.hemiCeu, h.hemiChao, h.hemiInt);
  scene.add(hemi);

  const sol = new THREE.DirectionalLight(h.solCor, h.solInt);
  sol.castShadow = true;
  const sombra = opcoes.tamanhoSombra ?? 2048;
  sol.shadow.mapSize.set(sombra, sombra);
  sol.shadow.camera.left = -55; sol.shadow.camera.right = 55;
  sol.shadow.camera.top = 55; sol.shadow.camera.bottom = -55;
  sol.shadow.camera.near = 10; sol.shadow.camera.far = 320;
  sol.shadow.bias = -0.0003; sol.shadow.normalBias = 0.18; // 0.6 descolava/esticava sombra fina (riscos no s=220)
  scene.add(sol); scene.add(sol.target);

  const preenchimento = new THREE.DirectionalLight(0x87b2d4, 0.52); // rebate frio, sem sombra
  preenchimento.position.set(60, 80, 90);
  scene.add(preenchimento);

  return {
    sol, hemi, ceu, horario, exposicao: h.exposicao, ambiente: h.ambiente,
    direcaoSol: direcao.clone(),
    // mantém o mapa de sombra centrado no jogador (sombra fina perto, sempre)
    atualizar(alvo) {
      sol.position.copy(alvo).addScaledVector(direcao, 180);
      sol.target.position.copy(alvo);
      ceu.position.copy(alvo);
    },
  };
}

// Céu HDRI CC0 como luz ambiente (opcional; se falhar, fica o gradiente)
export async function aplicarCeuHDRI(scene, renderer, url, luz = null) {
  try {
    const tex = await new RGBELoader().loadAsync(url);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = tex;
    // v9 do jogo: HDRI só ilumina/reflete; fundo HDRI lavava o quadro.
    // O céu visível é o gradiente azul profundo -> quente, sem tone mapping.
    if ('environmentIntensity' in scene) scene.environmentIntensity = luz?.ambiente ?? 0.34;
    scene.background = null;
    if (scene.environmentRotation) scene.environmentRotation.y = 3.4;
    if (luz?.ceu) luz.ceu.visible = true;
    return true;
  } catch (e) { console.warn('HDRI não carregou:', e); return false; }
}
