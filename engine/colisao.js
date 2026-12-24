// Colisão do motor (v14): caixas orientadas no espaço da pista (s = ao
// longo, t = lateral). Cada módulo registra os próprios colisores
// (casas, carros, mobiliário, detalhe de rua, cerca/guard-rail) e o jogo
// resolve o personagem contra todos de uma vez — jogo 3D nasce com
// colisão, nada atravessa casa/carro/muro. Resolução por eixo separado
// (tenta s, depois t) pra deslizar ao longo da parede em vez de travar.
export function criarColisores() {
  const lista = [];
  return {
    lista,
    registrar(colisor) { if (colisor) lista.push(colisor); return colisor; },
    registrarVarios(colisores) { for (const c of colisores ?? []) lista.push(c); },
    // caixa {s,t,meiaS,meiaT,tipo} x círculo (s,d,raio)
    testar(s, d, raio = 0.35) {
      for (const c of lista) {
        if (Math.abs(s - c.s) < c.meiaS + raio && Math.abs(d - c.t) < c.meiaT + raio) return c;
      }
      return null;
    },
    // move de (s0,d0) pra (s1,d1) sem atravessar; devolve posição final
    // e o colisor atingido (null se livre) pra o jogo decidir queda/parada
    resolver(s0, d0, s1, d1, raio = 0.35) {
      let atingido = null;
      let s = s1, d = d0;
      const hitS = this.testar(s, d, raio);
      if (hitS) { atingido = hitS; s = s0; }
      d = d1;
      const hitD = this.testar(s, d, raio);
      if (hitD) { atingido = atingido ?? hitD; d = d0; }
      return { s, d, atingido };
    },
  };
}

// interseção caixa x caixa no espaço da pista (validação casa x carro etc.)
export function caixasCruzam(a, b) {
  return Math.abs(a.s - b.s) < a.meiaS + b.meiaS && Math.abs(a.t - b.t) < a.meiaT + b.meiaT;
}

// Colisão no mundo XZ (v15, modo cidade): caixas alinhadas aos eixos
// {x,z,meiaX,meiaZ,tipo}. Mesma resolução por eixo separado da pista.
export function criarColisoresMundo() {
  const lista = [];
  return {
    lista,
    registrar(colisor) { if (colisor) lista.push(colisor); return colisor; },
    registrarVarios(colisores) { for (const c of colisores ?? []) lista.push(c); },
    testar(x, z, raio = 0.35) {
      for (const c of lista) {
        if (Math.abs(x - c.x) < c.meiaX + raio && Math.abs(z - c.z) < c.meiaZ + raio) return c;
      }
      return null;
    },
    resolver(x0, z0, x1, z1, raio = 0.35) {
      let atingido = null;
      let x = x1, z = z0;
      const hitX = this.testar(x, z, raio);
      if (hitX) { atingido = hitX; x = x0; }
      z = z1;
      const hitZ = this.testar(x, z, raio);
      if (hitZ) { atingido = atingido ?? hitZ; z = z0; }
      return { x, z, atingido };
    },
  };
}
