import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Biblioteca de geometrias compartilhadas e helpers de construção
 * estrutural (barras, treliças, guarda-corpos).
 */
export class GeometryFactory {
  private cache = new Map<string, THREE.BufferGeometry>();

  box(w: number, h: number, d: number): THREE.BoxGeometry {
    return this.cached(`box:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d));
  }

  cylinder(rTop: number, rBottom: number, h: number, seg = 10): THREE.CylinderGeometry {
    return this.cached(`cyl:${rTop}:${rBottom}:${h}:${seg}`,
      () => new THREE.CylinderGeometry(rTop, rBottom, h, seg));
  }

  sphere(r: number, seg = 12): THREE.SphereGeometry {
    return this.cached(`sph:${r}:${seg}`, () => new THREE.SphereGeometry(r, seg, Math.max(6, seg >> 1)));
  }

  cone(r: number, h: number, seg = 10): THREE.ConeGeometry {
    return this.cached(`cone:${r}:${h}:${seg}`, () => new THREE.ConeGeometry(r, h, seg));
  }

  torus(r: number, tube: number, seg = 10, tubSeg = 24): THREE.TorusGeometry {
    return this.cached(`torus:${r}:${tube}:${seg}:${tubSeg}`,
      () => new THREE.TorusGeometry(r, tube, seg, tubSeg));
  }

  private cached<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
    let g = this.cache.get(key);
    if (!g) {
      g = make();
      this.cache.set(key, g);
    }
    return g as T;
  }

  /** Mesh simples com material compartilhado, sem receber sombras por padrão. */
  mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    return m;
  }

  /**
   * Barramento cilíndrico entre dois pontos (cabos, diagonais de treliça).
   * Reutiliza cilindros unitários escalados por matriz.
   */
  static strut(parent: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3,
    radius: number, material: THREE.Material): THREE.Mesh {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const geo = new THREE.CylinderGeometry(radius, radius, len, 6);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.copy(a).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    parent.add(mesh);
    return mesh;
  }

  /**
   * Constrói uma treliça 3D (mastro/torre) a partir de 4 pernas e
   * travamentos X em cada face, retornando geometria única mesclada.
   */
  static latticeTower(height: number, baseW: number, topW: number,
    bays: number, barRadius: number): THREE.BufferGeometry {
    const geos: THREE.BufferGeometry[] = [];
    const cornerAt = (t: number): THREE.Vector3[] => {
      const w = baseW + (topW - baseW) * t;
      const y = height * t;
      return [
        new THREE.Vector3(-w / 2, y, -w / 2),
        new THREE.Vector3(w / 2, y, -w / 2),
        new THREE.Vector3(w / 2, y, w / 2),
        new THREE.Vector3(-w / 2, y, w / 2),
      ];
    };
    const addBar = (a: THREE.Vector3, b: THREE.Vector3) => {
      geos.push(barGeometry(a, b, barRadius));
    };
    let lower = cornerAt(0);
    for (let i = 1; i <= bays; i++) {
      const upper = cornerAt(i / bays);
      for (let c = 0; c < 4; c++) {
        const n = (c + 1) % 4;
        // perna (contínuo entre baias)
        addBar(lower[c], upper[c]);
        // travamento horizontal no topo da baia
        addBar(upper[c], upper[n]);
        // X em cada face
        addBar(lower[c], upper[n]);
        addBar(lower[n], upper[c]);
      }
      lower = upper;
    }
    const merged = mergeGeometries(geos)!;
    geos.forEach((g) => g.dispose());
    return merged;
  }

  dispose(): void {
    for (const g of this.cache.values()) g.dispose();
    this.cache.clear();
  }
}

/** Geometria de cilindro entre dois pontos, usada para treliças mescladas. */
export function barGeometry(a: THREE.Vector3, b: THREE.Vector3, radius: number): THREE.BufferGeometry {
  const len = a.distanceTo(b);
  const geo = new THREE.CylinderGeometry(radius, radius, len, 5);
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  const dir = new THREE.Vector3().subVectors(b, a).normalize();
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  geo.applyQuaternion(quat);
  geo.translate(mid.x, mid.y, mid.z);
  return geo;
}