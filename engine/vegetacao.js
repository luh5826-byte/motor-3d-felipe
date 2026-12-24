// Vegetação e props instanciados, densos e irregulares na beira da pista.
// REGRA (Felipe, 2026-12-24): o motor NUNCA regride em relação ao jogo.
// Os parâmetros abaixo são os do Descida do Sol (v5/v6) — a primeira
// extração simplificou (capim card único grande e claro = bloco neon,
// tronco fino alto sem galho = pirulito, copa 4 cards) e o template ficou
// abaixo do jogo: defeito. Toda melhoria do jogo entra aqui.
// Anti-artificial: nada de cone/esfera lisa, nada flutuando, nada
// atravessando cerca/guard-rail/pista, variação de escala/rotação/tom.
import * as THREE from 'three';
import { mulberry32 } from './util.js';
import { DIRECAO_SOL } from './luz.js';

const dummy = new THREE.Object3D();
export const ventoUniform = { value: 0 };

export function instanciar(scene, geo, mat, matrizes, cores = null, sombra = true) {
  const m = new THREE.InstancedMesh(geo, mat, matrizes.length);
  matrizes.forEach((mt, i) => { m.setMatrixAt(i, mt); if (cores) m.setColorAt(i, cores[i]); });
  m.castShadow = sombra; m.receiveShadow = true;
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
  scene.add(m);
  return m;
}

function matrizEm(p, escala, rotY = 0, rotX = 0, rotZ = 0) {
  dummy.position.copy(p);
  dummy.rotation.set(rotX, rotY, rotZ);
  if (typeof escala === 'number') dummy.scale.setScalar(escala); else dummy.scale.copy(escala);
  dummy.updateMatrix();
  return dummy.matrix.clone();
}

// card curvado: a normal varia na copa, a luz modela volume em vez de chapa
function geoCardCurvado(w, h, curva) {
  const geo = new THREE.PlaneGeometry(w, h, 4, 3), pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / (w / 2), y = pos.getY(i) / (h / 2);
    pos.setZ(i, curva * Math.max(0, 1 - x * x * 0.85 - y * y * 0.55));
  }
  geo.computeVertexNormals();
  // normais radiais de copa (varredura v8: docs.mint.gg foliage guide;
  // skills.cat gamedev-foliage): mistura 80% direcao do centro da copa
  // com 20% normal do card -> copa sombreia como volume, nao como chapa
  const nor = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const rx = pos.getX(i) / (w / 2), ry = pos.getY(i) / (h / 2);
    const rl = Math.hypot(rx, ry, 0.85) || 1;
    const nx = nor.getX(i) * 0.2 + (rx / rl) * 0.8;
    const ny = nor.getY(i) * 0.2 + (ry / rl) * 0.8;
    const nz = nor.getZ(i) * 0.2 + (0.85 / rl) * 0.8;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nor.setXYZ(i, nx / nl, ny / nl, nz / nl);
  }
  return geo;
}

