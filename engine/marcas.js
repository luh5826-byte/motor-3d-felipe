// Marcas de roda no asfalto (v14): rastro escuro das duas rodas durante
// slide/carve forte, seguindo a trajetória real, desvanecendo com o
// tempo. Pool de segmentos (quad por roda por trecho), alfa por vértice.
import * as THREE from 'three';

export function criarMarcasRoda(scene, maximo = 700) {
  const posicoes = new Float32Array(maximo * 2 * 6 * 3); // 2 rodas, 2 triângulos
  const cores = new Float32Array(maximo * 2 * 6 * 4);
  const idades = new Float32Array(maximo).fill(1e9);
  const intensidades = new Float32Array(maximo);
  let proximo = 0, anterior = null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(posicoes, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(cores, 4));
  const malha = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -3 }));
  malha.frustumCulled = false; malha.renderOrder = 2; malha.receiveShadow = true;
  scene.add(malha);

  function quad(indice, roda, a, b, largura) {
    const dir = new THREE.Vector3().subVectors(b, a); dir.y = 0;
    if (dir.lengthSq() < 1e-6) return;
    dir.normalize();
    const lado = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(largura / 2);
    const v = [a.clone().sub(lado), a.clone().add(lado), b.clone().add(lado),
               a.clone().sub(lado), b.clone().add(lado), b.clone().sub(lado)];
    const base = (indice * 2 + roda) * 18;
    v.forEach((p, i) => { posicoes[base + i * 3] = p.x; posicoes[base + i * 3 + 1] = p.y + 0.015;
      posicoes[base + i * 3 + 2] = p.z; });
  }
  return {
    malha,
    // posEsq/posDir = posição das rodas no mundo; intensidade 0..1
    registrar(posEsq, posDir, intensidade = 1) {
      if (anterior && anterior[0].distanceTo(posEsq) < 0.22) return;
      if (anterior) {
        quad(proximo, 0, anterior[0], posEsq, 0.075);
        quad(proximo, 1, anterior[1], posDir, 0.075);
        idades[proximo] = 0; intensidades[proximo] = intensidade;
        proximo = (proximo + 1) % maximo;
        geo.attributes.position.needsUpdate = true;
      }
      anterior = [posEsq.clone(), posDir.clone()];
    },
    limparTrilha() { anterior = null; },
    atualizar(dt) {
      let mudou = false;
      for (let i = 0; i < maximo; i++) {
        if (idades[i] > 14) continue;
        idades[i] += dt; mudou = true;
        const alfa = Math.max(0, 1 - idades[i] / 14) * 0.55 * intensidades[i];
        for (let v = 0; v < 12; v++) {
          const b = (i * 12 + v) * 4;
          cores[b] = 0.08; cores[b + 1] = 0.07; cores[b + 2] = 0.06; cores[b + 3] = alfa;
        }
      }
      if (mudou) geo.attributes.color.needsUpdate = true;
    },
  };
}
