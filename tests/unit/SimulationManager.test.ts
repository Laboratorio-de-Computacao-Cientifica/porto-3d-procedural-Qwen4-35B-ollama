import { describe, it, expect } from "vitest";
import { SimulationManager } from "../../src/core/SimulationManager";

describe("SimulationManager", () => {
  it("não atualiza entidades quando pausado", () => {
    const sim = new SimulationManager(true);
    let calls = 0;
    sim.register(() => calls++);
    sim.setState("PAUSED");
    sim.update(0.016);
    expect(calls).toBe(0);
  });

  it("escala o tempo pela velocidade configurada", () => {
    const sim = new SimulationManager(true);
    sim.setSpeed(2);
    let accumulated = 0;
    sim.register((dt) => { accumulated += dt; });
    for (let i = 0; i < 100; i++) sim.update(0.01);
    expect(accumulated).toBeCloseTo(2.0, 5);
    expect(sim.virtualTime).toBeCloseTo(2.0, 5);
  });

  it("limita deltas excessivos (proteção contra saltos)", () => {
    const sim = new SimulationManager(true);
    let lastDt = 0;
    sim.register((dt) => { lastDt = dt; });
    sim.update(10); // delta absurdo (aba em background)
    expect(lastDt).toBeLessThanOrEqual(0.1);
  });

  it("togglePause alterna entre RUNNING e PAUSED", () => {
    const sim = new SimulationManager(false);
    expect(sim.state).toBe("READY");
    sim.setState("RUNNING");
    sim.togglePause();
    expect(sim.state).toBe("PAUSED");
    sim.togglePause();
    expect(sim.state).toBe("RUNNING");
  });

  it("reset zera o relógio virtual", () => {
    const sim = new SimulationManager(true);
    sim.update(0.016);
    sim.update(0.016);
    expect(sim.virtualTime).toBeGreaterThan(0);
    sim.reset();
    expect(sim.virtualTime).toBe(0);
  });
});