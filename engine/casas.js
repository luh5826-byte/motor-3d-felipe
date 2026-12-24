// Casas de madeira costeiras como módulo do motor (meta: cidadezinha da
// prévia-conceito): tábua com veio/nós, telha de barro com fileiras,
// janela acesa quente com moldura e caixilho, varanda com postes e
// guarda-corpo, fundação de pedra assentada na encosta. Tudo instanciado
// por tipo de peça (poucos draw calls), variação de cor/escala por casa,
// nenhuma casa atravessando cerca/guard-rail/pista (centro a >=14 m do eixo).
// Filtro nosso: mesma luz/cor/sombra da cena, sombra de contato na base.
import * as THREE from 'three';
import { texturaCanvas } from './materiais.js';
import { mulberry32, clamp } from './util.js';
import { instanciar } from './vegetacao.js';
import { geoToldo, geoBabado, matToldo } from './toldo.js';

const dummy = new THREE.Object3D();
function matriz(p, escala, rotY, rotX = 0) {
  dummy.position.copy(p);
  dummy.rotation.order = 'YXZ'; dummy.rotation.set(rotX, rotY, 0);
  dummy.scale.copy(escala); dummy.updateMatrix();
  return dummy.matrix.clone();
}
// ponto local da casa -> mundo (frente da casa = +Z local)
function local(centro, rotY, x, y, z) {
  const c = Math.cos(rotY), s = Math.sin(rotY);
  return new THREE.Vector3(centro.x + x * c + z * s, centro.y + y, centro.z - x * s + z * c);
}

function texTabua(rng) {
  return texturaCanvas(512, 512, (g, w, h) => {
    g.fillStyle = '#a87f57'; g.fillRect(0, 0, w, h);
    const fileiras = 8, fh = h / fileiras;
    for (let f = 0; f < fileiras; f++) {
      const tom = 0.82 + rng() * 0.4;
      g.fillStyle = `rgb(${172 * tom | 0},${132 * tom | 0},${92 * tom | 0})`;
      g.fillRect(0, f * fh, w, fh);
      for (let i = 0; i < 46; i++) { // veio horizontal da tábua
        const y = f * fh + rng() * fh;
        g.strokeStyle = `rgba(${52 + rng() * 56},${36 + rng() * 40},${20 + rng() * 24},${0.3 + rng() * 0.45})`;
        g.lineWidth = 0.8 + rng() * 2;
        g.beginPath(); g.moveTo(0, y);
        g.bezierCurveTo(w * 0.3, y + (rng() - 0.5) * 7, w * 0.7, y + (rng() - 0.5) * 7, w, y + (rng() - 0.5) * 5);
        g.stroke();
      }
      for (let i = 0; i < 2; i++) { // nós
        const x = rng() * w, y = f * fh + fh * (0.3 + rng() * 0.4);
        for (let r = 7; r > 1; r -= 2) {
          g.strokeStyle = `rgba(46,30,16,${0.3 + (7 - r) * 0.07})`;
          g.beginPath(); g.ellipse(x, y, r * 1.8, r, 0.15, 0, 7); g.stroke();
        }
      }
      g.fillStyle = 'rgba(28,18,10,0.85)'; g.fillRect(0, f * fh + fh - 3, w, 3); // fresta
      g.fillStyle = 'rgba(255,226,180,0.20)'; g.fillRect(0, f * fh, w, 2); // luz na borda
      const junta = rng() * w; g.fillStyle = 'rgba(28,18,10,0.6)'; g.fillRect(junta, f * fh, 3, fh);
    }
  });
}

