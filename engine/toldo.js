// Toldo de comércio realista (v15.1): tecido listrado gasto/desbotado,
// caimento curvo com ondulação na borda, babado frontal com franja
// ondulada, costuras e estrutura metálica fina. Nada de rampa lisa.
// Geometria local: x -0,5..0,5 (largura), z 0 (parede) .. 1 (frente),
// y 0 na parede caindo até ~-0,30 na borda. Escalar na matriz:
// (largura, 1, profundidade). Origem na parede, acima da vitrine e
// ABAIXO da placa — placa nunca fica tampada.
import * as THREE from 'three';
import { texturaCanvas } from './materiais.js';

export function geoToldo() {
  const segX = 28, segT = 10, pos = [], uv = [], idx = [];
  for (let j = 0; j <= segT; j++) {
    const t = j / segT;
    for (let i = 0; i <= segX; i++) {
      const x = i / segX - 0.5;
      // caimento: curva suave (barriga de tecido), borda ondula
      const queda = -0.30 * Math.sin(t * Math.PI * 0.52);
      const onda = Math.sin(x * Math.PI * 14) * 0.016 * t * t
        + Math.sin(x * Math.PI * 5 + 1.3) * 0.010 * t;
      const franzido = Math.sin(x * Math.PI * 28) * 0.004 * t; // pregas finas
      pos.push(x, queda + onda + franzido, t + Math.sin(x * Math.PI * 14) * 0.008 * t * t);
      uv.push(i / segX * 6, t); // 6 pares de listra na largura
    }
  }
  for (let j = 0; j < segT; j++) for (let i = 0; i < segX; i++) {
    const a = j * (segX + 1) + i, b = a + 1, c = a + segX + 1, d2 = c + 1;
    idx.push(a, c, b, b, c, d2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// Babado/franja frontal: faixa pendurada na borda, barra ondulada.
export function geoBabado() {
  const segX = 28, segY = 4, pos = [], uv = [], idx = [];
  for (let j = 0; j <= segY; j++) {
    const t = j / segY; // 0 topo (borda do toldo) .. 1 barra
    for (let i = 0; i <= segX; i++) {
      const x = i / segX - 0.5;
      const ondaBarra = Math.abs(Math.sin(x * Math.PI * 14)) * 0.045 * t * t;
      const balanco = Math.sin(x * Math.PI * 14 + 0.6) * 0.012 * t;
      pos.push(x, -0.30 - t * 0.30 + ondaBarra, 1 + balanco + t * 0.02);
      uv.push(i / segX * 6, 1 + t * 0.35);
    }
  }
  for (let j = 0; j < segY; j++) for (let i = 0; i < segX; i++) {
    const a = j * (segX + 1) + i, b = a + 1, c = a + segX + 1, d2 = c + 1;
    idx.push(a, b, c, b, d2, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// Tecido: listra cor (tinta por instância) x listra clara, trama,
// costura nas emendas, sujeira/escorrido e desbotamento pelo sol.
export function texToldo(rng) {
  return texturaCanvas(256, 256, (g, w, h) => {
    for (let x = 0; x < w; x += 64) {
      g.fillStyle = '#f4ecd8'; g.fillRect(x, 0, 32, h);        // listra clara
      g.fillStyle = '#7e7668'; g.fillRect(x + 32, 0, 32, h);   // listra cor (tingida)
    }
    // trama do tecido
    for (let y = 0; y < h; y += 2) {
      g.fillStyle = `rgba(40,34,26,${0.05 + (y % 4 === 0 ? 0.05 : 0)})`;
      g.fillRect(0, y, w, 1);
    }
    for (let x = 0; x < w; x += 2) {
      g.fillStyle = 'rgba(255,252,240,0.05)'; g.fillRect(x, 0, 1, h);
    }
    // costuras nas emendas das listras (ponto tracejado)
    g.fillStyle = 'rgba(52,44,36,0.75)';
    for (let x = 0; x <= w; x += 32) for (let y = 2; y < h; y += 9) g.fillRect(x - 1, y, 2, 5);
    // desbotamento: mais claro no meio exposto ao sol
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(255,248,228,0.30)');
    grad.addColorStop(0.55, 'rgba(255,248,228,0.10)');
    grad.addColorStop(1, 'rgba(70,58,44,0.18)');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    // sujeira, manchas e escorrido
    for (let i = 0; i < 5200; i++) {
      const v = 60 + rng() * 90;
      g.fillStyle = `rgba(${v},${v - 8},${v - 22},${0.05 + rng() * 0.16})`;
      g.fillRect(rng() * w, rng() * h, 2.4, 2.4);
    }
    for (let i = 0; i < 18; i++) {
      g.fillStyle = `rgba(58,48,38,${0.06 + rng() * 0.13})`;
      g.fillRect(rng() * w, rng() * h * 0.5, 3 + rng() * 6, 40 + rng() * 150);
    }
    for (let i = 0; i < 10; i++) { // remendo/mancha de mofo na barra
      g.fillStyle = `rgba(66,72,54,${0.08 + rng() * 0.12})`;
      g.beginPath(); g.ellipse(rng() * w, h - rng() * 36, 12 + rng() * 30, 6 + rng() * 12, 0, 0, 7); g.fill();
    }
  });
}

export function matToldo(rng, cor = 0xffffff) {
  const tex = texToldo(rng);
  return new THREE.MeshStandardMaterial({
    map: tex, bumpMap: tex, bumpScale: 0.35, color: cor,
    roughness: 0.96, side: THREE.DoubleSide,
  });
}
