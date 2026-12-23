# Guia Visual e Detalhe de Itens — Estilo "Corrida Animada" (Híbrido 2D + 3D PBR)

Especificações extraídas em `720p` das referências oficiais (`wf8-Bq5qJLQ` — Max Verstappen; `Q-d6DKobwdc` — Ayrton Senna).

## 1. Anatomia Exata dos Personagens 2D no Espaço 3D
1. **Cabeça Oval + Vinheta Interna de Pele (Assinatura Visual):**
   - Proporção da cabeça `rx:ry ≈ 1.0 : 1.04`, contorno preto/ameixa espesso (`#171114`, `~10–12 px` em canvas `640x1024`).
   - **Nunca pinte a pele chapada:** use um `radialGradient` suave indo do tom claro no centro (`#F2D5B8` / `#C68E65` / `#8D5838`) para um tom ~14% mais escuro/quente na borda interna (`#D3A982` / `#9E6B47`). Isso dá volume 2.5D imediato ao rosto!
2. **Olhos, Pálpebras, Sobrancelhas, Nariz e Boca:**
   - **Olhos semicerrados por padrão:** esclera branca oval com contorno escuro + **pálpebra superior da cor da pele cortando ~30% do topo do olho** com linha horizontal firme (cria a expressão confiante/focada clássica do canal; só abra 100% em choque/pânico!).
   - **Nariz curvo minimalista:** pequeno arco `∪` ou `⊂` centralizado logo abaixo da linha dos olhos.
   - **Expressões obrigatórias:**
     - `focused` / `smirk`: pálpebra semicerrada + sorriso lateral assimétrico.
     - `sad` / `worried`: sobrancelhas caídas nas pontas externas + boca ondulada trêmula (`〰`).
     - `strained` / `exhausted`: olhos fechados em `> <`, dentes cerrados ou gotas de suor (ex.: Senna saindo carregado do carro).
     - `shout`: boca oval aberta escura + sobrancelhas arqueadas (ex.: grito no rádio).
3. **Macacão Vetorial + Membros Stick + Reflexo no Piso:**
   - Tronco em cápsula vertical (`largura ≈ 0.62 × largura da cabeça`) com cores reais da equipe, faixa peitoral, cinto escuro, **patches retangulares nítidos de patrocinadores** (`TORO ROSSO`, `Red Bull`, `Marlboro`, `TOLEMAN`, `Shell`, `HONDA`) e **mini-bandeira nacional** no peito.
   - Braços e pernas em traço preto uniforme (`stick limbs`), mãos em bolinha preta e pés horizontais simples.
   - **Integração física no 3D:** sombra elíptica escura sob os pés **E reflexo invertido no piso** quando estiver sobre pista molhada ou garagem espelhada (`Reflector`).
4. **Multidão nas Arquibancadas 3D:**
   - Fileiras de mini-personagens 2D nas cores da torcida (ex.: verde/amarelo em Interlagos, vermelho em Monza, laranja da Red Bull) agitando bandeiras.

5. **Reestudo 02/12/2026: detalhes vistos nas folhas:**
   - **Rivais e equipe com tons de pele e cabelo variados** (Hamilton, mecânicos), sempre com a mesma construção bean-head.
   - **Mecânicos 2D em volta do carro 3D** no pit stop (6–8 figuras de macacão da equipe, olhando para o carro).
   - **Expressão de esforço `> <` com dentes cerrados** (Senna no carro em Mônaco) e **olhos fechados sorrindo** (criança no kart do callback).
   - **Pódio 3D com números `1 2 3`**: personagens 2D em cima, troféu dourado com brilho, confete.
   - **Objeto-símbolo para tragédia**: capacete 3D do piloto pousado no chão sobre a bandeira, cenário cinza e vazio.

## 2. Cenários, Carros e Props 3D (Nível de Acabamento)

| Elemento | Especificação "Corrida Animada" |
|---|---|
| **Piso com Reflexo Planar (`Reflector`)** | **Obrigatório** em corridas na chuva (Mônaco 1984, Interlagos 1991/2024) e dentro de garagens (`McLAREN`, `Red Bull`, `TORO ROSSO`). O chão reflete os carros 3D, os personagens 2D e as faixas de LED do teto. |
| **Carros de F1 e Karts** | Monocoque afilado, sidepods esculpidos, asas dianteira/traseira multi-elemento com endplates, braços de suspensão pretos, capacete com viseira espelhada, pneus com anel lateral colorido ou marca (`GOODYEAR` / `PIRELLI`) e luz traseira vermelha emissiva piscando na chuva. |
| **Documentos Físicos + Carimbo Vermelho** | Livro aberto da FIA sobre mesa de madeira (`SUPERLICENÇA • Art. 5`) ou carteira de motorista na tela recebendo um **`X` vermelho** ou **carimbo retangular vermelho batendo com impacto** (`18 ANOS`, `O MAIS NOVO A VENCER`). |
| **Cenas Cotidianas de Origem** | Posto de gasolina 3D à noite/tarde com colunas brancas, bombas e van branca 3D indo embora; quarto infantil com pôsteres (`GO FAST!`) e capacete na cômoda; jornal impresso erguido acima da cabeça (`LE MONDE DU SPORT: SENNA!`). |
| **Circuitos Reconhecíveis** | Sempre incluir **1 marco visual inconfundível do GP**: barco/porto e prédios em Mônaco, roda-gigante em Suzuka/Singapura, pórtico verde-amarelo `INTERLAGOS` + zebras verde/amarelo/branco no Brasil, iluminação noturna + hotel/torres em Abu Dhabi, tela de proteção metálica (`catch-fence`) curvada acompanhando a pista. |
| **Clima e Partículas** | Chuva com traços diagonais translúcidos + **spray de água cinza-claro atrás dos pneus traseiros**; confete dourado no pódio/título. |
