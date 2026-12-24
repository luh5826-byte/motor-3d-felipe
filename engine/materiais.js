// Materiais PBR: procedural de reserva (abre sem baixar nada) + CC0 real
// do Poly Haven por cima (cor + normal + rugosidade), registrados em
// assets/CREDITOS.md. Asfalto poroso com agregado/trinca/faixa gasta,
// madeira com veio e nós, folhagem e capim alpha procedurais.
import * as THREE from 'three';
import { mulberry32 } from './util.js';

const rng = mulberry32(20261224);

export function texturaCanvas(w, h, desenhar, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  desenhar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function texAsfaltoProcedural() {
  return texturaCanvas(512, 512, (g, w, h) => {
    g.fillStyle = '#3d3a38'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) { const v = 45 + rng() * 55;
      g.fillStyle = `rgb(${v + 8},${v},${v - 6})`; g.fillRect(rng() * w, rng() * h, 2, 2); }
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(20,18,16,${0.05 + rng() * 0.13})`;
      g.beginPath(); g.ellipse(rng() * w, rng() * h, 20 + rng() * 90, 8 + rng() * 30, rng() * 3, 0, 7); g.fill(); }
    for (const x of [26, w - 38]) { g.fillStyle = 'rgba(238,234,222,0.92)'; g.fillRect(x, 0, 12, h);
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(61,58,56,${rng() * 0.85})`;
        g.fillRect(x + rng() * 12, rng() * h, 3, 3); } }
    g.fillStyle = 'rgba(232,178,60,0.9)'; g.fillRect(w / 2 - 6, 30, 12, 190);
    for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(61,58,56,${rng() * 0.9})`;
      g.fillRect(w / 2 - 6 + rng() * 12, 30 + rng() * 190, 3, 3); }
    g.strokeStyle = 'rgba(15,14,13,0.5)'; g.lineWidth = 1.4;
    for (let i = 0; i < 14; i++) { g.beginPath(); let x = rng() * w, y = rng() * h; g.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += (rng() - 0.5) * 70; y += rng() * 46; g.lineTo(x, y); } g.stroke(); }
  });
}

function texDetalheProcedural() {
  return texturaCanvas(256, 256, (g, w, h) => {
    g.fillStyle = '#cfc8ba'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 15000; i++) { const v = 150 + rng() * 105;
      g.fillStyle = `rgb(${v},${v - 6},${v - 22})`; g.fillRect(rng() * w, rng() * h, 2, 3); }
    for (let i = 0; i < 240; i++) { g.strokeStyle = `rgba(90,105,55,${0.25 + rng() * 0.4})`;
      const x = rng() * w, y = rng() * h;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rng() - 0.5) * 8, y - 5 - rng() * 9); g.stroke(); }
  });
}

export function texturaFolhagem() {
  // cachos de folhas com buracos entre eles (luz atravessa a borda da copa),
  // galhos escuros por baixo, ponta quente só onde o sol bate — do Descida do Sol
  const t = texturaCanvas(384, 384, (g) => {
    g.clearRect(0, 0, 384, 384);
    for (let i = 0; i < 26; i++) {
      const a = rng() * 6.28;
      g.strokeStyle = `rgba(38,28,18,${0.5 + rng() * 0.4})`; g.lineWidth = 1.4 + rng() * 2.6;
      g.beginPath(); g.moveTo(192, 300);
      g.quadraticCurveTo(192 + Math.cos(a) * 70, 215 + Math.sin(a) * 40,
                         192 + Math.cos(a) * 150, 192 + Math.sin(a) * 140);
      g.stroke();
    }
    for (let cacho = 0; cacho < 240; cacho++) {
      const a = rng() * Math.PI * 2, r = Math.pow(rng(), 0.5) * 168;
      if (r > 132 && rng() < (r - 132) / 42) continue;
      const cx = 192 + Math.cos(a) * r * 1.06, cy = 192 + Math.sin(a) * r * 0.94;
      const folhas = 14 + rng() * 22;
      for (let i = 0; i < folhas; i++) {
        const x = cx + (rng() - 0.5) * 34, y = cy + (rng() - 0.5) * 28;
        const luz = Math.max(0, Math.min(1, 0.40 + (192 - y) / 215 + (192 - x) / 430));
        const tom = rng();
        const base = tom < 0.5 ? [32, 56, 27] : tom < 0.84 ? [60, 86, 36] : [98, 100, 44];
        const quente = [168, 138, 66];
        const c = base.map((v, k) => Math.round(v + (quente[k] - v) * Math.pow(luz, 3.4) * 0.85 + (rng() - 0.5) * 34));
        g.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},0.97)`;
        g.beginPath(); g.ellipse(x, y, 1.6 + rng() * 3.4, 1.0 + rng() * 2.2, rng() * 3.2, 0, 7); g.fill();
      }
    }
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export function texturaCapim() {
  const t = texturaCanvas(128, 128, (g) => {
    g.clearRect(0, 0, 128, 128);
    for (let i = 0; i < 170; i++) {
      const x = 8 + rng() * 112, alt = 52 + rng() * 72, curva = (rng() - 0.5) * 36;
      const tom = rng();
      g.strokeStyle = tom < 0.6 ? `rgba(${96 + rng() * 50},${112 + rng() * 42},${44 + rng() * 26},0.96)`
                                : `rgba(${156 + rng() * 52},${132 + rng() * 38},${62 + rng() * 26},0.96)`;
      g.lineWidth = 1.6 + rng() * 1.8;
      g.beginPath(); g.moveTo(x, 128);
      g.quadraticCurveTo(x + curva * 0.3, 128 - alt * 0.6, x + curva, 128 - alt); g.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

function texMadeiraProcedural() {
  return texturaCanvas(256, 256, (g, w, h) => {
    g.fillStyle = '#8a6a48'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 130; i++) { const y = rng() * h;
      g.strokeStyle = `rgba(${52 + rng() * 60},${36 + rng() * 42},${20 + rng() * 26},${0.35 + rng() * 0.5})`;
      g.lineWidth = 0.8 + rng() * 2.4; g.beginPath(); g.moveTo(0, y);
      g.bezierCurveTo(w * 0.3, y + (rng() - 0.5) * 9, w * 0.7, y + (rng() - 0.5) * 9, w, y + (rng() - 0.5) * 6);
      g.stroke(); }
    for (let i = 0; i < 7; i++) { const x = rng() * w, y = rng() * h; // nós
      for (let r = 9; r > 1; r -= 2) { g.strokeStyle = `rgba(48,32,18,${0.25 + (9 - r) * 0.06})`;
        g.beginPath(); g.ellipse(x, y, r * 1.7, r, 0.2, 0, 7); g.stroke(); } }
  });
}

// casca de tronco: riscos verticais escuros (o do jogo) — madeira de tábua
// com veio horizontal no tronco lia como poste liso/pirulito
function texCasca() {
  return texturaCanvas(128, 256, (g) => {
    g.fillStyle = '#5a4430'; g.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 260; i++) {
      g.strokeStyle = `rgba(${30 + rng() * 50},${22 + rng() * 36},${14 + rng() * 22},${0.5 + rng() * 0.5})`;
      g.lineWidth = 1 + rng() * 3;
      const x = rng() * 128;
      g.beginPath(); g.moveTo(x, 0);
      g.bezierCurveTo(x + (rng() - 0.5) * 14, 85, x + (rng() - 0.5) * 14, 170, x + (rng() - 0.5) * 10, 256);
      g.stroke();
    }
  });
}

export function criarMateriais() {
  const detalhe = texDetalheProcedural();
  const texFolha = texturaFolhagem();
  // alphaTest 0.42 (v13, faixa 0.38-0.50 da varredura de folhagem):
  // buracos de verdade entre cachos, copa em primeiro plano não vira
  // chapa; emissivo quente fraco pra não virar massa escura
  const matFolha = () => new THREE.MeshStandardMaterial({
    map: texFolha, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.95,
    emissive: 0x2c3d1e, emissiveMap: texFolha, emissiveIntensity: 0.14,
  });
  return {
    asfalto: new THREE.MeshStandardMaterial({ map: texAsfaltoProcedural(), roughness: 0.94, metalness: 0.02 }),
    acostamento: new THREE.MeshStandardMaterial({ map: detalhe, color: 0x8a7355, roughness: 1 }),
    terreno: new THREE.MeshStandardMaterial({ map: detalhe, color: 0xa99a80, vertexColors: true, roughness: 1 }),
    montanha: new THREE.MeshStandardMaterial({ map: detalhe, vertexColors: true, roughness: 1 }),
    madeira: new THREE.MeshStandardMaterial({ map: texMadeiraProcedural(), color: 0xcbb59c, roughness: 0.92, side: THREE.DoubleSide }),
    metal: new THREE.MeshStandardMaterial({ color: 0xb9bec2, roughness: 0.42, metalness: 0.72, side: THREE.DoubleSide }),
    rocha: new THREE.MeshStandardMaterial({ map: detalhe, color: 0x8d7d6c, roughness: 1 }),
    tronco: new THREE.MeshStandardMaterial({ map: texCasca(), bumpScale: 0.8, roughness: 1 }),
    folhagem: matFolha(),
    // alphaTest 0.5 (o do jogo): 0.35 deixava o fundo do card do capim visível
    capim: new THREE.MeshStandardMaterial({ map: texturaCapim(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 }),
    arbusto: matFolha(),
  };
}

function carregarTex(url, srgb = true) {
  return new Promise((resolve) => {
    new THREE.TextureLoader().load(url, (t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      resolve(t);
    }, undefined, () => resolve(null));
  });
}

// Aplica os PBR CC0 (assets/) por cima do procedural. baseUrl ex.: '../assets'
export async function aplicarPBRCC0(mats, baseUrl) {
  const nomes = ['asfalto', 'chao', 'rocha', 'madeira'];
  const tex = {};
  await Promise.all(nomes.flatMap((n) => ['diff', 'nor', 'rough'].map(async (tipo) => {
    tex[`${n}_${tipo}`] = await carregarTex(`${baseUrl}/${n}_${tipo}.jpg`, tipo === 'diff');
  })));
  const por = (mat, n, escalaNormal = 1) => {
    if (tex[`${n}_diff`]) mat.map = tex[`${n}_diff`];
    if (tex[`${n}_nor`]) { mat.normalMap = tex[`${n}_nor`]; mat.normalScale.set(escalaNormal, escalaNormal); }
    if (tex[`${n}_rough`]) { mat.roughnessMap = tex[`${n}_rough`]; mat.bumpMap = tex[`${n}_rough`]; mat.bumpScale = 0.5; }
    mat.needsUpdate = true;
  };
  // asfalto real + faixas gastas/trincas/agregado desenhados por cima
  if (tex.asfalto_diff) {
    const c = document.createElement('canvas'); c.width = c.height = 1024;
    const g = c.getContext('2d');
    g.drawImage(tex.asfalto_diff.image, 0, 0, 1024, 1024);
    g.fillStyle = 'rgba(12,11,10,0.62)'; g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 26000; i++) { const v = 52 + rng() * 88;
      g.fillStyle = `rgba(${v},${v - 3},${v - 9},${0.35 + rng() * 0.5})`;
      g.fillRect(rng() * 1024, rng() * 1024, 1.6, 1.6); } // agregado poroso
    for (const x of [52, 1024 - 76]) { g.fillStyle = 'rgba(240,236,224,0.92)'; g.fillRect(x, 0, 24, 1024);
      for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(50,47,44,${rng() * 0.85})`;
        g.fillRect(x + rng() * 24, rng() * 1024, 4, 4); } }
    for (let i = 0; i < 7; i++) { g.fillStyle = `rgba(18,16,14,${0.25 + rng() * 0.3})`;
      g.fillRect(90 + rng() * 760, rng() * 900, 90 + rng() * 260, 50 + rng() * 150); } // remendos
    g.strokeStyle = 'rgba(10,9,8,0.65)'; g.lineWidth = 2.2;
    for (let i = 0; i < 22; i++) { g.beginPath(); let x = 70 + rng() * 880, y = rng() * 1024; g.moveTo(x, y);
      for (let k = 0; k < 7; k++) { x += (rng() - 0.5) * 130; y += rng() * 80; g.lineTo(x, y); } g.stroke(); }
    g.fillStyle = 'rgba(234,180,62,0.92)'; g.fillRect(500, 60, 24, 380);
    for (let i = 0; i < 1200; i++) { g.fillStyle = `rgba(50,47,44,${rng() * 0.9})`;
      g.fillRect(500 + rng() * 24, 60 + rng() * 380, 4, 4); }
    const mapa = new THREE.CanvasTexture(c);
    mapa.wrapS = mapa.wrapT = THREE.RepeatWrapping; mapa.anisotropy = 8;
    mapa.colorSpace = THREE.SRGBColorSpace;
    mats.asfalto.map = mapa;
    if (tex.asfalto_nor) { tex.asfalto_nor.repeat.set(4, 4);
      mats.asfalto.normalMap = tex.asfalto_nor; mats.asfalto.normalScale.set(1.25, 1.25); }
    if (tex.asfalto_rough) { tex.asfalto_rough.repeat.set(4, 4);
      mats.asfalto.roughnessMap = tex.asfalto_rough;
      mats.asfalto.bumpMap = tex.asfalto_rough; mats.asfalto.bumpScale = 0.6; }
    mats.asfalto.needsUpdate = true;
  }
  por(mats.terreno, 'chao', 1.05);
  por(mats.rocha, 'rocha', 0.9);
  por(mats.madeira, 'madeira', 0.9);
  // tronco NÃO recebe a madeira de tábua: fica com a casca procedural do jogo
  // montanha: mistura rocha/chão dessaturada; quem manda na cor é o vértice
  if (tex.rocha_diff) {
    const c = document.createElement('canvas'); c.width = c.height = 1024;
    const g = c.getContext('2d');
    try { g.filter = 'saturate(0.20) brightness(1.24) contrast(0.94)'; } catch (e) {}
    g.drawImage(tex.rocha_diff.image, 0, 0, 1024, 1024);
    if (tex.chao_diff) { g.globalAlpha = 0.42;
      try { g.filter = 'saturate(0.45) brightness(1.22)'; } catch (e) {}
      g.drawImage(tex.chao_diff.image, 0, 0, 1024, 1024); g.globalAlpha = 1; }
    const mapa = new THREE.CanvasTexture(c);
    mapa.wrapS = mapa.wrapT = THREE.RepeatWrapping; mapa.anisotropy = 8;
    mapa.colorSpace = THREE.SRGBColorSpace;
    mats.montanha.map = mapa;
    if (tex.rocha_nor) { mats.montanha.normalMap = tex.rocha_nor; mats.montanha.normalScale.set(0.85, 0.85); }
    if (tex.rocha_rough) mats.montanha.roughnessMap = tex.rocha_rough;
    mats.montanha.needsUpdate = true;
  }
  return !!(tex.asfalto_diff && tex.chao_diff && tex.rocha_diff);
}
