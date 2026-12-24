// Template do MODO CIDADE (v15): andar/skate pela grade de ruas.
// NENHUM código de gráfico aqui — cidade inteira vem de
// criarCena3D({ modo: 'cidade' }). O jogo é só lógica + rider.
import * as THREE from 'three';
import { criarCena3D, criarControles, criarJoystick, criarCameraArrasto,
  criarRider, criarSomCidade, CSS_HUD, clamp, lerp } from '../engine/index.js';

document.getElementById('css-hud').textContent = CSS_HUD;
const params = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);

const cena = await criarCena3D({
  canvas: $('c'),
  assetsUrl: '../assets',
  modo: 'cidade',
  horario: params.get('horario') || undefined,
  clima: params.get('clima') || undefined,
  forcarGPU: params.get('gpu') || undefined,
  foto: params.has('foto'),
  pixelRatioMax: params.get('pr') ? Number(params.get('pr')) : undefined,
  luz: params.get('sombra') ? { tamanhoSombra: Number(params.get('sombra')) } : undefined,
});
$('modo').textContent = 'GPU: ' + cena.modo;
const controles = criarControles();
const joystick = criarJoystick($('joystick'));
const camArrasto = criarCameraArrasto($('c'));
const rider = criarRider({ escala: 1.12 });
cena.scene.add(rider);

const estado = {
  x: cena.cidade.spawn.x, z: cena.cidade.spawn.z,
  rumo: Math.PI, vel: 0, tempo: 0, modo: 'pe', comecou: false,
};
const som = criarSomCidade(cena.cidade);
function comecar() { estado.comecou = true; $('menu').classList.add('oculto'); som.iniciar(); }
$('btn-som').addEventListener('click', () => { $('btn-som').textContent = som.alternar() ? 'SOM: ON' : 'SOM: OFF'; });
$('btn-comecar').addEventListener('click', comecar);
if (params.has('auto') || params.has('foto')) comecar();
// ângulos de QA: rua (avenida), cruzamento, vista (quarteirão de cima)
const angulo = params.get('cam') || 'rua';
if (angulo === 'cruzamento') { estado.x = 3.2; estado.z = 16; estado.rumo = Math.PI; }
if (angulo === 'toldo') { estado.x = 0.5; estado.z = 22; estado.rumo = Math.PI; }
if (angulo === 'vista') { estado.x = 0; estado.z = 0; estado.rumo = Math.PI * 0.75; }
if (params.has('skate')) estado.modo = 'skate';
window.__game = { estado, cena, som, transito: cena.cidade.transito };

function fmtTempo(t) { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + s.toFixed(1).padStart(4, '0'); }
const camPos = new THREE.Vector3(), alvo = new THREE.Vector3();
let ultimo = performance.now(), quadrosFoto = 0, primeiroQuadro = true;

function quadro(agora) {
  if (params.has('foto') && ++quadrosFoto > 2) return;
  requestAnimationFrame(quadro);
  const dt = Math.min(0.05, (agora - ultimo) / 1000); ultimo = agora;

  if (controles.consumir('skate')) {
    estado.modo = estado.modo === 'pe' ? 'skate' : 'pe';
    $('btn-skate').textContent = estado.modo === 'pe' ? 'SKATE' : 'A PÉ';
  }
  // entrada: WASD relativo à câmera + joystick
  let ix = (controles.dir ? 1 : 0) - (controles.esq ? 1 : 0) + joystick.x;
  let iz = (controles.tuck ? 1 : 0) - (controles.slide ? 1 : 0) + joystick.y;
  const mag = Math.min(1, Math.hypot(ix, iz));
  const velMax = estado.modo === 'skate' ? 11 : (controles.correr || mag > 0.92 ? 7.2 : 4.4);
  estado.vel = lerp(estado.vel, mag * velMax, 1 - Math.exp(-dt * 5));
  if (mag > 0.12 && estado.comecou) {
    const rumoAlvo = Math.atan2(ix, iz) + camArrasto.yaw + Math.PI;
    let dif = rumoAlvo - estado.rumo;
    while (dif > Math.PI) dif -= Math.PI * 2;
    while (dif < -Math.PI) dif += Math.PI * 2;
    estado.rumo += clamp(dif, -dt * 7, dt * 7);
  }
  if (estado.comecou && estado.vel > 0.05) {
    estado.tempo += dt;
    const nx = estado.x + Math.sin(estado.rumo) * estado.vel * dt;
    const nz = estado.z + Math.cos(estado.rumo) * estado.vel * dt;
    const r = cena.cidade.colisores.resolver(estado.x, estado.z, nx, nz, 0.42);
    estado.x = clamp(r.x, -cena.cidade.limites, cena.cidade.limites);
    estado.z = clamp(r.z, -cena.cidade.limites, cena.cidade.limites);
    if (estado.modo === 'skate' && estado.vel > 5 && Math.random() < 0.5)
      cena.poeira.soltar(new THREE.Vector3(estado.x, 0.15, estado.z), 0.5, estado.vel);
  }
  rider.position.set(estado.x, estado.modo === 'skate' ? 0.14 : 0, estado.z);
  rider.rotation.y = estado.rumo;
  rider.userData.animar(dt, {
    velocidade: estado.modo === 'skate' ? estado.vel * 3.6 : 0,
    andar: estado.modo === 'pe' ? estado.vel : 0,
  });

  // câmera seguindo atrás, arrasto gira ao redor
  const dist = angulo === 'vista' && params.has('foto') ? 62 : angulo === 'toldo' ? 6.5 : 8.5;
  const alt = angulo === 'vista' && params.has('foto') ? 46 : angulo === 'toldo' ? 2.6 : 3.6 + camArrasto.pitch * 5;
  const yawCam = estado.rumo + Math.PI + camArrasto.yaw;
  camPos.set(estado.x + Math.sin(yawCam) * dist, alt, estado.z + Math.cos(yawCam) * dist);
  if (primeiroQuadro) { cena.camera.position.copy(camPos); primeiroQuadro = false; }
  else cena.camera.position.lerp(camPos, 1 - Math.exp(-dt * 6));
  alvo.set(estado.x, 1.7, estado.z);
  cena.camera.lookAt(alvo);
  $('tempo').textContent = fmtTempo(estado.tempo);
  $('vel').textContent = Math.round(estado.vel * 3.6);
  som.atualizar(dt, estado);
  cena.quadro(dt, alvo);
}
requestAnimationFrame(quadro);
