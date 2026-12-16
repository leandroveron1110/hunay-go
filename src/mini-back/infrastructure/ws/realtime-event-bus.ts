import { RealtimeEvent, RealtimeEventListener } from "./realtime-events.types";

class RealtimeEventBus {
  private listeners = new Set<RealtimeEventListener>();

  publish(event: RealtimeEvent): void {
    this.listeners.forEach((listener) => {
      try {
        listener(event);
      } catch (error) {
        console.error("[RealtimeEventBus] Error en suscriptor:", error);
      }
    });
  }

  subscribe(listener: RealtimeEventListener): () => void {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }
}

export const realtimeEventBus = new RealtimeEventBus();
