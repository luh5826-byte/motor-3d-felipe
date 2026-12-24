// Clima do motor (v15): padrão LIMPO/SECO — sem chuva e sem asfalto
// molhado. Chuva só com pedido explícito: criarCena3D({ clima: 'chuva' })
// combinável com qualquer horário e modo. Partículas em volta do
// jogador (reciclam), névoa mais fechada e asfalto molhado reflexivo
// só nesse modo — sem lavar a imagem.
import * as THREE from 'three';

export function criarChuva(scene, opcoes = {}) {
  const total = opcoes.gotas ?? 2600;
  const raio = 34, altura = 26;
  const pos = new Float32Array(total * 3);
  const vel = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    pos[i * 3] = (Math.random() - 0.5) * raio * 2;
    pos[i * 3 + 1] = Math.random() * altura;
    pos[i * 3 + 2] = (Math.random() - 0.5) * raio * 2;
    vel[i] = 17 + Math.random() * 9;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xbdd2e2, size: 0.14, transparent: true, opacity: 0.55,
    depthWrite: false, sizeAttenuation: true,
  });
  const pontos = new THREE.Points(geo, mat);
  pontos.frustumCulled = false;
  scene.add(pontos);
  return {
    pontos,
    atualizar(dt, alvo) {
      const p = geo.attributes.position.array;
      const cx = alvo?.x ?? 0, cz = alvo?.z ?? 0;
      for (let i = 0; i < total; i++) {
        p[i * 3 + 1] -= vel[i] * dt;
        p[i * 3] += dt * 2.2; // vento leve inclinando a chuva
        if (p[i * 3 + 1] < 0) {
          p[i * 3] = cx + (Math.random() - 0.5) * raio * 2;
          p[i * 3 + 1] = altura;
          p[i * 3 + 2] = cz + (Math.random() - 0.5) * raio * 2;
        }
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}
