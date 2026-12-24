// Terreno e montanhas de verdade: heightmap ridged/fbm (nada de cone),
// mistura rocha/mato seco/areia por inclinação e altura na cor do vértice,
// detalhe PBR por cima, perspectiva aérea no tom frio das cadeias distantes.
import * as THREE from 'three';
import { clamp, smooth, fbm2, ridged2 } from './util.js';

export function criarMontanha(scene, material, cfg) {
  const { cx, cz, larg, prof, segX, segZ, altura, semente, tomFrio = 0, subidaOeste = null } = cfg;
  const geo = new THREE.PlaneGeometry(larg, prof, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  const alturas = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i), lz = pos.getZ(i);
    const wx = lx + cx, wz = lz + cz;
    const qx = wx + 85 * (fbm2(wx * 0.0016 + semente, wz * 0.0016, 3) - 0.5) * 2;
    const qz = wz + 85 * (fbm2(wx * 0.0016, wz * 0.0016 + semente + 40, 3) - 0.5) * 2;
    const borda = 0.30 * (fbm2(wx * 0.004 + semente + 80, wz * 0.004, 3) - 0.5) * 2;
    let env = (1 - smooth(0.42 + borda, 0.98, Math.abs(lx) / (larg / 2))) *
              (1 - smooth(0.42 - borda, 0.98, Math.abs(lz) / (prof / 2)));
    if (subidaOeste)
      env = Math.max(env, 0) * smooth(subidaOeste[0], subidaOeste[1],
        wx + 70 * (fbm2(wz * 0.003 + semente, 3.3, 3) - 0.5) * 2) *
        (1 - smooth(0.55, 0.98, Math.abs(lz) / (prof / 2)));
    const crista = Math.pow(ridged2(qx * 0.00175 + semente, qz * 0.00175, 5), 1.55);
    const massa = fbm2(qx * 0.00085 + semente + 21, qz * 0.00085, 4);
    const detalhe = (fbm2(wx * 0.012 + semente, wz * 0.012, 4) - 0.5) * 2;
    const y = -5 + altura * Math.pow(env, 0.85) * (0.16 + 0.62 * crista + 0.38 * massa)
            + detalhe * (3.0 + 15 * env) * smooth(0.02, 0.35, env);
    alturas[i] = y;
    pos.setY(i, y);
    uv.setXY(i, wx / 34, wz / 34);
  }
  geo.computeVertexNormals();
  const nor = geo.attributes.normal, cores = new Float32Array(pos.count * 3);
  const cMato = new THREE.Color(0x4c6c33), cMatoSeco = new THREE.Color(0x8a8148),
        cRocha = new THREE.Color(0x77675a), cRochaAlta = new THREE.Color(0x9a8b7c),
        cAreia = new THREE.Color(0xc9ab7d), cVale = new THREE.Color(0x35482e),
        cFrio = new THREE.Color(0x6d7f8c), tmp = new THREE.Color(), tmp2 = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i) + cx, wz = pos.getZ(i) + cz, y = alturas[i], ny = nor.getY(i);
    const mancha = fbm2(wx * 0.008 + semente + 55, wz * 0.008, 4) * 0.65
                 + fbm2(wx * 0.032, wz * 0.032 + semente, 3) * 0.35;
    const grao = fbm2(wx * 0.055, wz * 0.055 + semente, 3);
    tmp.copy(cMato).lerp(cMatoSeco, clamp(mancha * 1.25 - 0.12, 0, 1));
    tmp.lerp(cVale, smooth(46, 6, y) * 0.55 * (0.4 + 0.6 * mancha));
    const rocha = clamp(smooth(0.76, 0.46, ny) + smooth(115, 195, y) * 0.4, 0, 1);
    tmp2.copy(cRocha).lerp(cRochaAlta, smooth(70, 170, y));
    tmp.lerp(tmp2, rocha);
    tmp.lerp(cAreia, smooth(7, 1.5, y) * smooth(0.72, 0.95, ny) * 0.8);
    tmp.lerp(cFrio, tomFrio * 0.42);
    const brilho = 0.82 + grao * 0.42;
    cores[i * 3] = tmp.r * brilho * 1.28;
    cores[i * 3 + 1] = tmp.g * brilho * 1.28;
    cores[i * 3 + 2] = tmp.b * brilho * 1.28;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cores, 3));
  const malha = new THREE.Mesh(geo, material);
  malha.position.set(cx, 0, cz);
  scene.add(malha);
  return malha;
}

