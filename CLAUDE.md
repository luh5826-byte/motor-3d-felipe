# Motor Gráfico 3D do Felipe — instruções para IAs de código

Este repositório é um **motor gráfico 3D reutilizável**. A regra central:

> Pediu jogo 3D → usar este motor via `criarCena3D`. Nunca recriar
> gráfico do zero, nunca simplificar o padrão.

## Como usar

```bash
npm install
npm run build   # compila template/main.js -> template/bundle.js
npm run dev     # serve em http://127.0.0.1:8931/template/
```

No jogo novo, copie `engine/` + `assets/` + `template/` como base ou instale:

```bash
npm install three github:luh5826-byte/motor-3d-felipe
```

```js
import { criarCena3D, criarControles, criarRider, CSS_HUD } from 'motor-3d-felipe';

const cena = await criarCena3D({ canvas, assetsUrl: '../assets' });
// no loop: cena.quadro(dt, posicaoDoJogador);
```

O jogo entra só com lógica, personagem, regras e telas próprias. Luz, PBR,
terreno, montanhas, vegetação, vila, rua, carros, mobiliário, mar, poeira,
colisão e qualidade adaptativa vêm prontos do motor.

## Escolha do modo (v15 — regra dura)

O motor tem DOIS modos. Escolha pelo pedido, nunca pelo hábito:

- Pediu **cidade, mundo aberto urbano, bairro, ruas/prédios** →
  `criarCena3D({ canvas, assetsUrl, modo: 'cidade' })` — grade de ruas
  cruzando, quarteirões, prédios com comércio no térreo, cruzamentos
  com faixa e semáforo, calçadas, carros estacionados, colisão no
  mundo XZ (`cena.cidade.colisores.resolver(x0,z0,x1,z1,raio)`).
  Template: `template-cidade/` (`npm run build:cidade`).
- Pediu **descida, estrada, costa, longboard, vila costeira** →
  `criarCena3D({ canvas, assetsUrl })` (modo estrada, padrão).

**Nunca entregar a estrada costeira renomeada como cidade.** Se o
pedido é cidade e a cena tem uma rua só descendo pro mar, está errado:
troque o modo, não o nome.

## Horário e clima (v15)

- `horario: 'manha' | 'amanhecer' | 'fim-de-tarde' | 'noite'` em
  `criarCena3D` (vale pros dois modos). Padrão: **fim de tarde**.
  Escolha conforme o pedido: manhã/dia claro = `manha`, nascer do sol =
  `amanhecer`, pôr do sol/fim de tarde = padrão, noite = `noite`
  (janela/poste acesos). Sem efeito de sol lavando em nenhum.
- `clima: 'chuva' | 'limpo'` — padrão **limpo/seco**, sem chuva e sem
  asfalto molhado/espelhado. Chuva (partículas, névoa fechada, asfalto
  molhado reflexivo) **só quando o pedido mencionar chuva** ou clima
  chuvoso. Combinável com qualquer horário e modo.

## Trânsito, som e toldo (v15.1)

- Modo cidade tem **trânsito vivo**: carros andando pela grade
  respeitando o semáforo (verde anda, amarelo para se der, vermelho
  para antes da faixa, fila atrás), virando nos cruzamentos.
  Estado em `cena.cidade.transito` (`carros`,
  `estadoSemaforo(horiz)`, `estatisticas`). Não recrie trânsito nem
  semáforo por fora; desligar só com `cidade: { transito: false }`.
- **Som urbano** gerado por código: `criarSomCidade(cena.cidade)`,
  `som.iniciar()` no clique de começar (autoplay), `som.atualizar(dt,
  posicaoJogador)` no loop — ambiente, motor dos carros próximos,
  buzina e clique do semáforo de pedestre. Sem asset externo.
- **Toldo de comércio** é tecido listrado gasto com caimento, babado
  e estrutura metálica, sempre **abaixo da placa** — placa legível,
  nunca tampada por toldo/sacada. Vale cidade e estrada.

## Padrão gráfico (piso, nunca menos)

- Cena 3D real, materiais PBR reais (cor + normal + rugosidade).
- Luz/sombra coerentes de fim de tarde, sem efeito de sol lavando a imagem.
- Cenário denso e irregular, vegetação com folhagem detalhada, terreno
  contínuo sem fresta, HUD minimalista.
- Nada de cor chapada, low-poly limpinho, árvore cone/esfera/bloco ou
  terreno liso de uma cor. Se parecer "jogo mobile genérico", está errado:
  corrigir a causa (material/luz/densidade), não entregar.
- Jogo **idle** é 2.5D e **não** usa este motor.

## Regras que não se quebram

- WebGPU primeiro, fallback WebGL automático, selo de modo visível.
  Nunca tela preta.
- Manter tudo das versões anteriores e melhorar por cima: regressão não
  entrega. Comparar com a versão anterior antes de fechar.
- Nada flutuando, nada atravessando nada: casas assentadas no terreno,
  props fora de cerca/pista, colisão registrada por módulo.
- Modelo GLB de terceiro só com o "filtro nosso": mesma luz de fim de
  tarde, cor/grade, sombra projetada e de contato, poeira/desgaste, escala
  e assentamento — pra pertencer à cena, não parecer colado. Créditos e
  licença em arquivo txt, fora da interface.
- Carros não são prioridade de realismo; cenário, luz e material são.
- Prévia é screenshot **real** do código rodando, aberto e conferido,
  comparado com a referência antes de entregar. Imagem gerada não é prévia.
- Controle, sensibilidade e FPS só o Felipe valida no aparelho
  (Poco X7 Pro 12 GB). Screenshot/headless não declara isso resolvido.
- Assets em `assets/` são CC0 do Poly Haven (ver `assets/CREDITOS.md`).
  Os binários (~32 MB) não vão no clone: **antes de criar qualquer jogo
  3D**, baixe `motor-3d-assets-v14.zip` da release v14
  (`gh release download v14 --repo luh5826-byte/motor-3d-felipe` ou
  https://github.com/luh5826-byte/motor-3d-felipe/releases/tag/v14),
  confira o SHA-256 `3744a463f0cef3da47ae23980900bdfd71fb49a7ace3fc2a2ab0140c124b6ad8`
  (`sha256sum -c`) e extraia na raiz do repositório, gerando `assets/`.
  Sem eles o motor abre com procedurais de reserva, mas a qualidade
  completa pede o pacote.
- Nunca colocar chave, token, keystore ou senha neste repositório.

## Estrutura

```
engine/    núcleo reutilizável (módulos ES, API simples)
template/  joguinho mínimo que prova o motor
assets/    PBR CC0 (ver assets/CREDITOS.md)
docs/      guia de qualidade
tools/     captura de screenshot real headless
```
