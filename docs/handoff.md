# Handoff — Porto 3D Procedural

## Resumo da implementação

Aplicação web (TypeScript + Three.js + Vite) que gera 100% proceduralmente um terminal portuário industrial: navio porta-contêineres, guindaste STS com ciclo de movimentação de carga, pátio de contêineres, veículos em rota, água animada por shader GLSL, ciclo de horário 24h, clima e UI de supervisório industrial.

## Estado atual

- Build de produção: OK (`npm run build` — tsc strict + Vite, sem erros).
- Testes unitários: 11 testes Vitest passando (PRNG determinístico, controle temporal).
- Validação em navegador: Chromium headless via Playwright, 20 screenshots reais (12:00, céu limpo) em `public/screenshots/`, **nenhum erro de console**.
- Execução local: `npm install && npm run dev`.

## Funcionalidades concluídas

- Navio procedural por lofting de seções transversais; superestrutura, radar rotativo, luzes de navegação, oscilação de atracação. Atracado com o casco assente na água (linha d'água justa ao casco); piso do pátio termina na borda do cais (z=20) para não invadir o mar.
- Ciclo do guindaste parametrizado por alvos (`setCycleTargets`): pousada no convés do navio e no pátio, com alturas de carga corretas por área.
- Guindaste STS treliçado (geometrias mescladas), trolley, spreader, cabos dinâmicos, FSM de 9 fases com easing.
- Pátio com InstancedMesh por cor, matriz de ocupação 1–4 níveis, texturas Canvas de nervuras + IDs.
- Caminhões/reach stacker/empilhadeira em curvas Catmull-Rom; rebocador marítimo; boias.
- Água com shader próprio (ondas senoidais, Fresnel, especular).
- Ciclo dia/noite (posição solar, céu, crepúsculo, noturno com emissivas); clima limpo/chuva/neblina.
- Câmeras orbital/aérea/isométrica/cinemática; seleção por raycasting com painel de informações.
- UI: simulação (pausa, 0,25x–4x), horário, ciclo automático, clima, qualidade (low–ultra), camadas, indicadores reais (FPS/draw calls/triângulos).
- Captura automatizada de screenshots (`npm run capture`).

## Funcionalidades pendentes / parciais

- Modo didático com rótulos 3D (seção 23.3) — não implementado.
- Fumaça da chaminé e nuvens animadas (seções 13.2/13.5) — conceptuais, não implementados.
- Múltiplos guindastes/navios/berços — fora do escopo inicial.
- Modo inspeção com wireframe/eixos (seção 23.4) — parcial (seleção + bounding box).

## Decisões arquiteturais

- TypeScript puro (sem React) para reduzir dependências — justificado na seção 2 do memorial.
- Lógica de simulação desacoplada de frame-rate (delta da SimulationManager, escalado por velocidade).
- Materiais/geometrias centralizados em fábricas com cache; contêineres via InstancedMesh por paleta.
- Texturas 100% Canvas 2D (nenhuma asset externa), atendendo ao princípio procedural.
- Water usa ShaderMaterial próprio em vez de Water de three/examples para controle de custo.

## Comandos importantes

| Ação | Comando |
|---|---|
| Dev | `npm run dev` |
| Build | `npm run build` (tsc --noEmit + vite build) |
| Serviço web (background) | `./scripts/start.sh [porta]` / `./scripts/stop.sh` |
| Testes | `npm test` |
| Screenshots | `npm run build && npm run capture` |
| Typecheck | `npm run typecheck` |

## Limitações conhecidas

- Água estilizada (sem reflection probe).
- Sem motor de física (trajetórias cinemáticas).
- Validação visual realizada em Chromium/SwiftShader; FPS medidos nesse ambiente não representam GPU dedicada.
- A "cancela animada" da portaria opera em ciclo livre, não sincronizada com passagem de caminhões.

## Próximas tarefas sugeridas

1. Sincronizar cancela da portaria com chegada de caminhões (evento TRUCK_ARRIVED).
2. Fumaça de partículas na chaminé + nuvens.
3. Modo didático com sprites de rótulo.
4. Medição de desempenho em GPU real e registro em docs/performance.md.