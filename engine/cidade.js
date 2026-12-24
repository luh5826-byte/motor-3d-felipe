// Modo CIDADE do motor (v15): grade de ruas cruzando, quarteirões,
// prédios de vários andares com comércio no térreo, cruzamentos com
// faixa e semáforo, calçadas, postes com fios, carros estacionados com
// filtro nosso, árvores de rua e mobiliário — tudo instanciado, no
// mesmo padrão gráfico da estrada (PBR, luz de fim de tarde, cenário
// denso, nada chapado). Pediu cidade/mundo aberto urbano, é ISTO;
// nunca entregar a estrada costeira renomeada como cidade.
//
// Uso (via criarCena3D, recomendado):
//   const cena = await criarCena3D({ canvas, assetsUrl, modo: 'cidade' });
//   cena.cidade.colisores.resolver(x0, z0, x1, z1, raio) // colisão mundo XZ
//   cena.quadro(dt, posicaoJogador)
import * as THREE from 'three';
import { instanciar } from './vegetacao.js';
import { texturaCanvas } from './materiais.js';
import { mulberry32, clamp } from './util.js';
import { criarColisoresMundo } from './colisao.js';
import { geoToldo, geoBabado, matToldo } from './toldo.js';

// ---------- texturas procedurais urbanas (reserva; PBR CC0 entra no
// asfalto/calçada via mats quando os assets carregam) ----------
function texFachada(rng, andares, base, estilo) {
  return texturaCanvas(256, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { // reboco gasto, sujeira
      const v = 120 + rng() * 110;
      g.fillStyle = `rgba(${v},${v - 8},${v - 26},${0.05 + rng() * 0.10})`;
      g.fillRect(rng() * w, rng() * h, 3, 3);
    }
    for (let i = 0; i < 26; i++) { // escorrido de chuva
      g.fillStyle = `rgba(52,46,40,${0.05 + rng() * 0.10})`;
      const x = rng() * w; g.fillRect(x, rng() * h * 0.4, 3 + rng() * 7, 60 + rng() * 220);
    }
    const cols = estilo === 2 ? 5 : 6;
    const margem = 18, largJ = (w - margem * 2) / cols;
    const altAndar = h / andares;
    for (let a = 0; a < andares; a++) {
      const y = a * altAndar;
      g.fillStyle = 'rgba(40,34,28,0.35)'; g.fillRect(0, y + altAndar - 3, w, 3); // laje
      for (let c = 0; c < cols; c++) {
        const x = margem + c * largJ + 5, jw = largJ - 10, jh = altAndar * 0.52;
        const jy = y + altAndar * 0.20;
        g.fillStyle = '#3a332c'; g.fillRect(x - 3, jy - 3, jw + 6, jh + 6); // caixilho
        const acesa = rng() < 0.26;
        const grad = g.createLinearGradient(x, jy, x + jw, jy + jh);
        if (acesa) { grad.addColorStop(0, '#ffd98f'); grad.addColorStop(1, '#c97e35'); }
        else { grad.addColorStop(0, '#7d97a8'); grad.addColorStop(0.5, '#43586a'); grad.addColorStop(1, '#2c3d4c'); }
        g.fillStyle = grad; g.fillRect(x, jy, jw, jh);
        g.fillStyle = 'rgba(20,18,16,0.85)';
        g.fillRect(x + jw / 2 - 1.5, jy, 3, jh); g.fillRect(x, jy + jh / 2 - 1.5, jw, 3);
        if (!acesa && rng() < 0.4) { // cortina/persiana
          g.fillStyle = `rgba(226,218,200,${0.55 + rng() * 0.3})`;
          g.fillRect(x, jy, jw, jh * (0.3 + rng() * 0.5));
        }
        if (rng() < 0.30) { // ar-condicionado / grade
          g.fillStyle = '#9aa0a2'; g.fillRect(x + jw * 0.15, jy + jh + 4, jw * 0.5, 9);
          g.fillStyle = 'rgba(30,30,30,0.5)';
          for (let k = 0; k < 4; k++) g.fillRect(x + jw * 0.15, jy + jh + 5 + k * 2.4, jw * 0.5, 1.2);
        }
        g.fillStyle = 'rgba(30,26,22,0.45)'; g.fillRect(x - 4, jy + jh + 3, jw + 8, 4); // peitoril
      }
    }
    g.fillStyle = 'rgba(24,20,16,0.55)'; g.fillRect(0, h - 26, w, 26); // rodapé sujo
  });
}

function texCalcada(rng) {
  return texturaCanvas(256, 256, (g, w, h) => {
    g.fillStyle = '#8f887c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 16000; i++) {
      const v = 105 + rng() * 95;
      g.fillStyle = `rgb(${v},${v - 5},${v - 18})`; g.fillRect(rng() * w, rng() * h, 2, 2);
    }
    for (let i = 0; i < 22; i++) {
      g.fillStyle = `rgba(52,48,42,${0.08 + rng() * 0.14})`;
      g.beginPath(); g.ellipse(rng() * w, rng() * h, 14 + rng() * 52, 8 + rng() * 26, rng() * 3, 0, 7); g.fill();
    }
    g.strokeStyle = 'rgba(38,34,30,0.85)'; g.lineWidth = 4; // juntas
    g.strokeRect(0, 0, w, h); g.beginPath();
    g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    g.strokeStyle = 'rgba(30,27,24,0.55)'; g.lineWidth = 1.4; // trincas
    for (let i = 0; i < 9; i++) {
      let x = rng() * w, y = rng() * h; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (rng() - 0.5) * 60; y += (rng() - 0.5) * 60; g.lineTo(x, y); }
      g.stroke();
    }
  });
}

function texAsfaltoCidade(rng) {
  return texturaCanvas(512, 512, (g, w, h) => {
    g.fillStyle = '#37342f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 34000; i++) {
      const v = 42 + rng() * 62;
      g.fillStyle = `rgb(${v + 7},${v},${v - 7})`; g.fillRect(rng() * w, rng() * h, 2, 2);
    }
    for (let i = 0; i < 16; i++) { // remendo/mancha de óleo
      g.fillStyle = `rgba(16,15,13,${0.14 + rng() * 0.24})`;
      g.fillRect(rng() * w, rng() * h, 60 + rng() * 200, 40 + rng() * 130);
    }
    g.strokeStyle = 'rgba(12,11,10,0.6)'; g.lineWidth = 2;
    for (let i = 0; i < 18; i++) {
      let x = rng() * w, y = rng() * h; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += (rng() - 0.5) * 110; y += rng() * 70; g.lineTo(x, y); }
      g.stroke();
    }
  });
}

