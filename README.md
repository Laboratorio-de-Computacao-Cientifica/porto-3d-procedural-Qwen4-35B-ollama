## Caracterização do experimento

Este projeto constitui uma prova de conceito (*Proof of Concept — PoC*) realizada em 23/12/2026 e destinada a avaliar a capacidade de um modelo de linguagem de grande escala (*Large Language Model — LLM*) no desenvolvimento de aplicações web tridimensionais por meio de técnicas de **modelagem e programação procedural**.

O experimento utilizou o modelo **Qwen4 35B** como agente de apoio ao processo de desenvolvimento, incluindo a geração, estruturação e implementação de código para construção de um ambiente 3D interativo executado diretamente no navegador.

A aplicação consiste em uma simulação procedural de um ambiente portuário industrial, contemplando a composição geométrica de elementos tridimensionais, como navio porta-contêineres, guindastes, estruturas operacionais e veículos de apoio. Também foram implementados mecanismos de animação, movimentação de componentes, iluminação e interação com a cena.

Do ponto de vista técnico, o estudo busca avaliar a aplicabilidade de modelos de IA na geração de aplicações gráficas interativas, especialmente quanto à capacidade de produzir estruturas geométricas por código, implementar comportamentos dinâmicos e integrar diferentes componentes de uma aplicação 3D para a web.


### Considerações

O experimento demonstra uma aplicação prática do desenvolvimento assistido por IA na construção de ambientes tridimensionais procedurais para a web. Além da avaliação funcional da simulação, a PoC permite observar a relação entre capacidade de geração de código, complexidade da implementação e custo de utilização do modelo.

Os resultados constituem uma referência inicial para estudos posteriores envolvendo engenharia de software assistida por IA, geração procedural de conteúdo 3D e desenvolvimento de aplicações gráficas interativas com baixo custo de prototipagem.

---

# Porto 3D — Simulação Portuária Industrial Procedural

Aplicação web que constrói, anima e simula um terminal portuário de contêineres **100% proceduralmente** — sem modelos 3D externos, sem texturas baixadas, sem engines comerciais. Toda a geometria (navio, guindaste STS, contêineres, veículos, edificações, água) é gerada por código em TypeScript + Three.js, executando diretamente no navegador.

Projeto prova de conceito (PoC) para avaliar modelagem 3D procedural, renderização em tempo real, animação de máquinas industriais, simulação logística e interação humana em ambientes 3D.

## Screenshots reais

Capturados da aplicação em execução (Playwright + Chromium, WebGL), às **12:00 com céu limpo**. Não são imagens de referência — são resultados da implementação. O script `npm run capture` regenera todas as capturas.

### Composição geral

| Visão geral | Vista aérea | Isométrica (maquete) |
|---|---|---|
| ![Visão geral](./public/screenshots/01-visao-geral.png) | ![Vista aérea](./public/screenshots/02-vista-aerea.png) | ![Isométrica](./public/screenshots/19-isometrica.png) |

### Navio no mar

| Atracado ao cais | Visto do mar aberto | Proa |
|---|---|---|
| ![Navio no mar](./public/screenshots/03-navio-no-mar.png) | ![Do mar](./public/screenshots/04-navio-do-mar.png) | ![Proa](./public/screenshots/05-proa.png) |

| Superestrutura de popa | Contêineres no convés |
|---|---|
| ![Popa](./public/screenshots/06-popa.png) | ![Convés](./public/screenshots/07-conves.png) |

### Guindaste STS

| Estrutura treliçada | Visto do pátio | Ciclo de carga (spreader/trolley) |
|---|---|---|
| ![Guindaste](./public/screenshots/08-guindaste.png) | ![Do pátio](./public/screenshots/09-guindaste-do-patio.png) | ![Ciclo](./public/screenshots/10-ciclo-de-carga.png) |

### Pátio logístico e veículos

| Pátio (bloco oeste) | Pátio (bloco leste) | Veículos em rota |
|---|---|---|
| ![Pátio oeste](./public/screenshots/11-patio-oeste.png) | ![Pátio leste](./public/screenshots/12-patio-leste.png) | ![Veículos](./public/screenshots/13-veiculos.png) |

| Veículos no pátio | Armazéns | Portaria e torres |
|---|---|---|
| ![Veículos pátio](./public/screenshots/14-veiculos-patio.png) | ![Armazéns](./public/screenshots/15-armazens.png) | ![Torres](./public/screenshots/16-torres.png) |

