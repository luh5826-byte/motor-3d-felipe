// Renderer: WebGPU primeiro, fallback WebGL automático. Nunca tela preta.
// O selo de modo mostra a verdade: se o WebGPURenderer cair pro backend
// WebGL sozinho, rotula "WebGL (fallback)".
import * as THREE from 'three';
import { WebGPURenderer } from 'three/webgpu';

export async function criarRenderer(canvas, opcoes = {}) {
  const forcar = opcoes.forcar; // 'webgl' força o fallback (teste/captura)
  if (forcar !== 'webgl' && navigator.gpu) {
    try {
      const comTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) =>
        setTimeout(() => rej(new Error('timeout WebGPU')), ms))]);
      const adapter = await comTimeout(navigator.gpu.requestAdapter(), 3500);
      if (!adapter) throw new Error('sem adapter WebGPU');
      const r = new WebGPURenderer({ canvas, antialias: true });
      await comTimeout(r.init(), 6000);
      const modo = (r.backend && r.backend.isWebGPUBackend) ? 'WebGPU' : 'WebGL (fallback)';
      return { renderer: r, modo };
    } catch (e) { console.warn('WebGPU falhou, usando WebGL:', e); }
  }
  return {
    // foto: preserveDrawingBuffer só pra captura de QA (canvas.toDataURL);
    // fora de captura fica desligado pelo custo de memória/cópia
    renderer: new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance',
      preserveDrawingBuffer: !!opcoes.foto }),
    modo: 'WebGL (fallback)',
  };
}

export function configurarRenderer(renderer, largura, altura, pixelRatioMax = 2.0) {
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, pixelRatioMax));
  renderer.setSize(largura, altura);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; // curva de filme
  renderer.toneMappingExposure = 0.92; // o do jogo (v5)
  if ('outputColorSpace' in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;
}