function texPlaca(rng, nome, fundo, letra) {
  return texturaCanvas(512, 112, (g, w, h) => {
    g.fillStyle = fundo; g.fillRect(0, 0, w, h);
    g.strokeStyle = letra; g.lineWidth = 5; g.strokeRect(7, 7, w - 14, h - 14);
    g.fillStyle = letra; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `bold ${nome.length > 14 ? 44 : 56}px Georgia, serif`;
    g.fillText(nome, w / 2, h / 2 + 2);
    for (let i = 0; i < 700; i++) { // desgaste da pintura
      g.fillStyle = `rgba(30,26,22,${rng() * 0.5})`;
      g.fillRect(rng() * w, rng() * h, 3, 3);
    }
  });
}

function texVitrine(rng) {
  return texturaCanvas(512, 192, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#e8a558'); grad.addColorStop(0.6, '#b87434'); grad.addColorStop(1, '#7a4a24');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5; i++) { // prateleiras com produtos (silhueta)
      const y = 34 + i * 32;
      g.fillStyle = 'rgba(52,32,18,0.85)'; g.fillRect(14, y + 20, w - 28, 5);
      for (let x = 20; x < w - 30; x += 13 + rng() * 16) {
        g.fillStyle = `rgba(${40 + rng() * 60},${26 + rng() * 36},18,0.9)`;
        g.fillRect(x, y + 20 - (9 + rng() * 12), 8 + rng() * 7, 9 + rng() * 12);
      }
    }
    g.fillStyle = 'rgba(255,230,180,0.20)'; // reflexo diagonal do céu
    g.beginPath(); g.moveTo(60, h); g.lineTo(230, 0); g.lineTo(330, 0); g.lineTo(160, h); g.fill();
    g.fillStyle = '#2c2620'; // caixilhos
    for (let x = 0; x <= w; x += 86) g.fillRect(x - 4, 0, 8, h);
    g.fillRect(0, 0, w, 9); g.fillRect(0, h - 12, w, 12);
  });
}

const COMERCIOS = [
  ['PADARIA DO SOL', '#7a2e22', '#f6e3c2'], ['MERCADO BEIRA-MAR', '#1f4d4a', '#eaf2e4'],
  ['CAFÉ DA ESQUINA', '#4a3220', '#f3e2c2'], ['FARMÁCIA VIDA', '#20503c', '#e8f4e4'],
  ['PAPELARIA CENTRAL', '#31456e', '#e6ecf6'], ['LANCHONETE DA PRAÇA', '#8a4a1e', '#fbe8cc'],
  ['BARBEARIA DO ZÉ', '#2c2c34', '#e8e2d2'], ['FLORICULTURA LÍRIO', '#5c3a56', '#f4e6f0'],
];
const CORES_PREDIO = ['#cbb79a', '#b8a58e', '#d6c4a8', '#a89a8c', '#c4a68a', '#9db0a4', '#c9b8b0', '#b5bfae'];
const CORES_CARRO = [0xb8433a, 0x3a6a8a, 0xc7a23a, 0x7a8a5a, 0xd8d3c8, 0x5a4a72, 0x9a4a2e, 0x4a6a72, 0xe8e4da, 0x2e4a66];

