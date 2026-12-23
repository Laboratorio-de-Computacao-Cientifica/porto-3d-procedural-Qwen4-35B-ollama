import * as THREE from "three";
import { SeededRandom } from "./SeededRandom";

/**
 * Fábrica de texturas procedurais via Canvas 2D.
 * Todas as texturas são geradas localmente, sem assets externos.
 */
export class TextureFactory {
  private cache = new Map<string, THREE.Texture>();

  private canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d")!;
    return [c, ctx];
  }

  private finish(key: string, canvas: HTMLCanvasElement, repeat = true): THREE.CanvasTexture {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    if (repeat) {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    }
    tex.anisotropy = 4;
    this.cache.set(key, tex);
    return tex;
  }

  /** Concreto granular com manchas e juntas visíveis. */
  concrete(baseColor = "#8d8d88", joints = true): THREE.CanvasTexture {
    const key = `concrete:${baseColor}:${joints}`;
    const cached = this.cache.get(key);
    if (cached) return cached as THREE.CanvasTexture;
    const rng = new SeededRandom(1234);
    const [c, ctx] = this.canvas(256, 256);
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 256, 256);
    // Ruído granular
    for (let i = 0; i < 9000; i++) {
      const v = rng.range(-18, 18);
      ctx.fillStyle = `rgba(${128 + v},${128 + v},${124 + v},0.16)`;
      ctx.fillRect(rng.range(0, 256), rng.range(0, 256), rng.range(1, 3), rng.range(1, 3));
    }
    // Manchas discretas
    for (let i = 0; i < 22; i++) {
      ctx.fillStyle = `rgba(60,60,55,${rng.range(0.03, 0.1)})`;
      ctx.beginPath();
      ctx.ellipse(rng.range(0, 256), rng.range(0, 256), rng.range(6, 34), rng.range(4, 20), rng.range(0, 6.3), 0, 6.3);
      ctx.fill();
    }
    if (joints) {
      ctx.strokeStyle = "rgba(40,40,38,0.5)";
      ctx.lineWidth = 2;
      ctx.strokeRect(0, 0, 256, 256);
      ctx.beginPath();
      ctx.moveTo(128, 0); ctx.lineTo(128, 256);
      ctx.moveTo(0, 128); ctx.lineTo(256, 128);
      ctx.stroke();
    }
    return this.finish(key, c);
  }

  /** Asfalto escuro com marcas de tráfego. */
  asphalt(): THREE.CanvasTexture {
    const key = "asphalt";
    const cached = this.cache.get(key);
    if (cached) return cached as THREE.CanvasTexture;
    const rng = new SeededRandom(4321);
    const [c, ctx] = this.canvas(256, 256);
    ctx.fillStyle = "#43464a";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 12000; i++) {
      const v = rng.range(-14, 14);
      ctx.fillStyle = `rgba(${70 + v},${72 + v},${76 + v},0.2)`;
      ctx.fillRect(rng.range(0, 256), rng.range(0, 256), 2, 2);
    }
    for (let i = 0; i < 10; i++) {
      ctx.strokeStyle = `rgba(30,30,32,${rng.range(0.1, 0.25)})`;
      ctx.lineWidth = rng.range(4, 12);
      ctx.beginPath();
      ctx.moveTo(rng.range(0, 256), rng.range(0, 256));
      ctx.bezierCurveTo(rng.range(0, 256), rng.range(0, 256), rng.range(0, 256), rng.range(0, 256), rng.range(0, 256), rng.range(0, 256));
      ctx.stroke();
    }
    return this.finish(key, c);
  }

  /** Chapa metálica escovada com riscos e desgaste. */
  brushedMetal(base = "#7d848c"): THREE.CanvasTexture {
    const key = `metal:${base}`;
    const cached = this.cache.get(key);
    if (cached) return cached as THREE.CanvasTexture;
    const rng = new SeededRandom(777);
    const [c, ctx] = this.canvas(256, 256);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const v = rng.range(-22, 22);
      ctx.strokeStyle = `rgba(${140 + v},${144 + v},${150 + v},0.12)`;
      ctx.lineWidth = rng.range(0.5, 1.5);
      const y = rng.range(0, 256);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y + rng.range(-4, 4));
      ctx.stroke();
    }
    return this.finish(key, c);
  }

  /** Chapa ondulada (telhado/guarda-corpo de contêiner). */
  corrugated(base = "#6b7a86"): THREE.CanvasTexture {
    const key = `corr:${base}`;
    const cached = this.cache.get(key);
    if (cached) return cached as THREE.CanvasTexture;
    const [c, ctx] = this.canvas(128, 128);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 128, 128);
    for (let x = 0; x < 128; x += 8) {
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.fillRect(x, 0, 3, 128);
      ctx.fillStyle = "rgba(255,255,255,0.14)";
      ctx.fillRect(x + 4, 0, 2, 128);
    }
    const rng = new SeededRandom(99);
    for (let i = 0; i < 300; i++) {
      ctx.fillStyle = `rgba(120,60,30,${rng.range(0.04, 0.15)})`;
      ctx.fillRect(rng.range(0, 128), rng.range(0, 128), rng.range(1, 5), rng.range(1, 3));
    }
    return this.finish(key, c);
  }

  /** Sinalização zebrada amarela/preta. */
  hazardStripes(): THREE.CanvasTexture {
    const key = "hazard";
    const cached = this.cache.get(key);
    if (cached) return cached as THREE.CanvasTexture;
    const [c, ctx] = this.canvas(128, 32);
    ctx.fillStyle = "#d8b021";
    ctx.fillRect(0, 0, 128, 32);
    ctx.fillStyle = "#1c1c1c";
    for (let x = -32; x < 160; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 32);
      ctx.lineTo(x + 16, 0);
      ctx.lineTo(x + 32, 0);
      ctx.lineTo(x + 16, 32);
      ctx.fill();
    }
    return this.finish(key, c, false);
  }

  /** Fachada de contêiner: nervuras verticais + código de identificação. */
  containerFace(color: string, code: string): THREE.CanvasTexture {
    const key = `cont:${color}:${code}`;
    const cached = this.cache.get(key);
    if (cached) return cached as THREE.CanvasTexture;
    const [c, ctx] = this.canvas(256, 128);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 256, 128);
    // Nervuras verticais
    for (let x = 0; x < 256; x += 16) {
      ctx.fillStyle = "rgba(0,0,0,0.16)";
      ctx.fillRect(x, 8, 5, 120);
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fillRect(x + 8, 8, 3, 120);
    }
    // Moldura superior/inferior
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.fillRect(0, 0, 256, 8);
    ctx.fillRect(0, 120, 256, 8);
    // Código alfanumérico
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.font = "bold 20px monospace";
    ctx.fillText(code, 12, 74);
    // Desgaste
    const rng = new SeededRandom(code.length * 31 + 7);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(70,40,25,${rng.range(0.05, 0.18)})`;
      ctx.fillRect(rng.range(0, 256), rng.range(0, 128), rng.range(1, 8), rng.range(1, 4));
    }
    return this.finish(key, c, false);
  }

  /** Janelas de edificação (grade iluminável). */
  windows(cols: number, rows: number, frame = "#3a4a58", lit = "#ffd98a"): THREE.CanvasTexture {
    const key = `win:${cols}x${rows}`;
    const cached = this.cache.get(key);
    if (cached) return cached as THREE.CanvasTexture;
    const [c, ctx] = this.canvas(256, 256);
    ctx.fillStyle = frame;
    ctx.fillRect(0, 0, 256, 256);
    const cw = 256 / cols;
    const ch = 256 / rows;
    const rng = new SeededRandom(cols * 13 + rows * 7);
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const on = rng.next() < 0.45;
        ctx.fillStyle = on ? lit : "#101c26";
        ctx.fillRect(col * cw + cw * 0.18, r * ch + ch * 0.2, cw * 0.64, ch * 0.6);
      }
    }
    return this.finish(key, c);
  }

  /** Nuvem estilizada (alpha em gradiente) para sprites. */
  cloud(): THREE.CanvasTexture {
    const key = "cloud";
    const cached = this.cache.get(key);
    if (cached) return cached as THREE.CanvasTexture;
    const [c, ctx] = this.canvas(128, 64);
    const rng = new SeededRandom(555);
    ctx.clearRect(0, 0, 128, 64);
    for (let i = 0; i < 14; i++) {
      const g = ctx.createRadialGradient(
        rng.range(24, 104), rng.range(24, 40), 2,
        rng.range(24, 104), rng.range(24, 40), rng.range(10, 26)
      );
      g.addColorStop(0, "rgba(255,255,255,0.75)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 64);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.cache.set(key, tex);
    return tex;
  }

  dispose(): void {
    for (const tex of this.cache.values()) tex.dispose();
    this.cache.clear();
  }
}