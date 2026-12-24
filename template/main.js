// Template mínimo do Motor 3D: descer a estrada costeira, cair, descer
// do skate e andar pela cidade, olhar arrastando a tela.
// Repare: NENHUM código de gráfico aqui — luz, PBR, terreno, vegetação,
// água, casas, carros, mobiliário, colisão e poeira vêm prontos de
// criarCena3D(). O jogo é só lógica + rider.
import * as THREE from 'three';
import { criarCena3D, criarControles, criarJoystick, criarCameraArrasto,
  criarRider, CSS_HUD, clamp, lerp, caixasCruzam } from '../engine/index.js';

document.getElementById('css-hud').textContent = CSS_HUD;
const params = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);

const cena = await criarCena3D({
  canvas: $('c'),
  assetsUrl: '../assets',
  forcarGPU: params.get('gpu') || undefined,
  foto: params.has('foto'), // captura QA via canvas (screenshot CDP trava no SwiftShader)
  pixelRatioMax: params.get('pr') ? Number(params.get('pr')) : undefined, // captura headless leve
  luz: params.get('sombra') ? { tamanhoSombra: Number(params.get('sombra')) } : undefined,
});
$('modo').textContent = 'GPU: ' + cena.modo;
const estrada = cena.estrada;
const controles = criarControles();
const joystick = criarJoystick($('joystick'));
const camArrasto = criarCameraArrasto($('c'));

// rider vem do motor (engine/personagem.js) — template só lógica
const rider = criarRider({ escala: 1.12 });
cena.scene.add(rider);

// ---- estado: descendo de skate, caindo, ou a pé pela cidade ----
const estado = { s: 6, d: 0, v: 0, tempo: 0, pontos: 0, descendo: false, slide: 0,
  modo: 'skate', // 'skate' | 'pe'
  quedaFase: 0, // 0 em pé, >0 caindo/no chão/levantando (segundos)
  queda: params.get('queda') ? Number(params.get('queda')) : 0,
  velAndar: 0, rumo: 0, ySuave: null, pendenteDescer: false, fimFase: null, fimTempo: 0,
  ultimaColisao: null };
function fmtTempo(t) { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + s.toFixed(1).padStart(4, '0'); }
function comecar() {
  estado.s = 6; estado.d = 0; estado.v = 7; estado.tempo = 0; estado.pontos = 0;
  estado.descendo = true; estado.modo = 'skate'; estado.quedaFase = 0;
  $('menu').classList.add('oculto');
}
$('btn-descer').addEventListener('click', comecar);
if (params.has('auto')) { comecar(); estado.s = params.get('s') ? Number(params.get('s')) : 210; estado.v = 19; estado.tempo = 24.6; estado.pontos = 340; }
if (params.has('slide')) { // QA: captura em slide (poeira+marcas já no quadro)
  estado.slide = 1;
  for (let ss = estado.s - 16; ss <= estado.s; ss += 0.8) {
    const ff = estrada.frame(ss);
    const baseRoda = ff.pos.clone().addScaledVector(ff.right, estado.d + (estado.s - ss) * 0.02);
    baseRoda.y = ff.pos.y + 0.02;
    cena.marcas.registrar(baseRoda.clone().addScaledVector(ff.right, -0.11),
      baseRoda.clone().addScaledVector(ff.right, 0.11), 1);
  }
  for (let ss = estado.s - 7; ss <= estado.s; ss += 0.9) {
    const ff = estrada.frame(ss);
    cena.poeira.soltar(ff.pos.clone().addScaledVector(ff.right, estado.d), 1.1, 17);
  }
}
if (params.has('pe')) { estado.modo = 'pe'; estado.v = 0; estado.d = params.get('d') ? Number(params.get('d')) : 5.6; }
if (params.has('cam')) camArrasto.yaw = Number(params.get('cam'));

function cair() {
  if (estado.quedaFase > 0) return;
  estado.quedaFase = 0.0001; // dispara a física completa da queda
}
function alternarSkate() {
  if (estado.fimFase) { // respawn claro depois do mato/água
    estado.fimFase = null; estado.quedaFase = 0; estado.modo = 'skate';
    estado.s = 210; estado.d = 0; estado.v = 7; estado.ySuave = null;
    $('modo').textContent = 'GPU: ' + cena.modo;
    atualizarBotoes(); return;
  }
  if (estado.quedaFase > 0) return;
  if (estado.modo === 'pe') { // sobe no skate e retoma de onde parou
    estado.modo = 'skate'; estado.v = 3.5; estado.pendenteDescer = false;
  } else if (estado.v > 7) {
    estado.pendenteDescer = true; // freia primeiro, desce quando parar
  } else {
    estado.modo = 'pe'; estado.v = 0;
  }
  atualizarBotoes();
}
function atualizarBotoes() {
  $('btn-skate').textContent = estado.modo === 'pe' ? 'SKATE' : 'DESCER';
  $('joystick').classList.toggle('oculto', estado.modo !== 'pe');
  $('btn-tuck').classList.toggle('oculto', estado.modo === 'pe');
  $('btn-slide').classList.toggle('oculto', estado.modo === 'pe');
}
atualizarBotoes();

