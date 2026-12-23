# Modelagem procedural

Técnicas aplicadas, sem qualquer asset externa:

| Elemento | Técnica |
|---|---|
| Casco do navio | Lofting de seções transversais em `BufferGeometry` manual; fator de largura da planta afina a proa (`widthFactorAt`), perfil em U com bilge (`lerpRingY`), sheer na corcunda |
| Guindaste STS | Treliças por mesclagem de cilindros (`barGeometry` + `mergeGeometries`) — pernas convergentes, travamentos X, lança e apendagem |
| Contêineres | `BoxGeometry` com `CanvasTexture` de nervuras verticais + código ID; reforços de canto; `InstancedMesh` por cor de paleta |
| Veículos | Composição de caixas/cilindros (chassi, cabine, rodas, tanque); rodas giram proporcional à distância percorrida |
| Água | `ShaderMaterial` GLSL: soma de senoides direcionais no vertex, normal analítica, Fresnel Schlick e Blinn-Phong no fragment |
| Concreto/asfalto | `CanvasTexture` com ruído granular, manchas e juntas |
| Janelas | Grade Canvas com parcelas iluminadas; emissiva controlada pelo ciclo de horário |
| Sinalização | Decalques planos (PlaneGeometry rotacionado) acima do piso |

## Parametrização

Cada entidade recebe opções via interfaces (`ShipOptions`, `StackOptions`, `CraneOptions`) alimentadas por `src/config/sceneConfig.ts`.