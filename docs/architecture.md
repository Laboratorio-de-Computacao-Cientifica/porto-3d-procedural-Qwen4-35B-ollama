# Arquitetura — Porto 3D Procedural

## Visão geral

A aplicação segue uma arquitetura modular com responsabilidades separadas (seção 18 do memorial):

```mermaid
flowchart TD
    MAIN["main.ts<br/>(bootstrap + erro fatal)"] --> APP["app/Application.ts<br/>(controlador central)"]
    APP --> CORE["core/<br/>SceneManager · RenderManager<br/>CameraManager · SimulationManager<br/>InteractionManager · EventBus"]
    APP --> ENT["entities/<br/>ship · crane · container<br/>vehicles · buildings · infrastructure"]
    APP --> ENV["environment/<br/>Water · DayNightCycle · Weather"]
    APP --> UI["ui/<br/>ControlPanel · ObjectInspector<br/>PerformanceMonitor · HelpPanel"]
    ENT --> PROC["procedural/<br/>SeededRandom · GeometryFactory<br/>MaterialFactory · TextureFactory"]
```

## Fluxo de dados

1. `Application.init()` constrói a cena na ordem: água → terreno → cais → navio → guindaste → pátio → sinalização → edificações → torres → veículos → ambiente → interação → UI.
2. `SimulationManager` mantém o relógio virtual: `update(dtReal)` limita o delta (0,1 s), aplica `speed` e despacha para as entidades registradas.
3. O `EventBus` desacopla simulação ↔ UI: eventos tipados (`STATS_UPDATED`, `SIMULATION_STATE_CHANGED`, etc.) alimentam os painéis.
4. `InteractionManager` faz raycasting contra todos os filhos da cena; objetos marcados com `userData.selectable` disparam seleção/destaque (emissão + BoxHelper).

## Unidades e eixos

- 1 unidade Three.js ≈ 1 metro; eixo Y vertical.
- Cais com borda em z = +20 (mar em +Z, pátio em −Z). Navio eixo X paralelo à borda.

## Reprodutibilidade

`SeededRandom` (mulberry32) com seed única (`sceneConfig.seed = 2026`) alimenta PRNGs de todas as entidades; a mesma seed produz o mesmo cenário.