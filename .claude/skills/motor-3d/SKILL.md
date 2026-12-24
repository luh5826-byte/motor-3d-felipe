---
name: motor-3d
description: Use sempre que o Felipe pedir jogo 3D ou gráfico realista. O gráfico vem pronto do Motor Gráfico 3D dele via criarCena3D — nunca recriar luz, terreno, vegetação ou materiais do zero, nunca simplificar o padrão. Não usar em jogo idle (2.5D).
---

# Motor Gráfico 3D do Felipe (v14)

Pediu **jogo 3D** → usar este motor. O usuário só fala "cria um jogo 3D"
e, ao abrir, o gráfico já está no padrão realista dele.

## Como usar

1. Copiar `engine/` + `assets/` + `template/` deste repositório como base
   do jogo novo, ou `npm install three github:luh5826-byte/motor-3d-felipe`.
2. O jogo entra só com lógica, personagem, regras e telas próprias:

```js
import { criarCena3D, criarControles, criarRider, CSS_HUD } from 'motor-3d-felipe';
const cena = await criarCena3D({ canvas, assetsUrl: '../assets' });
// no loop: cena.quadro(dt, posicaoDoJogador);
```

3. Rodar: `npm install && npm run build && npm run dev`
   (template em http://127.0.0.1:8931/template/).

## Piso gráfico (nunca menos)

Cena 3D real, PBR real (cor+normal+rugosidade), luz/sombra de fim de
tarde sem efeito de sol lavando, cenário denso e irregular, vegetação
detalhada, terreno contínuo sem fresta, HUD minimalista. Nada chapado,
nada low-poly limpinho. Jogo idle é 2.5D e não usa o motor.

## Regras

- WebGPU primeiro, fallback WebGL automático, selo de modo. Nunca tela preta.
- Manter tudo das versões anteriores, melhorar por cima; regressão não entrega.
- Nada flutuando nem atravessando: casas assentadas, colisão por módulo.
- GLB de terceiro só com o "filtro nosso" (mesma luz, sombra, poeira,
  escala, assentamento) e créditos/licença em txt fora da interface.
- Carros não são prioridade; luz, material e cenário são.
- Prévia em screenshot real do código rodando, conferido abrindo a imagem.
- Controle/FPS só o Felipe valida no Poco X7 Pro.
- Assets CC0 do Poly Haven em `assets/` (ver `assets/CREDITOS.md`). Os
  binários não vão no clone: antes de criar o jogo, baixar
  `motor-3d-assets-v14.zip` da release v14
  (`gh release download v14 --repo luh5826-byte/motor-3d-felipe` ou
  https://github.com/luh5826-byte/motor-3d-felipe/releases/tag/v14),
  conferir SHA-256 `3744a463f0cef3da47ae23980900bdfd71fb49a7ace3fc2a2ab0140c124b6ad8`
  e extrair na raiz gerando `assets/`. Sem eles o motor abre com
  procedurais de reserva; qualidade completa pede o pacote.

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
