"use client";

import { useEffect, useRef, useState } from "react";

type ButtonStatus = "idle" | "sending" | "cooldown" | "error";

interface QuickOneCadetButtonProps {
  onRequest: () => Promise<void>;
  /** Segundos de bloqueo tras un envío exitoso para evitar duplicados */
  cooldownSeconds?: number;
  disabled?: boolean;
  className?: string;
}

export function QuickOneCadetButton({
  onRequest,
  cooldownSeconds = 2,
  disabled = false,
  className = "",
}: QuickOneCadetButtonProps) {
  const [status, setStatus] = useState<ButtonStatus>("idle");

  // Bloqueo síncrono para frenar doble-clic antes del re-render
  const inFlightRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearTimer();
  }, []);

  const handleClick = async () => {
    if (disabled || inFlightRef.current || status === "cooldown") return;

    inFlightRef.current = true;
    clearTimer();
    setStatus("sending");

    try {
      await onRequest();
      setStatus("cooldown");
      timerRef.current = window.setTimeout(() => {
        setStatus("idle");
      }, cooldownSeconds * 1000);
    } catch (err) {
      console.error("Error en solicitud rápida:", err);
      setStatus("error");
      timerRef.current = window.setTimeout(() => {
        setStatus("idle");
      }, 2500);
    } finally {
      inFlightRef.current = false;
    }
  };

  const isLocked = disabled || status === "sending" || status === "cooldown";

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      disabled={isLocked}
      title="Solicitar 1 cadete sin dirección (Alt + 1)"
      aria-label="Solicitar 1 cadete rápido sin dirección"
      aria-live="polite"
      className={`inline-flex h-9 items-center justify-center rounded-xl px-3 text-xs font-bold tracking-tight shadow-xs transition active:scale-[0.98] disabled:cursor-not-allowed sm:h-10 sm:px-3.5 ${
        status === "cooldown"
          ? "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300"
          : status === "error"
            ? "bg-red-600 text-white hover:bg-red-700"
            : status === "sending"
              ? "bg-emerald-700/80 text-white"
              : "bg-emerald-700 text-white hover:bg-emerald-800"
      } ${className}`}
    >
      {status === "sending" ? (
        <span>Enviando...</span>
      ) : status === "cooldown" ? (
        <span>Cadete solicitado</span>
      ) : status === "error" ? (
        <span>Error, reintentá</span>
      ) : (
        <span>Solicitar 1 cadete</span>
      )}
    </button>
  );
}