// altura do chão onde o personagem está (pista/calçada plana, fora dela terreno)
function chaoY(s, d) {
  const f = estrada.frame(s);
  const fim = estrada.comprimento - 14;
  if (s > fim) { // barranco depois do asfalto, descendo pra água (y=0)
    const alem = s - fim;
    return Math.max(-0.6, f.pos.y - alem * 0.55 - alem * alem * 0.045);
  }
  if (Math.abs(d) <= 7.4) return f.pos.y;
  return Math.max(estrada.terrenoY(s, d, f.pos.y), -2);
}

const camPos = new THREE.Vector3(), alvo = new THREE.Vector3();
let ultimo = performance.now(), primeiroQuadro = true, quadrosFoto = 0;

function quadro(agora) {
  // modo foto (QA): poucos quadros e para — fila do SwiftShader entope
  // com render contínuo e a captura (canvas/screenshot) nunca drena
  if (params.has('foto') && ++quadrosFoto > 2) return;
  requestAnimationFrame(quadro);
  const dt = Math.min(0.05, (agora - ultimo) / 1000); ultimo = agora;
  const f = estrada.frame(estado.s);

  if (controles.consumir('queda')) cair();
  if (controles.consumir('skate')) alternarSkate();

  // ---- queda: cai (0.9s), fica no chão (0.8s), levanta (0.7s) ----
  let quedaProg = estado.queda;
  if (estado.quedaFase > 0) {
    estado.quedaFase += dt;
    const t = estado.quedaFase;
    quedaProg = estado.fimFase ? Math.min(1, t / 0.9) : t < 0.9 ? t / 0.9 : t < 1.7 ? 1 : Math.max(0, 1 - (t - 1.7) / 0.7);
    estado.v = Math.max(0, estado.v - dt * 16); // desliza e para
    const sNovo = estado.s + estado.v * dt;
    const r = cena.colisores.resolver(estado.s, estado.d, sNovo, estado.d, 0.4);
    estado.s = r.s;
    if (t >= 2.4 && !estado.fimFase) { estado.quedaFase = 0; quedaProg = 0;
      if (estado.modo === 'skate') estado.v = Math.max(estado.v, 3); }
  } else if (estado.descendo && estado.modo === 'skate') {
    // ---- física da descida (v14) ----
    // Antes: arrasto 0.011*v² limitava a ~8 m/s (29 km/h) na inclinação
    // da pista — "muito devagar, não acelera". Agora arrasto de verdade:
    // em pé CdA alto, tuck CdA baixo; terminal ~50 km/h em pé e
    // ~66 km/h no tuck em trecho de 7%, tuck perceptível em segundos.
    const tuck = controles.tuck ? 1 : 0;
    estado.slide = lerp(estado.slide, controles.slide ? 1 : 0, 1 - Math.exp(-dt * 7));
    const gravidade = -f.slope * 9.8;
    const arrasto = (tuck ? 0.0016 : 0.0030) * estado.v * estado.v;
    const rolamento = 0.08; // resistência de rolamento das rodas
    let freio = estado.slide * 7.5;
    if (estado.pendenteDescer) freio += 6;
    estado.v = clamp(estado.v + (gravidade - arrasto - rolamento - freio) * dt, 0, 26);
    if (estado.pendenteDescer && estado.v < 1.2) { estado.pendenteDescer = false; alternarSkate(); }
    const direcao = (controles.dir ? 1 : 0) - (controles.esq ? 1 : 0);
    const sNovo = estado.s + estado.v * dt;
    const dNovo = clamp(estado.d +
      (direcao * (2.4 + estado.v * 0.17) - f.curv * estado.v * estado.v * 0.04) * dt, -4.5, 4.5);
    // colisão de verdade: carro/cone/cerca/muro não atravessa;
    // bater forte derruba, bater devagar para
    const r = cena.colisores.resolver(estado.s, estado.d, sNovo, dNovo, 0.38);
    if (r.atingido) {
      estado.ultimaColisao = r.atingido.tipo;
      if (r.atingido.tipo === 'cone') cena.detalheRua?.tombarCone(r.atingido);
      if (estado.v > 6) cair();
      else estado.v = Math.min(estado.v, 1.5);
    }
    estado.s = r.s; estado.d = r.d;
    estado.tempo += dt;
    if (estado.slide > 0.5 && estado.v > 6)
      estado.pontos += Math.round(dt * estado.v * 2.2);
    // poeira de volta: nuvem fina quente no slide (visível já no começo)
    // e fio de poeira em velocidade/carve forte
    const carve = Math.abs(f.curv) * estado.v;
    if (estado.slide > 0.18 && estado.v > 4)
      cena.poeira.soltar(rider.position, 0.8 + estado.slide, Math.ceil(dt * 110));
    else if (estado.v > 13 && carve > 0.10)
      cena.poeira.soltar(rider.position, 0.55, Math.ceil(dt * 45));
    // marcas de roda no asfalto seguindo as rodas no slide/carve
    if ((estado.slide > 0.22 || carve > 0.16) && estado.v > 5) {
      const giro = estado.slide * 0.5;
      const eixo = f.right.clone().multiplyScalar(Math.cos(giro))
        .addScaledVector(f.tan, -Math.sin(giro));
      const baseRoda = rider.position.clone(); baseRoda.y = f.pos.y + 0.02;
      cena.marcas.registrar(
        baseRoda.clone().addScaledVector(eixo, -0.11),
        baseRoda.clone().addScaledVector(eixo, 0.11),
        Math.min(1, estado.slide + carve));
    } else cena.marcas.limparTrilha();
    if (estado.s >= estrada.comprimento - 14 && !estado.fimFase) {
      // fim do asfalto: skate entra no mato, trava e derruba (sem teleporte)
      estado.fimFase = 'mato'; estado.fimTempo = 0;
      $('modo').textContent = 'Fim do asfalto! O mato travou o skate…';
      cair();
    }
  } else if (estado.descendo && estado.modo === 'pe') {
    // ---- a pé pela cidade: joystick ou WASD/setas, correr na borda/Shift ----
    let mx = joystick.x, mz = joystick.y;
    if (controles.dir) mx += 1; if (controles.esq) mx -= 1;
    if (controles.tuck) mz += 1; if (controles.slide) mz -= 1;
    const mag = Math.min(1, Math.hypot(mx, mz));
    const correr = controles.correr || mag > 0.88;
    const velAlvo = mag < 0.12 ? 0 : (correr ? 5.2 : 2.3) * Math.max(mag, 0.45);
    estado.velAndar = lerp(estado.velAndar, velAlvo, 1 - Math.exp(-dt * 8));
    if (mag >= 0.12) {
      const inv = 1 / Math.max(1, Math.hypot(mx, mz));
      const ds = mz * inv * estado.velAndar * dt;
      const dd = mx * inv * estado.velAndar * dt;
      estado.rumo = Math.atan2(mx, mz); // pra onde está andando
      const r = cena.colisores.resolver(estado.s, estado.d,
        clamp(estado.s + ds, 4, estrada.comprimento - 8),
        clamp(estado.d + dd, -6.5, 13.5), 0.36);
      if (r.atingido) estado.ultimaColisao = r.atingido.tipo;
      estado.s = r.s; estado.d = r.d;
    }
    estado.tempo += dt;
  }

  if (estado.fimFase === 'mato') {
    estado.fimTempo += dt;
    estado.s += Math.max(2.5, estado.v) * dt; // corpo desliza pelo barranco
    if (chaoY(estado.s, estado.d) <= 0.25) {
      estado.fimFase = 'agua'; estado.fimTempo = 0;
      $('modo').textContent = 'Caiu na água! Toque SKATE pra voltar pra pista';
      cena.poeira.soltar(rider.position, 2.2, 90); // splash
    }
  } else if (estado.fimFase === 'agua') {
    estado.fimTempo += dt;
    if (estado.fimTempo < 1.2 && Math.random() < 0.5)
      cena.poeira.soltar(rider.position, 0.7, 4); // espuma em volta do corpo
  }
  const f2 = estrada.frame(estado.s);
  const pos = f2.pos.clone().addScaledVector(f2.right, estado.d);
  if (estado.s > estrada.comprimento - 1)
    pos.addScaledVector(f2.tan, estado.s - (estrada.comprimento - 1));
  pos.y = chaoY(estado.s, estado.d) - (estado.fimFase === 'agua' ? 0.55 : 0);
  if (estado.ySuave === null) estado.ySuave = pos.y;
  estado.ySuave = lerp(estado.ySuave, pos.y, 1 - Math.exp(-dt * 10));
  pos.y = estado.ySuave;
  rider.position.copy(pos);
  const rumoAlvo = estado.modo === 'pe' ? f2.yaw + estado.rumo : f2.yaw;
  rider.rotation.set(0, rumoAlvo, 0);
  if (estado.modo === 'skate') {
    rider.rotateY(estado.slide * 0.5);
    rider.rotateZ(clamp(-f2.curv * estado.v * 0.35, -0.4, 0.4));
  }
  rider.userData.animar(dt, { velocidade: estado.v, curva: f2.curv,
    slide: estado.slide, tuck: controles.tuck && estado.modo === 'skate' ? 1 : 0,
    queda: quedaProg, aPe: estado.modo === 'pe', velocidadeAndar: estado.velAndar });

  // câmera atrás do personagem + arrasto pra olhar o cenário:
  // descendo, soltar volta suave; a pé, mantém o ângulo
  camArrasto.atualizar(dt, estado.modo === 'skate');
  const dist = estado.modo === 'pe' ? 5.6 : 7.5;
  const atras = f2.pos.clone().addScaledVector(f2.tan, -dist)
    .addScaledVector(f2.right, estado.d * 0.7);
  atras.y = pos.y + (estado.modo === 'pe' ? 2.3 : 3.1);
  if (camArrasto.yaw !== 0 || camArrasto.pitch !== 0) {
    const rel = atras.clone().sub(pos);
    rel.applyAxisAngle(new THREE.Vector3(0, 1, 0), camArrasto.yaw);
    rel.y += camArrasto.pitch * dist;
    atras.copy(pos).add(rel);
  }
  if (primeiroQuadro) { camPos.copy(atras); primeiroQuadro = false; }
  camPos.lerp(atras, 1 - Math.exp(-dt * (camArrasto.arrastando ? 14 : 4.5)));
  cena.camera.position.copy(camPos);
  alvo.copy(pos).addScaledVector(f2.tan, estado.modo === 'pe' ? 3 : 14); alvo.y += 1.1;
  if (camArrasto.yaw !== 0) { // olhar pra onde a câmera girada aponta
    const olhar = pos.clone().sub(camPos).setY(0).normalize().multiplyScalar(10);
    alvo.copy(pos).add(olhar); alvo.y += 1.1 - camArrasto.pitch * 4;
  }
  cena.camera.lookAt(alvo);
  cena.camera.fov = 62 + clamp(estado.v / 26, 0, 1) * 13; // FOV abre com a velocidade
  cena.camera.updateProjectionMatrix();

  $('tempo').textContent = fmtTempo(estado.tempo);
  $('pontos').textContent = estado.pontos;
  $('vel').textContent = Math.round((estado.modo === 'pe' ? estado.velAndar : estado.v) * 3.6);
  cena.quadro(dt, pos);
}
requestAnimationFrame(quadro);