// Cadeias padrão ao redor da estrada costeira
export function criarMontanhasPadrao(scene, material) {
  criarMontanha(scene, material, { cx: -575, cz: -320, larg: 660, prof: 540, segX: 110, segZ: 88, altura: 80, semente: 3.1, tomFrio: 0.35 });
  criarMontanha(scene, material, { cx: -660, cz: -690, larg: 880, prof: 820, segX: 128, segZ: 112, altura: 150, semente: 7.7, tomFrio: 0.62 });
  criarMontanha(scene, material, { cx: 580, cz: -520, larg: 860, prof: 1280, segX: 112, segZ: 140, altura: 215, semente: 12.3, tomFrio: 0.18, subidaOeste: [210, 470] });
  criarMontanha(scene, material, { cx: -40, cz: -1210, larg: 1560, prof: 560, segX: 140, segZ: 64, altura: 178, semente: 19.9, tomFrio: 0.8 });
}

// Terreno largo encostando na estrada, sem fresta, cor por inclinação/altura
export function criarTerrenoEstrada(scene, estrada, material) {
  const offsets = [-190, -150, -115, -90, -72, -56, -42, -32, -24, -18, -13, -9, -6.5, -5.5, 0,
                   5.5, 6.5, 9, 13, 18, 24, 32, 42, 56, 72, 90, 115, 150, 190];
  const L = estrada.comprimento, seg = Math.ceil(L / 3);
  const posArr = [], uvArr = [], corArr = [], idx = [];
  const cGrama = new THREE.Color(0x6d8a3e), cSeca = new THREE.Color(0xb3a05c),
        cAreia = new THREE.Color(0xdcc08d), cRocha = new THREE.Color(0x7d7268),
        cMata = new THREE.Color(0x3e5f33), tmp = new THREE.Color();
  for (let i = 0; i <= seg; i++) {
    const s = Math.min(i * 3, L), f = estrada.frame(s);
    for (const t of offsets) {
      const y = estrada.terrenoY(s, t, f.pos.y);
      posArr.push(f.pos.x + f.right.x * t, y, f.pos.z + f.right.z * t);
      uvArr.push(t / 3.1, s / 3.1);
      const wx = f.pos.x + f.right.x * t, wz = f.pos.z + f.right.z * t;
      const n = fbm2(wx * 0.02 + 3, wz * 0.02, 4), grao = fbm2(wx * 0.11, wz * 0.11 + 9, 3);
      const inclinacao = Math.abs(estrada.terrenoY(s, t + 2.5, f.pos.y) -
                                  estrada.terrenoY(s, t - 2.5, f.pos.y)) / 5;
      if (t < -14 && y < 4.5) tmp.copy(cAreia).lerp(cSeca, n * 0.55);
      else if (t > 9) tmp.copy(cMata).lerp(cGrama, n * 0.45).lerp(cRocha, smooth(20, 42, y - f.pos.y) * 0.45); // encosta coberta, sem clareira de terra nua
      else tmp.copy(cGrama).lerp(cSeca, clamp(n * 1.05 - 0.08 + (t < 0 ? 0.16 : 0), 0, 1));
      tmp.lerp(cRocha, smooth(0.5, 1.15, inclinacao) * 0.75);
      if (Math.abs(t) < 7) tmp.copy(cSeca).lerp(cGrama, 0.35);
      if (t >= 7 && t < 16) tmp.lerp(cMata, 0.72); // faixa atrás do muro já nasce coberta
      tmp.multiplyScalar(0.86 + grao * 0.34);
      corArr.push(tmp.r, tmp.g, tmp.b);
    }
    if (i < seg) for (let j = 0; j < offsets.length - 1; j++) {
      const a = i * offsets.length + j, b = a + offsets.length;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(corArr, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const terreno = new THREE.Mesh(geo, material);
  terreno.receiveShadow = true; scene.add(terreno);
  return terreno;
}
