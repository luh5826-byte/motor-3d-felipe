// criarCena3D — a API do motor. O jogo só chama isto e já abre com o
// gráfico no padrão 3D do Felipe: WebGPU primeiro (fallback WebGL com selo),
// luz de fim de tarde sem efeito de sol, PBR CC0, estrada costeira em spline,
// terreno/montanhas com relevo, vegetação densa instanciada, mar, poeira,
// perfil alto com queda automática de qualidade.
//
// Uso mínimo:
//   const cena = await criarCena3D({ canvas, assetsUrl: '../assets' });
//   cena.quadro(dt, alvo); // desenha e atualiza luz/água/poeira/qualidade
import * as THREE from 'three';
import { criarRenderer, configurarRenderer } from './renderer.js';
import { criarLuzFimDeTarde, aplicarCeuHDRI } from './luz.js';
import { criarMateriais, aplicarPBRCC0 } from './materiais.js';
import { criarEstradaCosteira } from './estrada.js';
import { criarTerrenoEstrada, criarMontanhasPadrao } from './terreno.js';
import { criarVegetacao } from './vegetacao.js';
import { criarMar } from './agua.js';
import { criarCasas } from './casas.js';
import { criarRuaVila } from './rua.js';
import { criarCarros } from './carros.js';
import { criarMobiliario } from './mobiliario.js';
import { criarDetalheRua } from './detalhe-rua.js';
import { Poeira } from './poeira.js';
import { criarColisores } from './colisao.js';
import { criarCidade } from './cidade.js';
import { criarChuva } from './clima.js';
import { criarMarcasRoda } from './marcas.js';
import { QualidadeAdaptativa } from './qualidade.js';

