# Simulação

## Relógio virtual

`SimulationManager` centraliza o tempo: delta real limitado a 0,1 s, escala `speed` (0,25x–4x), pausa global. Todas as animações (guindaste, veículos, água, ciclo de horário, radar, luzes) usam `dt` escalado — pausar a simulação congela a operação de forma consistente.

## Ciclo do guindaste (FSM)

Fases: `AGUARDANDO → POSICIONAR → DESCER → ACORLAR → ELETVAR → TRANSPORTAR → DEPOSITAR → DESCORLAR → RECOLHER`. Transições por tempo decorrido e distância; interpolação `easeInOutQuad` para trolley e spreader; cabos re-escalados por frame entre trolley e spreader.

## Rotas de veículos

Curvas `CatmullRomCurve3` fechadas com waypoints em `[x, z]`; posição por `getPointAt(t)` e orientação por `getTangentAt(t)`; `t = (distance % length) / length` garante velocidade constante em metros/segundo independentemente da curvatura.

## Ciclo de horário

`DayNightCycle.apply()` mapeia a hora do dia para: ângulo solar (6h nascente → 18h poente), intensidade/cor da luz, cor de céu e neblina, exposição do tone mapping e ativação de emissivas (luminárias, janelas, luzes de navegação).