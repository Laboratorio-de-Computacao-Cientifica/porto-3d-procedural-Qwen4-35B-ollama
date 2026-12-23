import { RenderManager, RenderStats } from "../core/RenderManager";

/**
 * Indicadores técnicos: FPS, frame time, draw calls e triângulos
 * (dados reais do renderer.info).
 */
export class PerformanceMonitor {
  private el: HTMLElement;
  private acc = 0;

  constructor(private renderMgr: RenderManager) {
    this.el = document.getElementById("perf")!;
  }

  tick(): void {
    this.acc++;
    if (this.acc % 30 !== 0) return;
    const s: RenderStats = this.renderMgr.stats();
    this.el.innerHTML =
      `<span title="Frames por segundo">${s.fps} FPS</span>` +
      `<span title="Tempo médio de frame">${s.frameMs} ms</span>` +
      `<span title="Draw calls">${s.drawCalls} calls</span>` +
      `<span title="Triângulos">${(s.triangles / 1000).toFixed(0)}k tri</span>`;
  }
}