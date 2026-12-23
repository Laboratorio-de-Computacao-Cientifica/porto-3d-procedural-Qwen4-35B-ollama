import * as THREE from "three";
import { SceneManager } from "../core/SceneManager";
import type { Weather } from "../config/sceneConfig";

/**
 * Sistema climático simples: chuva (partículas), neblina
 * (densidade do FogExp2) e seus efeitos em iluminação/visibilidade.
 */
export class WeatherSystem {
  private sceneMgr: SceneManager;
  private rain: THREE.Points | null = null;
  private rainVel: Float32Array | null = null;
  private current: Weather = "clear";
  private windSpeed = 0.3;

  constructor(sceneMgr: SceneManager) {
    this.sceneMgr = sceneMgr;
  }

  private baseDensity = 0.0018;
  private suppressed = false;

  setWeather(w: Weather): void {
    this.current = w;
    if (w === "rain") this.enableRain(true);
    else this.enableRain(false);
    this.baseDensity = w === "fog" ? 0.012 : w === "rain" ? 0.005 : 0.0018;
    this.applyDensity();
  }

  /** Câmera isométrica (maquete) suprime a neblina. */
  setSuppressed(suppressed: boolean): void {
    this.suppressed = suppressed;
    this.applyDensity();
  }

  private applyDensity(): void {
    const fog = this.sceneMgr.scene.fog as THREE.FogExp2 | null;
    if (fog) fog.density = this.suppressed ? 0.0002 : this.baseDensity;
  }

  get mode(): Weather {
    return this.current;
  }

  setWindSpeed(s: number): void {
    this.windSpeed = s;
  }

  private enableRain(on: boolean): void {
    if (on && !this.rain) {
      const count = 2500;
      const positions = new Float32Array(count * 3);
      this.rainVel = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        positions[i * 3] = THREE.MathUtils.randFloatSpread(300);
        positions[i * 3 + 1] = THREE.MathUtils.randFloat(0, 90);
        positions[i * 3 + 2] = THREE.MathUtils.randFloatSpread(300);
        this.rainVel[i] = THREE.MathUtils.randFloat(55, 85);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.PointsMaterial({
        color: 0x9fb8cc, size: 0.35, transparent: true, opacity: 0.55,
      });
      this.rain = new THREE.Points(geo, mat);
      this.rain.name = "rain";
      this.sceneMgr.scene.add(this.rain);
    } else if (!on && this.rain) {
      this.sceneMgr.scene.remove(this.rain);
      this.rain.geometry.dispose();
      (this.rain.material as THREE.Material).dispose();
      this.rain = null;
      this.rainVel = null;
    }
  }

  update(dt: number): void {
    if (!this.rain || !this.rainVel) return;
    const pos = this.rain.geometry.getAttribute("position") as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const drift = this.windSpeed * 30;
    for (let i = 0; i < this.rainVel.length; i++) {
      arr[i * 3 + 1] -= this.rainVel[i] * dt;
      arr[i * 3] += drift * dt;
      if (arr[i * 3 + 1] < 0) {
        arr[i * 3 + 1] = 90;
        arr[i * 3] = THREE.MathUtils.randFloatSpread(300);
        arr[i * 3 + 2] = THREE.MathUtils.randFloatSpread(300) + 40;
      }
    }
    pos.needsUpdate = true;
  }
}