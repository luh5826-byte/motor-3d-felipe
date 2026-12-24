// Luz de fim de tarde: sol baixo quente x sombra fria, névoa de perspectiva
// aérea. SEM efeito/brilho de sol lavando a imagem (ordem do Felipe):
// nada de sprite de glow, bloom no sol ou halo — só luz e sombra longas.
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

export const DIRECAO_SOL = new THREE.Vector3(-0.52, 0.20, -0.83).normalize();

function texturaCeu() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  // gradiente v9 do jogo: azul profundo -> quente só na faixa do horizonte
  grad.addColorStop(0, '#0d3560');
  grad.addColorStop(0.20, '#356fa5');
  grad.addColorStop(0.40, '#a8b6b4');
  grad.addColorStop(0.485, '#ffb877');
  grad.addColorStop(0.52, '#e87f4c');
  grad.addColorStop(1, '#5a4636');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function criarLuzFimDeTarde(scene, opcoes = {}) {
  scene.fog = new THREE.FogExp2(opcoes.corNevoa ?? 0x7e9cae, opcoes.densidadeNevoa ?? 0.00030);

  const ceu = new THREE.Mesh(
    new THREE.SphereGeometry(1100, 32, 18),
    new THREE.MeshBasicMaterial({ map: texturaCeu(), side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }));
  scene.add(ceu);

  const hemi = new THREE.HemisphereLight(0x8fb4d8, 0x77593d, 0.58); // céu frio / chão quente
  scene.add(hemi);

  const sol = new THREE.DirectionalLight(0xffa860, 2.25);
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
    sol, hemi, ceu, direcaoSol: DIRECAO_SOL.clone(),
    // mantém o mapa de sombra centrado no jogador (sombra fina perto, sempre)
    atualizar(alvo) {
      sol.position.copy(alvo).addScaledVector(DIRECAO_SOL, 180);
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
    if ('environmentIntensity' in scene) scene.environmentIntensity = 0.34;
    scene.background = null;
    if (scene.environmentRotation) scene.environmentRotation.y = 3.4;
    if (luz?.ceu) luz.ceu.visible = true;
    return true;
  } catch (e) { console.warn('HDRI não carregou:', e); return false; }
}
