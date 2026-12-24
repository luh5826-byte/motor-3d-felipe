// Captura real via CDP (tempo real): node qa/capturar.mjs <url> <saida.png> [esperaSeg] [largura] [altura]
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { homedir } from 'node:os';

const [url, saida, esperaS = '6', larg = '1280', alt = '720'] = process.argv.slice(2);
const chrome = spawn(`${homedir()}/workspace/tools/chrome-headless/chrome-headless-shell-linux64/chrome-headless-shell`, [
  '--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  '--enable-unsafe-webgpu', '--remote-debugging-port=19223', `--window-size=${larg},${alt}`, 'about:blank',
], { stdio: 'ignore' });
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  let versao;
  for (let i = 0; i < 50; i++) {
    try { versao = await (await fetch('http://127.0.0.1:19223/json/version')).json(); break; }
    catch { await dormir(300); }
  }
  const ws = new WebSocket(versao.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0; const pendentes = new Map();
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pendentes.has(m.id)) { pendentes.get(m.id)(m); pendentes.delete(m.id); }
    if (m.method === 'Runtime.consoleAPICalled')
      console.log('[console]', m.params.type, m.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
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
  await enviar('Emulation.setDeviceMetricsOverride',
    { width: +larg, height: +alt, deviceScaleFactor: 1, mobile: false }, sessao);
  await enviar('Page.navigate', { url }, sessao);
  await dormir(+esperaS * 1000);
  const estado = await enviar('Runtime.evaluate', {
    expression: `JSON.stringify({modo:document.getElementById('modo')?.textContent,
      titulo:document.title,
      jogo:window.__game?{gpu:__game.gpuMode(),pos:__game.posModo(),ceuHDRI:__game.ceuHDRI(),
        fps:Math.round(__game.fps()),calls:__game.info().calls,tris:__game.info().triangles,
        s:Math.round(__game.estado.s),v:Math.round(__game.estado.v*3.6),modoJogo:__game.estado.modo}:null})`,
    returnByValue: true,
  }, sessao);
  console.log('[estado]', estado.result?.result?.value);
  // congela o rAF: screenshot CDP trava com o loop rodando sob contencao
  await enviar('Runtime.evaluate', { expression: 'window.requestAnimationFrame=()=>0; "congelar"', returnByValue: true }, sessao);
  await dormir(600);
  const foto = await enviar('Page.captureScreenshot', { format: 'png' }, sessao);
  writeFileSync(saida, Buffer.from(foto.result.data, 'base64'));
  console.log('[ok]', saida);
  ws.close();
} finally {
  chrome.kill('SIGKILL');
}
