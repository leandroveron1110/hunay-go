// connectivity-manager.ts

type ConnectionState = "ONLINE" | "OFFLINE" | "CHECKING";

type ConnectivityListener = (state: ConnectionState) => void;

class ConnectivityManager {
  private state: ConnectionState = "CHECKING";

  private listeners: Set<ConnectivityListener> = new Set();

  // Última vez que se confirmó que el servidor respondía.
  private lastTimeOnline = Date.now();

  // Tiempo de tolerancia para microcortes.
  private readonly gracePeriod = 15000;

  public getState(): ConnectionState {
    return this.state;
  }

  public isOnline(): boolean {
    return this.state === "ONLINE";
  }

  public isOffline(): boolean {
    return this.state === "OFFLINE";
  }

  /**
   * Recibe el resultado de una comprobación de conectividad.
   *
   * No modifica el Circuit Breaker.
   */
  public reportHeartbeat(isAlive: boolean): void {
    const now = Date.now();

    if (isAlive) {
      this.lastTimeOnline = now;
      this.updateState("ONLINE");
      return;
    }

    // Si no hubo una respuesta satisfactoria durante el período de gracia,
    // consideramos que la conexión con el servidor está perdida.
    const timeSinceLastOnline = now - this.lastTimeOnline;

    if (timeSinceLastOnline >= this.gracePeriod) {
      this.updateState("OFFLINE");
    }
  }

  /**
   * Permite actualizar el estado por eventos del navegador.
   */
  public forceState(state: ConnectionState): void {
    if (state === "OFFLINE") {
      // La red del dispositivo informa que no hay conexión.
      this.lastTimeOnline = 0;
    }

    this.updateState(state);
  }

  private updateState(newState: ConnectionState): void {
    if (this.state === newState) {
      return;
    }

    this.state = newState;

    console.info(`[ConnectivityManager] ${newState}`);

    // Notifica a los componentes suscritos.
    this.listeners.forEach((listener) => {
      try {
        listener(newState);
      } catch (error) {
        console.error(
          "[ConnectivityManager] Error en un listener:",
          error,
        );
      }
    });
  }

  /**
   * Suscripción para hooks y componentes de React.
   */
  public subscribe(listener: ConnectivityListener): () => void {
    this.listeners.add(listener);

    // Devuelve la función para cancelar la suscripción.
    return () => {
      this.listeners.delete(listener);
    };
  }
}

export const connectivityManager = new ConnectivityManager();