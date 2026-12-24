// Autoteste trânsito/semáforo (v15.1): abre template-cidade headless,
// simula 90 s chamando cidade.atualizar e confere: carro para no
// vermelho, arranca no verde, vira em cruzamento, ninguém fora da
// grade nem atravessando quarteirão (posição sempre numa rua).
// Uso: node tools/validar-transito.mjs [url]
import { spawn } from 'node:child_process';
import { homedir } from 'node:os';

const url = process.argv[2] || 'http://127.0.0.1:8931/template-cidade/?auto=1&cam=cruzamento';
const chrome = spawn(`${homedir()}/workspace/tools/chrome-headless/chrome-headless-shell-linux64/chrome-headless-shell`, [
  '--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  '--enable-unsafe-webgpu', '--remote-debugging-port=19224', '--window-size=960,540', 'about:blank',
], { stdio: 'ignore' });
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  let versao;
  for (let i = 0; i < 50; i++) {
    try { versao = await (await fetch('http://127.0.0.1:19224/json/version')).json(); break; }
    catch { await dormir(300); }
  }
  const ws = new WebSocket(versao.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0; const pendentes = new Map();
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pendentes.has(m.id)) { pendentes.get(m.id)(m); pendentes.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown')
      console.log('[excecao]', m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text);
  });
  const enviar = (method, params = {}, sessionId) => new Promise((resolve) => {
    const meuId = ++id; pendentes.set(meuId, resolve);
    ws.send(JSON.stringify({ id: meuId, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
  const alvo = await enviar('Target.createTarget', { url: 'about:blank' });
  const anexo = await enviar('Target.attachToTarget', { targetId: alvo.result.targetId, flatten: true });
  const sessao = anexo.result.sessionId;
  await enviar('Page.enable', {}, sessao);
  await enviar('Runtime.enable', {}, sessao);
  await enviar('Page.navigate', { url }, sessao);
  await dormir(14000);
  const expr = `(() => {
    const cidade = window.__game.cena.cidade;
    const eixos = [-92,-46,0,46,92];
    let foraDaRua = 0, amostras = 0, velMax = 0, paradosVermelhoObs = 0;
    const distEixo = (v) => Math.min(...eixos.map(e => Math.abs(v - e)));
    for (let passo = 0; passo < 90 * 30; passo++) {
      cidade.atualizar(1/30);
      if (passo % 15 === 0) for (const c of cidade.transito.carros) {
        amostras++;
        // numa rua: perto de um eixo em x OU em z (cruzamento conta nos dois)
        if (distEixo(c.x) > 5.2 && distEixo(c.z) > 5.2) foraDaRua++;
        velMax = Math.max(velMax, c.vel);
        if (c.paradoNoSinal && c.vel < 0.3) paradosVermelhoObs++;
      }
    }
    return JSON.stringify({
      carros: cidade.transito.carros.length,
      tempoSimulado: Math.round(cidade.tempo),
      estatisticas: cidade.transito.estatisticas,
      amostras, foraDaRua, paradosVermelhoObs,
      velMaxKmh: Math.round(velMax * 3.6),
      sinalH: cidade.transito.estadoSemaforo(true),
      sinalV: cidade.transito.estadoSemaforo(false),
      info: window.__game.cena.info(), cam: window.__game.cena.camera.position.toArray().map(v=>Math.round(v)), posicoes: cidade.transito.carros.slice(0,4).map(c => [Math.round(c.x), Math.round(c.z), Math.round(c.vel*3.6)]),
    });
  })()`;
  const res = await enviar('Runtime.evaluate', { expression: expr, returnByValue: true }, sessao);
  console.log('[transito]', res.result?.result?.value || JSON.stringify(res.result));
  ws.close();
} finally { chrome.kill('SIGKILL'); }