function texTelha(rng) {
  return texturaCanvas(512, 512, (g, w, h) => {
    g.fillStyle = '#8a4a30'; g.fillRect(0, 0, w, h);
    const cols = 14, rows = 9, cw = w / cols, rh = h / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = c * cw, y = r * rh, tom = 0.78 + rng() * 0.55;
      const grad = g.createLinearGradient(x, 0, x + cw, 0); // canal da telha
      grad.addColorStop(0, `rgb(${86 * tom | 0},${44 * tom | 0},${30 * tom | 0})`);
      grad.addColorStop(0.5, `rgb(${168 * tom | 0},${92 * tom | 0},${58 * tom | 0})`);
      grad.addColorStop(1, `rgb(${76 * tom | 0},${40 * tom | 0},${27 * tom | 0})`);
      g.fillStyle = grad; g.fillRect(x, y, cw, rh + 4);
      g.fillStyle = 'rgba(30,16,10,0.55)'; g.fillRect(x, y + rh - 5, cw, 5); // sombra da fileira
      if (rng() < 0.16) { g.fillStyle = `rgba(70,84,44,${0.15 + rng() * 0.3})`; // musgo
        g.beginPath(); g.ellipse(x + cw / 2, y + rh / 2, cw * 0.4, rh * 0.32, 0, 0, 7); g.fill(); }
    }
  });
}

// telhado de duas águas unitário (1x1x1, cumeeira no eixo X), com beiral
function geoTelhado() {
  const x = 0.58, z = 0.60, y0 = 0, y1 = 1;
  const v = [
    // água da frente (+Z)
    -x, y0, z, x, y0, z, x, y1, 0, -x, y0, z, x, y1, 0, -x, y1, 0,
    // água de trás
    x, y0, -z, -x, y0, -z, -x, y1, 0, x, y0, -z, -x, y1, 0, x, y1, 0,
  ];
  const agua = [[0, 0], [5, 0], [5, 2.6], [0, 0], [5, 2.6], [0, 2.6]]; // telha menor (v8 do jogo)
  const uv = [...agua, ...agua];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv.flat(), 2));
  geo.computeVertexNormals();
  return geo;
}

// oitão unitário (triângulos das pontas, material de parede — v8 do jogo)
function geoOitao() {
  const x = 0.5, z = 0.5;
  const v = [x, 0, z, x, 0, -z, x, 1, 0, -x, 0, -z, -x, 0, z, -x, 1, 0];
  const uv = [[0, 0], [1, 0], [0.5, 1], [0, 0], [1, 0], [0.5, 1]];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv.flat(), 2));
  geo.computeVertexNormals();
  return geo;
}

