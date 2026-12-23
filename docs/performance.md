# Desempenho

## Técnicas aplicadas

- `InstancedMesh` para as pilhas de contêineres do pátio e convés.
- Compartilhamento de materiais e geometrias via `MaterialFactory`/`GeometryFactory` (cache por chave).
- Mesclagem de geometrias de treliça (`mergeGeometries`) — um único draw call por treliça.
- Pixel ratio limitado (`sceneConfig.rendering.maxPixelRatio`).
- Perfis de qualidade: sombras 512/1024/2048/4096, bloom apenas em high/ultra.
- Frustum culling padrão do Three.js.
- Sem alocações por frame nos laços quentes (vetores temporários reutilizados nos controladores).

## Medições

As medições dependem do hardware. Ambiente de validação utilizado: Chromium headless (SwiftShader — CPU rasterization), o que **não** representa GPU real. Registrar aqui as medições no hardware de destino ao executar o projeto:

| Hardware | Perfil | FPS | Draw calls | Triângulos |
|---|---|---|---|---|
| _(preencher após teste local)_ | medium | — | — | — |

O painel de indicadores da aplicação exibe FPS, frame time, draw calls e triângulos em tempo real (dados de `renderer.info`).