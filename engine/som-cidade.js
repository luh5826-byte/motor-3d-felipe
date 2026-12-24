// Som urbano gerado por código (v15.1), sem asset externo:
// ambiente de cidade (ruído filtrado), motor dos carros próximos
// (volume/tom pela distância e velocidade), buzina ocasional e
// clique/biip do semáforo de pedestre na troca de fase.
// Só liga após gesto do usuário (autoplay do navegador):
//   const som = criarSomCidade(cena.cidade);
//   botaoComecar.onclick = () => som.iniciar();
//   no loop: som.atualizar(dt, posicaoJogador);
export function criarSomCidade(cidade, opcoes = {}) {
  let ctx = null, master = null, motorOsc = null, motorGain = null,
    motorFiltro = null, ligado = false, ultimoClique = -1, proxBuzina = 6;
  const rng = Math.random;

  function iniciar() {
    if (ctx) { ctx.resume(); ligado = true; return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = opcoes.volume ?? 0.55;
    master.connect(ctx.destination);

    // ambiente: ruído marrom filtrado = fundo de cidade/trânsito longe
    const dur = 4, buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    const dados = buf.getChannelData(0);
    let ultimo = 0;
    for (let i = 0; i < dados.length; i++) {
      const branco = rng() * 2 - 1;
      ultimo = (ultimo + 0.02 * branco) / 1.02;
      dados[i] = ultimo * 3.2;
    }
    const fonte = ctx.createBufferSource(); fonte.buffer = buf; fonte.loop = true;
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass'; filtro.frequency.value = 420;
    const ganhoAmb = ctx.createGain(); ganhoAmb.gain.value = 0.16;
    fonte.connect(filtro).connect(ganhoAmb).connect(master);
    fonte.start();
    // LFO lento no ambiente (ondas de trânsito passando longe)
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.05;
    lfo.connect(lfoGain).connect(ganhoAmb.gain); lfo.start();

    // motor do carro mais próximo: dente-de-serra grave + filtro
    motorOsc = ctx.createOscillator(); motorOsc.type = 'sawtooth';
    motorOsc.frequency.value = 55;
    motorFiltro = ctx.createBiquadFilter();
    motorFiltro.type = 'lowpass'; motorFiltro.frequency.value = 320; motorFiltro.Q.value = 2;
    motorGain = ctx.createGain(); motorGain.gain.value = 0;
    motorOsc.connect(motorFiltro).connect(motorGain).connect(master);
    motorOsc.start();
    ligado = true;
    return true;
  }

  function buzina(distancia) {
    if (!ctx || !ligado) return;
    const t = ctx.currentTime, vol = Math.max(0.02, 0.16 * (1 - distancia / 70));
    for (const freq of [370, 466]) { // dois tons de buzina
      const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = freq;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1600;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.02);
      g.gain.setValueAtTime(vol, t + 0.28);
      g.gain.linearRampToValueAtTime(0, t + 0.36);
      o.connect(f).connect(g).connect(master);
      o.start(t); o.stop(t + 0.4);
    }
  }

  function cliquePedestre() {
    if (!ctx || !ligado) return;
    const t = ctx.currentTime;
    for (let k = 0; k < 3; k++) { // biip-biip-biip de travessia liberada
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 1560;
      const g = ctx.createGain();
      const ini = t + k * 0.16;
      g.gain.setValueAtTime(0, ini);
      g.gain.linearRampToValueAtTime(0.045, ini + 0.015);
      g.gain.linearRampToValueAtTime(0, ini + 0.09);
      o.connect(g).connect(master); o.start(ini); o.stop(ini + 0.1);
    }
  }

  return {
    get ligado() { return ligado; },
    iniciar,
    alternar() {
      if (!ctx) return iniciar();
      ligado = !ligado;
      if (ligado) ctx.resume(); else ctx.suspend();
      return ligado;
    },
    atualizar(dt, pos) {
      if (!ctx || !ligado || !cidade?.transito) return;
      // carro mais próximo manda no som de motor
      let perto = null, distMin = 1e9;
      for (const carro of cidade.transito.carros) {
        const d = Math.hypot(carro.x - pos.x, carro.z - pos.z);
        if (d < distMin) { distMin = d; perto = carro; }
      }
      if (perto) {
        const vol = Math.max(0, 0.14 * (1 - distMin / 46)) * (0.35 + Math.min(1, perto.vel / 9));
        const t = ctx.currentTime;
        motorGain.gain.setTargetAtTime(vol, t, 0.12);
        motorOsc.frequency.setTargetAtTime(48 + perto.vel * 7.5, t, 0.15);
        motorFiltro.frequency.setTargetAtTime(240 + perto.vel * 55, t, 0.15);
      }
      // buzina ocasional de carro parado no sinal / longe
      proxBuzina -= dt;
      if (proxBuzina <= 0) {
        proxBuzina = 7 + rng() * 16;
        if (perto && distMin < 65) buzina(distMin);
      }
      // clique do semáforo de pedestre a cada troca de fase
      const fase = Math.floor(cidade.tempo / 7);
      if (fase !== ultimoClique) {
        if (ultimoClique >= 0 && distMin < 55) cliquePedestre();
        ultimoClique = fase;
      }
    },
  };
}
