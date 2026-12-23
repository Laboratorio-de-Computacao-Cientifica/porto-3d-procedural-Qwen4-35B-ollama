import * as THREE from "three";

export interface SelectableInfo {
  name: string;
  kind: string;
  details: () => Array<[string, string]>;
}

/** Marca objetos selecionáveis via userData.selectable. */
export function makeSelectable(obj: THREE.Object3D, info: SelectableInfo): void {
  obj.userData.selectable = info;
  obj.traverse((child) => {
    child.userData.selectableRoot = obj;
  });
}

/**
 * Raycasting para seleção, destaque por outline simplificado (emissão)
 * e painel de informações.
 */
export class InteractionManager {
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private scene: THREE.Scene;
  private dom: HTMLElement;
  private camera: THREE.Camera;
  selected: THREE.Object3D | null = null;

  onSelect: (obj: THREE.Object3D | null) => void = () => {};
  onDeselect: () => void = () => {};

  private highlightedMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private boxHelper: THREE.BoxHelper | null = null;

  constructor(scene: THREE.Scene, dom: HTMLElement, camera: THREE.Camera) {
    this.scene = scene;
    this.dom = dom;
    this.camera = camera;
    dom.addEventListener("pointerdown", this.onPointerDown);
    dom.addEventListener("dblclick", this.onDblClick);
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    this.pointer.set(
      (e.clientX / this.dom.clientWidth) * 2 - 1,
      -(e.clientY / this.dom.clientHeight) * 2 + 1
    );
    this.pick();
  };

  private onDblClick = (): void => {
    if (this.selected) {
      const box = new THREE.Box3().setFromObject(this.selected);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3()).length();
      this.focusCallback?.(center, Math.max(30, size * 1.4));
    }
  };

  focusCallback?: (center: THREE.Vector3, distance: number) => void;

  private pick(): void {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.scene.children, true);
    for (const hit of hits) {
      const root = (hit.object.userData.selectableRoot ?? hit.object) as THREE.Object3D;
      if (root.userData.selectable) {
        this.select(root);
        return;
      }
      // cliques em objetos não selecionáveis limpam a seleção
      if (hit.object.visible) {
        this.select(null);
        return;
      }
    }
    this.select(null);
  }

  select(obj: THREE.Object3D | null): void {
    if (obj === this.selected) return;
    this.clearHighlight();
    this.selected = obj;
    if (obj) {
      this.applyHighlight(obj);
      this.onSelect(obj);
    } else {
      this.onDeselect();
    }
  }

  private applyHighlight(obj: THREE.Object3D): void {
    obj.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mat = mesh.material;
      if (mat instanceof THREE.MeshStandardMaterial) {
        if (!this.highlightedMaterials.has(mesh)) {
          const clone = mat.clone();
          clone.emissive = new THREE.Color(0x00c8ff);
          clone.emissiveIntensity = 0.35;
          this.highlightedMaterials.set(mesh, mat);
          mesh.material = clone;
        }
      }
    });
    if (this.boxHelper) {
      this.scene.remove(this.boxHelper);
      this.boxHelper.dispose();
    }
    this.boxHelper = new THREE.BoxHelper(obj, 0x00c8ff);
    (this.boxHelper.material as THREE.LineBasicMaterial).depthTest = false;
    this.scene.add(this.boxHelper);
  }

  private clearHighlight(): void {
    for (const [mesh, mat] of this.highlightedMaterials) {
      mesh.material = mat;
    }
    this.highlightedMaterials.clear();
    if (this.boxHelper) {
      this.scene.remove(this.boxHelper);
      this.boxHelper.dispose();
      this.boxHelper = null;
    }
  }

  dispose(): void {
    this.dom.removeEventListener("pointerdown", this.onPointerDown);
    this.dom.removeEventListener("dblclick", this.onDblClick);
    this.clearHighlight();
  }
}