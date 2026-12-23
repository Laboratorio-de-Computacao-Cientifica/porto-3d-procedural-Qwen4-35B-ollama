export type SimulationState =
  | "INITIALIZING"
  | "READY"
  | "RUNNING"
  | "PAUSED"
  | "STOPPED";

export interface Simulated {
  /** Atualização da simulação com tempo escalado (s). */
  update(dtScaled: number, dtReal: number): void;
}

type UpdateFn = (dtScaled: number, dtReal: number) => void;

/**
 * Gerenciador central da simulação: relógio virtual, escala temporal,
 * pausa global e registro de entidades animadas.
 */
export class SimulationManager implements Simulated {
  state: SimulationState = "INITIALIZING";
  speed = 1;
  virtualTime = 0;

  private updaters: UpdateFn[] = [];

  constructor(autoStart: boolean) {
    this.state = autoStart ? "RUNNING" : "READY";
  }

  register(fn: UpdateFn): void {
    this.updaters.push(fn);
  }

  setState(state: SimulationState): void {
    this.state = state;
  }

  togglePause(): void {
    this.state = this.state === "PAUSED" ? "RUNNING" : "PAUSED";
  }

  setSpeed(speed: number): void {
    this.speed = speed;
  }

  reset(): void {
    this.virtualTime = 0;
  }

  update(dtReal: number): void {
    if (this.state !== "RUNNING") return;
    // Limita deltas excessivos (aba em background, saltos de relógio)
    const clamped = Math.min(dtReal, 0.1);
    const dtScaled = clamped * this.speed;
    this.virtualTime += dtScaled;
    for (const fn of this.updaters) fn(dtScaled, clamped);
  }
}