### Ambiente marítimo e interação

| Rebocador em manobra | Seleção de objeto | Visão do horizonte |
|---|---|---|
| ![Rebocador](./public/screenshots/17-rebocador.png) | ![Interação](./public/screenshots/18-interacao.png) | ![Horizonte](./public/screenshots/20-horario.png) |

## Funcionalidades

- **Navio porta-contêineres procedural**: casco gerado por lofting de seções transversais (proa afilada, popa diferenciada, linha d'água, bilge), superestrutura de popa com ponte de comando, radar rotativo, chaminé, luzes de navegação piscantes, contêineres empilhados no convés e oscilação sutil de navio atracado.
- **Guindaste STS (ship-to-shore)**: estrutura treliçada de 4 pernas com travamentos em X (geometria mesclada), lança horizontal, apendagem, contrapeso, trolley, spreader e 4 cabos de içamento cujos comprimentos acompanham o ciclo.
- **Ciclo de movimentação de carga**: máquina de estados com 9 fases (aguardar → posicionar → descer → acoplar → elevar → transportar → depositar → desacoplar → recolher), interpolação suave e controle por pausa/velocidade.
- **Pátio logístico**: contêineres empilhados em 1–4 níveis com matriz de ocupação, paleta industrial de 10 cores, texturas de nervuras com identificação alfanumérica, sinalização horizontal (faixas, zebrado, demarcação).
- **Veículos em rota**: caminhões, reach stacker e empilhadeira circulando por curvas Catmull-Rom com orientação pela tangente e rodas girando; rebocador em percurso marítimo; boias com balanço.
- **Ambiente marítimo**: água procedural com shader próprio (ondulação senoidal somada, Fresnel, brilho especular, variação de cor por altura de onda).
- **Ciclo de horário completo (00:00–23:59)**: posição/cor/intensidade solar, céu e neblina coordenados, pôr do sol, modo noturno com luminárias emissivas, janelas iluminadas e faróis.
- **Clima**: limpo, chuva (partículas com deriva de vento) e neblina (densidade de FogExp2).
- **Câmeras**: orbital (OrbitControls), aérea, isométrica (ortográfica — visual de maquete), cinematográfica (curva fechada Catmull-Rom) e de acompanhamento.
- **Interação**: seleção por raycasting com destaque, painel de informações por objeto, duplo clique para centralizar.
- **UI de supervisório industrial**: controles de simulação (play/pause/reset, 0,25x–4x), horário, clima, qualidade gráfica (low/medium/high/ultra), camadas (exibir/ocultar categorias) e indicadores operacionais reais (FPS, draw calls, triângulos, ciclos do guindaste).
- **Reprodutibilidade**: geração determinística por seed (`SeededRandom` mulberry32); a mesma seed produz o mesmo cenário.

## Arquitetura

```mermaid
flowchart TD
    UI["Interface Web<br/>(UI/panels)"] --> APP["Application Controller"]
    APP --> SIM["SimulationManager<br/>(relógio virtual, escala, pausa)"]
    APP --> SCENE["SceneManager<br/>(grupos/camadas)"]
    APP --> CAM["CameraManager<br/>(orbital/aérea/iso/cine/follow)"]
    APP --> INT["InteractionManager<br/>(raycaster, seleção)"]

    SCENE --> ENT["Entidades procedurais<br/>(ship, crane, containers,<br/>vehicles, buildings, quay)"]
    SIM --> ENT
    INT --> UI

    APP --> RENDER["RenderManager<br/>(WebGL, sombras, bloom)"]
    ENT --> PROC["Fábricas procedurais<br/>(SeededRandom, Geometry,<br/>Material, Texture/Canvas)"]
```

Estrutura de diretórios:

```text
src/
├── main.ts                    # Bootstrap com tratamento de erro
├── app/Application.ts         # Controlador central (ciclo de vida)
├── core/                      # SceneManager, RenderManager, CameraManager,
│                              # SimulationManager, InteractionManager, EventBus
├── procedural/                # SeededRandom, GeometryFactory,
│                              # MaterialFactory, TextureFactory (Canvas)
├── entities/                  # ship/, crane/, container/, vehicles/,
│                              # buildings/, infrastructure/
├── environment/               # Water (shader GLSL), DayNightCycle, Weather
├── ui/                        # ControlPanel, ObjectInspector,
│                              # PerformanceMonitor, HelpPanel
├── config/sceneConfig.ts      # Configuração centralizada (seed, qualidade...)
└── styles/main.css            # Identidade visual de supervisório
```

## Como executar

Requisitos: Node.js ≥ 20 e npm.

```bash
npm install          # instala dependências (three, typescript, vite, vitest, playwright)
npm run dev          # servidor de desenvolvimento (Vite)
npm run build        # typecheck (tsc --noEmit) + build de produção em dist/
npm run preview      # serve o build de produção
npm test             # testes unitários (Vitest)
npm run capture      # captura screenshots reais via Playwright (requer build prévio)
```

### Serviço web em background

```bash
./scripts/start.sh [porta]   # builda se necessário e inicia em background (padrão: 4187)
./scripts/stop.sh            # encerra o serviço
```

O `start.sh` registra o PID em `.porto-web.pid` e o log em `.porto-web.log`; uma segunda tentativa de inicialização é bloqueada enquanto o serviço estiver ativo. O `stop.sh` encerra graciosamente (com força como fallback) e limpa o registro.

Abra a URL exibida pelo Vite; o serviço via `start.sh` usa `http://localhost:4187`. A aplicação não requer internet em tempo de execução — todas as texturas são geradas por Canvas 2D e toda a geometria por código.

## Controles

| Controle | Ação |
|---|---|
| Arrastar (botão esquerdo) | Rotacionar câmera |
| Scroll | Zoom |
| Arrastar (botão direito) | Deslocar câmera |
| Clique simples | Selecionar objeto (painel de informações) |
| Duplo clique | Centralizar câmera no objeto |
| Espaço | Pausar/retomar simulação |
| `1`–`4` | Orbital, aérea, isométrica, cinematográfica |
| `F` | Centralizar seleção |
| `R` | Restaurar câmera orbital |
| `H` | Mostrar/ocultar ajuda |
| `P` | Modo apresentação (oculta painel) |
| `Esc` | Cancelar seleção / sair do modo cinematográfico |

## Operação do guindaste

O guindaste executa um ciclo cinemático contínuo entre o navio e o pátio. O ciclo pode ser pausado/retomado pelo painel ("Guindaste: ligado/pausado") e a velocidade global da simulação (0,25x–4x) escala todas as operações de forma consistente, pois toda animação usa tempo decorrido da simulação, não taxa de quadros.

```mermaid
stateDiagram-v2
    [*] --> AGUARDANDO
    AGUARDANDO --> POSICIONAR
    POSICIONAR --> DESCER
    DESCER --> ACORLAR
    ACORLAR --> ELETVAR
    ELETVAR --> TRANSPORTAR
    TRANSPORTAR --> DEPOSITAR
    DEPOSITAR --> DESCORLAR
    DESCORLAR --> RECOLHER
    RECOLHER --> AGUARDANDO
```

## Desempenho

Metas (medições reais dependem do hardware; não são garantias):

| Indicador | Meta |
|---|---|
| GPU integrada | ≥ 30 FPS a 1080p |
| GPU dedicada intermediária | ≥ 60 FPS a 1080p |

Técnicas aplicadas: `InstancedMesh` para pilhas de contêineres, compartilhamento de materiais/geometrias via fábricas, mesclagem de geometrias de treliças (`mergeGeometries`), limitação de pixel ratio, frustum culling padrão do Three.js e perfis de qualidade selecionáveis (sombras 512–4096, bloom opcional).

## Testes

- **Unitários (Vitest)**: determinismo do PRNG com seed, limites de distribuição, controle temporal da simulação (pausa, escala de velocidade, limitação de deltas).
- **Screenshots automatizados (Playwright)**: `npm run capture` abre o build de produção em Chromium headless (SwiftShader), valida ausência de erros de console e captura 9 vistas oficiais.

## Limitações conhecidas

- A água é um shader estilizado (sem reflexo de cena real — usa Fresnel + especular analítico).
- Sem motor de física: veículos seguem trajetórias cinemáticas pré-definidas.
- O guindaste demonstra o ciclo de um contêiner por vez (sem fila de equipamentos).
- Nuvens/vento presentes como conceito no ciclo de horário; partículas de chuva exigem clima "chuva".
- Testado em Chromium headless (SwiftShader) e navegadores com WebGL 2; não testado em WebGL 1.

## Agradecimentos especiais

Ao **Centro de Supercomputação para Inovação Industrial do SENAI CIMATEC**.

## Licença

MIT License — Copyright (c) 2026 William da Silva Vianna. Veja [LICENSE](./LICENSE).