// vento na copa/capim + translucidez de folha (WebGL; no WebGPU o
// onBeforeCompile é ignorado e fica o emissivo quente do material).
// Translucidez: folha fina deixa o sol atravessar — termo de contra-luz
// pow(dot(V,-L)) em verde-amarelado, senão a copa contra o sol vira massa
// escura (varredura v6: hypercho.com/dictionary/games/foliage-translucency;
// discourse.threejs.org translucency). Sem copiar código, só o mecanismo.
function aplicarVento(mat, copa, translucidez = 0.5, escurecePerto = 0) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTempo = ventoUniform;
    shader.uniforms.uDirSol = { value: DIRECAO_SOL };
    shader.uniforms.uTranslucidez = { value: translucidez };
    shader.uniforms.uEscurecePerto = { value: escurecePerto };
    shader.vertexShader = 'uniform float uTempo;\nvarying vec3 vPosMundoFolha;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      copa
        ? `#include <begin_vertex>
           #ifdef USE_INSTANCING
             float faseCopa = instanceMatrix[3][0]*0.31 + instanceMatrix[3][2]*0.23;
           #else
             float faseCopa = 0.0;
           #endif
           float pesoCopa = smoothstep(-2.2,2.2,position.y)*0.6+smoothstep(0.0,2.8,abs(position.x))*0.4;
           transformed.x += sin(uTempo*1.35+faseCopa)*0.055*pesoCopa;
           transformed.z += cos(uTempo*1.05+faseCopa*1.4)*0.045*pesoCopa;
           #ifdef USE_INSTANCING
             vPosMundoFolha = (modelMatrix * instanceMatrix * vec4(transformed,1.0)).xyz;
           #else
             vPosMundoFolha = (modelMatrix * vec4(transformed,1.0)).xyz;
           #endif`
        : `#include <begin_vertex>
           #ifdef USE_INSTANCING
             float faseVento = instanceMatrix[3][0]*0.35 + instanceMatrix[3][2]*0.27;
           #else
             float faseVento = 0.0;
           #endif
           float pesoVento = smoothstep(-0.45,0.45,position.y);
           transformed.x += (sin(uTempo*2.1+faseVento)*0.055+sin(uTempo*3.7+faseVento*1.7)*0.025)*pesoVento;
           transformed.z += cos(uTempo*1.7+faseVento)*0.04*pesoVento;
           #ifdef USE_INSTANCING
             vPosMundoFolha = (modelMatrix * instanceMatrix * vec4(transformed,1.0)).xyz;
           #else
             vPosMundoFolha = (modelMatrix * vec4(transformed,1.0)).xyz;
           #endif`);
    shader.fragmentShader = 'uniform vec3 uDirSol;\nuniform float uTranslucidez;\nuniform float uEscurecePerto;\nvarying vec3 vPosMundoFolha;\n'
      + shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `{
           vec3 vistaFolha = normalize(cameraPosition - vPosMundoFolha);
           float contraLuz = pow(clamp(dot(vistaFolha, -uDirSol), 0.0, 1.0), 3.0);
           // v13: copa colada na camera nao pode acender inteira — de perto
           // o que se ve e interior sombreado com buracos, nao folha fina
           // contra o sol; translucidez/wrap desvanecem por distancia e o
           // interior escurece (fade por footprint/distancia da varredura)
           float distFolha = length(cameraPosition - vPosMundoFolha);
           float pertoFolha = 1.0 - smoothstep(7.0, 30.0, distFolha);
           float transPerto = mix(1.0, 0.18, pertoFolha * uEscurecePerto);
           vec3 folhaClara = diffuseColor.rgb * vec3(1.35, 1.25, 0.72);
           outgoingLight += folhaClara * contraLuz * uTranslucidez * transPerto;
           outgoingLight += diffuseColor.rgb * vec3(0.10, 0.085, 0.045) * transPerto;
           outgoingLight *= 1.0 - 0.30 * pertoFolha * uEscurecePerto;
         }
         #include <opaque_fragment>`);
  };
}

