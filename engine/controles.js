// Controles de toque + teclado. Botões HTML com
// data-acao="esq|dir|tuck|slide|queda|skate" (queda/skate são eventos:
// consumir('queda') devolve true uma vez por clique/tecla).
export function criarControles(raiz = document) {
  const estado = { esq: false, dir: false, tuck: false, slide: false, pausa: false, correr: false,
    _eventos: {},
    consumir(acao) { const v = !!this._eventos[acao]; this._eventos[acao] = false; return v; } };
  const teclas = {
    ArrowLeft: 'esq', KeyA: 'esq', ArrowRight: 'dir', KeyD: 'dir',
    ArrowUp: 'tuck', KeyW: 'tuck', ArrowDown: 'slide', KeyS: 'slide', Space: 'slide',
  };
  addEventListener('keydown', (e) => {
    if (teclas[e.code]) { estado[teclas[e.code]] = true; e.preventDefault(); }
    if (e.code === 'KeyP' || e.code === 'Escape') estado.pausa = true;
    if (e.code === 'KeyQ') estado._eventos.queda = true;
    if (e.code === 'KeyE') estado._eventos.skate = true;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') estado.correr = true;
  });
  addEventListener('keyup', (e) => { if (teclas[e.code]) estado[teclas[e.code]] = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') estado.correr = false; });
  raiz.querySelectorAll('[data-acao]').forEach((btn) => {
    const acao = btn.dataset.acao;
    const liga = (e) => { e.preventDefault();
      if (acao === 'queda' || acao === 'skate') estado._eventos[acao] = true;
      else estado[acao] = true;
      btn.classList.add('ativo'); };
    const desliga = (e) => { e.preventDefault(); estado[acao] = false; btn.classList.remove('ativo'); };
    btn.addEventListener('pointerdown', liga);
    btn.addEventListener('pointerup', desliga);
    btn.addEventListener('pointerleave', desliga);
    btn.addEventListener('pointercancel', desliga);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  });
  return estado;
}

// Joystick virtual (andar a pé): arrasta dentro do círculo, devolve
// {x,y,ativo} normalizado -1..1 (y pra cima = frente). Correr = empurrar
// até a borda. Touch e mouse pelo mesmo pointer.
export function criarJoystick(el) {
  const estado = { x: 0, y: 0, ativo: false };
  if (!el) return estado;
  const knob = el.querySelector('.joy-knob');
  let id = null;
  const mover = (e) => {
    const r = el.getBoundingClientRect();
    let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    let dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const m = Math.hypot(dx, dy);
    if (m > 1) { dx /= m; dy /= m; }
    estado.x = dx; estado.y = -dy;
    if (knob) knob.style.transform = `translate(${dx * 34}px,${dy * 34}px)`;
  };
  const soltar = () => { id = null; estado.x = 0; estado.y = 0; estado.ativo = false;
    if (knob) knob.style.transform = ''; };
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); id = e.pointerId;
    estado.ativo = true; el.setPointerCapture(id); mover(e); });
  el.addEventListener('pointermove', (e) => { if (e.pointerId === id) mover(e); });
  el.addEventListener('pointerup', soltar);
  el.addEventListener('pointercancel', soltar);
  return estado;
}

// Câmera por arrasto (olhar o cenário): arrastar na tela gira ao redor do
// personagem (yaw/pitch). atualizar(dt, voltar) — descendo, soltar volta
// suave pra trás; a pé, mantém o ângulo. Não conflita com botões: só
// escuta o canvas, botões são elementos por cima.
export function criarCameraArrasto(canvas) {
  const estado = { yaw: 0, pitch: 0, arrastando: false };
  let id = null, lx = 0, ly = 0;
  canvas.addEventListener('pointerdown', (e) => { id = e.pointerId; lx = e.clientX; ly = e.clientY;
    estado.arrastando = true; });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    estado.yaw -= (e.clientX - lx) * 0.0052;
    estado.pitch = Math.max(-0.45, Math.min(0.65, estado.pitch + (e.clientY - ly) * 0.0035));
    lx = e.clientX; ly = e.clientY;
  });
  const soltar = (e) => { if (e.pointerId === id) { id = null; estado.arrastando = false; } };
  canvas.addEventListener('pointerup', soltar);
  canvas.addEventListener('pointercancel', soltar);
  estado.atualizar = (dt, voltar) => {
    if (voltar && !estado.arrastando) {
      const k = 1 - Math.exp(-dt * 1.1);
      estado.yaw += (0 - estado.yaw) * k;
      estado.pitch += (0 - estado.pitch) * k;
    }
  };
  return estado;
}

