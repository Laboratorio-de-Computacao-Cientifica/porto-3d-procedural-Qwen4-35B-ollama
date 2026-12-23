import * as THREE from "three";
import { TextureFactory } from "./TextureFactory";

/**
 * Fábrica de materiais compartilhados.
 * Materiais são criados uma única vez e reutilizados para reduzir draw calls
 * e estado de GPU (seção 20.1 do memorial).
 */
export class MaterialFactory {
  readonly textures: TextureFactory;
  private cache = new Map<string, THREE.Material>();

  private containerPalette = [
    "#1f4e79", "#7a2c2c", "#2e6b45", "#c06a2b", "#b9a02a",
    "#707a82", "#d8d4cc", "#2b5f66", "#5c4632", "#354a5e",
  ];

  constructor(seed = 1) {
    this.textures = new TextureFactory();
    void seed;
  }

  private cached<T extends THREE.Material>(key: string, make: () => T): T {
    let m = this.cache.get(key);
    if (!m) {
      m = make();
      this.cache.set(key, m);
    }
    return m as T;
  }

  paintedSteel(color: number, roughness = 0.45): THREE.MeshStandardMaterial {
    return this.cached(`steel:${color}:${roughness}`, () =>
      new THREE.MeshStandardMaterial({ color, metalness: 0.55, roughness }));
  }

  galvanized(): THREE.MeshStandardMaterial {
    return this.cached("galv", () =>
      new THREE.MeshStandardMaterial({
        color: 0x9aa3ab, metalness: 0.75, roughness: 0.42,
        map: this.textures.brushedMetal("#8b939b"),
      }));
  }

  rusty(): THREE.MeshStandardMaterial {
    return this.cached("rusty", () =>
      new THREE.MeshStandardMaterial({ color: 0x8a4b2a, metalness: 0.35, roughness: 0.85 }));
  }

  concrete(): THREE.MeshStandardMaterial {
    return this.cached("concrete", () =>
      new THREE.MeshStandardMaterial({
        color: 0x9a9a94, metalness: 0.02, roughness: 0.95,
        map: this.textures.concrete("#8f8f8a"),
      }));
  }

  asphalt(): THREE.MeshStandardMaterial {
    return this.cached("asphalt", () =>
      new THREE.MeshStandardMaterial({
        color: 0x55585c, metalness: 0.05, roughness: 0.92,
        map: this.textures.asphalt(),
      }));
  }

  rubber(): THREE.MeshStandardMaterial {
    return this.cached("rubber", () =>
      new THREE.MeshStandardMaterial({ color: 0x1d1d1f, metalness: 0.0, roughness: 0.95 }));
  }

  glass(): THREE.MeshPhysicalMaterial {
    return this.cached("glass", () =>
      new THREE.MeshPhysicalMaterial({
        color: 0x1b2f3f, metalness: 0.1, roughness: 0.12,
        transmission: 0.4, thickness: 0.4, transparent: true, opacity: 0.92,
        emissive: 0xffd98a, emissiveIntensity: 0.0,
      }) as THREE.MeshPhysicalMaterial);
  }

  windowGrid(cols: number, rows: number): THREE.MeshStandardMaterial {
    return this.cached(`wingrid:${cols}x${rows}`, () =>
      new THREE.MeshStandardMaterial({
        map: this.textures.windows(cols, rows),
        emissiveMap: this.textures.windows(cols, rows),
        emissive: 0xffffff, emissiveIntensity: 0.0,
        metalness: 0.2, roughness: 0.6,
      }));
  }

  container(colorIndex: number, code: string): THREE.MeshStandardMaterial {
    const color = this.containerPalette[colorIndex % this.containerPalette.length];
    return this.cached(`cont:${colorIndex}:${code}`, () =>
      new THREE.MeshStandardMaterial({
        map: this.textures.containerFace(color, code),
        metalness: 0.4, roughness: 0.62,
      }));
  }

  containerPaletteColors(): string[] {
    return [...this.containerPalette];
  }

  hazard(): THREE.MeshStandardMaterial {
    return this.cached("hazard", () =>
      new THREE.MeshStandardMaterial({
        map: this.textures.hazardStripes(), metalness: 0.2, roughness: 0.7,
      }));
  }

  emissive(color: number, intensity = 2): THREE.MeshStandardMaterial {
    return this.cached(`emit:${color}:${intensity}`, () =>
      new THREE.MeshStandardMaterial({
        color: 0x111111, emissive: color, emissiveIntensity: intensity,
        metalness: 0.0, roughness: 0.5,
      }));
  }