export function criarVegetacao(scene, estrada, mats, opcoes = {}) {
  const rng = mulberry32(opcoes.semente ?? 20261224);
  const densidade = opcoes.densidade ?? 1;
  const L = estrada.comprimento;
  const malhas = [];
  const corTmp = new THREE.Color();
  const sombrasContato = []; // {p, raio} discos escuros sob props

  aplicarVento(mats.folhagem, true, 0.34, 1);
  aplicarVento(mats.arbusto, true, 0.38, 0.7);
  aplicarVento(mats.capim, false, 0.8); // ponta fina do capim acende contra o sol
  const profundidadeFolha = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking, map: mats.folhagem.map, alphaTest: 0.36,
  });

  // ---- árvores: tronco grosso com casca + 3 galhos + copa de 5 cards ----
  // (parâmetros do jogo: 560 tentativas, t mínimo 11, escala 0.8–2.05)
  const troncos = [], galhos = [], cards = [], coresCards = [];
  for (let i = 0, n = Math.floor(1050 * densidade); i < n; i++) {
    const s = 8 + rng() * (L - 30), lado = rng() < 0.78 ? 1 : -1;
    const t = lado * (lado > 0 ? 11 + Math.pow(rng(), 1.55) * 46 : 19 + rng() * 42); // esquerda longe: não tampa mar/montanha // tronco nunca cruza cerca/guard-rail
    const p = estrada.pontoLateral(s, t, -0.15);
    if (p.y < 1.2) continue; // não plantar no mar
    sombrasContato.push({ p: p.clone().add(new THREE.Vector3(0, 0.2, 0)), raio: 2.0 + rng() * 1.2 });
    const e = 0.8 + rng() * 1.25, incl = (rng() - 0.5) * 0.07, rot = rng() * 6.3;
    troncos.push(matrizEm(p.clone().add(new THREE.Vector3(0, 1.7 * e, 0)),
      new THREE.Vector3(e, e, e), rot, incl, incl));
    for (let b = 0; b < 3; b++) {
      galhos.push(matrizEm(
        p.clone().add(new THREE.Vector3((rng() - 0.5) * 0.9 * e, (3.3 + rng() * 0.7) * e, (rng() - 0.5) * 0.9 * e)),
        new THREE.Vector3(e * 0.5, e * 0.8, e * 0.5), rng() * 6.3, 0.55 + rng() * 0.4, (rng() - 0.5) * 0.7));
    }
    const centro = p.clone().add(new THREE.Vector3(0, (3.4 + 1.35) * e, 0));
    for (let k = 0; k < 7; k++) {
      cards.push(matrizEm(
        centro.clone().add(new THREE.Vector3((rng() - 0.5) * 1.5 * e, (rng() - 0.5) * 1.4 * e, (rng() - 0.5) * 1.5 * e)),
        new THREE.Vector3(e * (0.95 + rng() * 0.35), e * (1.0 + rng() * 0.4), e),
        rot + k * Math.PI / 7, (rng() - 0.5) * 0.35, (rng() - 0.5) * 0.35));
    }
    corTmp.setHSL(0.24 + rng() * 0.08, 0.34 + rng() * 0.24, 0.62 + rng() * 0.30);
    for (let k = 0; k < 7; k++) coresCards.push(corTmp.clone());
  }
  // ---- árvores de rua (lado do mar): copa alta debruçada sobre a pista,
  // sombra rendada projetada no asfalto como na meta; espaçadas pra não
  // tampar mar/montanha, tronco fora do guard-rail ----
  for (let s = 34; s < L - 20; s += 57) {
    const t = -(9.2 + rng() * 1.6), e = 1.45 + rng() * 0.4, rot = rng() * 6.3;
    const p = estrada.pontoLateral(s + (rng() - 0.5) * 10, t, -0.15);
    if (p.y < 1.2) continue;
    sombrasContato.push({ p: p.clone().add(new THREE.Vector3(0, 0.2, 0)), raio: 2.4 });
    troncos.push(matrizEm(p.clone().add(new THREE.Vector3(0, 1.7 * e, 0)),
      new THREE.Vector3(e, e, e), rot, (rng() - 0.5) * 0.06, 0.05 + rng() * 0.05)); // inclina pra rua
    for (let b = 0; b < 3; b++) {
      galhos.push(matrizEm(
        p.clone().add(new THREE.Vector3((rng() - 0.5) * 0.9 * e, (3.3 + rng() * 0.7) * e, (rng() - 0.5) * 0.9 * e)),
        new THREE.Vector3(e * 0.5, e * 0.8, e * 0.5), rng() * 6.3, 0.55 + rng() * 0.4, (rng() - 0.5) * 0.7));
    }
    const centro = p.clone().add(new THREE.Vector3(0, (3.4 + 1.35) * e, 0));
    // v13: 9 cards menores em vez de 7 grandes — copa de rua em primeiro
    // plano ganha volume/buracos em vez de ler como chapa clara
    for (let k = 0; k < 9; k++) {
      cards.push(matrizEm(
        centro.clone().add(new THREE.Vector3((rng() - 0.5) * 1.7 * e, (rng() - 0.5) * 1.5 * e, (rng() - 0.5) * 1.7 * e)),
        new THREE.Vector3(e * (0.72 + rng() * 0.26), e * (0.76 + rng() * 0.3), e),
        rot + k * Math.PI / 9, (rng() - 0.5) * 0.4, (rng() - 0.5) * 0.4));
    }
    corTmp.setHSL(0.25 + rng() * 0.07, 0.38 + rng() * 0.2, 0.40 + rng() * 0.17);
    for (let k = 0; k < 9; k++) coresCards.push(corTmp.clone());
  }
  malhas.push(instanciar(scene, new THREE.CylinderGeometry(0.14, 0.38, 3.6, 9), mats.tronco, troncos));
  malhas.push(instanciar(scene, new THREE.CylinderGeometry(0.03, 0.08, 1.5, 5), // galho fino/curto dentro da copa: nu fora dela vira risco no céu (s=220)
    new THREE.MeshStandardMaterial({ color: 0x4c3826, roughness: 1 }), galhos));
  const copaCards = instanciar(scene, geoCardCurvado(5.6, 4.5, 0.85), mats.folhagem, cards, coresCards);
  copaCards.customDepthMaterial = profundidadeFolha;
  malhas.push(copaCards);

  // ---- arbustos densos na beira (cards baixos, fora da cerca/pista) ----
  const arbustos = [], coresArb = [];
  for (let i = 0, n = Math.floor(2600 * densidade); i < n; i++) {
    const s = 26 + rng() * (L - 40), lado = rng() < 0.7 ? 1 : -1, e = 0.7 + rng() * 1.25;
    const t = lado * (8.1 + e * 1.7 + Math.pow(rng(), 1.15) * (lado > 0 ? 40 : 10)); // sobe a encosta fechando clareiras; fora de muro/cerca/calçada
    const p = estrada.pontoLateral(s, t, 0.55);
    sombrasContato.push({ p: p.clone().add(new THREE.Vector3(0, -0.48, 0)), raio: 1.1 * e + 0.4 });
    for (let k = 0; k < 2; k++) {
      arbustos.push(matrizEm(p, new THREE.Vector3(e * 1.5, e * 1.15, e), rng() * 6.3 + k * Math.PI / 2));
    }
    corTmp.setHSL(0.25 + rng() * 0.09, 0.32 + rng() * 0.24, 0.58 + rng() * 0.3);
    coresArb.push(corTmp.clone(), corTmp.clone());
  }
  const arb = instanciar(scene, geoCardCurvado(2.2, 1.7, 0.34), mats.arbusto, arbustos, coresArb, false); // sombra de contato ancora; card alpha fora do mapa de sombra (custo)
  arb.customDepthMaterial = profundidadeFolha;
  malhas.push(arb);

  // ---- capim: tufo pequeno em cards CRUZADOS, cor seca escura ----
  // (o defeito era card único de até 1,4m com cor clara saturada = bloco neon)
  const capim = [], coresCapim = [];
  for (let i = 0, n = Math.floor(7800 * densidade); i < n; i++) {
    const s = rng() * L, lado = rng() < 0.58 ? 1 : -1;
    const t = lado * ((lado > 0 ? 8.0 : 6.2) + Math.pow(rng(), 1.3) * 22); // direita atrás do muro, nunca na calçada
    const p = estrada.pontoLateral(s, t, 0.16), e = 0.3 + rng() * 0.42, rot = rng() * 6.3; // tufo fino e denso: sem bloco
    for (let k = 0; k < 2; k++) {
      capim.push(matrizEm(p, new THREE.Vector3(e, e * (0.85 + rng() * 0.7), e), rot + k * Math.PI / 2));
    }
    corTmp.setHSL(0.17 + rng() * 0.05, 0.18 + rng() * 0.1, 0.09 + rng() * 0.08); // seco bem escuro, sem bloco amarelo
    coresCapim.push(corTmp.clone(), corTmp.clone());
  }
  malhas.push(instanciar(scene, new THREE.PlaneGeometry(0.58, 0.55), mats.capim, capim, coresCapim, false));

  // ---- rochas irregulares assentadas, inteiras fora da cerca/pista ----
  const rochas = [], coresRocha = [];
  for (let i = 0, n = Math.floor(400 * densidade); i < n; i++) {
    const s = rng() * L, lado = rng() < 0.5 ? 1 : -1;
    const e = 0.3 + Math.pow(rng(), 2) * 1.5;
    const raio = e * 1.55;
    const t = lado * (10.5 + raio + Math.pow(rng(), 1.3) * 50);
    const p = estrada.pontoLateral(s, t, -0.25);
    sombrasContato.push({ p: p.clone().add(new THREE.Vector3(0, 0.3, 0)), raio: raio * 0.95 });
    rochas.push(matrizEm(p,
      new THREE.Vector3(e * (0.7 + rng() * 0.8), e * (0.55 + rng() * 0.7), e * (0.7 + rng() * 0.8)),
      rng() * 6.3, rng() * 0.7, rng() * 0.7));
    // v14: tom cinza/marrom gasto por instância sobre a textura PBR de
    // rocha (antes material branco sem textura = quartzo branco no verde)
    corTmp.setHSL(0.07 + rng() * 0.04, 0.14 + rng() * 0.16, 0.34 + rng() * 0.2);
    coresRocha.push(corTmp.clone());
  }
  const geoRocha = new THREE.IcosahedronGeometry(1, 1);
  { const pos = geoRocha.attributes.position; // irregular, sem faceta de cristal
    for (let i = 0; i < pos.count; i++) {
      const f = 0.82 + rng() * 0.36;
      pos.setXYZ(i, pos.getX(i) * f, pos.getY(i) * (0.75 + rng() * 0.3), pos.getZ(i) * f);
    }
    geoRocha.computeVertexNormals(); }
  const matRocha = mats.rocha; // direto: o PBR CC0 entra por cima depois
  matRocha.flatShading = true; matRocha.roughness = 1; matRocha.metalness = 0;
  matRocha.envMapIntensity = 0.06; matRocha.userData.envFixo = true;
  malhas.push(instanciar(scene, geoRocha, matRocha, rochas, coresRocha));

  // ---- sombra de contato: disco escuro suave sob cada prop ----
  if (sombrasContato.length) {
    const texSombra = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d');
      const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
      grad.addColorStop(0, 'rgba(20,16,10,0.42)');
      grad.addColorStop(0.7, 'rgba(20,16,10,0.20)');
      grad.addColorStop(1, 'rgba(20,16,10,0)');
      g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(c);
    })();
    const geo = new THREE.PlaneGeometry(2, 2); geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      map: texSombra, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    });
    const discos = sombrasContato.map(({ p, raio }) => matrizEm(p, raio, rng() * 6.3));
    const malha = instanciar(scene, geo, mat, discos, null, false);
    malha.receiveShadow = false;
    malha.renderOrder = 1;
    // fora do corte de densidade: sombra de contato é barata e ancora o prop
  }

  // ---- sombra rendilhada de árvore sobre a rua (meta: dappled light) ----
  {
    const manchas = [];
    for (let i = 0; i < 150; i++) {
      const s2 = 20 + rng() * (L - 40), f = estrada.frame(s2), t = -2.8 + rng() * 5.8;
      manchas.push(matrizEm(
        new THREE.Vector3(f.pos.x + f.right.x * t, f.pos.y + 0.04, f.pos.z + f.right.z * t),
        new THREE.Vector3(5 + rng() * 4.5, 1, 3.8 + rng() * 3.2), rng() * 6.3));
    }
    // geometria já deitada: girar a instância em X+Y (Euler) deixava o
    // plano em pé no ar — eram os riscos escuros no céu do ângulo s=220
    const geoRendilha = new THREE.PlaneGeometry(1, 1); geoRendilha.rotateX(-Math.PI / 2);
    const rendilha = instanciar(scene, geoRendilha,
      new THREE.MeshBasicMaterial({ map: mats.folhagem.map, color: 0x140f08, transparent: true,
        opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }),
      manchas, null, false);
    rendilha.receiveShadow = false;
    rendilha.renderOrder = 2;
  }

  return { malhas, atualizar(tempo) { ventoUniform.value = tempo; } };
}
