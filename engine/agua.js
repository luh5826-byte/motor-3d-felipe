// Mar: cor profunda de verdade (nada de branco estourado), ondas por normal
// animado em duas escalas, espuma rendada deslizando por cima e brilho
// quente contido do céu no reflexo. Varredura v3: Fresnel/espuma de crista
// e margem são o que vende água (Gerstner/FFT ficam pra passada futura).
import * as THREE from 'three';
import { texturaCanvas } from './materiais.js';
import { mulberry32 } from './util.js';
import { DIRECAO_SOL } from './luz.js';

const rng = mulberry32(98765);
const tempoMar = { value: 0 };

export function criarMar(scene, opcoes = {}, estrada = null) {
  const texMar = texturaCanvas(512, 512, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#17485c'); grad.addColorStop(1, '#0d3347');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { // manchas de profundidade
      g.fillStyle = `rgba(${10 + rng() * 30},${70 + rng() * 50},${90 + rng() * 45},${0.10 + rng() * 0.2})`;
      g.beginPath(); g.ellipse(rng() * w, rng() * h, 30 + rng() * 110, 8 + rng() * 26, rng() * 0.5 - 0.25, 0, 7); g.fill();
    }
    for (let i = 0; i < 760; i++) { // cristas finas pegando luz quente
      g.strokeStyle = `rgba(255,205,160,${0.08 + rng() * 0.26})`;
      g.lineWidth = 1 + rng() * 1.4;
      const y = rng() * h, x = rng() * w;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 16 + rng() * 52, y + (rng() - 0.5) * 5); g.stroke();
    }
    for (let i = 0; i < 420; i++) { // espuma rendada nas cristas
      g.strokeStyle = `rgba(235,245,246,${0.05 + rng() * 0.20})`;
      g.lineWidth = 0.8 + rng() * 1.6;
      const y = rng() * h, x = rng() * w;
      g.beginPath(); g.moveTo(x, y);
      g.quadraticCurveTo(x + 14 + rng() * 22, y - 2 - rng() * 4, x + 30 + rng() * 44, y + (rng() - 0.5) * 4);
      g.stroke();
    }
  });
  texMar.repeat.set(130, 130); // v14 do jogo: normal fino quebra a faixa
  const texNor = texturaCanvas(256, 256, (g, w, h) => {
    g.fillStyle = '#8080ff'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1100; i++) {
      const v = 52 + rng() * 152;
      g.fillStyle = `rgba(${v},${v},255,0.5)`;
      g.beginPath(); g.ellipse(rng() * w, rng() * h, 4 + rng() * 15, 1.2 + rng() * 3.2, rng() * 0.6 - 0.3, 0, 7); g.fill();
    }
  }, false);
  texNor.repeat.set(130, 130);
  const matMar = new THREE.MeshStandardMaterial({
    map: texMar, normalMap: texNor, normalScale: new THREE.Vector2(1.8, 1.8),
    color: 0x123a4c, roughness: 0.50, metalness: 0.0, envMapIntensity: 0.05, // rugosidade menor estreita o especular (faixa larga = palidez)
    emissive: 0x0a3d52, emissiveMap: texMar, emissiveIntensity: 0.34, // cor profunda segura contra o sol quente, sem palidez
  });
  // Gerstner (4 ondas, crista afiada) no vertex shader — varredura v4;
  // no WebGPU o onBeforeCompile é ignorado e o normal animado segura.
  matMar.onBeforeCompile = (shader) => {
    shader.uniforms.uTempoMar = tempoMar;
    shader.uniforms.uDirSolMar = { value: DIRECAO_SOL };
    shader.vertexShader = 'uniform float uTempoMar;\nuniform vec3 uDirSolMar;\nvarying vec3 vDirSolVista;\nvarying vec3 vPosMundoMar;\n'
      + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vDirSolVista = normalize((viewMatrix * vec4(uDirSolMar, 0.0)).xyz);\n       vPosMundoMar = (modelMatrix * vec4(position,1.0)).xyz;`)
      .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vec2 wp = (modelMatrix * vec4(position,1.0)).xz;
       float onda = 0.0;
       onda += sin(dot(wp, vec2(0.055,0.021)) - uTempoMar*0.9) * 0.34;
       onda += sin(dot(wp, vec2(-0.031,0.083)) - uTempoMar*1.25) * 0.22;
       onda += sin(dot(wp, vec2(0.14,-0.06)) - uTempoMar*1.9) * 0.10;
       onda += sin(dot(wp, vec2(0.29,0.17)) - uTempoMar*2.7) * 0.045;
       transformed.z += onda;`); // plano girado: z local vira altura no mundo
    // glitter do sol nas cristas + brilho largo do céu (varredura v6:
    // Fresnel/glitter/foam de crista vendem o mar; ui-skills.com water)
    shader.fragmentShader = 'varying vec3 vDirSolVista;\nvarying vec3 vPosMundoMar;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `{
         vec3 vistaMar = normalize(vViewPosition);
         vec3 reflexoMar = reflect(-vistaMar, normal);
         float alinhado = clamp(dot(reflexoMar, normalize(vDirSolVista)), 0.0, 1.0);
         // v13: glitter em faisca estreita, sem termo largo que vira faixa
         // clara; longe, o detalhe some abaixo do pixel (footprint) e o
         // brilho desvanece em vez de virar lencol (varredura da versao)
         float distMar = length(cameraPosition - vPosMundoMar);
         float fadeMar = mix(1.0, 0.30, smoothstep(90.0, 520.0, distMar));
         float glitter = (pow(alinhado, 720.0) * 3.2 + pow(alinhado, 210.0) * 0.22) * fadeMar;
         float fresnelMar = pow(1.0 - clamp(dot(vistaMar, normal), 0.0, 1.0), 3.0);
         outgoingLight = mix(vec3(0.006, 0.05, 0.08), outgoingLight, 0.06 + 0.22 * fresnelMar); // corpo profundo domina; ceu so no reflexo rasante
         outgoingLight += vec3(1.0, 0.60, 0.32) * glitter;
       }
       #include <opaque_fragment>`);
  };
  const mar = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600, 140, 140), matMar);
  mar.rotation.x = -Math.PI / 2;
  mar.position.set(opcoes.x ?? -260, opcoes.y ?? 0, opcoes.z ?? -450);
  scene.add(mar);

  // camada de espuma deslizando (margem/crista), transparente e rendada
  const texEspuma = texturaCanvas(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      g.strokeStyle = `rgba(240,248,248,${0.10 + rng() * 0.38})`;
      g.lineWidth = 0.8 + rng() * 2.2;
      const y = rng() * h, x = rng() * w;
      g.beginPath(); g.moveTo(x, y);
      g.quadraticCurveTo(x + 18 + rng() * 30, y - 3 - rng() * 6, x + 40 + rng() * 70, y + (rng() - 0.5) * 6);
      g.stroke();
    }
    for (let i = 0; i < 500; i++) {
      g.fillStyle = `rgba(240,248,248,${0.12 + rng() * 0.4})`;
      g.beginPath(); g.ellipse(rng() * w, rng() * h, 1 + rng() * 5, 0.8 + rng() * 2, 0, 0, 7); g.fill();
    }
  });
  texEspuma.repeat.set(40, 40);
  const espuma = new THREE.Mesh(
    new THREE.PlaneGeometry(2600, 2600),
    new THREE.MeshBasicMaterial({ map: texEspuma, transparent: true, opacity: 0.045, depthWrite: false }));
  espuma.rotation.x = -Math.PI / 2;
  espuma.position.copy(mar.position).y += 0.07;
  espuma.renderOrder = 2;
  scene.add(espuma);

  // ---- onda geométrica na beira + swash (v12 do jogo, portado) ----
  // Crista com frente íngreme que cresce ao chegar na beira e lâmina de
  // espuma rendada que avança sobre a areia, para e drena de volta.
  // Sem shader (vértices CPU, poucos): roda igual em WebGPU/WebGL.
  // A linha da beira é onde o terreno cruza o nível do mar (y=0),
  // suavizada ao longo da pista pra não serrilhar.
  let atualizarOndas = null;
  if (estrada && opcoes.onda !== false) {
    const texRenda = texturaCanvas(256, 128, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      for (let i = 0; i < 2400; i++) { // renda: bolhas com buracos, densa na crista
        const v = Math.pow(rng(), 0.55), y = v * h;
        g.fillStyle = `rgba(255,252,242,${0.12 + rng() * 0.55})`;
        g.beginPath(); g.ellipse(rng() * w, y, 1.5 + rng() * 7, 0.8 + rng() * 2.2, 0, 0, 7); g.fill();
      }
      for (let i = 0; i < 260; i++) { // fios da renda drenando
        const y = rng() * h;
        g.strokeStyle = `rgba(255,250,238,${0.10 + rng() * 0.3})`; g.lineWidth = 0.8 + rng();
        const x = rng() * w; g.beginPath(); g.moveTo(x, y);
        g.lineTo(x + 8 + rng() * 30, y + (rng() - 0.5) * 6); g.stroke();
      }
    });
    const L = estrada.comprimento, passo = 6, seg = Math.ceil(L / passo);
    const beiras = [];
    for (let i = 0; i <= seg; i++) {
      const s = Math.min(i * passo, L), f = estrada.frame(s);
      let beira = -78;
      for (let t = -24; t >= -130; t -= 2)
        if (estrada.terrenoY(s, t, f.pos.y) <= 0.15) { beira = t; break; }
      beiras.push(beira);
    }
    for (let k = 0; k < 3; k++) // suaviza a linha da beira
      for (let i = 1; i < beiras.length - 1; i++)
        beiras[i] = (beiras[i - 1] + beiras[i] * 2 + beiras[i + 1]) / 4;
    function faixaOnda(deslocs, mat, uvV) {
      const posArr = [], uvArr = [], idx = [], meta = [];
      for (let i = 0; i <= seg; i++) {
        const s = Math.min(i * passo, L), f = estrada.frame(s);
        deslocs.forEach((des, j) => {
          const t = beiras[i] + des;
          posArr.push(f.pos.x + f.right.x * t, 0.1, f.pos.z + f.right.z * t);
          uvArr.push(s / 9, uvV[j]); meta.push(s, des, beiras[i]);
        });
        if (i < seg) for (let j = 0; j < deslocs.length - 1; j++) {
          const a = i * deslocs.length + j, b = a + deslocs.length;
          idx.push(a, a + 1, b, b, a + 1, b + 1);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
      geo.setIndex(idx); geo.computeVertexNormals();
      const malha = new THREE.Mesh(geo, mat);
      malha.renderOrder = 3; malha.frustumCulled = false; scene.add(malha);
      return { malha, meta };
    }
    const onda = faixaOnda([-30, -20, -11, -4, 0],
      new THREE.MeshStandardMaterial({ map: texRenda, color: 0x9fd4dc, transparent: true,
        opacity: 0.62, roughness: 0.32, depthWrite: false, side: THREE.DoubleSide }),
      [0, 0.35, 0.7, 0.92, 1]);
    const swash = faixaOnda([-3, -0.5, 2, 4.5],
      new THREE.MeshBasicMaterial({ map: texRenda, transparent: true, opacity: 0.55,
        depthWrite: false }), [0, 0.45, 0.8, 1]);
    const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return t * t * (3 - 2 * t); };
    atualizarOndas = (tempo) => {
      { const pos = onda.malha.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const s = onda.meta[i * 3], des = onda.meta[i * 3 + 1];
          const perto = suave(-30, 0, des); // crista cresce ao chegar na beira
          const fase = s * 0.10 - tempo * 1.55 + des * 0.30;
          const crista = Math.pow(0.5 + 0.5 * Math.sin(fase), 2.2); // frente íngreme
          pos.setY(i, 0.08 + crista * (0.10 + 0.42 * perto) + Math.sin(s * 0.31 - tempo * 2.3) * 0.03);
        }
        pos.needsUpdate = true; onda.malha.geometry.computeVertexNormals();
      }
      { const pos = swash.malha.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const s = swash.meta[i * 3], des = swash.meta[i * 3 + 1], beira = swash.meta[i * 3 + 2];
          const ciclo = 0.5 + 0.5 * Math.sin(tempo * 0.62 + s * 0.018); // sobe, para, drena
          const avanco = Math.pow(ciclo, 1.6) * 2.6 * suave(-3, 4.5, des);
          const f = estrada.frame(s), t = beira + des + avanco;
          pos.setX(i, f.pos.x + f.right.x * t);
          pos.setZ(i, f.pos.z + f.right.z * t);
          // acompanha a areia sem enterrar nem flutuar na encosta
          pos.setY(i, Math.max(0.12, estrada.terrenoY(s, t, f.pos.y) + 0.06));
        }
        pos.needsUpdate = true;
        swash.malha.material.opacity = 0.34 + 0.30 * (0.5 + 0.5 * Math.sin(tempo * 0.62 + 0.9));
      }
    };
    atualizarOndas(0);
  }

  return {
    mesh: mar,
    atualizar(tempo) {
      tempoMar.value = tempo;
      texMar.offset.set(tempo * 0.0035, tempo * 0.0014);
      texNor.offset.set(-tempo * 0.0026, tempo * 0.0019);
      texEspuma.offset.set(tempo * 0.005, -tempo * 0.002);
      if (atualizarOndas) atualizarOndas(tempo);
    },
  };
}
