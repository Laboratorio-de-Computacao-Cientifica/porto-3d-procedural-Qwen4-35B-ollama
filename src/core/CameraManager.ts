import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

export type CameraMode = "orbital" | "aerial" | "isometric" | "cinematic" | "follow";

interface OrbitPose {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

/**
 * Sistema de câmeras: orbital, aérea, isométrica (ortográfica),
 * cinematográfica (curva Catmull-Rom) e acompanhamento (seguir objeto).
 */
export class CameraManager {
  readonly perspective: THREE.PerspectiveCamera;
  readonly ortho: THREE.OrthographicCamera;
  active: THREE.PerspectiveCamera | THREE.OrthographicCamera;
  private orbitControls!: OrbitControls;
  private mode: CameraMode = "orbital";
  private followTarget: THREE.Object3D | null = null;
  private followOffset = new THREE.Vector3(18, 14, 18);

  // Estado cinematográfico
  private cineCurve: THREE.CatmullRomCurve3 | null = null;
  private cineLookAt = new THREE.Vector3(0, 10, 0);
  private cineT = 0;
  private cineSpeed = 0.008;
  private cineActive = false;

  // Transição suave entre poses orbitais
  private transition: { from: OrbitPose; to: OrbitPose; t: number; dur: number } | null = null;

  private aspect = 1;
  private frustumSize = 120;
  private isoFrustum = 95;

  constructor(container: HTMLElement) {
    const w = container.clientWidth;
    const h = container.clientHeight;
    this.aspect = w / h;

    this.perspective = new THREE.PerspectiveCamera(55, this.aspect, 0.5, 2500);
    this.perspective.position.set(150, 90, 160);

    this.ortho = new THREE.OrthographicCamera(
      -this.frustumSize * this.aspect, this.frustumSize * this.aspect,
      this.frustumSize, -this.frustumSize, -500, 2000
    );
    this.ortho.position.set(200, 200, 200);

    this.active = this.perspective;

    this.orbitControls = new OrbitControls(this.perspective, document.createElement("div"));
    this.setupControls(this.orbitControls);

    // Posição inicial atraente: navio + guindaste + pátio no enquadramento
    this.perspective.position.set(118, 48, 128);
    this.orbitControls.target.set(-5, 12, 5);
  }

  attachTo(domElement: HTMLElement): void {
    this.orbitControls = new OrbitControls(this.active, domElement);
    this.setupControls(this.orbitControls);
    this.orbitControls.target.set(-5, 12, 5);
  }

  private setupControls(controls: OrbitControls): void {
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minDistance = 12;
    controls.maxDistance = 700;
  }

  onActiveCameraChanged?: (cam: THREE.PerspectiveCamera | THREE.OrthographicCamera) => void;

  /** Alvo do OrbitControls (exposto para poses diretas em testes). */
  get controlsTarget(): THREE.Vector3 {
    return this.orbitControls.target;
  }

  /** Aplica uma pose de câmera diretamente (usado em testes/screenshot). */
  setPose(position: { x: number; y: number; z: number }, target: { x: number; y: number; z: number }): void {
    this.perspective.position.set(position.x, position.y, position.z);
    this.orbitControls.target.set(target.x, target.y, target.z);
    this.transition = null;
    this.cineActive = false;
    this.mode = "orbital";
    this.orbitControls.update();
  }

  get camera(): THREE.Camera {
    return this.active;
  }

  get currentMode(): CameraMode {
    return this.mode;
  }

  onFogSuppressed?: (suppressed: boolean) => void;

