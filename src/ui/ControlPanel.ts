import { EventBus } from "../core/EventBus";
import { SceneManager } from "../core/SceneManager";
import { CameraManager } from "../core/CameraManager";
import { DayNightCycle } from "../environment/DayNightCycle";
import { WeatherSystem } from "../environment/Weather";
import { QualityProfile } from "../config/sceneConfig";
import { Application } from "../app/Application";

export interface StatsPayload {
  moved: number;
  picked: number;
  cycles: number;
  cranePhase: string;
  simTime: number;
  hour: number;
  state: string;
}

/**
 * Painel lateral de controle: simulação, horário, clima,
 * camadas, qualidade gráfica e indicadores operacionais.
 */
export class ControlPanel {
  private el: HTMLElement;
  private app: Application;
  private playBtn: HTMLButtonElement | undefined;
  private statsEl: HTMLDListElement | undefined;

  constructor(
    app: Application,
    bus: EventBus,
    private sceneMgr: SceneManager,
    private camMgr: CameraManager,
    private dayNight: DayNightCycle,
    private weather: WeatherSystem,
    private setQuality: (q: QualityProfile) => void,
  ) {
    this.app = app;
    this.el = document.getElementById("control-panel")!;
    this.build();
    bus.on("STATS_UPDATED", (p) => this.updateStats(p as StatsPayload));
    bus.on("SIMULATION_STATE_CHANGED", () => this.syncState());
  }

  private build(): void {
    this.el.innerHTML = "";
    this.el.appendChild(this.section("Simulação"));
    this.addSimulationControls();
    this.el.appendChild(this.section("Ambiente"));
    this.addEnvironmentControls();
    this.el.appendChild(this.section("Câmeras"));
    this.addCameraControls();
    this.el.appendChild(this.section("Camadas"));
    this.addLayerControls();
    this.el.appendChild(this.section("Indicadores"));
    this.addStatsBlock();
  }

  private section(title: string): HTMLElement {
    const h = document.createElement("h3");
    h.textContent = title;
    return h;
  }

  private button(label: string, onClick: () => void): HTMLButtonElement {
    const b = document.createElement("button");
    b.textContent = label;
    b.addEventListener("click", onClick);
    return b;
  }

  private addSimulationControls(): void {
    const row = document.createElement("div");
    row.className = "btn-row";
    this.playBtn = this.button("⏸ Pausar", () => {
      this.app.simulation.togglePause();
      this.dispatchEvent("SIMULATION_STATE_CHANGED");
      this.syncState();
    });
    row.appendChild(this.playBtn);
    row.appendChild(this.button("↺ Reset", () => {
      this.app.simulation.reset();
    }));
    this.el.appendChild(row);

    const speedRow = document.createElement("div");
    speedRow.className = "btn-row";
    for (const s of [0.25, 0.5, 1, 2, 4]) {
      const b = this.button(`${s}x`, () => {
        this.app.simulation.setSpeed(s);
        speedRow.querySelectorAll("button").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
      });
      if (s === 1) b.classList.add("active");
      speedRow.appendChild(b);
    }
    this.el.appendChild(speedRow);

    const craneBtn = this.button("Guindaste: ligado", () => {
      const c = this.app.craneRef;
      c.enabled = !c.enabled;
      craneBtn.textContent = `Guindaste: ${c.enabled ? "ligado" : "pausado"}`;
    });
    const trucksBtn = this.button("Veículos: ligados", () => {
      this.app.toggleTrucksPaused();
      trucksBtn.textContent = `Veículos: ${this.app.trucksPaused ? "pausados" : "ligados"}`;
    });
    const row2 = document.createElement("div");
    row2.className = "btn-row";
    row2.appendChild(craneBtn);
    row2.appendChild(trucksBtn);
    this.el.appendChild(row2);
  }

