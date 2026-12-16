type CircuitState = "CLOSED" | "OPEN" | "HALF_OPEN";

class CircuitBreaker {
  // Cantidad de fallos consecutivos.
  private failures = 0;

  // Cantidad de fallos permitidos antes de abrir el circuito.
  private readonly failureThreshold = 3;

  // Tiempo de espera antes de permitir una prueba.
  private readonly retryTimeout = 5000;

  // El circuito comienza permitiendo peticiones.
  private state: CircuitState = "CLOSED";

  // Momento a partir del cual se permite probar la recuperación.
  private nextAttempt = 0;

  // Evita ejecutar varias pruebas simultáneas en HALF_OPEN.
  private halfOpenRequestInProgress = false;

  public getState(): CircuitState {
    return this.state;
  }

  public getFailures(): number {
    return this.failures;
  }

  /**
   * Abre el circuito y bloquea temporalmente las peticiones.
   */
  private open(): void {
    this.state = "OPEN";
    this.nextAttempt = Date.now() + this.retryTimeout;
    this.halfOpenRequestInProgress = false;

    console.warn(
      `[CircuitBreaker] OPEN. Próximo intento permitido en ${this.retryTimeout} ms.`,
    );
  }

  /**
   * Cierra el circuito y permite las peticiones normalmente.
   */
  private close(): void {
    this.failures = 0;
    this.state = "CLOSED";
    this.nextAttempt = 0;
    this.halfOpenRequestInProgress = false;

    console.info("[CircuitBreaker] CLOSED");
  }

  /**
   * Permite una prueba para comprobar si el servicio se recuperó.
   */
  private halfOpen(): void {
    this.state = "HALF_OPEN";

    console.info("[CircuitBreaker] HALF_OPEN");
  }

  /**
   * Reinicia manualmente el circuito.
   *
   * No se ejecuta automáticamente desde el HealthMonitor.
   */
  public reset(): void {
    this.close();
  }

  /**
   * Ejecuta una operación protegida por el Circuit Breaker.
   */
  public async execute<T>(fn: () => Promise<T>): Promise<T> {
    // Si el circuito está abierto, comprobamos si terminó la espera.
    if (this.state === "OPEN") {
      if (Date.now() < this.nextAttempt) {
        throw new Error("Circuit breaker OPEN");
      }

      this.halfOpen();
    }

    // Si estamos probando la recuperación, permitimos una sola petición.
    const isProbe = this.state === "HALF_OPEN";

    if (isProbe) {
      if (this.halfOpenRequestInProgress) {
        throw new Error("Circuit breaker HALF_OPEN: prueba en curso");
      }

      this.halfOpenRequestInProgress = true;
    }

    try {
      const result = await fn();

      // Una operación exitosa confirma que podemos cerrar el circuito.
      this.close();

      return result;
    } catch (error) {
      if (isProbe) {
        // Si falla la prueba, volvemos a OPEN inmediatamente.
        this.open();
      } else {
        this.failures++;

        console.warn(
          `[CircuitBreaker] Fallo ${this.failures}/${this.failureThreshold}`,
        );

        if (this.failures >= this.failureThreshold) {
          this.open();
        }
      }

      throw error;
    } finally {
      // Si la prueba terminó sin cambiar el estado, liberamos el bloqueo.
      if (isProbe && this.state === "HALF_OPEN") {
        this.halfOpenRequestInProgress = false;
      }
    }
  }
}

export const circuitBreaker = new CircuitBreaker();