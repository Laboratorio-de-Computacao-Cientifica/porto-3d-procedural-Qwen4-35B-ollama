import * as THREE from "three";
import { MaterialFactory } from "../procedural/MaterialFactory";
import { Water } from "./Water";
import type { CameraManager } from "../core/CameraManager";

/**
 * Ciclo de horário virtual (00:00–23:59): controla sol, céu,
 * intensidades, exposição e ativação de luminárias.
 */
export class DayNightCycle {
  hour = 16.5;
  time = 0;
  cycleSpeed = 0; // horas de simulação por segundo real (0 = manual)

  private sun: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private ambient: THREE.AmbientLight;
  private scene: THREE.Scene;
  private water: Water;

  private dayColor = new THREE.Color(0x9ec7de);
  private sunsetColor = new THREE.Color(0xf2a35c);
  private nightColor = new THREE.Color(0x0a1220);
  private tmpColor = new THREE.Color();
  private bg = new THREE.Color(0x9ec7de);
  private nightFill: THREE.PointLight;

  constructor(scene: THREE.Scene, _mats: MaterialFactory, water: Water, _camMgr: CameraManager) {
    this.scene = scene;
    this.water = water;

    this.sun = new THREE.DirectionalLight(0xffffff, 2.2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const s = 220;
    this.sun.shadow.camera.left = -s;
    this.sun.shadow.camera.right = s;
    this.sun.shadow.camera.top = s;
    this.sun.shadow.camera.bottom = -s;
    this.sun.shadow.camera.far = 900;
    this.sun.shadow.bias = -0.0004;
    scene.add(this.sun);
    scene.add(this.sun.target);

    this.hemi = new THREE.HemisphereLight(0xbfd9ec, 0x50463a, 0.9);
    scene.add(this.hemi);
    this.ambient = new THREE.AmbientLight(0x404860, 0.35);
    scene.add(this.ambient);
    // Preenchimento noturno quente sobre o pátio
    this.nightFill = new THREE.PointLight(0xffd9a0, 0, 260, 1.6);
    this.nightFill.position.set(0, 45, -40);
    scene.add(this.nightFill);
  }

  setHour(h: number): void {
    this.hour = ((h % 24) + 24) % 24;
  }

  isNight(): boolean {
    return this.hour < 5.5 || this.hour >= 19;
  }

  update(dtReal: number): void {
    this.time += dtReal;
    if (this.cycleSpeed > 0) {
      this.hour = (this.hour + dtReal * this.cycleSpeed) % 24;
    }
    this.apply();
  }

  private apply(): void {
    // Posição solar: 6h = nascente (leste/+X), 12h = zênite, 18h = poente (oeste/-X)
    const dayT = (this.hour - 6) / 12; // 0 às 6h, 1 às 18h
    const inDay = dayT >= 0 && dayT <= 1;
    const sunAngle = inDay ? dayT * Math.PI : 0;
    const elevation = inDay ? Math.sin(sunAngle) : 0; // 0..1
    const sunDist = 400;
    const sunX = Math.cos(sunAngle) * sunDist;
    const sunY = Math.max(8, Math.sin(sunAngle) * sunDist);
    const sunZ = -120; // sol ao sul para iluminal a cena vinda do mar
    this.sun.position.set(sunX, sunY, sunZ);
    this.sun.target.position.set(0, 0, 0);

    // Cor e intensidade da luz solar
    const day = inDay ? elevation : 0;
    // Crepúsculo: 1 no nascente/poente, 0 ao meio-dia
    const sunset = inDay ? Math.pow(1 - Math.sin(sunAngle), 1.5) : 0;
    const sunIntensity = 0.12 + day * 2.4;
    this.sun.intensity = sunIntensity;
    const warm = new THREE.Color(0xff9a4d);
    const white = new THREE.Color(0xfff6e8);
    this.tmpColor.copy(white).lerp(warm, sunset);
    this.sun.color.copy(this.tmpColor);

    // Céu / fog
    this.tmpColor.copy(this.nightColor).lerp(this.dayColor, Math.pow(day, 0.6));
    if (inDay) {
      const dusk = this.nightColor.clone().lerp(this.sunsetColor, 0.9);
      this.tmpColor.lerp(dusk, sunset * 0.75);
    }
    if (this.scene.fog) (this.scene.fog as THREE.FogExp2).color.copy(this.tmpColor);
    if (!(this.scene.background instanceof THREE.Texture)) {
      if (this.scene.background === null) this.scene.background = this.bg;
      (this.scene.background as THREE.Color).copy(this.tmpColor);
    }

    // Hemisfério e ambiente acompanham
    this.hemi.intensity = 0.45 + day * 1.0;
    this.ambient.intensity = this.isNight() ? 0.8 : 0.3 + day * 0.35;
    this.ambient.color.setHex(this.isNight() ? 0x30405a : 0x404860);
    // Luz de preenchimento quente noturna simulando o pátio iluminado
    if (this.nightFill) {
      this.nightFill.intensity = this.isNight() ? 1.6 : 0;
    }

    // Exposição do renderer reduzida à noite
    const exposure = 0.75 + day * 0.45;
    // acessa via camMgr? não; usa document? — mantém-se no renderer via callback
    this.onExposure?.(exposure);

    // Água: direção e cor do sol
    this.water.setSunDir(
      new THREE.Vector3(sunX, Math.max(20, sunY), sunZ).normalize(),
      this.tmpColor
    );
  }

  onExposure?: (exposure: number) => void;
}