// logistics-origin.realtime.ts
import type { QueryClient } from "@tanstack/react-query";
import { io, Socket } from "socket.io-client";

import { setRealtimeConnected } from "../connectivity/health-monitor";
import { realtimeEventBus } from "./realtime-event-bus";
import { registerLogisticsOriginListeners } from "./logistics-origin.listeners";

let logisticsOriginSocket: Socket | null = null;
let activeLogisticsOriginId: string | null = null;
let cleanupListeners: (() => void) | null = null;

export function connectLogisticsOriginRealtime(
  accessToken: string,
  logisticsOriginId: string,
  queryClient: QueryClient,
) {
  if (!logisticsOriginId) {
    throw new Error(
      "No se puede conectar a LogisticsOrigin sin logisticsOriginId",
    );
  }

  if (
    logisticsOriginSocket?.active &&
    activeLogisticsOriginId === logisticsOriginId
  ) {
    return logisticsOriginSocket;
  }

  disconnectLogisticsOriginRealtime();

  activeLogisticsOriginId = logisticsOriginId;

  logisticsOriginSocket = io(
    `${process.env.NEXT_PUBLIC_WS_URL}/ws/logistics-origin`,
    {
      auth: { token: accessToken },
      transports: ["websocket"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    },
  );

  const socket = logisticsOriginSocket;

  cleanupListeners = registerLogisticsOriginListeners(
    socket,
    queryClient,
    logisticsOriginId,
  );

  socket.on("connect", () => {
    console.log("[LogisticsOriginRealtime] Conectado:", logisticsOriginId);
    setRealtimeConnected(true);
    realtimeEventBus.publish({ type: "CONNECTED" });

    socket.emit(
      "room:join",
      { logisticsOriginId },
      (response: { success: boolean; message?: string; room?: string }) => {
        if (!response?.success) {
          console.error(
            "[LogisticsOriginRealtime] No se pudo ingresar a la sala:",
            response?.message,
          );
          return;
        }

        console.log(
          "[LogisticsOriginRealtime] Suscripción confirmada:",
          response.room,
        );
      },
    );
  });

  socket.on("disconnect", (reason) => {
    console.warn("[LogisticsOriginRealtime] Desconectado:", reason);
    realtimeEventBus.publish({ type: "DISCONNECTED", reason });
    setRealtimeConnected(false);
  });

  socket.on("connect_error", (error) => {
    console.error(
      "[LogisticsOriginRealtime] Error de conexión:",
      error.message,
    );
    realtimeEventBus.publish({ type: "DISCONNECTED", reason: error.message });
    setRealtimeConnected(false);
  });

  return socket;
}

export function disconnectLogisticsOriginRealtime() {
  cleanupListeners?.();
  cleanupListeners = null;

  if (logisticsOriginSocket) {
    logisticsOriginSocket.removeAllListeners();
    logisticsOriginSocket.disconnect();
    logisticsOriginSocket = null;
  }

  activeLogisticsOriginId = null;
  realtimeEventBus.publish({ type: "DISCONNECTED" });
  setRealtimeConnected(false);
}
