export type RealtimeEvent =
  | {
      type: "CONNECTED";
    }
  | {
      type: "DISCONNECTED";
      reason?: string;
    };

export type RealtimeEventListener = (event: RealtimeEvent) => void;

export type EventPayload<T> = {
  eventId: string;
  eventType: string;
  occurredAt: string;
  payload: T;
};  