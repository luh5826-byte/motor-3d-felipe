// Personagem (rider) como módulo do motor: proporção humana (~1,75 m),
// roupa com textura/faixa, mochila arredondada, capacete com faixa e
// tira, luvas com puck, joelheira, tênis, prancha com lixa e trucks,
// sombra de contato própria. v9: animação procedural + tecido secundário
// (barra da jaqueta ondulando e fitas da mochila com mola, movimento
// secundário depois da pose — varredura 2026-12-24: blog.sprited.ai
// cloth/straps Verlet; masterallarts.com s3-10 rig procedural por último).
// API: rider.userData.animar(dt, {velocidade, curva, slide, tuck, queda,
// quedaLado}) — queda 0..1 é o progresso da queda (o jogo dirige com a
// própria física/easing): tropeço, reflexo protetor e corpo no chão com
// a prancha escapando, sem ragdoll de biblioteca (varredura v13: active
// ragdoll pede pose da queda + reflexo protetor + blend; aqui o mesmo
// desenho em pose procedural, igual em WebGPU/WebGL).
// Modelo GLB segue etapa futura (GLB só com "filtro nosso").
import * as THREE from 'three';
import { texturaCanvas } from './materiais.js';

function membro(a, b, r, mat, r2 = null) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const geo = r2 === null
    ? new THREE.CapsuleGeometry(r, dir.length(), 4, 10)
    : new THREE.CylinderGeometry(r2, r, dir.length(), 10);
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  m.castShadow = true;
  return m;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function criarRider(opcoes = {}) {
  const g = new THREE.Group();
  const corpo = new THREE.Group(); g.add(corpo); // queda gira/baixa o corpo, sombra fica
  const texJaqueta = texturaCanvas(256, 256, (c, w, h) => {
    c.fillStyle = '#c8542a'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { // tecido gasto
      c.fillStyle = `rgba(${120 + Math.random() * 90},${50 + Math.random() * 40},30,0.16)`;
      c.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    c.fillStyle = '#26324a'; c.fillRect(0, h * 0.52, w, h * 0.2); // faixa do peito/costas
    c.fillStyle = '#d9a441'; c.fillRect(w * 0.36, h * 0.56, w * 0.28, h * 0.13);
    c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(w / 2 - 2, 0, 4, h); // zíper
  });
  const matJaqueta = new THREE.MeshStandardMaterial({ map: texJaqueta, roughness: 0.88 });
  const matCalca = new THREE.MeshStandardMaterial({ color: 0x272e42, roughness: 0.92 });
  const matPele = new THREE.MeshStandardMaterial({ color: 0xc98d64, roughness: 0.72 });
  const matCapacete = new THREE.MeshStandardMaterial({ color: 0xf2ede2, roughness: 0.32 });
  const matEscuro = new THREE.MeshStandardMaterial({ color: 0x1d1d22, roughness: 0.7 });

  // prancha com lixa, shape arredondado e trucks
  const texLixa = texturaCanvas(128, 256, (c, w, h) => {
    c.fillStyle = '#242220'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = `rgba(210,200,180,${Math.random() * 0.25})`;
      c.fillRect(Math.random() * w, Math.random() * h, 1.4, 1.4);
    }
    c.fillStyle = '#c8542a'; c.fillRect(0, h * 0.46, w, 5);
  });
  const prancha = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.035, 1.06),
    new THREE.MeshStandardMaterial({ map: texLixa, roughness: 0.95 }));
  prancha.position.y = 0.1; prancha.castShadow = true;
  const pranchaG = new THREE.Group(); pranchaG.add(prancha); corpo.add(pranchaG);
  for (const z of [0.37, -0.37]) {
    const truck = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.045, 0.09),
      new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.35, metalness: 0.8 }));
    truck.position.set(0, 0.065, z); pranchaG.add(truck);
    for (const x of [-0.125, 0.125]) {
      const roda = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.042, 14),
        new THREE.MeshStandardMaterial({ color: 0xe8e2d2, roughness: 0.45 }));
      roda.rotation.z = Math.PI / 2; roda.position.set(x, 0.048, z);
      roda.castShadow = true; pranchaG.add(roda);
    }
  }

  // pernas dobradas (pose de descida), tênis e joelheira — grupo por
  // perna com pivô no quadril pra animação de andar (v14, a pé na cidade)
  const joelhoF = V(0.17, 0.56, 0.17), joelhoT = V(-0.19, 0.54, -0.2);
  const pernas = [];
  for (const [quadrilP, joelho, pe, ry] of [
      [V(0.07, 0.92, -0.02), joelhoF, V(0.03, 0.17, 0.3), 0.25],
      [V(-0.07, 0.92, -0.1), joelhoT, V(-0.03, 0.17, -0.33), -0.2]]) {
    const perna = new THREE.Group(); perna.position.copy(quadrilP); corpo.add(perna);
    pernas.push(perna);
    for (const seg of [membro(pe, joelho, 0.078, matCalca, 0.062),
                       membro(joelho, quadrilP, 0.098, matCalca, 0.082)]) {
      seg.position.sub(quadrilP); perna.add(seg);
    }
    const tenis = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 0.29),
      new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.8 }));
    tenis.position.set(pe.x, 0.145, pe.z + 0.01).sub(quadrilP);
    tenis.rotation.y = ry; tenis.castShadow = true; perna.add(tenis);
    const sola = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.03, 0.3), matEscuro);
    sola.position.copy(tenis.position); sola.position.y -= 0.045; sola.rotation.y = ry; perna.add(sola);
    const joelheira = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), matEscuro);
    joelheira.position.copy(joelho).sub(quadrilP); joelheira.scale.set(1, 1.15, 0.75);
    joelheira.castShadow = true; perna.add(joelheira);
  }

  // parte superior articulada (pivô no quadril): tronco, mochila, braços
  // e cabeça balançam com curva/velocidade em vez de estátua
  const superior = new THREE.Group();
  superior.position.set(0, 0.94, -0.02); corpo.add(superior);
  const rel = (m) => { m.position.y -= 0.94; m.position.z += 0.02; superior.add(m); return m; };

  // tronco afunilado com ombros, mochila arredondada com bolso
  const tronco = new THREE.Mesh(new THREE.CapsuleGeometry(0.185, 0.42, 6, 14), matJaqueta);
  tronco.position.set(0, 1.22, 0.0); tronco.scale.set(1.12, 1, 0.78);
  tronco.rotation.x = 0.1; tronco.castShadow = true; rel(tronco);
  const mochila = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.3, 6, 12),
    new THREE.MeshStandardMaterial({ color: 0x2c3e50, roughness: 0.92 }));
  mochila.position.set(0, 1.24, -0.21); mochila.scale.set(1.05, 1, 0.55);
  mochila.castShadow = true; rel(mochila);
  const bolso = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.05),
    new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.9 }));
  bolso.position.set(0, 1.16, -0.315); rel(bolso);

  // barra da jaqueta = tecido: saia aberta segmentada, vértice ondula
  // com o vento da descida (mais rápido, mais flare pra trás)
  const geoBarra = new THREE.CylinderGeometry(0.205, 0.26, 0.24, 20, 4, true);
  const barraBase = geoBarra.attributes.position.array.slice();
  const barra = new THREE.Mesh(geoBarra, new THREE.MeshStandardMaterial({
    map: texJaqueta, roughness: 0.92, side: THREE.DoubleSide }));
  barra.position.set(0, 1.0, -0.01); barra.scale.set(1.08, 1, 0.8);
  barra.castShadow = true; rel(barra);

  // fitas soltas da mochila: tiras com mola (movimento secundário)
  const fitas = [];
  for (const fx of [-0.09, 0.09]) {
    const geoFita = new THREE.PlaneGeometry(0.045, 0.34, 1, 6);
    geoFita.translate(0, -0.17, 0); // pivô no topo
    const fita = new THREE.Mesh(geoFita, new THREE.MeshStandardMaterial({
      color: 0x1f2a38, roughness: 0.95, side: THREE.DoubleSide }));
    fita.position.set(fx, 1.06, -0.3); rel(fita);
    fitas.push({ malha: fita, ang: 0.15, vel: 0, fase: fx * 22 });
  }

  // braços com cotovelo dobrado, luva com puck — grupo por ombro
  const ombroD = V(0.21, 1.44, 0.03), ombroE = V(-0.21, 1.44, 0.03);
  const cotD = V(0.48, 1.3, 0.1), cotE = V(-0.48, 1.34, -0.04);
  const maoD = V(0.7, 1.16, 0.16), maoE = V(-0.7, 1.2, 0.02);
  const bracos = [];
  for (const [ombro, cot, mao] of [[ombroD, cotD, maoD], [ombroE, cotE, maoE]]) {
    const braco = new THREE.Group();
    braco.position.copy(ombro); braco.position.y -= 0.94; braco.position.z += 0.02;
    superior.add(braco); bracos.push(braco);
    for (const seg of [membro(ombro, cot, 0.068, matJaqueta, 0.058),
                       membro(cot, mao, 0.055, matJaqueta, 0.045)]) {
      seg.position.sub(ombro); braco.add(seg);
    }
    const luva = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), matEscuro);
    luva.position.copy(mao).sub(ombro); luva.castShadow = true; braco.add(luva);
    const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.025, 14),
      new THREE.MeshStandardMaterial({ color: 0xe8e2d2, roughness: 0.4 }));
    puck.position.copy(mao).sub(ombro); puck.position.y -= 0.055; braco.add(puck);
  }

  // pescoço, cabeça, capacete com faixa e tira — grupo que olha pra curva
  const cabecaG = new THREE.Group();
  cabecaG.position.set(0, 1.56 - 0.94, 0.06 + 0.02); superior.add(cabecaG);
  const relC = (m) => { m.position.y -= 1.56; m.position.z -= 0.06; cabecaG.add(m); return m; };
  relC(membro(V(0, 1.5, 0.05), V(0, 1.6, 0.07), 0.055, matPele));
  const cabeca = new THREE.Mesh(new THREE.SphereGeometry(0.135, 20, 16), matPele);
  cabeca.position.set(0, 1.68, 0.08); cabeca.scale.set(0.92, 1.08, 0.98);
  cabeca.castShadow = true; relC(cabeca);
  const capacete = new THREE.Mesh(
    new THREE.SphereGeometry(0.152, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), matCapacete);
  capacete.position.set(0, 1.695, 0.075); capacete.scale.set(0.95, 1, 1.02);
  capacete.castShadow = true; relC(capacete);
  const faixa = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.016, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0xc8542a, roughness: 0.5 }));
  faixa.position.copy(capacete.position).y += 0.045;
  faixa.rotation.x = Math.PI / 2 - 0.18; faixa.scale.set(0.95, 1.02, 1); relC(faixa);
  relC(membro(V(0.11, 1.66, 0.08), V(0.03, 1.55, 0.13), 0.014, matEscuro)); // tira

  // sombra de contato própria (ancora no asfalto mesmo com sombra suave)
  const texSombra = texturaCanvas(128, 128, (c, w, h) => {
    const grad = c.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(18,14,10,0.5)'); grad.addColorStop(1, 'rgba(18,14,10,0)');
    c.fillStyle = grad; c.fillRect(0, 0, w, h);
  });
  const geoSombra = new THREE.PlaneGeometry(1.5, 1.9); geoSombra.rotateX(-Math.PI / 2);
  const sombra = new THREE.Mesh(geoSombra, new THREE.MeshBasicMaterial({
    map: texSombra, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2 }));
  sombra.position.y = 0.02; sombra.renderOrder = 1; g.add(sombra);
  const matSombraRider = sombra.material;

  // animação procedural: pose primeiro, tecido/mola depois (secundário)
  let tempo = 0, inclinacao = 0, faseAndar = 0, misturaAndar = 0;
  g.userData.animar = (dt, est = {}) => {
    const v = est.velocidade ?? 0, curva = est.curva ?? 0;
    const slide = est.slide ?? 0, tuck = est.tuck ?? 0;
    tempo += dt;
    const vento = Math.min(1, v / 22); // 0 parado, 1 descida forte
    // tronco: respiração/balanço, inclina na curva, abaixa no tuck
    const alvoIncl = Math.max(-0.32, Math.min(0.32, -curva * v * 0.55)) + slide * 0.18;
    inclinacao += (alvoIncl - inclinacao) * (1 - Math.exp(-dt * 5));
    superior.rotation.z = inclinacao + Math.sin(tempo * 2.3) * 0.018 * (0.4 + vento);
    superior.rotation.x = 0.06 + tuck * 0.34 + vento * 0.05 + Math.sin(tempo * 3.1) * 0.012;
    superior.rotation.y = -inclinacao * 0.55 + slide * 0.35;
    superior.position.y = 0.94 - tuck * 0.09 + Math.sin(tempo * 4.6) * 0.008 * (0.3 + vento);
    // braços contra-balançam; no tuck recolhem pra trás
    bracos[0].rotation.z = Math.sin(tempo * 2.3 + 0.6) * 0.07 * (0.4 + vento) + inclinacao * 0.5 - tuck * 0.25;
    bracos[1].rotation.z = Math.sin(tempo * 2.3 + Math.PI + 0.6) * 0.07 * (0.4 + vento) + inclinacao * 0.5 + tuck * 0.25;
    bracos[0].rotation.x = bracos[1].rotation.x = -tuck * 0.55 - vento * 0.08;
    // cabeça olha pra dentro da curva, estabiliza contra o balanço
    cabecaG.rotation.y = Math.max(-0.5, Math.min(0.5, -curva * v * 0.8)) + slide * 0.3;
    cabecaG.rotation.z = -inclinacao * 0.45;
    // tecido da barra (v14): vento aparente = velocidade real + ambiente.
    // Parado: balanço leve e LENTO. Embalando: amplitude, frequência e
    // flare pra trás crescem contínuos com a velocidade — sem vibração
    // rápida em baixa velocidade (era o defeito: freq/amplitude fixas).
    const velKmh = v * 3.6;
    const ampTecido = 0.0025 + vento * vento * 0.020;      // 0 km/h: 2,5mm · 60 km/h: ~22mm
    const freqTecido = 2.2 + vento * 11;                   // 0 km/h: 2,2 rad/s · 60: ~13 rad/s
    g.userData.tecido = { velKmh: Math.round(velKmh), vento: +vento.toFixed(2),
      amplitudeMm: Math.round(ampTecido * 1000), frequencia: +freqTecido.toFixed(1) };
    const pos = geoBarra.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const bx = barraBase[i * 3], by = barraBase[i * 3 + 1], bz = barraBase[i * 3 + 2];
      const peso = (0.12 - by) / 0.24; // 0 no topo preso, 1 na barra livre
      const ang = Math.atan2(bz, bx);
      const onda = Math.sin(tempo * freqTecido + ang * 3.0) * ampTecido
                 + Math.sin(tempo * freqTecido * 1.6 + ang * 5.0) * ampTecido * 0.45;
      const flare = peso * peso * (0.008 + vento * vento * 0.13);
      pos.setXYZ(i,
        bx + Math.cos(ang) * onda * peso,
        by + Math.abs(onda) * peso * 0.6,
        bz + Math.sin(ang) * onda * peso - flare * (0.35 + 0.65 * Math.max(0, -Math.sin(ang))));
    }
    pos.needsUpdate = true;
    geoBarra.computeVertexNormals();
    // fitas da mochila: mola amortecida perseguindo o vento
    for (const f of fitas) {
      // fita: levanta e balança proporcional ao vento aparente, mola
      // mais amortecida em baixa velocidade (sem tremida parado/devagar)
      const alvo = 0.05 + vento * vento * 0.95
        + Math.sin(tempo * (2.0 + vento * 8) + f.fase) * (0.015 + vento * 0.10);
      f.vel += ((alvo - f.ang) * (14 + vento * 30) - f.vel * (7.5 - vento * 2)) * dt;
      f.ang += f.vel * dt;
      f.malha.rotation.x = f.ang;
      f.malha.rotation.z = Math.sin(tempo * (1.8 + vento * 7) + f.fase) * (0.012 + vento * 0.08) - inclinacao * 0.4;
    }
    // ---- andar a pé (v14): pernas balançam do quadril, braços contra-
    // balançam, corpo sobe/desce no passo, tronco ereto, prancha no chão
    // ao lado. misturaAndar faz a transição skate<->a pé sem pop.
    const aPe = est.aPe ? 1 : 0;
    misturaAndar += (aPe - misturaAndar) * (1 - Math.exp(-dt * 7));
    if (misturaAndar > 0.01) {
      const velAndar = est.velocidadeAndar ?? 0;
      faseAndar += dt * (2.2 + velAndar * 1.9) * Math.min(1, velAndar / 1.6 + 0.15);
      const amp = misturaAndar * Math.min(1, velAndar / 2.4);
      pernas[0].rotation.x = Math.sin(faseAndar) * 0.62 * amp - misturaAndar * 0.12;
      pernas[1].rotation.x = Math.sin(faseAndar + Math.PI) * 0.62 * amp + misturaAndar * 0.12;
      bracos[0].rotation.x += Math.sin(faseAndar + Math.PI) * 0.5 * amp;
      bracos[1].rotation.x += Math.sin(faseAndar) * 0.5 * amp;
      superior.rotation.x *= 1 - misturaAndar * 0.85; // ereto a pé
      superior.position.y += Math.abs(Math.sin(faseAndar)) * 0.045 * amp + misturaAndar * 0.05;
      pranchaG.position.x = misturaAndar * 0.48; // prancha encostada ao lado
      pranchaG.position.z = -misturaAndar * 0.1;
      pranchaG.rotation.y = misturaAndar * 0.5;
    } else { pernas[0].rotation.x = 0; pernas[1].rotation.x = 0; }
    // ---- queda (v13): progresso 0..1 dirigido pelo jogo ----
    // 0-0.3 tropeço (corpo perde o eixo, braços giram buscando equilíbrio),
    // 0.3-0.75 reflexo protetor (queixo no peito, tronco enrola, braços
    // pra baixo/atrás pro breakfall), 0.75-1 corpo no chão deslizando e
    // prancha escapando pra frente girando. Sem pop: tudo é blend contínuo
    // da pose de descida, como pede o active ragdoll da varredura.
    const q = Math.max(0, Math.min(1, est.queda ?? 0));
    const lado = est.quedaLado ?? 1;
    if (q > 0) {
      const suaveQ = (a, b) => { const t = Math.max(0, Math.min(1, (q - a) / (b - a)));
        return t * t * (3 - 2 * t); };
      const tropeco = suaveQ(0, 0.3), tombo = suaveQ(0.25, 0.8), chao = suaveQ(0.7, 1);
      corpo.rotation.z = lado * (tropeco * 0.22 + tombo * 1.18);
      corpo.rotation.x = -tombo * 0.38 + chao * 0.12; // cai de lado/costas, assenta
      corpo.position.y = tombo * 0.05 + Math.sin(tombo * Math.PI) * 0.05 - chao * 0.04; // pivô nos pés: girar já baixa o corpo, baixar de novo enterra
      corpo.position.x = lado * tombo * 0.35;
      superior.rotation.x += tombo * 0.55; // enrola o tronco (protege)
      superior.rotation.z += lado * tombo * 0.25;
      cabecaG.rotation.x = tombo * 0.5; // queixo no peito
      cabecaG.rotation.y *= 1 - tombo;
      const giro = Math.sin(tempo * 14) * tropeco * (1 - tombo); // windmill do tropeço
      bracos[0].rotation.x += giro - tombo * 0.9; // breakfall: braço pra trás/baixo
      bracos[1].rotation.x += -giro - tombo * 0.9;
      bracos[0].rotation.z += tropeco * 0.5 + tombo * 0.35;
      bracos[1].rotation.z -= tropeco * 0.5 + tombo * 0.35;
      pranchaG.position.z = tombo * 1.5 + chao * 0.7; // prancha escapa
      pranchaG.position.x = -lado * tombo * 0.4;
      pranchaG.rotation.y = tombo * 1.9;
      pranchaG.rotation.z = Math.sin(tombo * Math.PI) * 0.5;
      sombra.scale.set(1 + tombo * 0.9, 1, 1 + tombo * 0.5);
      matSombraRider.opacity = 1 - tombo * 0.25;
    } else {
      corpo.rotation.set(0, 0, 0); corpo.position.set(0, 0, 0);
      if (misturaAndar <= 0.01) { pranchaG.position.set(0, 0, 0); pranchaG.rotation.set(0, 0, 0); }
      cabecaG.rotation.x = 0;
      sombra.scale.set(1, 1, 1); matSombraRider.opacity = 1;
    }
  };

  if (opcoes.escala) g.scale.setScalar(opcoes.escala);
  return g;
}