export function criarCidade(scene, mats, opcoes = {}) {
  const rng = mulberry32(opcoes.semente ?? 20261224);
  const passo = opcoes.passo ?? 46;          // distância entre eixos de rua
  const meiaRua = 6;                          // asfalto 9 m + calçada 1,5 m cada lado... (calçada larga abaixo)
  const largAsfalto = 9, largCalcada = 3;
  const meiaQuadra = (passo - largAsfalto - largCalcada * 2) / 2; // ~15,5
  const ruas = opcoes.ruas ?? 5;              // eixos por direção (5x5 cruzamentos)
  const meio = ((ruas - 1) / 2) * passo;      // eixo central em 0
  const extensao = meio + passo * 0.72;       // borda da cidade
  const colisores = criarColisoresMundo();
  const grupo = new THREE.Group(); scene.add(grupo);

  const d = new THREE.Object3D();
  const matriz = (x, y, z, sx, sy, sz, ry = 0, rx = 0) => {
    d.position.set(x, y, z); d.rotation.set(rx, ry, 0); d.scale.set(sx, sy, sz);
    d.updateMatrix(); return d.matrix.clone();
  };
  const listas = {};
  const por = (nome, m, cor = null) => {
    (listas[nome] ??= { matrizes: [], cores: [] }).matrizes.push(m);
    if (cor) listas[nome].cores.push(cor);
  };

  // ---------- chão urbano contínuo (sem fresta) ----------
  const texChao = texCalcada(rng); texChao.repeat.set(90, 90);
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(extensao * 2 + 260, extensao * 2 + 260),
    new THREE.MeshStandardMaterial({ map: texChao, color: 0x8a7f6e, roughness: 1 }));
  chao.rotation.x = -Math.PI / 2; chao.position.y = -0.06; chao.receiveShadow = true;
  grupo.add(chao);

  // ---------- ruas: asfalto + calçadas + meio-fio ----------
  const texAsf = texAsfaltoCidade(rng);
  const texCal = texCalcada(rng);
  const matRua = (tex, rx, ry, rough) => {
    const t = tex.clone(); t.needsUpdate = true; t.repeat.set(rx, ry);
    return new THREE.MeshStandardMaterial({ map: t, roughness: opcoes.clima === 'chuva' && rough < 0.95 ? 0.42 : rough, metalness: 0.02, envMapIntensity: opcoes.clima === 'chuva' ? 0.34 : 0.22 });
  };
  const comp = extensao * 2;
  for (let i = 0; i < ruas; i++) {
    const eixo = -meio + i * passo;
    for (const horiz of [true, false]) {
      const asf = new THREE.Mesh(new THREE.PlaneGeometry(horiz ? comp : largAsfalto, horiz ? largAsfalto : comp), matRua(texAsf, horiz ? comp / 11 : 0.85, horiz ? 0.85 : comp / 11, 0.93));
      asf.rotation.x = -Math.PI / 2;
      asf.position.set(horiz ? 0 : eixo, 0.0, horiz ? eixo : 0);
      asf.receiveShadow = true; grupo.add(asf);
      for (const lado of [-1, 1]) {
        const cal = new THREE.Mesh(new THREE.BoxGeometry(
          horiz ? comp : largCalcada, 0.16, horiz ? largCalcada : comp),
          matRua(texCal, horiz ? comp / 3.2 : 1, horiz ? 1 : comp / 3.2, 0.98));
        cal.position.set(
          horiz ? 0 : eixo + lado * (largAsfalto / 2 + largCalcada / 2), 0.08,
          horiz ? eixo + lado * (largAsfalto / 2 + largCalcada / 2) : 0);
        cal.receiveShadow = true; grupo.add(cal);
        for (let s = -extensao + 4; s < extensao - 4; s += 8) {
          const resto = ((s + meio) % passo + passo) % passo;
          if (resto < largAsfalto / 2 + 2.4 || resto > passo - largAsfalto / 2 - 2.4) continue;
          const cor = new THREE.Color((((s / 8) | 0) % 2 + 2) % 2 ? 0xd8d2c2 : 0xc9a83c);
          por('meioFio', matriz(
            horiz ? s : eixo + lado * (largAsfalto / 2 + 0.14), 0.09,
            horiz ? eixo + lado * (largAsfalto / 2 + 0.14) : s,
            horiz ? 7.6 : 0.28, 0.18, horiz ? 0.28 : 7.6), cor);
        }
      }
      for (let s = -extensao + 3; s < extensao - 3; s += 6) {
        const resto = ((s + meio) % passo + passo) % passo;
        if (resto < largAsfalto / 2 + 3.4 || resto > passo - largAsfalto / 2 - 3.4) continue;
        por('faixaAmarela', matriz(horiz ? s : eixo, 0.02, horiz ? eixo : s,
          horiz ? 3.2 : 0.22, 1, horiz ? 0.22 : 3.2, 0, -Math.PI / 2));
      }
    }
  }
  // faixas de pedestre nos cruzamentos
  for (let i = 0; i < ruas; i++) for (let j = 0; j < ruas; j++) {
    const cx = -meio + i * passo, cz = -meio + j * passo;
    for (const [dx, dz, horiz] of [[0, -1, true], [0, 1, true], [-1, 0, false], [1, 0, false]]) {
      for (let k = -3; k <= 3; k++) {
        por('faixaPedestre', matriz(
          cx + dx * (largAsfalto / 2 + 1.6) + (horiz ? k * 1.25 : 0), 0.02,
          cz + dz * (largAsfalto / 2 + 1.6) + (horiz ? 0 : k * 1.25),
          horiz ? 0.62 : 2.6, 1, horiz ? 2.6 : 0.62, 0, -Math.PI / 2));
      }
    }
  }

  // ---------- prédios dos quarteirões ----------
  // fachada com janela acesa/apagada, caixilho, persiana, AC, sujeira;
  // 3 alturas de textura pra janela não esticar; cor por instância varia
  const fachadas = [3, 5, 8].map((andares, i) => ({
    andares,
    mat: new THREE.MeshStandardMaterial({
      map: texFachada(rng, andares, CORES_PREDIO[i * 3 % CORES_PREDIO.length], i),
      roughness: 0.94,
    }),
  }));
  const matTelhado = new THREE.MeshStandardMaterial({ color: 0x5a4a3e, roughness: 1 });
  const matCaixa = new THREE.MeshStandardMaterial({ color: 0x3a6a9a, roughness: 0.6 });
  let comercioIdx = 0;
  const placas = COMERCIOS.map(([nome, fundo, letra]) => ({
    nome, mat: new THREE.MeshStandardMaterial({ map: texPlaca(rng, nome, fundo, letra), roughness: 0.85 }),
    matrizes: [],
  }));

  function predio(cx, cz, larg, prof, andares, frente) {
    // frente: direção da rua (0=+z,1=-z,2=+x,3=-x)
    const altura = andares * 3.05 + 0.4;
    const f = andares <= 3 ? fachadas[0] : andares <= 5 ? fachadas[1] : fachadas[2];
    const cor = new THREE.Color(CORES_PREDIO[(rng() * CORES_PREDIO.length) | 0])
      .lerp(new THREE.Color(0xffffff), 0.45 + rng() * 0.3);
    por('predio' + f.andares, matriz(cx, altura / 2, cz, larg, altura, prof), cor);
    por('platibanda', matriz(cx, altura + 0.28, cz, larg + 0.5, 0.56, prof + 0.5));
    por('telhado', matriz(cx, altura + 0.06, cz, larg - 0.4, 0.12, prof - 0.4));
    if (rng() < 0.75) por('caixaDagua', matriz(
      cx + (rng() - 0.5) * larg * 0.5, altura + 1.15, cz + (rng() - 0.5) * prof * 0.5, 2.1, 1.7, 2.1));
    if (rng() < 0.6) por('antena', matriz(
      cx + (rng() - 0.5) * larg * 0.6, altura + 2.4, cz + (rng() - 0.5) * prof * 0.6, 0.09, 4.4, 0.09));
    colisores.registrar({ x: cx, z: cz, meiaX: larg / 2, meiaZ: prof / 2, tipo: 'predio' });

    // comércio no térreo voltado pra rua: vitrine acesa, toldo, placa
    const dir = [[0, 1], [0, -1], [1, 0], [-1, 0]][frente];
    const ry = Math.atan2(dir[0], dir[1]);
    const fx = cx + dir[0] * ((frente < 2 ? prof : larg) / 2);
    const fz = cz + dir[1] * ((frente < 2 ? prof : larg) / 2);
    if (rng() < 0.72) {
      const largFrente = frente < 2 ? larg : prof;
      por('vitrine', matriz(fx + dir[0] * 0.07, 1.45, fz + dir[1] * 0.07,
        largFrente * 0.78, 2.5, 0.14, ry));
      // toldo de tecido (v15.1): origem na parede y=3,02, caimento até
      // ~2,72 + babado; placa em y=4,2 — toldo NUNCA tampa o nome
      const corToldo = new THREE.Color([0xa83c2a, 0x2e6a5e, 0xc79a2e, 0x4a5a8a, 0x7a3a52][(rng() * 5) | 0]);
      const largToldo = largFrente * 0.80;
      por('toldo', matriz(fx + dir[0] * 0.04, 3.02, fz + dir[1] * 0.04,
        largToldo, 1, 0.98, ry), corToldo);
      por('babado', matriz(fx + dir[0] * 0.04, 3.02, fz + dir[1] * 0.04,
        largToldo, 1, 0.98, ry), corToldo);
      // estrutura metálica fina: barra frontal + braços diagonais
      const baseT = matriz(fx, 0, fz, 1, 1, 1, ry);
      const pecaT = (nome, x, y, z, sx, sy, sz, rx = 0) =>
        por(nome, baseT.clone().multiply(matriz(x, y, z, sx, sy, sz, 0, rx)));
      pecaT('toldoBarra', 0, 2.73, 1.0, largToldo, 0.045, 0.045);
      pecaT('toldoBarra', 0, 3.04, 0.05, largToldo, 0.05, 0.05);
      for (const sx of [-0.46, 0, 0.46])
        pecaT('toldoBraco', sx * largToldo, 2.62, 0.52, 0.04, 0.04, 1.12, -0.30);
      const placa = placas[comercioIdx++ % placas.length];
      placa.matrizes.push(matriz(fx + dir[0] * 0.20, 4.22, fz + dir[1] * 0.20,
        Math.min(largFrente * 0.86, 9), 1.05, 0.18, ry));
    } else {
      por('porta', matriz(fx + dir[0] * 0.07, 1.25, fz + dir[1] * 0.07, 1.3, 2.5, 0.14, ry));
    }
    // sacadas nos andares (frente)
    if (andares >= 3 && rng() < 0.7) {
      const largFrente = frente < 2 ? larg : prof;
      for (let a = 2; a < Math.min(andares, 6); a++) { // a>=2: sacada não tampa placa/toldo
        por('sacada', matriz(fx + dir[0] * 0.75, a * 3.05 + 0.35, fz + dir[1] * 0.75,
          largFrente * 0.62, 0.16, 1.5, ry));
        por('gradeSacada', matriz(fx + dir[0] * 1.45, a * 3.05 + 0.95, fz + dir[1] * 1.45,
          largFrente * 0.62, 1.05, 0.07, ry));
      }
    }
  }

  // quarteirões entre as ruas: prédios no perímetro, frente pra rua
  for (let qi = 0; qi < ruas - 1; qi++) for (let qj = 0; qj < ruas - 1; qj++) {
    const bx = -meio + qi * passo + passo / 2, bz = -meio + qj * passo + passo / 2;
    const central = Math.abs(bx) < passo && Math.abs(bz) < passo;
    const lados = [
      { frente: 1, fixo: bz - meiaQuadra + 5.2, horiz: true },
      { frente: 0, fixo: bz + meiaQuadra - 5.2, horiz: true },
      { frente: 3, fixo: bx - meiaQuadra + 5.2, horiz: false },
      { frente: 2, fixo: bx + meiaQuadra - 5.2, horiz: false },
    ];
    for (const lado of lados) {
      let cursor = -meiaQuadra + 5.4;
      while (cursor < meiaQuadra - 5.4) {
        const larg = 9 + rng() * 6.5;
        if (cursor + larg > meiaQuadra - 4.6) break;
        const centro = cursor + larg / 2;
        const andares = central ? 4 + ((rng() * 6) | 0) : 2 + ((rng() * 5) | 0);
        const prof = 9.5 + rng() * 2;
        if (lado.horiz) predio(bx + centro, lado.fixo, larg, prof, andares, lado.frente);
        else predio(lado.fixo, bz + centro, prof, larg, andares, lado.frente);
        cursor += larg + 0.7 + rng() * 1.6;
      }
    }
    // miolo do quarteirão: casas baixas / verde (não fica buraco)
    por('miolo', matriz(bx, 0.05, bz, meiaQuadra * 2 - 17, 0.1, meiaQuadra * 2 - 17));
    for (let k = 0; k < 5; k++) {
      const tx = bx + (rng() - 0.5) * (meiaQuadra * 2 - 20);
      const tz = bz + (rng() - 0.5) * (meiaQuadra * 2 - 20);
      por('tronco', matriz(tx, 1.7, tz, 0.34, 3.4, 0.34));
      por('copa', matriz(tx, 5.1, tz, 5.6, 4.6, 5.6, rng() * 3));
      por('copa', matriz(tx, 5.1, tz, 5.6, 4.6, 5.6, rng() * 3 + 1.57));
    }
  }

  // ---------- rua viva: postes+fios, árvores, carros, mobiliário ----------
  const fios = [];
  const postesPorRua = [];
  for (let i = 0; i < ruas; i++) {
    const eixo = -meio + i * passo;
    for (const horiz of [true, false]) {
      const postes = [];
      for (let s = -extensao + 9; s < extensao - 6; s += 23) {
        const resto = ((s + meio) % passo + passo) % passo;
        if (resto < largAsfalto / 2 + 3 || resto > passo - largAsfalto / 2 - 3) continue;
        const lado = ((s / 23) | 0) % 2 ? 1 : -1;
        const px = horiz ? s : eixo + lado * (largAsfalto / 2 + 2.2);
        const pz = horiz ? eixo + lado * (largAsfalto / 2 + 2.2) : s;
        por('poste', matriz(px, 4.4, pz, 0.24, 8.8, 0.24));
        por('cruzeta', matriz(px, 8.35, pz, horiz ? 0.16 : 2.3, 0.16, horiz ? 2.3 : 0.16));
        por('luminaria', matriz(px - (horiz ? 0 : lado * 1.15), 7.9, pz - (horiz ? lado * 1.15 : 0),
          horiz ? 0.34 : 2.3, 0.14, horiz ? 2.3 : 0.34));
        por('lampada', matriz(px - (horiz ? 0 : lado * 2.1), 7.78, pz - (horiz ? lado * 2.1 : 0), 0.42, 0.16, 0.42));
        colisores.registrar({ x: px, z: pz, meiaX: 0.22, meiaZ: 0.22, tipo: 'poste' });
        postes.push([px, pz, horiz, lado]);
        // árvore de calçada do outro lado
        const tx = horiz ? s + 8 : eixo - lado * (largAsfalto / 2 + 1.9);
        const tz = horiz ? eixo - lado * (largAsfalto / 2 + 1.9) : s + 8;
        const restoT = (((horiz ? tx : tz) + meio) % passo + passo) % passo;
        if (restoT > largAsfalto / 2 + 2.6 && restoT < passo - largAsfalto / 2 - 2.6) {
          const esc = 0.85 + rng() * 0.4;
          por('tronco', matriz(tx, 1.9 * esc, tz, 0.36, 3.8 * esc, 0.36));
          por('copa', matriz(tx, 5.6 * esc, tz, 6.4 * esc, 5.2 * esc, 6.4 * esc, rng() * 3));
          por('copa', matriz(tx, 5.6 * esc, tz, 6.4 * esc, 5.2 * esc, 6.4 * esc, rng() * 3 + 1.57));
          por('canteiro', matriz(tx, 0.2, tz, 1.7, 0.24, 1.7));
          colisores.registrar({ x: tx, z: tz, meiaX: 0.3, meiaZ: 0.3, tipo: 'arvore' });
        }
      }
      postesPorRua.push(postes);
    }
  }
  for (const postes of postesPorRua) {
    for (let k = 0; k + 1 < postes.length; k++) {
      const [x1, z1, horiz, lado1] = postes[k], [x2, z2] = postes[k + 1];
      if (Math.hypot(x2 - x1, z2 - z1) > 34) continue;
      for (const off of [-1.05, 0, 1.05]) {
        let anterior = null;
        for (let t = 0; t <= 8; t++) {
          const f = t / 8, barriga = Math.sin(f * Math.PI) * 0.85;
          const p = [x1 + (x2 - x1) * f + (horiz ? 0 : off),
                     8.35 - barriga,
                     z1 + (z2 - z1) * f + (horiz ? off : 0)];
          if (anterior) fios.push(...anterior, ...p);
          anterior = p;
        }
      }
    }
  }
  const geoFios = new THREE.BufferGeometry();
  geoFios.setAttribute('position', new THREE.Float32BufferAttribute(fios, 3));
  grupo.add(new THREE.LineSegments(geoFios,
    new THREE.LineBasicMaterial({ color: 0x1c1a18, transparent: true, opacity: 0.75 })));

  // semáforos nos cruzamentos (luz cicla no atualizar)
  const semaforos = [];
  for (let i = 0; i < ruas; i++) for (let j = 0; j < ruas; j++) {
    const cx = -meio + i * passo, cz = -meio + j * passo;
    for (const [sx, sz, ry] of [[1, 1, Math.PI], [-1, -1, 0]]) {
      const px = cx + sx * (largAsfalto / 2 + 1.1), pz = cz + sz * (largAsfalto / 2 + 1.1);
      por('posteSemaforo', matriz(px, 2.9, pz, 0.18, 5.8, 0.18));
      por('caixaSemaforo', matriz(px, 5.35, pz, 0.52, 1.35, 0.42, ry));
      colisores.registrar({ x: px, z: pz, meiaX: 0.2, meiaZ: 0.2, tipo: 'semaforo' });
      const luzes = [0xd83a2a, 0xe8a83a, 0x3ac85a].map((cor, k) => {
        const m = new THREE.Mesh(new THREE.CircleGeometry(0.155, 14),
          new THREE.MeshBasicMaterial({ color: cor, toneMapped: false }));
        m.position.set(px + Math.sin(ry) * -0.23 * sx, 5.78 - k * 0.43, pz + Math.cos(ry) * -0.23 * sz);
        m.rotation.y = ry + Math.PI;
        grupo.add(m); return m;
      });
      semaforos.push({ luzes, eixo: sx > 0 ? 'h' : 'v' }); // um por eixo da rua
    }
  }

  // carros estacionados (filtro nosso: contato, poeira baixa, vidro céu)
  function carro(cx, cz, ry) {
    const base = matriz(cx, 0, cz, 1, 1, 1, ry);
    const cor = new THREE.Color(CORES_CARRO[(rng() * CORES_CARRO.length) | 0]);
    const peca = (nome, x, y, z, sx, sy, sz, rx = 0, comCor = false) =>
      por(nome, base.clone().multiply(matriz(x, y, z, sx, sy, sz, 0, rx)), comCor ? cor : null);
    peca('carroPintura', 0, 0.56, 0, 1.75, 0.52, 4.1, 0, true);
    peca('carroPintura', 0, 0.86, 1.42, 1.68, 0.16, 1.15, 0.10, true);
    peca('carroPintura', 0, 1.35, -0.28, 1.58, 0.07, 1.7, 0, true);
    peca('carroVidro', 0, 1.06, -0.22, 1.55, 0.52, 1.95);
    peca('carroVidro', 0, 1.08, 0.82, 1.5, 0.62, 0.05, -0.52);
    for (const z of [2.06, -2.06]) peca('carroEscuro', 0, 0.38, z, 1.78, 0.22, 0.14);
    for (const x of [-0.58, 0.58]) {
      peca('carroFarol', x, 0.68, 2.06, 0.42, 0.16, 0.05);
      peca('carroLanterna', x, 0.70, -2.06, 0.42, 0.15, 0.05);
    }
    for (const [x, z] of [[-0.82, 1.35], [0.82, 1.35], [-0.82, -1.35], [0.82, -1.35]]) {
      peca('carroRoda', x, 0.34, z, 0.24, 0.68, 0.68);
      peca('carroCalota', x, 0.34, z, 0.26, 0.34, 0.34);
    }
    peca('carroPoeira', 0, 0.30, 0, 1.77, 0.2, 4.12);
    peca('contato', 0, 0.03, 0, 2.3, 1, 4.7, 0);
    const horiz = Math.abs(Math.sin(ry)) > 0.5;
    colisores.registrar({ x: cx, z: cz, meiaX: horiz ? 2.1 : 0.95, meiaZ: horiz ? 0.95 : 2.1, tipo: 'carro' });
  }
  for (let i = 0; i < ruas; i++) {
    const eixo = -meio + i * passo;
    for (const horiz of [true, false]) for (const lado of [-1, 1]) {
      for (let s = -extensao + 12; s < extensao - 10; s += 13 + rng() * 16) {
        const resto = ((s + meio) % passo + passo) % passo;
        if (resto < largAsfalto / 2 + 5 || resto > passo - largAsfalto / 2 - 5) continue;
        if (rng() < 0.32) continue;
        const off = lado * (largAsfalto / 2 - 0.95); // encostado no meio-fio, faixa livre
        carro(horiz ? s : eixo + off, horiz ? eixo + off : s,
          (horiz ? Math.PI / 2 : 0) + (lado > 0 ? Math.PI : 0));
      }
    }
  }

  // mobiliário de esquina: hidrante, lixeira, banco, orelhão, banca
  for (let i = 0; i < ruas; i++) for (let j = 0; j < ruas; j++) {
    const cx = -meio + i * passo, cz = -meio + j * passo;
    const sx = rng() < 0.5 ? 1 : -1, sz = rng() < 0.5 ? 1 : -1;
    const ex = cx + sx * (largAsfalto / 2 + 2.1), ez = cz + sz * (largAsfalto / 2 + 2.1);
    por('hidrante', matriz(ex, 0.55, ez, 0.42, 0.95, 0.42));
    por('hidranteTopo', matriz(ex, 1.12, ez, 0.3, 0.24, 0.3));
    colisores.registrar({ x: ex, z: ez, meiaX: 0.26, meiaZ: 0.26, tipo: 'hidrante' });
    por('lixeira', matriz(cx - sx * (largAsfalto / 2 + 2.0), 0.55, cz + sz * (largAsfalto / 2 + 2.0), 0.62, 1.05, 0.62));
    if ((i + j) % 2 === 0) {
      const ox = cx + sx * (largAsfalto / 2 + 2.3), oz = cz - sz * (largAsfalto / 2 + 6.5);
      por('orelhaoConcha', matriz(ox, 1.95, oz, 0.95, 1.5, 0.55, sx > 0 ? -Math.PI / 2 : Math.PI / 2),
        new THREE.Color([0xd86a2a, 0x2a6ab8, 0x3a9a4a][(i + j) % 3]));
      por('orelhaoPoste', matriz(ox, 0.85, oz, 0.16, 1.7, 0.16));
      colisores.registrar({ x: ox, z: oz, meiaX: 0.4, meiaZ: 0.4, tipo: 'orelhao' });
      const bx2 = cx - sx * (largAsfalto / 2 + 2.2), bz2 = cz - sz * (largAsfalto / 2 + 7.5);
      por('banco', matriz(bx2, 0.52, bz2, 2.1, 0.12, 0.62, sx > 0 ? Math.PI / 2 : -Math.PI / 2));
      por('bancoEncosto', matriz(bx2 - sx * 0.3, 0.95, bz2, 0.1, 0.75, 2.1));
      colisores.registrar({ x: bx2, z: bz2, meiaX: 0.45, meiaZ: 1.1, tipo: 'banco' });
    }
  }

  // ---------- instanciar tudo (draw calls baixos) ----------
  const caixa = new THREE.BoxGeometry(1, 1, 1);
  const plano = new THREE.PlaneGeometry(1, 1);
  const cilindro = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
  const std = (op) => new THREE.MeshStandardMaterial(op);
  const defs = {
    meioFio: [caixa, std({ roughness: 0.95 }), true],
    faixaAmarela: [plano, std({ color: 0xc9a83c, roughness: 0.9 }), false],
    faixaPedestre: [plano, std({ color: 0xe4ded0, roughness: 0.9 }), false],
    platibanda: [caixa, std({ color: 0x8a7a66, roughness: 1 }), true],
    telhado: [caixa, matTelhado, false],
    caixaDagua: [cilindro, matCaixa, true],
    antena: [cilindro, std({ color: 0x3a3a3e, roughness: 0.6, metalness: 0.6 }), false],
    vitrine: [caixa, std({ map: texVitrine(rng), emissive: 0xcf8438, emissiveIntensity: opcoes.horario === 'noite' ? 0.85 : 0.30, roughness: 0.22 }), false],
    toldo: [geoToldo(), matToldo(rng), true],
    babado: [geoBabado(), matToldo(rng), true],
    toldoBarra: [caixa, std({ color: 0x3c4046, roughness: 0.45, metalness: 0.75 }), false],
    toldoBraco: [caixa, std({ color: 0x3c4046, roughness: 0.45, metalness: 0.75 }), false],
    porta: [caixa, std({ color: 0x4a3626, roughness: 0.9 }), false],
    sacada: [caixa, std({ color: 0xb8a890, roughness: 0.98 }), true],
    gradeSacada: [caixa, std({ color: 0x3c4046, roughness: 0.55, metalness: 0.65 }), false],
    miolo: [caixa, std({ map: texCal, color: 0x77825e, roughness: 1 }), false],
    tronco: [cilindro, mats.tronco, true],
    copa: [plano, mats.folhagem, true],
    canteiro: [caixa, std({ color: 0x5e4c38, roughness: 1 }), false],
    poste: [cilindro, std({ color: 0x6e6258, roughness: 1 }), true],
    cruzeta: [caixa, mats.madeira, false],
    luminaria: [caixa, std({ color: 0x4a4e54, roughness: 0.6, metalness: 0.6 }), false],
    lampada: [caixa, std({ color: 0xffd9a0, emissive: 0xffc478, emissiveIntensity: opcoes.horario === 'noite' ? 3.2 : 1.6 }), false],
    posteSemaforo: [cilindro, std({ color: 0x3c4046, roughness: 0.6, metalness: 0.6 }), true],
    caixaSemaforo: [caixa, std({ color: 0x22242a, roughness: 0.7 }), true],
    carroPintura: [caixa, std({ roughness: 0.34, metalness: 0.55 }), true],
    carroVidro: [caixa, std({ color: 0x2c4256, roughness: 0.12, metalness: 0.4 }), true],
    carroEscuro: [caixa, std({ color: 0x1e1e22, roughness: 0.85 }), false],
    carroFarol: [caixa, std({ color: 0xfff2cc, emissive: 0xffdf9a, emissiveIntensity: 0.7 }), false],
    carroLanterna: [caixa, std({ color: 0xa8281e, emissive: 0x7a140c, emissiveIntensity: 0.6 }), false],
    carroRoda: [cilindro, std({ color: 0x17171a, roughness: 0.95 }), true],
    carroCalota: [cilindro, std({ color: 0xb9bec2, roughness: 0.4, metalness: 0.75 }), false],
    carroPoeira: [caixa, std({ color: 0x8a7355, transparent: true, opacity: 0.30, roughness: 1 }), false],
    contato: [plano, new THREE.MeshBasicMaterial({ color: 0x14100c, transparent: true, opacity: 0.42, depthWrite: false }), false],
    hidrante: [cilindro, std({ color: 0xb83226, roughness: 0.62 }), true],
    hidranteTopo: [cilindro, std({ color: 0x8a241c, roughness: 0.62 }), false],
    lixeira: [cilindro, std({ color: 0x3a6a52, roughness: 0.8 }), true],
    orelhaoConcha: [caixa, std({ roughness: 0.5 }), true],
    orelhaoPoste: [cilindro, std({ color: 0x4a4e54, roughness: 0.6, metalness: 0.6 }), false],
    banco: [caixa, mats.madeira, true],
    bancoEncosto: [caixa, mats.madeira, false],
  };
  for (const f of fachadas) defs['predio' + f.andares] = [caixa, f.mat, true];
  // contato é plano no chão: gira as matrizes
  if (listas.contato) listas.contato.matrizes = listas.contato.matrizes.map((m) =>
    m.clone().multiply(matriz(0, 0, 0, 1, 1, 1, 0, -Math.PI / 2)));
  let instancias = 0;
  for (const [nome, lista] of Object.entries(listas)) {
    const def = defs[nome];
    if (!def || !lista.matrizes.length) continue;
    instancias += lista.matrizes.length;
    const malha = instanciar(grupo, def[0], def[1], lista.matrizes,
      lista.cores.length ? lista.cores : null, def[2]);
    if (nome === 'copa') malha.castShadow = true;
  }
  for (const placa of placas) {
    if (placa.matrizes.length) instanciar(grupo, caixa, placa.mat, placa.matrizes, null, false);
  }

  // ---------- trânsito vivo (v15.1): carros andando pela grade,
  // respeitando semáforo (verde anda, amarelo para se der, vermelho
  // para antes da faixa, fila atrás), virando nos cruzamentos.
  // Partes instanciadas dinâmicas: 9 draw calls pra frota inteira.
  const eixos = Array.from({ length: ruas }, (_, i) => -meio + i * passo);
  const FAIXA = 1.95; // centro da faixa de rolamento (mão direita)
  function estadoSemaforo(horiz, t = tempo) {
    const ciclo = ((t % 14) + 14) % 14;
    if (horiz) return ciclo < 6 ? 'verde' : ciclo < 7 ? 'amarelo' : 'vermelho';
    return ciclo < 7 ? 'vermelho' : ciclo < 13 ? 'verde' : 'amarelo';
  }
  const N_CARROS = opcoes.transito === false ? 0 : (opcoes.carrosTransito ?? 16);
  const carrosT = [];
  const estatTransito = { paradasVermelho: 0, arrancadasVerde: 0, viradas: 0 };
  function faixaDe(horiz, dir, eixo) {
    // ponto da faixa: rua horiz (ao longo de x) em z=eixo; vert em x=eixo
    return horiz ? eixo + dir * FAIXA : eixo - dir * FAIXA;
  }
  function proximoCruzamento(carro) {
    const pos = carro.horiz ? carro.x : carro.z;
    let melhor = null;
    for (const e of eixos) {
      const d = (e - pos) * carro.dir;
      if (d > 1 && (melhor === null || d < melhor.d)) melhor = { eixo: e, d };
    }
    return melhor; // null = fim da grade (vira na borda)
  }
  function definirRota(carro) {
    const cruz = proximoCruzamento(carro);
    carro.cruz = cruz;
    carro.pontoParada = null;
    if (!cruz) { // passou da grade: retorno (U) pra faixa contrária
      const pos = carro.horiz ? carro.x : carro.z;
      const faixaNova = faixaDe(carro.horiz, -carro.dir, carro.eixo);
      carro.virando = {
        horiz: carro.horiz, dir: -carro.dir, eixo: carro.eixo,
        apice: carro.horiz ? { x: pos + carro.dir * 8, z: faixaNova }
                           : { x: faixaNova, z: pos + carro.dir * 8 },
        saida: carro.horiz ? { x: pos + carro.dir * 1, z: faixaNova }
                           : { x: faixaNova, z: pos + carro.dir * 1 },
      };
      carro.cruz = { eixo: carro.dir > 0 ? eixos[eixos.length - 1] : eixos[0], d: 0 };
      carro.pontoParada = null; carro.dentroCruzamento = true;
      return;
    }
    const c = carro.cruz.eixo;
    const parada = c - carro.dir * (largAsfalto / 2 + 2.4); // antes da faixa
    carro.pontoParada = carro.horiz
      ? { x: parada, z: faixaDe(true, carro.dir, carro.eixo) }
      : { x: faixaDe(false, carro.dir, carro.eixo), z: parada };
    carro.dentroCruzamento = false;
  }
  for (let k = 0; k < N_CARROS; k++) {
    const horiz = rng() < 0.5, dir = rng() < 0.5 ? 1 : -1;
    const eixo = eixos[(rng() * ruas) | 0];
    let aoLongo = (rng() * 2 - 1) * (meio - 8);
    // não nascer em cima de cruzamento nem de outro carro
    aoLongo += Math.sign(aoLongo || 1) * 9;
    const carro = {
      horiz, dir, eixo, vel: 0, velMax: 7.5 + rng() * 3.5,
      rumo: horiz ? dir * Math.PI / 2 : (dir > 0 ? 0 : Math.PI),
      cor: new THREE.Color(CORES_CARRO[(rng() * CORES_CARRO.length) | 0]),
      rodaAng: 0, paradoNoSinal: false, virando: null,
      x: horiz ? aoLongo : faixaDe(false, dir, eixo),
      z: horiz ? faixaDe(true, dir, eixo) : aoLongo,
    };
    definirRota(carro);
    carrosT.push(carro);
  }
  // malhas instanciadas dinâmicas das partes
  const partesT = {};
  if (N_CARROS) {
    const defsT = {
      pintura: [caixa, std({ roughness: 0.34, metalness: 0.55 }), true],
      vidro: [caixa, std({ color: 0x2c4256, roughness: 0.12, metalness: 0.4 }), true],
      escuro: [caixa, std({ color: 0x1e1e22, roughness: 0.85 }), false],
      farol: [caixa, std({ color: 0xfff2cc, emissive: 0xffdf9a, emissiveIntensity: opcoes.horario === 'noite' ? 2.4 : 0.7 }), false],
      lanterna: [caixa, std({ color: 0xa8281e, emissive: 0x9a1a10, emissiveIntensity: 0.9 }), false],
      roda: [cilindro, std({ color: 0x17171a, roughness: 0.95 }), true],
      poeira: [caixa, std({ color: 0x8a7355, transparent: true, opacity: 0.30, roughness: 1 }), false],
      contato: [plano, new THREE.MeshBasicMaterial({ color: 0x14100c, transparent: true, opacity: 0.42, depthWrite: false }), false],
    };
    for (const [nome, [geo, mat, sombra]] of Object.entries(defsT)) {
      const n = nome === 'roda' ? N_CARROS * 4 : nome === 'farol' || nome === 'lanterna' ? N_CARROS * 2 : N_CARROS;
      const malha = new THREE.InstancedMesh(geo, mat, n);
      malha.castShadow = sombra; malha.receiveShadow = false;
      malha.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      malha.frustumCulled = false;
      grupo.add(malha); partesT[nome] = malha;
    }
    carrosT.forEach((carro, i) => partesT.pintura.setColorAt(i, carro.cor));
    if (partesT.pintura.instanceColor) partesT.pintura.instanceColor.needsUpdate = true;
  }
  const _m = new THREE.Matrix4(), _base = new THREE.Matrix4(), _q = new THREE.Quaternion(),
    _e = new THREE.Euler(), _v = new THREE.Vector3(), _sv = new THREE.Vector3();
  function matrizLocal(x, y, z, sx, sy, sz, rx = 0, rz = 0) {
    _e.set(rx, 0, rz); _q.setFromEuler(_e);
    return _m.compose(_v.set(x, y, z), _q, _sv.set(sx, sy, sz));
  }
  function desenharTransito() {
    if (!N_CARROS) return;
    carrosT.forEach((carro, i) => {
      _e.set(0, carro.rumo, 0); _q.setFromEuler(_e);
      _base.compose(_v.set(carro.x, 0, carro.z), _q, _sv.set(1, 1, 1));
      const poe = (nome, idx, x, y, z, sx, sy, sz, rx = 0, rz = 0) =>
        partesT[nome].setMatrixAt(idx, _base.clone().multiply(matrizLocal(x, y, z, sx, sy, sz, rx, rz)));
      poe('pintura', i, 0, 0.56, 0, 1.75, 0.52, 4.1);
      poe('vidro', i, 0, 1.06, -0.22, 1.55, 0.52, 1.95);
      poe('escuro', i, 0, 0.38, 0, 1.78, 0.22, 4.24);
      poe('poeira', i, 0, 0.30, 0, 1.77, 0.2, 4.12);
      poe('contato', i, 0, 0.03, 0, 2.3, 4.7, 1, -Math.PI / 2);
      for (const [k, x] of [-0.58, 0.58].entries()) {
        poe('farol', i * 2 + k, x, 0.68, 2.06, 0.42, 0.16, 0.05);
        poe('lanterna', i * 2 + k, x, 0.70, -2.06, 0.42, 0.15, 0.05);
      }
      [[-0.82, 1.35], [0.82, 1.35], [-0.82, -1.35], [0.82, -1.35]].forEach(([x, z], k) =>
        poe('roda', i * 4 + k, x, 0.34, z, 0.24, 0.68, 0.68, carro.rodaAng, Math.PI / 2));
    });
    for (const malha of Object.values(partesT)) malha.instanceMatrix.needsUpdate = true;
  }
  function passoTransito(dt) {
    for (const carro of carrosT) {
      let velAlvo = carro.velMax;
      // semáforo do próximo cruzamento
      if (!carro.virando && carro.pontoParada) {
        const distParada = Math.hypot(carro.pontoParada.x - carro.x, carro.pontoParada.z - carro.z);
        const aoLongo = carro.horiz ? carro.x : carro.z;
        const passouParada = (aoLongo - (carro.horiz ? carro.pontoParada.x : carro.pontoParada.z)) * carro.dir > 0.4;
        const sinal = estadoSemaforo(carro.horiz);
        if (!passouParada && distParada < 34) {
          const distFreio = carro.vel * carro.vel / (2 * 3.2) + 1.6;
          const deveParar = sinal === 'vermelho' || (sinal === 'amarelo' && distParada > distFreio);
          if (deveParar) {
            velAlvo = Math.min(velAlvo, Math.max(0, (distParada - 0.7) * 0.55));
            if (carro.vel < 0.25 && distParada < 3.2 && !carro.paradoNoSinal) {
              carro.paradoNoSinal = true; estatTransito.paradasVermelho++;
            }
          }
        }
        if (carro.paradoNoSinal && sinal === 'verde') {
          carro.paradoNoSinal = false; estatTransito.arrancadasVerde++;
        }
        // chegou no cruzamento: decide reto ou virar
        if (passouParada && !carro.dentroCruzamento) {
          carro.dentroCruzamento = true;
          const naBorda = carro.cruz.eixo === eixos[0] || carro.cruz.eixo === eixos[eixos.length - 1];
          const querVirar = naBorda ? rng() < 0.85 : rng() < 0.42;
          if (querVirar) {
            const novoDir = rng() < 0.5 ? 1 : -1;
            carro.virando = {
              horiz: !carro.horiz, dir: novoDir,
              eixo: carro.cruz.eixo, // nova rua é a transversal
              // ápice no meio do cruzamento (não corta quarteirão/calçada)
              apice: carro.horiz
                ? { x: (carro.cruz.eixo + faixaDe(false, novoDir, carro.cruz.eixo)) / 2,
                    z: (faixaDe(true, carro.dir, carro.eixo) + carro.eixo) / 2 }
                : { x: (faixaDe(false, carro.dir, carro.eixo) + carro.eixo) / 2,
                    z: (carro.cruz.eixo + faixaDe(true, novoDir, carro.cruz.eixo)) / 2 },
              // ponto de saída já na faixa certa da nova rua
              saida: carro.horiz
                ? { x: faixaDe(false, novoDir, carro.cruz.eixo), z: carro.eixo + novoDir * (largAsfalto / 2 + 3.5) }
                : { x: carro.eixo + novoDir * (largAsfalto / 2 + 3.5), z: faixaDe(true, novoDir, carro.cruz.eixo) },
            };
            estatTransito.viradas++;
          }
        }
      }
      // fila: carro à frente na mesma faixa
      for (const outro of carrosT) {
        if (outro === carro) continue;
        const dx = outro.x - carro.x, dz = outro.z - carro.z;
        const frente = dx * Math.sin(carro.rumo) + dz * Math.cos(carro.rumo);
        const lado = Math.abs(dx * Math.cos(carro.rumo) - dz * Math.sin(carro.rumo));
        if (frente > 0.5 && frente < 9 && lado < 1.15)
          velAlvo = Math.min(velAlvo, Math.max(0, (frente - 5.6) * 0.9) + outro.vel * 0.85);
      }
      if (carro.virando) velAlvo = Math.min(velAlvo, 4.6);
      // acelera/freia com limite físico
      const taxa = velAlvo > carro.vel ? 2.6 : 4.6;
      carro.vel += clamp(velAlvo - carro.vel, -taxa * dt, taxa * dt);
      if (carro.vel < 0.02 && velAlvo < 0.02) carro.vel = 0;
      // direção: reto na faixa ou curva suave pra saída
      let rumoAlvo = carro.horiz ? carro.dir * Math.PI / 2 : (carro.dir > 0 ? 0 : Math.PI);
      if (carro.virando) {
        const s = carro.virando.apice || carro.virando.saida;
        rumoAlvo = Math.atan2(s.x - carro.x, s.z - carro.z);
        if (carro.virando.apice && Math.hypot(s.x - carro.x, s.z - carro.z) < 2.2)
          carro.virando.apice = null;
        else if (!carro.virando.apice && Math.hypot(s.x - carro.x, s.z - carro.z) < 2.6) {
          carro.horiz = carro.virando.horiz; carro.dir = carro.virando.dir;
          carro.eixo = carro.virando.eixo; carro.virando = null;
          definirRota(carro);
        }
      } else if (carro.dentroCruzamento) {
        // saiu do cruzamento seguindo reto: próxima rota
        const aoLongo = carro.horiz ? carro.x : carro.z;
        if ((aoLongo - carro.cruz.eixo) * carro.dir > largAsfalto / 2 + 3.5) definirRota(carro);
      }
      let dif = rumoAlvo - carro.rumo;
      while (dif > Math.PI) dif -= Math.PI * 2;
      while (dif < -Math.PI) dif += Math.PI * 2;
      carro.rumo += clamp(dif, -dt * 2.5, dt * 2.5);
      carro.x += Math.sin(carro.rumo) * carro.vel * dt;
      carro.z += Math.cos(carro.rumo) * carro.vel * dt;
      carro.rodaAng += carro.vel * dt / 0.34;
      // nunca sair da grade
      carro.x = clamp(carro.x, -extensao + 3, extensao - 3);
      carro.z = clamp(carro.z, -extensao + 3, extensao - 3);
    }
    desenharTransito();
  }
  desenharTransito();

  let tempo = 0;
  return {
    grupo, colisores, semaforos,
    limites: extensao - 4,
    spawn: { x: 0, z: 17 },
    get tempo() { return tempo; },
    transito: { carros: carrosT, estadoSemaforo, estatisticas: estatTransito },
    estatisticas: { instancias, colisores: colisores.lista.length, ruas, passo, carrosTransito: N_CARROS },
    atualizar(dt) {
      tempo += dt;
      for (const s of semaforos) {
        const sinal = estadoSemaforo(s.eixo === 'h');
        s.luzes[0].material.color.setHex(sinal === 'vermelho' ? 0xff4a34 : 0x571a12);
        s.luzes[1].material.color.setHex(sinal === 'amarelo' ? 0xffc44a : 0x5a4214);
        s.luzes[2].material.color.setHex(sinal === 'verde' ? 0x4aff7a : 0x145a28);
      }
      // subpassos pra freio/fila estáveis em dt grande
      let resto = Math.min(dt, 0.12);
      while (resto > 0) { const h = Math.min(resto, 1 / 30); passoTransito(h); resto -= h; }
    },
  };
}