  private addEnvironmentControls(): void {
    // Horário
    const hourLabel = document.createElement("label");
    hourLabel.innerHTML = `Horário: <span id="hour-display"></span>`;
    const hourInput = document.createElement("input");
    hourInput.type = "range";
    hourInput.min = "0"; hourInput.max = "23.99"; hourInput.step = "0.01";
    hourInput.value = String(this.dayNight.hour);
    hourInput.addEventListener("input", () => {
      this.dayNight.setHour(parseFloat(hourInput.value));
      const disp = document.getElementById("hour-display");
      if (disp) disp.textContent = this.formatHour(this.dayNight.hour);
    });
    hourLabel.appendChild(hourInput);
    this.el.appendChild(hourLabel);
    const disp = document.getElementById("hour-display");
    if (disp) disp.textContent = this.formatHour(this.dayNight.hour);

    // Ciclo automático de horário
    const cycleRow = document.createElement("div");
    cycleRow.className = "btn-row";
    for (const [label, speed] of [["Manual", 0], ["Lento", 0.2], ["Rápido", 1.5]] as const) {
      cycleRow.appendChild(this.button(`Ciclo: ${label}`, () => {
        this.dayNight.cycleSpeed = speed;
      }));
    }
    this.el.appendChild(cycleRow);

    // Clima
    const weatherRow = document.createElement("div");
    weatherRow.className = "btn-row";
    for (const w of ["clear", "rain", "fog"] as const) {
      const b = this.button(w === "clear" ? "Limpo" : w === "rain" ? "Chuva" : "Neblina", () => {
        this.weather.setWeather(w);
      });
      if (w === "clear") b.classList.add("active");
      weatherRow.appendChild(b);
    }
    this.el.appendChild(weatherRow);

    // Qualidade gráfica
    const qualityRow = document.createElement("div");
    qualityRow.className = "btn-row";
    for (const q of ["low", "medium", "high", "ultra"] as const) {
      const b = this.button(q, () => {
        this.setQuality(q);
        qualityRow.querySelectorAll("button").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
      });
      if (q === "medium") b.classList.add("active");
      qualityRow.appendChild(b);
    }
    this.el.appendChild(qualityRow);
  }

  private addCameraControls(): void {
    const row = document.createElement("div");
    row.className = "btn-row";
    row.appendChild(this.button("Orbital (1)", () => this.camMgr.setMode("orbital")));
    row.appendChild(this.button("Áérea (2)", () => this.camMgr.setMode("aerial")));
    row.appendChild(this.button("Isométrica (3)", () => this.camMgr.setMode("isometric")));
    row.appendChild(this.button("Cinemática (4)", () => this.camMgr.setMode("cinematic")));
    this.el.appendChild(row);
  }

  private addLayerControls(): void {
    const wrap = document.createElement("div");
    wrap.className = "layer-grid";
    // Veículos vivem no grupo "ground" (piso + vias + veículos),
    // então a camada "Pátio e vias" controla ambos.
    const layers: Array<[string, string]> = [
      ["ship", "Navio"],
      ["crane", "Guindaste"],
      ["containers", "Contêineres"],
      ["ground", "Pátio"],
      ["vehicles", "Veículos"],
      ["buildings", "Edificações"],
      ["lights", "Iluminação"],
      ["markings", "Sinalização"],
      ["maritime", "Marítimo"],
      ["quay", "Cais"],
    ];
    for (const [name, label] of layers) {
      const item = document.createElement("label");
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = true;
      cb.addEventListener("change", () => this.sceneMgr.setLayerVisible(name, cb.checked));
      item.appendChild(cb);
      item.appendChild(document.createTextNode(label));
      wrap.appendChild(item);
    }
    this.el.appendChild(wrap);
  }

  private addStatsBlock(): void {
    this.statsEl = document.createElement("dl");
    this.statsEl.className = "stats";
    this.el.appendChild(this.statsEl);
    this.updateStats({
      moved: 0, picked: 0, cycles: 0, cranePhase: "—", simTime: 0,
      hour: this.dayNight.hour, state: this.app.simulation.state,
    });
  }

  private updateStats(p: StatsPayload): void {
    if (!this.statsEl) return;
    const rows: Array<[string, string]> = [
      ["Estado", p.state],
      ["Tempo sim.", formatDuration(p.simTime)],
      ["Horário", this.formatHour(p.hour)],
      ["Fase guindaste", p.cranePhase],
      ["Ciclos", String(p.cycles)],
      ["Cont. içados", String(p.picked)],
      ["Cont. depositados", String(p.moved)],
    ];
    this.statsEl.innerHTML = rows
      .map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`)
      .join("");
  }

  /** Modo apresentação: oculta/mostra o painel de controle. */
  toggleVisible(): void {
    const style = this.el.style;
    style.display = style.display === "none" ? "" : "none";
  }

  private syncState(): void {
    if (this.playBtn) {
      this.playBtn.textContent = this.app.simulation.state === "RUNNING" ? "⏸ Pausar" : "▶ Retomar";
    }
  }

  private dispatchEvent(name: string): void {
    window.dispatchEvent(new CustomEvent(`porto:${name}`));
  }

  private formatHour(h: number): string {
    const hh = Math.floor(h);
    const mm = Math.floor((h - hh) * 60);
    return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  }
}

function formatDuration(s: number): string {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}