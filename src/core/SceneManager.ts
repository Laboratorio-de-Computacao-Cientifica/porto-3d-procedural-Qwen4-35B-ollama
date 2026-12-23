import * as THREE from "three";

/**
 * Organização hierárquica da cena em grupos nomeados (camadas).
 * Permite exibir/ocultar categorias inteiras pelo painel de camadas.
 */
export class SceneManager {
  readonly scene: THREE.Scene;
  readonly groups = new Map<string, THREE.Group>();

  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9ec7de);
    this.scene.fog = new THREE.FogExp2(0x9ec7de, 0.0018);
  }

  group(name: string): THREE.Group {
    let g = this.groups.get(name);
    if (!g) {
      g = new THREE.Group();
      g.name = name;
      this.groups.set(name, g);
      this.scene.add(g);
    }
    return g;
  }

  setLayerVisible(name: string, visible: boolean): void {
    const g = this.groups.get(name);
    if (g) g.visible = visible;
  }

  layerNames(): string[] {
    return [...this.groups.keys()];
  }

  setFogDensity(density: number): void {
    const fog = this.scene.fog as THREE.FogExp2 | null;
    if (fog) fog.density = density;
  }

  setFogColor(color: THREE.Color): void {
    const fog = this.scene.fog as THREE.FogExp2 | null;
    if (fog) fog.color.copy(color);
    this.scene.background = color;
  }
}