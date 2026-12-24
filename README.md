# Motor Gráfico 3D do Felipe

Motor gráfico 3D reutilizável. A ideia: ao instalar, o gráfico já fica
nesta qualidade — o usuário só fala **"cria um jogo 3D"** e, quando abre,
os gráficos já estão assim. Extraído do Descida do Sol (longboard costeiro
ao pôr do sol), o jogo que definiu o padrão. Versão atual: **v15** (modo cidade).

## Prompt pronto pra colar em qualquer IA

Claude Code, Antigravity ou outra IA de código, dentro da pasta clonada:

> Leia o AGENTS.md deste repositório e crie um jogo 3D usando o motor
> gráfico dele via `criarCena3D`. Não recrie luz, terreno, vegetação nem
> materiais do zero e não simplifique o padrão: PBR real, luz de fim de
> tarde, cenário denso, HUD minimalista, nada chapado/low-poly. O jogo
> entra só com lógica, personagem e regras. Mostre prévia em screenshot
> real do código rodando antes de entregar.

Claude normal (site): conecte este repositório do GitHub ao projeto (ou
suba o ZIP como conhecimento) e cole o mesmo prompt. As instruções estão
em `AGENTS.md` / `CLAUDE.md` / `GEMINI.md` e na skill
`.claude/skills/motor-3d/SKILL.md`, todas com a mesma regra central.

## Como usar

```bash
npm install        # three + esbuild
npm run build      # compila o template pra template/bundle.js
npm run dev        # serve em http://127.0.0.1:8931/template/
```

Ou instale direto do GitHub em outro projeto:

```bash
npm install three github:luh5826-byte/motor-3d-felipe
```

```js
import { criarCena3D, criarControles, criarRider, CSS_HUD } from 'motor-3d-felipe';

const cena = await criarCena3D({ canvas, assetsUrl: '../assets' });
// cidade/mundo aberto urbano: modo: 'cidade' (grade de ruas, prédios,
// comércio, semáforos; colisão em cena.cidade.colisores, mundo XZ)
const cenaCidade = await criarCena3D({ canvas, assetsUrl: '../assets', modo: 'cidade' });
// horário: 'manha' | 'amanhecer' | 'fim-de-tarde' (padrão) | 'noite'
// clima: 'limpo' (padrão, seco) | 'chuva' (só se o pedido mencionar chuva)
const cenaManha = await criarCena3D({ canvas, assetsUrl: '../assets', modo: 'cidade', horario: 'manha' });
// cena.scene / cena.camera / cena.estrada / cena.modo (GPU)
// no loop: cena.quadro(dt, posicaoDoJogador);
```

O jogo entra só com lógica, personagem e regras. Luz, PBR, terreno,
montanhas, vegetação, vila com comércio, rua (calçada/postes/muros),
carros, mobiliário de rua, orelhão/hidrante/bicicleta, mar com onda,
poeira, marca de roda, colisão, queda do personagem e qualidade
adaptativa vêm prontos. WebGPU primeiro, fallback WebGL automático com
selo de modo — nunca tela preta.

## Padrão gráfico (piso, nunca menos)

- **3D** = cena 3D real, materiais PBR reais (cor+normal+rugosidade),
  luz/sombra coerentes de fim de tarde sem efeito de sol lavando, cenário
  denso e irregular, vegetação detalhada, terreno contínuo sem fresta,
  HUD minimalista. Nada de cor chapada nem low-poly limpinho.
- **2.5D** = gráfico dos jogos idle. Jogo idle não usa este motor.
- Manter tudo das versões anteriores e melhorar por cima; regressão não
  entrega. Nada flutuando, nada atravessando nada.
- GLB de terceiro só com o "filtro nosso" (mesma luz, sombra, poeira,
  escala e assentamento), créditos em txt fora da interface.

## Estrutura

```
engine/     núcleo reutilizável (módulos ES, API simples)
  cena3d.js      criarCena3D() — monta tudo (modo estrada ou cidade)
  cidade.js      modo cidade: grade, prédios/comércio, semáforos + trânsito vivo respeitando o sinal
  toldo.js       toldo de tecido listrado gasto c/ babado/estrutura, abaixo da placa
  som-cidade.js  som urbano por código (ambiente/motor/buzina/clique do semáforo)
  clima.js       chuva opcional (padrão limpo/seco); horários em luz.js
  renderer.js    WebGPU -> fallback WebGL + selo de modo
  luz.js         fim de tarde, sombras, névoa, HDRI
  materiais.js   PBR procedural de reserva + CC0 real por cima
  estrada.js     spline costeira, acostamento, guard-rail, cerca
  terreno.js     montanhas heightmap, terreno sem fresta
  vegetacao.js   árvores/arbustos/capim/rochas instanciados
  agua.js        mar com ondas, espuma e swash na beira
  casas.js       vila de madeira, sacada e comércio, assentada no terreno
  rua.js         calçada/meio-fio, postes com fios, muros
  carros.js      carros estacionados com filtro nosso
  mobiliario.js  ponto de ônibus, banca, placa, banco, lixeira, faixa
  detalhe-rua.js orelhão, hidrante, bicicleta encostada
  colisao.js     colisores por módulo (bater derruba/para)
  personagem.js  rider animado, queda, tecido proporcional à velocidade
  marcas.js      marca de roda no asfalto
  poeira.js      partículas finas de derrapagem
  controles.js   toque + teclado, HUD minimalista
  qualidade.js   perfil alto com queda automática se o FPS cair
template/   joguinho mínimo do modo estrada (descer, andar, cair, olhar)
template-cidade/  joguinho mínimo do modo cidade (andar/skate pela grade)
assets/     PBR CC0 do Poly Haven (ver assets/CREDITOS.md)
docs/       guia de qualidade
tools/      captura de screenshot real headless
AGENTS.md / CLAUDE.md / GEMINI.md   instruções pras IAs de código
.claude/skills/motor-3d/SKILL.md    skill instalável
```

## Assets

Texturas e HDRI em `assets/` são CC0 do Poly Haven (créditos e links em
`assets/CREDITOS.md`).

Os binários (~32 MB) não vão no clone: estão na **release v14**. Antes de
criar qualquer jogo 3D, baixe e extraia na raiz do repositório (gera
`assets/`), conferindo o SHA-256:

```bash
gh release download v14 --repo luh5826-byte/motor-3d-felipe --pattern 'motor-3d-assets-v14.zip'
# ou baixe pelo link: https://github.com/luh5826-byte/motor-3d-felipe/releases/tag/v14
echo "3744a463f0cef3da47ae23980900bdfd71fb49a7ace3fc2a2ab0140c124b6ad8  motor-3d-assets-v14.zip" | sha256sum -c -
unzip -o motor-3d-assets-v14.zip   # gera assets/ na raiz
```

Sem os assets o motor abre com materiais procedurais de reserva, mas a
qualidade completa pede o pacote — baixar antes de criar o jogo.

## Alvo

Poco X7 Pro 12 GB / Mali-G720 como perfil alto padrão (sombra 2048,
cenário denso, pixelRatio até 2.0), queda automática de qualidade se o
FPS cair, fallback WebGL se o WebGPU não ligar. Controle e FPS só o
Felipe valida no aparelho.

## Licenças

- Código do motor e do template: original do Felipe (ver `LICENSE`).
- Three.js: MIT.
- Texturas/HDRI: CC0 do Poly Haven (ver `assets/CREDITOS.md`).
- Nada copiado de jogo de terceiro; referências são só de nível visual.
