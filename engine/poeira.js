// Poeira fina em pool de partículas (derrapagem, beira de pista),
// macia, pegando a luz quente do fim de tarde.
import * as THREE from 'three';
import { texturaCanvas } from './materiais.js';

export class Poeira {
  constructor(scene, maximo = 900) {
    this.maximo = maximo;
    this.posicoes = new Float32Array(maximo * 3);
    this.velocidades = new Float32Array(maximo * 3);
    this.vidas = new Float32Array(maximo);
    this.proxima = 0;
    const tex = texturaCanvas(128, 128, (g, w, h) => {
      const grad = g.createRadialGradient(64, 64, 2, 64, 64, 62);
      grad.addColorStop(0, 'rgba(255,240,220,0.85)');
      grad.addColorStop(0.5, 'rgba(232,210,180,0.32)');
      grad.addColorStop(1, 'rgba(232,210,180,0)');
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.posicoes, 3));
    this.pontos = new THREE.Points(geo, new THREE.PointsMaterial({
      map: tex, size: 0.7, transparent: true, opacity: 0.34,
      depthWrite: false, color: 0xc9ae86, sizeAttenuation: true,
    }));
    this.pontos.frustumCulled = false;
    scene.add(this.pontos);
    for (let i = 0; i < maximo; i++) this.posicoes[i * 3 + 1] = -100;
  }
  soltar(origem, forca = 1, quantidade = 6) {
    for (let k = 0; k < quantidade; k++) {
      const i = this.proxima; this.proxima = (this.proxima + 1) % this.maximo;
      this.posicoes[i * 3] = origem.x + (Math.random() - 0.5) * 0.5;
      this.posicoes[i * 3 + 1] = origem.y + 0.12 + Math.random() * 0.25;
      this.posicoes[i * 3 + 2] = origem.z + (Math.random() - 0.5) * 0.5;
      this.velocidades[i * 3] = (Math.random() - 0.5) * 1.6 * forca;
      this.velocidades[i * 3 + 1] = (0.5 + Math.random() * 0.9) * forca;
      this.velocidades[i * 3 + 2] = (Math.random() - 0.5) * 1.6 * forca;
      this.vidas[i] = 0.7 + Math.random() * 0.9;
    }
  }
  atualizar(dt) {
    for (let i = 0; i < this.maximo; i++) {
      if (this.vidas[i] <= 0) continue;
      this.vidas[i] -= dt;
      if (this.vidas[i] <= 0) { this.posicoes[i * 3 + 1] = -100; continue; }
      this.posicoes[i * 3] += this.velocidades[i * 3] * dt;
      this.posicoes[i * 3 + 1] += this.velocidades[i * 3 + 1] * dt;
      this.posicoes[i * 3 + 2] += this.velocidades[i * 3 + 2] * dt;
      this.velocidades[i * 3 + 1] -= dt * 0.35; // assenta devagar
      const arrasto = Math.max(0, 1 - dt * 1.6);
      this.velocidades[i * 3] *= arrasto;
      this.velocidades[i * 3 + 2] *= arrasto;
    }
    this.pontos.geometry.attributes.position.needsUpdate = true;
  }
}
