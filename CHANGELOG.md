# Changelog

## v15.1 — toldo realista, trânsito e som

- Toldo de comércio refeito (`engine/toldo.js`): tecido listrado
  gasto/desbotado com costura e sujeira, caimento curvo com ondulação,
  babado frontal, barra e braços metálicos, sombra projetada — sempre
  abaixo da placa, nome legível (cidade e estrada).
- Trânsito vivo no modo cidade: 16 carros instanciados andando pela
  grade, respeitando semáforo por eixo (verde anda, amarelo para se
  der, vermelho para antes da faixa, fila), virando nos cruzamentos
  sem cortar quarteirão. Autoteste `tools/validar-transito.mjs`.
- Som urbano por código (`engine/som-cidade.js`): ambiente, motor dos
  carros próximos, buzina e clique do semáforo de pedestre; liga no
  gesto de começar, botão SOM no template-cidade.

## v15 — modo cidade de verdade

- Novo `engine/cidade.js` + `criarCena3D({ modo: 'cidade' })`: grade de
  ruas cruzando (5x5 cruzamentos), quarteirões com prédios de 2–9
  andares (janela acesa/apagada, sacada, caixa d'água, antena),
  comércio no térreo (vitrine, toldo, placa), faixas de pedestre,
  semáforos que ciclam, calçadas/meio-fio, postes com fios, árvores de
  rua, carros estacionados com filtro nosso, hidrante/orelhão/banco.
  Tudo instanciado; colisão no mundo XZ registrada por módulo.
- `template-cidade/`: andar/skate pela grade com câmera seguindo.
- Instruções pra IA escolherem o modo pelo pedido: cidade/mundo aberto
  urbano = modo cidade; descida/estrada/costa = modo estrada. Nunca
  entregar a estrada renomeada como cidade.
- Horários do dia selecionáveis (`horario`): manhã clara, amanhecer,
  fim de tarde (padrão, intacto) e noite com janela/poste acesos.
- Clima selecionável (`clima`): padrão limpo/seco, sem asfalto molhado;
  `chuva` liga partículas, névoa fechada e asfalto molhado reflexivo.
- Modo estrada intacto (sem regressão). Assets da release v14 servem.

## v14 — correções do teste no aparelho

- Casas assentadas no terreno (53 conferidas, 0 flutuando) e fora da
  faixa de carros/calçada (0 cruzamentos).
- Sistema de colisão por módulo (129 colisores): bater forte derruba,
  devagar para; vale de skate e a pé.
- Aceleração real (arrasto corrigido; tuck perceptível, ~65 km/h em
  simulação) e botão QUEDA com física completa do personagem.
- Descer do skate e andar pela cidade; arrastar a tela pra olhar o cenário.
- Cones de volta tombando ao bater; marca de roda e poeira no slide.
- Pedras realistas sem quartzo branco; fim do asfalto com queda no
  mato e na água, sem teleporte.
- Tecido da roupa proporcional à velocidade real.
- Orelhão, hidrante e bicicleta como módulo de detalhe de rua.
- Arquivos de compatibilidade com IA: AGENTS.md, CLAUDE.md, GEMINI.md e
  skill em .claude/skills/motor-3d/.

## v8–v13 (resumo)

Céu sem lavado e mar sem faixa branca (v8), rider animado com tecido
(v9), comércio e sacada (v10), carros e onda/swash (v11), mobiliário de
rua (v12), copa em primeiro plano e queda do rider (v13). Cada versão
por cima da anterior, sem regressão, piso gráfico definido na v5 do
Descida do Sol.
