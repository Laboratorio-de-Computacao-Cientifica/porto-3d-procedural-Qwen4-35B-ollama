import * as THREE from "three";
import { MaterialFactory } from "../procedural/MaterialFactory";
import { layout } from "../config/sceneConfig";

/**
 * Superfície marinha procedural (shader próprio): ondulação senoidal
 * somada, Fresnel e brilho especular. Parâmetros expostos para o
 * ciclo dia/noite e para o clima.
 */
export class Water {
  readonly mesh: THREE.Mesh;
  private mat: THREE.ShaderMaterial;
  private time = 0;

  constructor(mats: MaterialFactory) {
    this.mat = mats.water();
    const geo = new THREE.PlaneGeometry(3000, 900, 160, 90);
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.set(0, layout.water.y, 480);
    this.mesh.name = "water-surface";
  }

  update(dt: number): void {
    this.time += dt;
    this.mat.uniforms.uTime.value = this.time;
  }

  setSunDir(dir: THREE.Vector3, color: THREE.Color): void {
    (this.mat.uniforms.uSunDir.value as THREE.Vector3).copy(dir);
    (this.mat.uniforms.uSunColor.value as THREE.Color).copy(color);
  }

  setChoppiness(chop: number): void {
    this.mat.uniforms.uChoppiness.value = chop;
  }

  setWind(strength: number): void {
    this.mat.uniforms.uWindStrength.value = strength;
  }
}