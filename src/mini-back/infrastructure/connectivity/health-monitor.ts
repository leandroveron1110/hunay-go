
import { connectivityManager } from "./connectivity-manager";

const HEALTH_CHECK_INTERVAL = 6000;
const HEALTH_CHECK_TIMEOUT = 5000;

let monitorStarted = false;
let realtimeConnected = false;

let healthCheckInterval: ReturnType<typeof setInterval> | null = null;
let activeController: AbortController | null = null;

function stopHealthChecks(): void {
  if (healthCheckInterval !== null) {
    clearInterval(healthCheckInterval);
    healthCheckInterval = null;
  }

  // Si había un ping en ejecución, lo cancelamos.
  if (activeController) {
    activeController.abort();
    activeController = null;
  }
}

function startHealthChecks(): void {
  if (
    !monitorStarted ||
    realtimeConnected ||
    healthCheckInterval !== null
  ) {
    return;
  }

  // Primer chequeo inmediato.
  void checkServerHealth();

  // Chequeos periódicos mientras no exista WS.
  healthCheckInterval = setInterval(() => {
    if (!realtimeConnected) {
      void checkServerHealth();
    }
  }, HEALTH_CHECK_INTERVAL);
}

/**
 * El WebSocket comunica su estado al Health Monitor.
 */
export function setRealtimeConnected(connected: boolean): void {
  realtimeConnected = connected;

  if (connected) {
    console.log("[HealthMonitor] WS conectado. Desactivando ping HTTP.");

    stopHealthChecks();

    // La conexión WS confirma conectividad con el servidor.
    connectivityManager.reportHeartbeat(true);

    return;
  }

  console.log("[HealthMonitor] WS desconectado. Activando ping HTTP.");

  if (!navigator.onLine) {
    connectivityManager.forceState("OFFLINE");
    return;
  }

  startHealthChecks();
}

/**
 * Comprueba si el servidor HTTP responde.
 */
export async function checkServerHealth(): Promise<boolean> {
  if (typeof window === "undefined") {
    return false;
  }

  // Si WS está conectado, no necesitamos hacer ping.
  if (realtimeConnected) {
    return true;
  }

  if (!navigator.onLine) {
    connectivityManager.forceState("OFFLINE");
    return false;
  }

  if (activeController) {
    return false;
  }

  const controller = new AbortController();
  activeController = controller;

  const timeout = setTimeout(() => {
    controller.abort();
  }, HEALTH_CHECK_TIMEOUT);

  try {
    const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;

    if (!baseUrl) {
      throw new Error(
        "NEXT_PUBLIC_API_BASE_URL no está configurada",
      );
    }

    const url = `${baseUrl.replace(/\/+$/, "")}/health/ping?t=${Date.now()}`;

    const response = await fetch(url, {
      method: "GET",
      cache: "no-store",
      credentials: "omit",
      signal: controller.signal,
      headers: {
        Accept: "application/json",
      },
    });

    if (response.status === 200) {
      connectivityManager.reportHeartbeat(true);
      return true;
    }

    console.warn(
      "[HealthMonitor] El servidor respondió con error:",
      response.status,
    );

    connectivityManager.reportHeartbeat(false);
    return false;
  } catch (error: unknown) {
    if (!navigator.onLine) {
      connectivityManager.forceState("OFFLINE");
    } else {
      const message =
        error instanceof Error ? error.message : String(error);

      console.warn("[HealthMonitor] Falló la comprobación:", message);

      connectivityManager.reportHeartbeat(false);
    }

    return false;
  } finally {
    clearTimeout(timeout);

    if (activeController === controller) {
      activeController = null;
    }
  }
}

function handleOnline(): void {
  if (realtimeConnected) return;

  connectivityManager.forceState("CHECKING");
  startHealthChecks();
}

function handleOffline(): void {
  connectivityManager.forceState("OFFLINE");
}

function handleVisibilityChange(): void {
  if (
    document.visibilityState === "visible" &&
    !realtimeConnected
  ) {
    void checkServerHealth();
  }
}

function handleFocus(): void {
  if (!realtimeConnected) {
    void checkServerHealth();
  }
}

/**
 * Inicia el monitor.
 */
export function startHealthMonitor(): void {
  if (typeof window === "undefined" || monitorStarted) {
    return;
  }

  monitorStarted = true;

  window.addEventListener("online", handleOnline);
  window.addEventListener("offline", handleOffline);

  document.addEventListener(
    "visibilitychange",
    handleVisibilityChange,
  );

  window.addEventListener("focus", handleFocus);

  // Si WS ya está conectado, no iniciamos los ping.
  if (!realtimeConnected) {
    startHealthChecks();
  }
}

/**
 * Detiene el monitor y limpia sus recursos.
 */
export function stopHealthMonitor(): void {
  if (typeof window === "undefined" || !monitorStarted) {
    return;
  }

  monitorStarted = false;

  stopHealthChecks();

  window.removeEventListener("online", handleOnline);
  window.removeEventListener("offline", handleOffline);

  document.removeEventListener(
    "visibilitychange",
    handleVisibilityChange,
  );

  window.removeEventListener("focus", handleFocus);
}
