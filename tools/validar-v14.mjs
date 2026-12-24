// Validação v14: velocidade (simulação do modelo), colisão (unidade) e
// casas assentadas/interseções (estado real no headless via __game).
// Uso: node tools/validar-v14.mjs [urlBase]
import { spawn } from 'node:child_process';
import { homedir } from 'node:os';
import * as THREE from 'three';
import { Estrada } from '../engine/estrada.js';
import { criarColisores } from '../engine/colisao.js';

// --- velocidade: mesma fórmula do template, inclinação real da pista ---
const pontos = [];
for (let i = 0; i <= 16; i++)
  pontos.push(new THREE.Vector3(30 * Math.sin(i * 0.55) + 15 * Math.sin(i * 1.13 + 1.0),
    76 - 4.0 * i + 2.2 * Math.sin(i * 0.6), -55 * i));
const estrada = new Estrada(pontos);
function simular(tuck, segundos = 30) {
  let s = 6, v = 7; const marcos = {};
  for (let t = 0; t < segundos; t += 1 / 60) {
    const f = estrada.frame(s);
    const a = -f.slope * 9.8 - (tuck ? 0.0016 : 0.0030) * v * v - 0.08;
    v = Math.max(0, Math.min(26, v + a / 60)); s += v / 60;
    for (const m of [3, 5, 10, 20, 30]) if (Math.abs(t - m) < 1 / 120) marcos[m] = Math.round(v * 3.6);
    if (s > estrada.comprimento - 12) break;
  }
  return { marcos, sFinal: Math.round(s) };
}
console.log('[velocidade em pé km/h]', JSON.stringify(simular(false)));
console.log('[velocidade tuck  km/h]', JSON.stringify(simular(true)));

// --- colisão unidade ---
const col = criarColisores();
col.registrar({ s: 238, t: 3.35, meiaS: 2.35, meiaT: 1.05, tipo: 'carro' });
const r1 = col.resolver(230, 3.35, 240, 3.35, 0.38);
console.log('[colisao carro]', r1.atingido?.tipo, 'parou em s=' + r1.s);
const r2 = col.resolver(230, 0, 240, 0, 0.38);
console.log('[passagem livre]', r2.atingido, 's=' + r2.s);

// --- estado real no headless ---
const base = process.argv[2] ?? 'http://127.0.0.1:8937';
const chrome = spawn(`${homedir()}/workspace/tools/chrome-headless/chrome-headless-shell-linux64/chrome-headless-shell`,
  ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
   '--remote-debugging-port=19343', '--window-size=854,480', 'about:blank'], { stdio: 'ignore' });
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  let versao;
  for (let i = 0; i < 60; i++) { try { versao = await (await fetch('http://127.0.0.1:19343/json/version')).json(); break; } catch { await dormir(300); } }
  const ws = new WebSocket(versao.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0; const pend = new Map();
  ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data);
    if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') console.log('[excecao]', m.params.exceptionDetails?.exception?.description); });
  const enviar = (method, params = {}, sessionId) => new Promise((res) => { const i = ++id; pend.set(i, res);
    ws.send(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) })); });
  const alvo = await enviar('Target.createTarget', { url: 'about:blank' });
  const anexo = await enviar('Target.attachToTarget', { targetId: alvo.result.targetId, flatten: true });
  const ses = anexo.result.sessionId;
  await enviar('Page.enable', {}, ses); await enviar('Runtime.enable', {}, ses);
  await enviar('Page.navigate', { url: `${base}/template/?auto=1&s=210&gpu=webgl&pr=0.4&sombra=512` }, ses);
  let pronto = false;
  for (let i = 0; i < 90; i++) { await dormir(2000);
    const r = await enviar('Runtime.evaluate', { expression: `window.__game?document.getElementById('modo').textContent:null`, returnByValue: true }, ses);
    const v = r.result?.result?.value || ''; console.log('[espera]', i, v);
    if (v.includes('WebGL')) { pronto = true; break; } }
  if (!pronto) throw new Error('nao carregou');
  const ev = async (expr) => (await enviar('Runtime.evaluate', { expression: expr, returnByValue: true }, ses)).result?.result?.value;
  console.log('[validacao]', JSON.stringify(await ev(`__game.validacao()`)));
  console.log('[info]', JSON.stringify(await ev(`__game.info()`)));
  // queda pelo botão (mesma via do clique) e a pé + colisão a pé
  console.log('[queda]', JSON.stringify(await ev(`__game.cair(); __game.estado.quedaFase > 0`)));
  await dormir(3500);
  console.log('[levantou]', JSON.stringify(await ev(`({fase:__game.estado.quedaFase, modo:__game.estado.modo})`)));
  console.log('[a-pe]', JSON.stringify(await ev(`__game.estado.v=0; __game.alternarSkate(); __game.estado.modo`)));
  console.log('[colisao-a-pe]', JSON.stringify(await ev(`(()=>{const c=__game.cena.colisores.lista.find(c=>c.tipo==='casa');
    return __game.cena.colisores.testar(c.s,c.t,0.36)?.tipo;})()`)));
  console.log('[cone-tomba]', JSON.stringify(await ev(`(()=>{const c=__game.cena.colisores.lista.find(c=>c.tipo==='cone');
    const antes=!!__game.cena.colisores.testar(c.s,c.t,0.38);
    const tombou=__game.cena.detalheRua.tombarCone(c);
    return {antes,tombou,depois:!!__game.cena.colisores.testar(c.s,c.t,0.38)};})()`)));
  ws.close();
} finally { chrome.kill('SIGKILL'); }