export async function criarCena3D(opcoes = {}) {
  const canvas = opcoes.canvas;
  const assetsUrl = opcoes.assetsUrl ?? '../assets';
  const { renderer, modo } = await criarRenderer(canvas, { forcar: opcoes.forcarGPU, foto: opcoes.foto });
  configurarRenderer(renderer, innerWidth, innerHeight, opcoes.pixelRatioMax ?? 2.0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(opcoes.fov ?? 62, innerWidth / innerHeight, 0.1, 1600);
  const luz = criarLuzFimDeTarde(scene, { horario: opcoes.horario, ...opcoes.luz });
  renderer.toneMappingExposure = luz.exposicao;
  const clima = opcoes.clima === 'chuva' ? 'chuva' : 'limpo';
  let chuva = null;
  if (clima === 'chuva') {
    scene.fog.color.setHex(0x8a99a4); scene.fog.density *= 2.1;
    luz.sol.intensity *= 0.55; luz.hemi.intensity *= 0.9;
    chuva = criarChuva(scene, opcoes.chuva);
  }
  const mats = criarMateriais();
  if (opcoes.modo === 'cidade') return criarCenaCidade(opcoes, canvas, assetsUrl, renderer, modo, scene, camera, luz, mats, clima, chuva);
  const estrada = criarEstradaCosteira(scene, mats, opcoes.estrada);
  criarTerrenoEstrada(scene, estrada, mats.terreno);
  criarMontanhasPadrao(scene, mats.montanha);
  const vegetacao = criarVegetacao(scene, estrada, mats, opcoes.vegetacao);
  const casas = opcoes.casas === false ? null : criarCasas(scene, estrada, mats, opcoes.casas);
  const rua = opcoes.rua === false ? null : criarRuaVila(scene, estrada, mats, opcoes.rua);
  const carros = opcoes.carros === false ? null : criarCarros(scene, estrada, opcoes.carros);
  const mobiliario = opcoes.mobiliario === false ? null : criarMobiliario(scene, estrada, mats, opcoes.mobiliario);
  const detalheRua = opcoes.detalheRua === false ? null : criarDetalheRua(scene, estrada, mats, opcoes.detalheRua);
  const mar = criarMar(scene, opcoes.mar, estrada);
  // v14 colisão: cada módulo registra os próprios colisores; cerca com
  // vãos de portão (dá pra entrar no quintal a pé) e guard-rail contínuo
  const colisores = criarColisores();
  colisores.registrarVarios(casas?.colisores);
  colisores.registrarVarios(carros?.colisores);
  colisores.registrarVarios(mobiliario?.colisores);
  colisores.registrarVarios(detalheRua?.colisores);
  for (let s = 30; s < estrada.comprimento - 30; s += 60) {
    colisores.registrar({ s: s + 13, t: 7.35, meiaS: 13, meiaT: 0.22, tipo: 'cerca' });
    colisores.registrar({ s: s + 43, t: 7.35, meiaS: 13, meiaT: 0.22, tipo: 'cerca' });
  }
  colisores.registrar({ s: estrada.comprimento / 2, t: -4.95, meiaS: estrada.comprimento / 2, meiaT: 0.25, tipo: 'guard-rail' });
  const poeira = new Poeira(scene);
  const marcas = criarMarcasRoda(scene);
  if (clima === 'chuva') { mats.asfalto.roughness = 0.32; mats.asfalto.envMapIntensity = 0.65; mats.asfalto.userData.envFixo = true; }
  scene.traverse((o) => { if (o.material && 'envMapIntensity' in o.material && !o.material.userData.envFixo) o.material.envMapIntensity = 0.22; });
  mar.mesh.material.envMapIntensity = 0.05; // v14: respeita o reflexo contido da v13 (antes a cena sobrescrevia p/ 0.08) // mar precisa do reflexo do céu (Fresnel), não do teto geral nem espelho branco
  const qualidade = new QualidadeAdaptativa(renderer,
    { pixelRatioMax: opcoes.pixelRatioMax, ...opcoes.qualidade });
  for (const m of vegetacao.malhas) qualidade.registrarDensidade(m);
  qualidade.aplicar();

  // PBR CC0 + HDRI por cima do procedural (não trava a abertura se falhar)
  const pronto = (async () => {
    const okPBR = await aplicarPBRCC0(mats, assetsUrl).catch(() => false);
    const okHDRI = await aplicarCeuHDRI(scene, renderer, `${assetsUrl}/ceu.hdr`, luz).catch(() => false);
    return { okPBR, okHDRI };
  })();
  if (opcoes.aguardarAssets !== false) await pronto;

  let tempo = 0;
  const api = {
    scene, camera, renderer, modo, estrada, mats, luz, mar, casas, rua, carros, mobiliario, detalheRua, colisores, poeira, marcas, qualidade, pronto, clima, horario: luz.horario,
    redimensionar() {
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
      configurarRenderer(renderer, innerWidth, innerHeight, opcoes.pixelRatioMax ?? 2.0);
      qualidade.aplicar();
    },
    // alvo = posição do jogador (centra sombra/céu nele)
    quadro(dt, alvo) {
      tempo += dt;
      if (alvo) luz.atualizar(alvo);
      vegetacao.atualizar(tempo);
      mar.atualizar(tempo);
      poeira.atualizar(dt);
      marcas.atualizar(dt);
      if (chuva) chuva.atualizar(dt, alvo);
      qualidade.atualizar(dt);
      renderer.render(scene, camera);
    },
    info() {
      const i = renderer.info?.render ?? {};
      return { calls: i.calls ?? 0, triangles: i.triangles ?? 0, fps: qualidade.fps };
    },
  };
  addEventListener('resize', () => api.redimensionar());
  return api;
}

// Modo cidade (v15): mesma luz/PBR/selo/qualidade, cenário urbano em
// grade. API: cena.cidade.colisores (mundo XZ), cena.quadro(dt, alvo).
async function criarCenaCidade(opcoes, canvas, assetsUrl, renderer, modo, scene, camera, luz, mats, clima, chuva) {
  const { criarMontanhasPadrao } = await import('./terreno.js');
  criarMontanhasPadrao(scene, mats.montanha);
  const cidade = criarCidade(scene, mats, { horario: luz.horario, clima, ...opcoes.cidade });
  const poeira = new Poeira(scene);
  const marcas = criarMarcasRoda(scene);
  if (clima === 'chuva') { mats.asfalto.roughness = 0.32; mats.asfalto.envMapIntensity = 0.65; mats.asfalto.userData.envFixo = true; }
  scene.traverse((o) => { if (o.material && 'envMapIntensity' in o.material && !o.material.userData.envFixo) o.material.envMapIntensity = 0.22; });
  const qualidade = new QualidadeAdaptativa(renderer,
    { pixelRatioMax: opcoes.pixelRatioMax, ...opcoes.qualidade });
  qualidade.aplicar();
  const pronto = (async () => {
    const okPBR = await aplicarPBRCC0(mats, assetsUrl).catch(() => false);
    const okHDRI = await aplicarCeuHDRI(scene, renderer, `${assetsUrl}/ceu.hdr`, luz).catch(() => false);
    return { okPBR, okHDRI };
  })();
  if (opcoes.aguardarAssets !== false) await pronto;
  const api = {
    scene, camera, renderer, modo, mats, luz, cidade, clima, horario: luz.horario,
    colisores: cidade.colisores, poeira, marcas, qualidade, pronto,
    redimensionar() {
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
      configurarRenderer(renderer, innerWidth, innerHeight, opcoes.pixelRatioMax ?? 2.0);
      qualidade.aplicar();
    },
    quadro(dt, alvo) {
      if (alvo) luz.atualizar(alvo);
      cidade.atualizar(dt);
      if (chuva) chuva.atualizar(dt, alvo);
      poeira.atualizar(dt);
      marcas.atualizar(dt);
      qualidade.atualizar(dt);
      renderer.render(scene, camera);
    },
    info() {
      const i = renderer.info?.render ?? {};
      return { calls: i.calls ?? 0, triangles: i.triangles ?? 0, fps: qualidade.fps };
    },
  };
  addEventListener('resize', () => api.redimensionar());
  return api;
}
