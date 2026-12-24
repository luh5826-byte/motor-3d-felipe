// Motor Gráfico 3D do Felipe — ponto de entrada público.
// Padrão "3D" dele: realismo do Descida do Sol. Idle é "2.5D" e NÃO usa isto.
export { criarCena3D } from './cena3d.js';
export { criarRenderer, configurarRenderer } from './renderer.js';
export { criarLuzFimDeTarde, aplicarCeuHDRI, DIRECAO_SOL, HORARIOS } from './luz.js';
export { criarMateriais, aplicarPBRCC0, texturaCanvas, texturaFolhagem, texturaCapim } from './materiais.js';
export { Estrada, criarEstradaCosteira } from './estrada.js';
export { criarMontanha, criarMontanhasPadrao, criarTerrenoEstrada } from './terreno.js';
export { criarVegetacao, instanciar } from './vegetacao.js';
export { criarMar } from './agua.js';
export { criarCasas } from './casas.js';
export { criarRuaVila } from './rua.js';
export { criarCarros } from './carros.js';
export { criarMobiliario } from './mobiliario.js';
export { criarDetalheRua } from './detalhe-rua.js';
export { criarRider } from './personagem.js';
export { Poeira } from './poeira.js';
export { criarControles, criarJoystick, criarCameraArrasto, CSS_HUD } from './controles.js';
export { criarColisores, criarColisoresMundo, caixasCruzam } from './colisao.js';
export { criarCidade } from './cidade.js';
export { geoToldo, geoBabado, matToldo, texToldo } from './toldo.js';
export { criarSomCidade } from './som-cidade.js';
export { criarChuva } from './clima.js';
export { criarMarcasRoda } from './marcas.js';
export { QualidadeAdaptativa } from './qualidade.js';
export * from './util.js';