  water(): THREE.ShaderMaterial {
    return this.cached("water", () => waterMaterial()) as THREE.ShaderMaterial;
  }

  wood(): THREE.MeshStandardMaterial {
    return this.cached("wood", () =>
      new THREE.MeshStandardMaterial({ color: 0x8a6a42, metalness: 0.0, roughness: 0.9 }));
  }

  plastic(color: number): THREE.MeshStandardMaterial {
    return this.cached(`plastic:${color}`, () =>
      new THREE.MeshStandardMaterial({ color, metalness: 0.05, roughness: 0.6 }));
  }

  dispose(): void {
    for (const m of this.cache.values()) m.dispose();
    this.cache.clear();
    this.textures.dispose();
  }
}

/** Material de água procedural: ondulação senoidal + Fresnel + especular. */
export function waterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.5, 0.6, 0.3) },
      uSunColor: { value: new THREE.Color(0xfff2cc) },
      uDeepColor: { value: new THREE.Color(0x0d3a52) },
      uShallowColor: { value: new THREE.Color(0x2e7a94) },
      uWindStrength: { value: 0.3 },
      uChoppiness: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uWindStrength;
      uniform float uChoppiness;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vWave;

      float wave(vec2 p, vec2 dir, float freq, float speed, float t) {
        return sin(dot(p, dir) * freq + t * speed);
      }

      void main() {
        vec3 pos = position;
        vec2 p = pos.xy; // plano no XY antes da rotação
        float t = uTime;
        float s = 0.5 + uWindStrength * 2.0;
        float w =
            wave(p, vec2(1.0, 0.3), 0.08, 1.2, t) * 0.35 +
            wave(p, vec2(0.2, 1.0), 0.11, 1.7, t) * 0.28 +
            wave(p, vec2(0.7, 0.9), 0.22, 2.6, t) * 0.12 +
            wave(p, vec2(0.9, -0.4), 0.45, 3.4, t) * 0.05;
        w *= s * uChoppiness;
        pos.z += w;
        // Normal aproximada por diferenças parciais analíticas
        float dx =
            cos(dot(p, vec2(1.0, 0.3)) * 0.08 + t * 1.2) * 0.08 * 0.35 +
            cos(dot(p, vec2(0.2, 1.0)) * 0.11 + t * 1.7) * 0.028 +
            cos(dot(p, vec2(0.7, 0.9)) * 0.22 + t * 2.6) * 0.026 +
            cos(dot(p, vec2(0.9, -0.4)) * 0.45 + t * 3.4) * 0.0225;
        float dy =
            cos(dot(p, vec2(1.0, 0.3)) * 0.08 + t * 1.2) * 0.3 * 0.35 +
            cos(dot(p, vec2(0.2, 1.0)) * 0.11 + t * 1.7) * 0.11 * 0.28 +
            cos(dot(p, vec2(0.7, 0.9)) * 0.22 + t * 2.6) * 0.09 * 0.12 -
            cos(dot(p, vec2(0.9, -0.4)) * 0.45 + t * 3.4) * 0.4 * 0.05;
        vec3 n = normalize(vec3(-dx * s * uChoppiness, -dy * s * uChoppiness, 1.0));
        // objeto rotacionado -PI/2 em X: normal local z -> mundo y
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * n);
        vWave = w;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vWave;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 n = normalize(vNormalW);
        vec3 lightDir = normalize(uSunDir);

        // Fresnel aproximado (Schlick)
        float fresnel = pow(1.0 - max(dot(viewDir, n), 0.0), 3.0);
        fresnel = mix(0.04, 1.0, fresnel);

        // Mistura profundidade por altura de onda
        float mixf = clamp(vWave * 1.4 + 0.5, 0.0, 1.0);
        vec3 base = mix(uDeepColor, uShallowColor, mixf * 0.6);

        // Brilho especular (Blinn-Phong estilizado)
        vec3 h = normalize(lightDir + viewDir);
        float spec = pow(max(dot(n, h), 0.0), 220.0) * 2.2;
        vec3 specCol = uSunColor * spec;

        // Reflexo de céu estilizado via fresnel
        vec3 skyTint = mix(vec3(0.55, 0.72, 0.85), uSunColor * 0.8, 0.25);

        vec3 col = base + skyTint * fresnel * 0.65 + specCol;
        gl_FragColor = vec4(col, 0.94);
      }
    `,
  });
}