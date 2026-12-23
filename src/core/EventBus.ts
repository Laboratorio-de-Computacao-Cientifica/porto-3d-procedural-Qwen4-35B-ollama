/**
 * Barramento de eventos tipado da aplicação.
 * Usado para acoplar simulação ↔ UI sem dependência circular.
 */
export type PortEvent =
  | "SIMULATION_STATE_CHANGED"
  | "CRANE_STATE_CHANGED"
  | "CONTAINER_PICKED"
  | "CONTAINER_DROPPED"
  | "TRUCK_ARRIVED"
  | "TRUCK_DEPARTED"
  | "LIGHTS_CHANGED"
  | "WEATHER_CHANGED"
  | "HOUR_CHANGED"
  | "OBJECT_SELECTED"
  | "OBJECT_DESELECTED"
  | "CAMERA_MODE_CHANGED"
  | "LAYERS_CHANGED"
  | "STATS_UPDATED";

interface Handler {
  (payload?: unknown): void;
}

export class EventBus {
  private handlers = new Map<PortEvent, Set<Handler>>();

  on(event: PortEvent, handler: Handler): () => void {
    let set = this.handlers.get(event);
    if (!set) {
      set = new Set();
      this.handlers.set(event, set);
    }
    set.add(handler);
    return () => set!.delete(handler);
  }

  emit(event: PortEvent, payload?: unknown): void {
    const set = this.handlers.get(event);
    if (!set) return;
    for (const h of set) {
      try {
        h(payload);
      } catch (err) {
        console.error(`[EventBus] handler falhou para ${event}`, err);
      }
    }
  }

  clear(): void {
    this.handlers.clear();
  }
}