  setMode(mode: CameraMode): void {
    if (mode === this.mode && mode !== "isometric") return;
    this.mode = mode;
    switch (mode) {
      case "orbital":
        this.active = this.perspective;
        this.onActiveCameraChanged?.(this.perspective);
        this.orbitControls.object = this.perspective;
        this.orbitControls.enabled = true;
        this.cineActive = false;
        this.onFogSuppressed?.(false);
        this.startTransition(
          { position: this.perspective.position.clone(), target: this.orbitControls.target.clone() },
          { position: new THREE.Vector3(118, 48, 128), target: new THREE.Vector3(-5, 12, 5) }
        );
        break;
      case "aerial": {
        this.active = this.perspective;
        this.onActiveCameraChanged?.(this.perspective);
        this.orbitControls.object = this.perspective;
        this.orbitControls.enabled = true;
        this.cineActive = false;
        this.startTransition(
          { position: this.perspective.position.clone(), target: this.orbitControls.target.clone() },
          { position: new THREE.Vector3(30, 220, 120), target: new THREE.Vector3(-20, 0, -20) }
        );
        break;
      }
      case "isometric": {
        this.active = this.ortho;
        this.onActiveCameraChanged?.(this.ortho);
        this.isoFrustum = 95;
        const d = 320;
        const target = new THREE.Vector3(-10, 0, -10);
        this.ortho.position.set(target.x + d, d, target.z + d);
        this.ortho.lookAt(target);
        this.ortho.left = -this.isoFrustum * this.aspect;
        this.ortho.right = this.isoFrustum * this.aspect;
        this.ortho.top = this.isoFrustum;
        this.ortho.bottom = -this.isoFrustum;
        this.ortho.updateProjectionMatrix();
        this.orbitControls.enabled = false;
        this.cineActive = false;
        this.onFogSuppressed?.(true);
        break;
      }
      case "cinematic":
        this.active = this.perspective;
        this.orbitControls.enabled = false;
        this.cineActive = true;
        this.cineT = 0;
        this.buildCinePath();
        break;
      case "follow":
        this.active = this.perspective;
        this.orbitControls.enabled = false;
        this.cineActive = false;
        break;
    }
  }

  private buildCinePath(): void {
    // Sequência: visão aérea -> navio -> proa -> guindaste -> pátio -> panorâmica
    this.cineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(40, 200, 140),
      new THREE.Vector3(120, 70, 110),
      new THREE.Vector3(140, 25, 60),
      new THREE.Vector3(90, 18, 35),
      new THREE.Vector3(10, 30, 90),
      new THREE.Vector3(-80, 26, 60),
      new THREE.Vector3(-120, 40, -10),
      new THREE.Vector3(-40, 90, -120),
      new THREE.Vector3(80, 120, -60),
      new THREE.Vector3(135, 55, 120),
    ], true, "catmullrom", 0.4);
  }

  private startTransition(from: OrbitPose, to: OrbitPose): void {
    this.transition = { from, to, t: 0, dur: 1.2 };
  }

  focusOn(target: THREE.Vector3, distance = 60): void {
    if (this.mode === "isometric") return;
    const dir = new THREE.Vector3().subVectors(this.perspective.position, this.orbitControls.target).normalize();
    const pos = target.clone().addScaledVector(dir, distance);
    pos.y = Math.max(pos.y, target.y + distance * 0.3);
    this.startTransition(
      { position: this.perspective.position.clone(), target: this.orbitControls.target.clone() },
      { position: pos, target: target.clone() }
    );
  }

  setFollow(obj: THREE.Object3D | null): void {
    this.followTarget = obj;
    if (obj) this.setMode("follow");
  }

  update(dt: number): void {
    if (this.mode === "follow" && this.followTarget) {
      const targetPos = new THREE.Vector3();
      this.followTarget.getWorldPosition(targetPos);
      const desired = targetPos.clone().add(this.followOffset);
      this.perspective.position.lerp(desired, Math.min(1, dt * 3));
      this.perspective.lookAt(targetPos.x, targetPos.y + 4, targetPos.z);
      return;
    }

    if (this.cineActive && this.cineCurve) {
      this.cineT = (this.cineT + dt * this.cineSpeed) % 1;
      const pos = this.cineCurve.getPointAt(this.cineT);
      this.perspective.position.copy(pos);
      // Olhar suave rumo ao centro do porto com leve avanço
      const look = new THREE.Vector3(-10, 10, 0);
      this.cineLookAt.lerp(look, Math.min(1, dt * 2));
      this.perspective.lookAt(this.cineLookAt);
      return;
    }

    if (this.transition) {
      this.transition.t += dt / this.transition.dur;
      const k = easeInOut(Math.min(1, this.transition.t));
      this.perspective.position.lerpVectors(this.transition.from.position, this.transition.to.position, k);
      this.orbitControls.target.lerpVectors(this.transition.from.target, this.transition.to.target, k);
      if (this.transition.t >= 1) this.transition = null;
    }

    if (this.active === this.perspective && this.orbitControls.enabled) {
      this.orbitControls.update();
    }
  }

  resize(width: number, height: number): void {
    this.aspect = width / height;
    this.perspective.aspect = this.aspect;
    this.perspective.updateProjectionMatrix();
    this.ortho.left = -this.isoFrustum * this.aspect;
    this.ortho.right = this.isoFrustum * this.aspect;
    this.ortho.top = this.isoFrustum;
    this.ortho.bottom = -this.isoFrustum;
    this.ortho.updateProjectionMatrix();
  }
}

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}