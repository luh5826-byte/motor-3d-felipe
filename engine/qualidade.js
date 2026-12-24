// Perfil alto padrão (Poco X7 Pro 12 GB / Mali-G720) com queda automática
// de qualidade se o FPS cair: primeiro pixelRatio, depois densidade da
// vegetação instanciada. Sobe de volta se sobrar folga.
export class QualidadeAdaptativa {
  constructor(renderer, opcoes = {}) {
    this.renderer = renderer;
    this.pixelRatioMax = opcoes.pixelRatioMax ?? 2.0;
    this.pixelRatio = Math.min(devicePixelRatio || 1, this.pixelRatioMax);
    this.malhasDensidade = []; // {mesh, total} instanciadas que podem encolher
    this.fracaoDensidade = 1;
    this.tempoRuim = 0; this.tempoBom = 0; this.fps = 60;
  }
  registrarDensidade(mesh) {
    this.malhasDensidade.push({ mesh, total: mesh.count });
  }
  aplicar() {
    this.renderer.setPixelRatio(this.pixelRatio);
    for (const { mesh, total } of this.malhasDensidade)
      mesh.count = Math.max(1, Math.floor(total * this.fracaoDensidade));
  }
  atualizar(dt) {
    if (dt <= 0) return;
    this.fps = this.fps * 0.95 + (1 / dt) * 0.05;
    if (this.fps < 42) { this.tempoRuim += dt; this.tempoBom = 0; }
    else if (this.fps > 57) { this.tempoBom += dt; this.tempoRuim = 0; }
    else { this.tempoRuim = 0; this.tempoBom = 0; }
    if (this.tempoRuim > 2.5) {
      this.tempoRuim = 0;
      if (this.pixelRatio > 1.0) this.pixelRatio = Math.max(1.0, this.pixelRatio - 0.25);
      else if (this.fracaoDensidade > 0.45) this.fracaoDensidade -= 0.18;
      else return;
      this.aplicar();
    } else if (this.tempoBom > 6) {
      this.tempoBom = 0;
      const teto = Math.min(devicePixelRatio || 1, this.pixelRatioMax);
      if (this.fracaoDensidade < 1) this.fracaoDensidade = Math.min(1, this.fracaoDensidade + 0.18);
      else if (this.pixelRatio < teto) this.pixelRatio = Math.min(teto, this.pixelRatio + 0.25);
      else return;
      this.aplicar();
    }
  }
}