// CSS do HUD minimalista tipo filme (mesmo padrão do Descida do Sol)
export const CSS_HUD = `
  *{margin:0;padding:0;box-sizing:border-box;-webkit-tap-highlight-color:transparent}
  html,body{width:100%;height:100%;overflow:hidden;background:#1a140f;
    font-family:"Segoe UI",system-ui,-apple-system,sans-serif;color:#fff}
  #c{position:fixed;inset:0;width:100%;height:100%;display:block;touch-action:none}
  .hud{position:fixed;z-index:5;pointer-events:none;text-shadow:0 1px 8px rgba(0,0,0,.55)}
  .rotulo{font-size:11px;letter-spacing:.28em;opacity:.85}
  .numero{font-size:34px;font-weight:200;line-height:1.05}
  #hud-tempo{top:16px;left:20px}
  #hud-pontos{top:16px;right:76px;text-align:right}
  #hud-vel{left:20px;bottom:96px}
  #hud-vel .numero{font-size:52px}
  #modo{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:6;
    background:rgba(20,14,10,.55);border:1px solid rgba(255,255,255,.25);border-radius:999px;
    padding:4px 14px;font-size:12px;letter-spacing:.08em;pointer-events:none}
  .btn-toque{position:fixed;z-index:7;width:64px;height:64px;border-radius:50%;
    border:1px solid rgba(255,255,255,.45);background:rgba(20,14,10,.38);color:#fff;
    font-size:13px;letter-spacing:.12em;touch-action:none;user-select:none}
  .btn-toque.ativo{background:rgba(255,168,96,.45)}
  #btn-esq{left:18px;bottom:18px} #btn-dir{left:96px;bottom:18px}
  #btn-tuck{right:96px;bottom:18px} #btn-slide{right:18px;bottom:18px}
  #btn-queda{right:18px;bottom:96px;width:72px;height:72px;border-color:rgba(255,140,90,.75);
    background:rgba(90,30,10,.45);font-size:12px}
  #btn-skate{right:104px;bottom:100px;width:72px;height:72px;font-size:11px}
  #joystick{position:fixed;z-index:7;left:22px;bottom:96px;width:124px;height:124px;border-radius:50%;
    border:1px solid rgba(255,255,255,.4);background:rgba(20,14,10,.30);touch-action:none;user-select:none}
  #joystick .joy-knob{position:absolute;left:50%;top:50%;width:52px;height:52px;margin:-26px 0 0 -26px;
    border-radius:50%;background:rgba(255,220,180,.5);border:1px solid rgba(255,255,255,.6)}
  .tela{position:fixed;inset:0;z-index:10;display:flex;flex-direction:column;
    justify-content:center;padding:0 6vw;background:linear-gradient(90deg,rgba(16,10,6,.55),transparent 65%)}
  .tela h1{font-size:min(11vw,76px);font-weight:200;letter-spacing:.14em;line-height:1.04}
  .tela h1 b{font-weight:200;color:#f4c48d}
  .tela p{margin-top:16px;font-size:16px;font-weight:300;opacity:.92;max-width:520px;line-height:1.5}
  .btn-grande{margin-top:30px;align-self:flex-start;pointer-events:auto;cursor:pointer;
    background:rgba(20,14,10,.5);border:1px solid rgba(255,255,255,.65);color:#fff;
    padding:14px 42px;font-size:15px;letter-spacing:.34em}
  .oculto{display:none!important}
`;
