# Guia de qualidade — padrão 3D do Felipe

O piso é a **v5 do Descida do Sol** (`qa/descida-v5.png` + `menu-v5.png`
do jogo) — "nunca menos que ela", em todos os pontos. Este guia é como não
cair abaixo dele. Regressão não entrega: captura nova sempre comparada lado
a lado com a v5 e com a meta (`qa/meta-cidade.webp`); abaixo em qualquer
ponto = defeito, corrige a causa antes de mostrar. O motor nunca fica
abaixo do jogo: melhoria do jogo entra no motor na mesma passada.

## Luz
- Sol baixo (8–15°), quente (0xffa860), sombra longa 2048 centrada no jogador.
- Hemisphere céu frio / chão quente + rebate frio sem sombra.
- Névoa exponencial leve = perspectiva aérea (longe esfria/clareia).
- ACES + exposição ~1.12. HDRI de pôr do sol como ambiente (intensidade ~0.55).
- **Sem efeito de sol**: nada de glow/bloom/halo lavando a imagem (ordem dele).

## Materiais
- PBR real CC0 (cor + normal + rugosidade) em tudo que a câmera vê de perto.
- Asfalto poroso: agregado fino no normal (repeat 4x), trinca, remendo,
  faixa gasta desenhada por cima do difuso real.
- Madeira com veio e nós (cerca, postes, casa). Rocha no barranco íngreme.
- Variação de cor em 3 escalas (mancha larga, textura média, grão fino)
  pra matar repetição visível. Anisotropia 8–16.

## Terreno e montanhas
- Heightmap ridged/fbm com warp: crista e vale irregulares. **Nunca cone,
  nunca triângulo liso de uma cor** (reprovação direta dele).
- Mistura por inclinação/altura na cor do vértice: íngreme = rocha,
  suave = mato seco, vale = vegetação escura, beira do mar = areia.
- Terreno encosta na estrada sem fresta (altura zero junto ao acostamento).

## Vegetação e props
- Instancing denso e irregular na beira da pista: árvore com copa de cards
  alpha (folha fina, borda vazada, ponta quente de sol), tronco com casca,
  arbusto, capim em milhares, rocha deformada enterrada um terço.
- Variação de escala/rotação/tom em tudo. Sombra de contato onde encosta.

## Água e poeira
- Mar com textura de ondas, normal animado, roughness baixa pro brilho do céu.
- Poeira fina em pool, macia, pegando a luz quente, na derrapagem.

## Pós e câmera
- Vinheta + grão quase invisíveis; FOV abre com a velocidade.
- HUD minimalista tipo filme, tipografia fina, nada de HUD mobile colorido.

## Perfis de qualidade
- **Alto (padrão)**: Poco X7 Pro 12 GB/Mali-G720 — sombra 2048, cenário
  denso, pixelRatio até 2.0, WebGPU primeiro.
- **Queda automática**: FPS < 42 sustentado → baixa pixelRatio, depois a
  densidade da vegetação. Sobe de volta com folga.
- **Fallback**: sem WebGPU no aparelho → WebGL automático, selo mostra o modo.
  Nunca tela preta.

## Checklist anti-artificial (conferir no print real antes de entregar)
- [ ] Nenhuma montanha/terreno como cone ou triângulo liso
- [ ] Nada flutuando (casa, pedra, poste assentados, com sombra de contato)
- [ ] Nada atravessando cerca, guard-rail, casa ou pista
- [ ] Sem efeito/brilho de sol lavando a imagem
- [ ] Árvore não é cone/esfera/bloco escuro; copa tem folha e luz na borda
- [ ] Estrada não é limpa demais: agregado, trinca, remendo, faixa gasta
- [ ] Terreno sem fresta com a estrada e sem faixa estranha no acostamento
- [ ] HUD minimalista, nada sobreposto, tela que abre fecha
- [ ] Print é screenshot real do código rodando, conferido abrindo a imagem
- [ ] Comparado com a referência (Descida do Sol v5/v6): onde ainda está longe?
