import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import type { QualityProfile } from "../config/sceneConfig";

export interface RenderStats {
  fps: number;
  frameMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
}

/**
 * Gerencia renderer WebGL, sombras, pós-processamento e
 * monitoramento de desempenho (seção 21).
 */
export class RenderManager {
  readonly renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private camera: THREE.PerspectiveCamera | THREE.OrthographicCamera | null = null;
  private scene: THREE.Scene | null = null;
  private bloomEnabled = false;
  private frames = 0;
  private lastSample = performance.now();
  private frameTimes: number[] = [];
  private lastFrameTs = performance.now();
  private container: HTMLElement;
  private disposed = false;

  constructor(container: HTMLElement) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      console.warn("[RenderManager] contexto WebGL perdido");
    });
    this.renderer.domElement.addEventListener("webglcontextrestored", () => {
      console.info("[RenderManager] contexto WebGL restaurado");
    });
  }

  setSize(width: number, height: number, pixelRatio?: number): void {
    const pr = pixelRatio ?? Math.min(window.devicePixelRatio, 1.5);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(width, height);
    this.composer?.setSize(width * pr, height * pr);
  }

  setQuality(profile: QualityProfile): void {
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.shadowMap.enabled = profile !== "low";
    if (this.scene) {
      this.scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.castShadow = mesh.castShadow && profile !== "low";
        }
      });
    }
    this.setBloom(this.bloomEnabled && profile !== "low" && profile !== "medium");
  }

  setBloom(enabled: boolean): void {
    this.bloomEnabled = enabled;
    if (enabled && this.composer === null && this.scene && this.camera) {
      this.buildComposer();
    }
  }

  private buildComposer(): void {
    if (!this.scene || !this.camera) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.35, 0.6, 0.85);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
    this.composer.setSize(w, h);
  }

  bind(scene: THREE.Scene, camera: THREE.PerspectiveCamera | THREE.OrthographicCamera): void {
    this.scene = scene;
    this.camera = camera;
    if (this.bloomEnabled) this.buildComposer();
  }

  setActiveCamera(camera: THREE.PerspectiveCamera | THREE.OrthographicCamera): void {
    this.camera = camera;
    if (this.bloomEnabled) this.buildComposer();
  }

  render(): void {
    if (this.composer && this.bloomEnabled) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene!, this.camera!);
    }
    this.frames++;
    const now = performance.now();
    const frameMs = now - this.lastFrameTs;
    this.lastFrameTs = now;
    this.frameTimes.push(frameMs);
    if (this.frameTimes.length > 120) this.frameTimes.shift();
    if (now - this.lastSample >= 1000) {
      this.lastSample = now;
    }
  }

  stats(): RenderStats {
    const info = this.renderer.info;
    const elapsed = performance.now() - this.lastSample;
    const fps = elapsed > 0 ? (this.frames * 1000) / elapsed : 0;
    if (elapsed >= 1000) {
      this.frames = 0;
      this.lastSample = performance.now();
    }
    const avgFrame = this.frameTimes.length
      ? this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length
      : 0;
    return {
      fps: Math.round(fps),
      frameMs: Math.round(avgFrame * 100) / 100,
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.composer?.dispose();
    this.renderer.dispose();
  }
}