// validação da v14 (QA): casa assentada, interseções, colisão, velocidade
function validacao() {
  const lotes = cena.casas?.lotes ?? [];
  const flutuando = lotes.filter((l) => l.baseFundacao > l.minTerreno - 0.5);
  const cruzamentos = [];
  for (const l of lotes) {
    const caixaCasa = { s: l.s, t: l.t, meiaS: l.larg / 2, meiaT: l.prof / 2 + 2.8 };
    for (const c of cena.colisores.lista) {
      if (c.tipo === 'casa' || c.tipo === 'cerca' || c.tipo === 'guard-rail') continue;
      if (caixasCruzam(caixaCasa, c)) cruzamentos.push(`${c.tipo}@${Math.round(c.s)} x casa@${Math.round(l.s)}`);
    }
  }
  const carro = cena.colisores.lista.find((c) => c.tipo === 'carro');
  const testeColisao = carro ? !!cena.colisores.testar(carro.s, carro.t, 0.38) : false;
  return { casas: lotes.length, flutuando: flutuando.length,
    frenteMinima: Math.min(...lotes.map((l) => l.frenteT)),
    cruzamentos, colisores: cena.colisores.lista.length, testeColisao };
}
window.__game = { gpuMode: () => cena.modo, estado, info: () => cena.info(), cena,
  validacao, cair, alternarSkate, camArrasto };