export function criarCasas(scene, estrada, mats, opcoes = {}) {
  const rng = mulberry32(opcoes.semente ?? 777);
  const pecas = { parede: [], telhado: [], fundacao: [], janela: [], moldura: [],
                  porta: [], poste: [], guarda: [], sombra: [], chamine: [], veneziana: [], caixilho: [], oitao: [], cumeeira: [],
                  telhaVaranda: [], balaustre: [], sebe: [], flor: [], floreira: [], degrau: [],
                  sacada: [], vaso: [], planta: [], luminaria: [], toldo: [], babado: [], toldoBarra: [], toldoBraco: [], vitrine: [],
                  placa0: [], placa1: [], placa2: [] };
  const cores = { parede: [], telhado: [], flor: [] };
  const cor = new THREE.Color();

  const posicoes = [
    { s: 205, lado: 1, t: 15.2, escala: 1.15, comercio: 2 }, { s: 232, lado: 1, t: 14.2, escala: 1.45, comercio: 0 },
    { s: 252, lado: 1, t: 17.5, escala: 1.05 }, { s: 260, lado: -1, t: -15.5, escala: 1.2 },
    { s: 282, lado: 1, t: 14.6, escala: 1.35, comercio: 1 }, { s: 300, lado: 1, t: 16, escala: 1.25 },
    { s: 326, lado: -1, t: -16.5, escala: 1.1 }, { s: 348, lado: 1, t: 18, escala: 1.15 },
  ]; // vila em destaque no quadro da descida (meta: rua de cidadezinha)
  // vila densa ao longo da pista, vizinhos nunca iguais (paleta por casa)
  for (let s = 120; s < estrada.comprimento - 50; s += 23 + rng() * 20) {
    const lado = rng() < 0.66 ? 1 : -1;
    posicoes.push({ s: s + (rng() - 0.5) * 8, lado, t: lado * (15 + rng() * 8) });
    if (rng() < 0.62) posicoes.push({ s: s + 12 + rng() * 12, lado: -lado, t: -lado * (15 + rng() * 7) });
    if (rng() < 0.3) posicoes.push({ s: s + 20 + rng() * 14, lado, t: lado * (24 + rng() * 10) }); // segunda fileira na encosta
  }

  const lotes = [], colisores = [];
  let indiceCasa = 0;
  for (let { s, lado, t, escala = 1, comercio } of posicoes) {
    indiceCasa++;
    // v10: prédio com comércio no térreo a cada ~7 casas da vila (v11-v13 do jogo);
    // os dois em destaque no quadro da descida vêm marcados nas posições.
    const ehComercio = comercio !== undefined || indiceCasa % 7 === 0;
    const tipoComercio = comercio ?? (indiceCasa / 7 | 0) % 3;
    const f = estrada.frame(s);
    const frente = f.right.clone().multiplyScalar(lado > 0 ? -1 : 1);
    const rotY = Math.atan2(frente.x, frente.z) + (rng() - 0.5) * 0.14;
    const larg = (6.4 + rng() * 3.2) * escala, prof = (5.2 + rng() * 1.8) * escala;
    const doisAndares = ehComercio || rng() < 0.34;
    const alt = (2.9 + rng() * 0.7) * escala * (doisAndares ? 1.62 : 1); // algumas de dois andares
    // v14: frente da casa (varanda+sebe) sempre fora da faixa de carros/
    // calçada/cerca — empurra o lote pra fora se a profundidade invadir
    const tMin = prof / 2 + 11.4;
    if (Math.abs(t) < tMin) t = lado * tMin;
    const centro = estrada.pontoLateral(s, t, 0);
    if (centro.y < 2.5) continue; // não construir no mar
    // v14 assentamento de verdade: amostra o terreno numa grade do lote
    // inteiro (cantos + frente da varanda) e a fundação desce até abaixo
    // do ponto mais baixo — nenhuma casa flutua, em nenhum s
    let minTerreno = Infinity, maxTerreno = -Infinity;
    for (const ds of [-larg / 2, 0, larg / 2])
      for (const dt of [-prof / 2 - 2.8, -prof / 4, 0, prof / 2]) {
        const y = estrada.terrenoY(s + ds, t + lado * dt, estrada.frame(s + ds).pos.y);
        minTerreno = Math.min(minTerreno, y); maxTerreno = Math.max(maxTerreno, y);
      }
    let pisoY = lado > 0 ? Math.max(f.pos.y + 0.15, centro.y + 0.2) : Math.max(centro.y, f.pos.y - 2.4);
    if (pisoY - minTerreno > 8) pisoY = minTerreno + 8; // terraço alto demais: abaixa o piso
    const base = new THREE.Vector3(centro.x, pisoY, centro.z);
    const baseFundacao = minTerreno - 0.8;
    lotes.push({ s, t, lado, larg, prof, pisoY, minTerreno, maxTerreno, baseFundacao,
      frenteT: Math.abs(t) - prof / 2 - 2.8 });
    colisores.push({ s, t, meiaS: larg / 2 + 0.3, meiaT: prof / 2 + 2.2, tipo: 'casa' });
    // fundação/terraço de pedra do piso até abaixo do terreno mais baixo
    const altFund = (pisoY + 0.4) - baseFundacao;
    pecas.fundacao.push(matriz(local(base, rotY, 0, 0.4 - altFund / 2, 0.7),
      new THREE.Vector3(larg + 1.2, altFund, prof + 3.2), rotY));
    // paredes de tábua (algumas rebocadas claras, como na meta)
    pecas.parede.push(matriz(local(base, rotY, 0, alt / 2 + 0.35, 0),
      new THREE.Vector3(larg, alt, prof), rotY));
    const paleta = [ // madeira, reboco creme/ocre/sálvia/branco — vizinho nunca igual
      [0.07, 0.38, 0.86], [0.06, 0.42, 0.76], [0.095, 0.42, 0.95], [0.11, 0.5, 0.88],
      [0.24, 0.2, 0.82], [0.09, 0.14, 1.02], [0.035, 0.4, 0.8], [0.13, 0.3, 0.9]];
    const [ph, ps, pl] = paleta[Math.floor(rng() * paleta.length)];
    // v10 (v13 do jogo): a textura de tábua já é média-escura; tinta média
    // multiplicava e a fachada lia caixa escura na sombra. Tinta quase
    // branca variada = tábua clara da meta, veio/nós mantidos.
    cor.setHSL(ph + (rng() - 0.5) * 0.015, ps * 0.55, Math.min(1, 0.86 + (pl - 0.76) * 0.55));
    cores.parede.push(cor.clone());
    // telhado de telha com beiral
    const altTelhado = 1.9 + rng() * 0.7;
    pecas.telhado.push(matriz(local(base, rotY, 0, alt + 0.35, 0),
      new THREE.Vector3(larg, altTelhado, prof), rotY));
    pecas.oitao.push(matriz(local(base, rotY, 0, alt + 0.35, 0),
      new THREE.Vector3(larg - 0.04, altTelhado - 0.03, prof - 0.04), rotY));
    // cumeeira + beirais de madeira escura (v8 do jogo)
    pecas.cumeeira.push(matriz(local(base, rotY, 0, alt + 0.35 + altTelhado + 0.02, 0),
      new THREE.Vector3(larg * 1.18, 0.16, 0.38), rotY));
    for (const bz of [-1, 1])
      pecas.cumeeira.push(matriz(local(base, rotY, 0, alt + 0.38, bz * prof * 0.60),
        new THREE.Vector3(larg * 1.18, 0.13, 0.12), rotY));
    cor.setHSL(0.04 + rng() * 0.025, 0.38 + rng() * 0.18, 0.62 + rng() * 0.22);
    cores.telhado.push(cor.clone());
    // varanda: piso, postes e guarda-corpo na frente
    pecas.guarda.push(matriz(local(base, rotY, 0, 0.42, prof / 2 + 0.85),
      new THREE.Vector3(larg * 0.94, 0.14, 1.7), rotY));
    for (const px of [-larg / 2 + 0.35, 0, larg / 2 - 0.35])
      pecas.poste.push(matriz(local(base, rotY, px, 1.55, prof / 2 + 1.55),
        new THREE.Vector3(0.14, 2.3, 0.14), rotY));
    pecas.guarda.push(matriz(local(base, rotY, 0, 1.12, prof / 2 + 1.55),
      new THREE.Vector3(larg * 0.94, 0.09, 0.07), rotY));
    pecas.guarda.push(matriz(local(base, rotY, 0, 0.78, prof / 2 + 1.55),
      new THREE.Vector3(larg * 0.94, 0.07, 0.06), rotY));
    // v9 detalhe de rua da meta: telhadinho inclinado sobre a varanda,
    // balaustrada vertical, jardim com sebe/flores, degraus pra calçada
    if (!ehComercio)
      pecas.telhaVaranda.push(matriz(local(base, rotY, 0, 2.62, prof / 2 + 0.95),
        new THREE.Vector3(larg * 1.02, 0.09, 2.15), rotY, 0.24));
    for (let bx = -larg * 0.45; bx <= larg * 0.45; bx += 0.34)
      pecas.balaustre.push(matriz(local(base, rotY, bx, 0.78, prof / 2 + 1.55),
        new THREE.Vector3(0.05, 0.68, 0.05), rotY));
    for (const sx of [-1, 1]) { // sebe podada dos dois lados da frente
      pecas.sebe.push(matriz(local(base, rotY, sx * larg * 0.33, 0.38, prof / 2 + 2.35),
        new THREE.Vector3(larg * 0.3, 0.52, 0.55), rotY + (rng() - 0.5) * 0.1));
      for (let fi = 0; fi < 9; fi++) { // flores no jardim (cor por instância)
        pecas.flor.push(matriz(local(base, rotY,
          sx * larg * 0.33 + (rng() - 0.5) * larg * 0.5, 0.55 + rng() * 0.22,
          prof / 2 + 2.35 + (rng() - 0.5) * 0.5),
          new THREE.Vector3(0.09, 0.09, 0.09), rng() * 6.3));
        cor.setHSL([0.0, 0.08, 0.13, 0.85, 0.55][Math.floor(rng() * 5)], 0.72, 0.55);
        cores.flor.push(cor.clone());
      }
    }
    for (let dg = 0; dg < 3; dg++) // degraus de pedra da varanda pro jardim
      pecas.degrau.push(matriz(local(base, rotY, larg * 0.22, 0.3 - dg * 0.13, prof / 2 + 1.95 + dg * 0.42),
        new THREE.Vector3(1.15, 0.13, 0.46), rotY));
    // porta + janelas acesas com moldura (frente) e uma lateral
    pecas.porta.push(matriz(local(base, rotY, larg * 0.22, 1.35, prof / 2 + 0.03),
      new THREE.Vector3(0.95, 2.05, 0.08), rotY));
    const janelas = [[-larg * 0.28, 1.75, prof / 2 + 0.03, 0], [larg * 0.36, 1.8, prof / 2 + 0.03, 0]];
    if (rng() < 0.7) janelas.push([larg / 2 + 0.03, 1.8, 0, Math.PI / 2]);
    for (const [jx, jy, jz, jr] of janelas) {
      const jp = local(base, rotY, jx, jy, jz);
      const normal = new THREE.Vector3(Math.sin(rotY + jr), 0, Math.cos(rotY + jr));
      pecas.janela.push(matriz(jp.clone().addScaledVector(normal, 0.025),
        new THREE.Vector3(0.92, 1.15, 1), rotY + jr));
      pecas.moldura.push(matriz(jp, new THREE.Vector3(1.06, 1.29, 1), rotY + jr));
      if (jr === 0) { // floreira de madeira sob a janela da frente, com flores
        pecas.floreira.push(matriz(jp.clone().addScaledVector(normal, 0.14).add(new THREE.Vector3(0, -0.72, 0)),
          new THREE.Vector3(1.0, 0.2, 0.26), rotY));
        for (let fi = 0; fi < 6; fi++) {
          pecas.flor.push(matriz(local(base, rotY, jx + (rng() - 0.5) * 0.85,
            jy - 0.58 + rng() * 0.08, jz + 0.16),
            new THREE.Vector3(0.085, 0.085, 0.085), rng() * 6.3));
          cor.setHSL([0.0, 0.08, 0.13, 0.85][Math.floor(rng() * 4)], 0.72, 0.56);
          cores.flor.push(cor.clone());
        }
      }
    }
    // v10 sacada no andar de cima (dois andares/prédio, v11 do jogo):
    // laje, corrimão, balaustrada, mão-francesa, vasos com planta, luminária
    if (doisAndares) {
      const sy = 0.35 + alt * 0.52, sw = larg * 0.62;
      pecas.sacada.push(matriz(local(base, rotY, 0, sy, prof / 2 + 0.62),
        new THREE.Vector3(sw, 0.13, 1.35), rotY));
      pecas.guarda.push(matriz(local(base, rotY, 0, sy + 0.92, prof / 2 + 1.26),
        new THREE.Vector3(sw, 0.07, 0.07), rotY));
      for (let bx = -sw / 2 + 0.12; bx <= sw / 2 - 0.1; bx += 0.34)
        pecas.balaustre.push(matriz(local(base, rotY, bx, sy + 0.48, prof / 2 + 1.26),
          new THREE.Vector3(0.04, 0.88, 0.04), rotY));
      for (const sx of [-1, 1]) {
        pecas.guarda.push(matriz(local(base, rotY, sx * (sw / 2 - 0.03), sy + 0.92, prof / 2 + 0.62),
          new THREE.Vector3(0.07, 0.07, 1.35), rotY));
        pecas.vaso.push(matriz(local(base, rotY, sx * (sw / 2 - 0.42), sy + 0.24, prof / 2 + 1.05),
          new THREE.Vector3(0.34, 0.34, 0.34), rotY));
        pecas.planta.push(matriz(local(base, rotY, sx * (sw / 2 - 0.42), sy + 0.58, prof / 2 + 1.05),
          new THREE.Vector3(0.5, 0.44, 0.5), rng() * 6.3));
        pecas.sacada.push(matriz(local(base, rotY, sx * (sw / 2 - 0.25), sy - 0.42, prof / 2 + 0.32),
          new THREE.Vector3(0.12, 0.95, 0.12), rotY, 0.6)); // mão-francesa
      }
      pecas.luminaria.push(matriz(local(base, rotY, 0, sy + 1.55, prof / 2 + 0.14),
        new THREE.Vector3(0.14, 0.2, 0.14), rotY));
      // janelas acesas do andar de cima, atrás da sacada
      for (const jx of [-larg * 0.28, larg * 0.28]) {
        const jy = 0.35 + alt * 0.78;
        pecas.moldura.push(matriz(local(base, rotY, jx, jy, prof / 2 + 0.03),
          new THREE.Vector3(1.06, 1.29, 1), rotY));
        pecas.janela.push(matriz(local(base, rotY, jx, jy, prof / 2 + 0.055),
          new THREE.Vector3(0.92, 1.15, 1), rotY));
      }
    }
    // v10 comércio no térreo do prédio (v11-v13 do jogo): vitrine acesa com
    // caixilhos, toldo listrado gasto e placa pintada NA FRENTE da sacada
    // (v12: atrás da laje a placa sumia), luminária da fachada
    if (ehComercio) {
      pecas.vitrine.push(matriz(local(base, rotY, -larg * 0.18, 1.28, prof / 2 + 0.06),
        new THREE.Vector3(larg * 0.52, 1.85, 1), rotY));
      for (const mx of [-0.44, -0.18, 0.08]) // montantes da vitrine
        pecas.caixilho.push(matriz(local(base, rotY, larg * mx, 1.28, prof / 2 + 0.09),
          new THREE.Vector3(0.07, 1.85, 0.05), rotY));
      pecas.caixilho.push(matriz(local(base, rotY, -larg * 0.18, 1.28, prof / 2 + 0.09),
        new THREE.Vector3(larg * 0.52, 0.07, 0.05), rotY));
      pecas.moldura.push(matriz(local(base, rotY, -larg * 0.18, 2.26, prof / 2 + 0.05),
        new THREE.Vector3(larg * 0.56, 0.12, 0.09), rotY));
      pecas.moldura.push(matriz(local(base, rotY, -larg * 0.18, 0.32, prof / 2 + 0.05),
        new THREE.Vector3(larg * 0.56, 0.12, 0.09), rotY));
      // toldo de tecido realista (v15.1): origem na parede, caimento +
      // babado, placa acima dele na fachada — nunca tampando o nome
      const largToldo = larg * 0.62;
      pecas.toldo.push(matriz(local(base, rotY, -larg * 0.18, 2.44, prof / 2 + 0.04),
        new THREE.Vector3(largToldo, 0.82, 0.95), rotY));
      pecas.babado.push(matriz(local(base, rotY, -larg * 0.18, 2.44, prof / 2 + 0.04),
        new THREE.Vector3(largToldo, 0.82, 0.95), rotY));
      pecas.toldoBarra.push(matriz(local(base, rotY, -larg * 0.18, 2.20, prof / 2 + 0.99),
        new THREE.Vector3(largToldo, 0.04, 0.04), rotY));
      for (const sx of [-0.46, 0, 0.46])
        pecas.toldoBraco.push(matriz(
          local(base, rotY, -larg * 0.18 + sx * largToldo, 2.12, prof / 2 + 0.52),
          new THREE.Vector3(0.035, 0.035, 1.05), rotY, -0.28));
      pecas['placa' + tipoComercio].push(matriz(
        local(base, rotY, -larg * 0.10, Math.max(0.35 + alt * 0.52 + 0.58, 2.95), prof / 2 + 0.20),
        new THREE.Vector3(larg * 0.72, 0.62, 1), rotY));
      pecas.luminaria.push(matriz(local(base, rotY, larg * 0.42, 2.5, prof / 2 + 0.16),
        new THREE.Vector3(0.15, 0.2, 0.15), rotY));
    }
    // chaminé de pedra + venezianas coloridas + caixilho cruzado na janela
    pecas.chamine.push(matriz(local(base, rotY, larg * 0.3, alt + 1.55, -prof * 0.12),
      new THREE.Vector3(0.55, 1.7, 0.55), rotY));
    for (const [jx, jy, jz, jr] of janelas) {
      const jp = local(base, rotY, jx, jy, jz);
      const normal = new THREE.Vector3(Math.sin(rotY + jr), 0, Math.cos(rotY + jr));
      const ladoV = new THREE.Vector3(Math.cos(rotY + jr), 0, -Math.sin(rotY + jr));
      for (const sd of [-1, 1])
        pecas.veneziana.push(matriz(jp.clone().addScaledVector(ladoV, sd * 0.72).addScaledVector(normal, 0.04),
          new THREE.Vector3(0.34, 1.22, 0.05), rotY + jr));
      pecas.caixilho.push(matriz(jp.clone().addScaledVector(normal, 0.055),
        new THREE.Vector3(0.06, 1.15, 0.04), rotY + jr));
      pecas.caixilho.push(matriz(jp.clone().addScaledVector(normal, 0.055),
        new THREE.Vector3(0.92, 0.06, 0.04), rotY + jr));
    }
    // sombra de contato larga sob a casa
    pecas.sombra.push(matriz(local(base, rotY, 0, 0.12, 0),
      new THREE.Vector3(larg * 0.85, 1, prof * 0.85), rotY));
  }

  const matParede = new THREE.MeshStandardMaterial({ map: texTabua(rng), roughness: 0.92 });
  const texT = texTelha(rng);
  const matTelha = new THREE.MeshStandardMaterial({ map: texT, bumpMap: texT, bumpScale: 0.6, roughness: 0.95, side: THREE.DoubleSide });
  const matPedra = new THREE.MeshStandardMaterial({ map: mats.rocha.map, color: 0x8a7c6c, roughness: 1 });
  const matJanela = new THREE.MeshStandardMaterial({
    color: 0x3a2c1c, emissive: 0xffb45e, emissiveIntensity: 2.3, roughness: 0.4 });
  const matMoldura = new THREE.MeshStandardMaterial({ color: 0xe8dcc4, roughness: 0.85, side: THREE.DoubleSide });
  const matPorta = new THREE.MeshStandardMaterial({ map: mats.madeira.map, color: 0x6e4f33, roughness: 0.9 });
  const caixa = new THREE.BoxGeometry(1, 1, 1);
  const plano = new THREE.PlaneGeometry(1, 1);

  const malhas = [];
  malhas.push(instanciar(scene, caixa, matParede, pecas.parede, cores.parede));
  malhas.push(instanciar(scene, geoTelhado(), matTelha, pecas.telhado, cores.telhado));
  malhas.push(instanciar(scene, geoOitao(), matParede, pecas.oitao, cores.parede));
  malhas.push(instanciar(scene, caixa,
    new THREE.MeshStandardMaterial({ color: 0x5d4630, roughness: 0.85 }), pecas.cumeeira));
  malhas.push(instanciar(scene, caixa, matPedra, pecas.fundacao));
  malhas.push(instanciar(scene, caixa, matPorta, pecas.porta));
  malhas.push(instanciar(scene, caixa, mats.madeira, pecas.poste));
  malhas.push(instanciar(scene, caixa, mats.madeira, pecas.guarda));
  malhas.push(instanciar(scene, caixa, matPedra, pecas.chamine));
  malhas.push(instanciar(scene, caixa,
    new THREE.MeshStandardMaterial({ color: 0x3f5a4a, roughness: 0.85 }), pecas.veneziana));
  malhas.push(instanciar(scene, caixa, matMoldura, pecas.caixilho));
  // moldura atrás do vidro aceso (plano maior, vidro na frente pelo offset local)
  malhas.push(instanciar(scene, caixa, matTelha, pecas.telhaVaranda));
  malhas.push(instanciar(scene, caixa, mats.madeira, pecas.balaustre));
  malhas.push(instanciar(scene, caixa, matPorta, pecas.floreira));
  malhas.push(instanciar(scene, caixa, matPedra, pecas.degrau));
  malhas.push(instanciar(scene, new THREE.SphereGeometry(1, 10, 7),
    new THREE.MeshStandardMaterial({ color: 0x39512e, roughness: 1 }), pecas.sebe));
  malhas.push(instanciar(scene, new THREE.SphereGeometry(1, 6, 5),
    new THREE.MeshStandardMaterial({ roughness: 0.85 }), pecas.flor, cores.flor, false));
  malhas.push(instanciar(scene, caixa, mats.madeira, pecas.sacada));
  malhas.push(instanciar(scene, new THREE.CylinderGeometry(0.42, 0.30, 1, 7),
    new THREE.MeshStandardMaterial({ color: 0xa85a38, roughness: 0.92 }), pecas.vaso));
  malhas.push(instanciar(scene, new THREE.IcosahedronGeometry(0.5, 0),
    new THREE.MeshStandardMaterial({ color: 0x3d6b2f, roughness: 1, flatShading: true }), pecas.planta));
  malhas.push(instanciar(scene, caixa,
    new THREE.MeshStandardMaterial({ color: 0xffc37a, emissive: 0xffa845, emissiveIntensity: 2.6, roughness: 0.4 }),
    pecas.luminaria));
  // placas de comércio em canvas próprio (sem asset de terceiro), desgaste pintado
  [['PADARIA DO SOL', '#7a2e22', '#f6e3c2'], ['MERCADO BEIRA-MAR', '#1f4d4a', '#eaf2e4'],
   ['CAFÉ DA DESCIDA', '#3d2c1e', '#f2d8a7']].forEach(([nome, fundo, letra], k) => {
    if (!pecas['placa' + k].length) return;
    const tex = texturaCanvas(512, 112, (g, w, h) => {
      g.fillStyle = fundo; g.fillRect(0, 0, w, h);
      g.strokeStyle = letra; g.lineWidth = 5; g.strokeRect(9, 9, w - 18, h - 18);
      g.fillStyle = letra; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '700 44px Georgia,serif'; g.fillText(nome, w / 2, h / 2 + 2);
      for (let n = 0; n < 900; n++) { g.fillStyle = `rgba(30,20,12,${0.05 + rng() * 0.16})`;
        g.fillRect(rng() * w, rng() * h, 2.4, 2.4); } // desgaste/sujeira
    });
    malhas.push(instanciar(scene, plano,
      new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.5, roughness: 0.7 }),
      pecas['placa' + k], null, false));
  });
  if (pecas.toldo.length) {
    malhas.push(instanciar(scene, geoToldo(), matToldo(rng, 0xb04a38), pecas.toldo));
    malhas.push(instanciar(scene, geoBabado(), matToldo(rng, 0xb04a38), pecas.babado));
    const matMetal = new THREE.MeshStandardMaterial({ color: 0x3c4046, roughness: 0.45, metalness: 0.75 });
    malhas.push(instanciar(scene, caixa, matMetal, pecas.toldoBarra, null, false));
    malhas.push(instanciar(scene, caixa, matMetal, pecas.toldoBraco, null, false));
  }
  if (pecas.vitrine.length)
    malhas.push(instanciar(scene, plano,
      new THREE.MeshStandardMaterial({ color: 0x9a6428, emissive: 0xffb45e, emissiveIntensity: 1.5, roughness: 0.35 }),
      pecas.vitrine, null, false));
  const mold = instanciar(scene, plano, matMoldura, pecas.moldura);
  const jan = instanciar(scene, plano, matJanela, pecas.janela, null, false);
  jan.receiveShadow = false; mold.castShadow = false;
  malhas.push(mold, jan);
  // sombra de contato (mesmo disco suave da vegetação)
  const texSombra = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(20,16,10,0.45)'); grad.addColorStop(1, 'rgba(20,16,10,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const geoSombra = new THREE.PlaneGeometry(2, 2); geoSombra.rotateX(-Math.PI / 2);
  const sombra = instanciar(scene, geoSombra, new THREE.MeshBasicMaterial({
    map: texSombra, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
  }), pecas.sombra, null, false);
  sombra.receiveShadow = false; sombra.renderOrder = 1;
  return { malhas, quantidade: pecas.parede.length, lotes, colisores };
}
