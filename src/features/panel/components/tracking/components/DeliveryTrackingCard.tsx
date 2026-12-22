"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BellRing,
  Check,
  Copy,
  Loader2,
  XCircle,
} from "lucide-react";
import type { CommandListResponse } from "@/mini-back/infrastructure/network/delivery/response/command-respose";
import { fecthCancelStops } from "@/mini-back/infrastructure/network/delivery/stops-api";

export type DeliveryItem = {
  stop: CommandListResponse["stops"][number];
  command: CommandListResponse;
};

interface DeliveryTrackingCardProps {
  item: DeliveryItem;
  now: number;
  compact: boolean;
  onCancelled: () => Promise<unknown>;
  /** Callback para notificar a la base de Hunay Go sobre la demora del cadete */
  onNotifyBase?: (payload: {
    stopId: string;
    commandId: string;
    courierId?: string;
    courierNumber?: number | string;
    elapsedMinutes: number;
  }) => Promise<unknown>;
}

const NOTIFY_THRESHOLD_MINUTES = 5; // 5-10 min es normal; desde los 8 min habilita aviso a base
const NOTIFY_COOLDOWN_MS = 2 * 60 * 1000; // 2 minutos anti-spam

const STATUS_META: Record<
  string,
  {
    label: string;
    dot: string;
    text: string;
    border: string;
  }
> = {
  PENDING: {
    label: "Sin cadete",
    dot: "bg-[#4A0638]",
    text: "text-[#4A0638]",
    border: "border-l-[#4A0638]",
  },
  ASSIGNED: {
    label: "Asignado",
    dot: "bg-sky-500",
    text: "text-sky-700",
    border: "border-l-sky-500",
  },
  PICKED_UP: {
    label: "En camino",
    dot: "bg-violet-500",
    text: "text-violet-700",
    border: "border-l-violet-500",
  },
  DELIVERED: {
    label: "Entregado",
    dot: "bg-emerald-500",
    text: "text-emerald-700",
    border: "border-l-emerald-500",
  },
  FAILED: {
    label: "Fallido",
    dot: "bg-red-500",
    text: "text-red-700",
    border: "border-l-red-500",
  },
  CANCELLED: {
    label: "Cancelado",
    dot: "bg-neutral-400",
    text: "text-neutral-500",
    border: "border-l-neutral-300",
  },
};

function getStatusMeta(status: string | null | undefined) {
  const key = status?.toUpperCase() ?? "";
  return (
    STATUS_META[key] ?? {
      label: "Sin estado",
      dot: "bg-neutral-400",
      text: "text-neutral-500",
      border: "border-l-neutral-300",
    }
  );
}

function getElapsedMinutes(createdAt: string, now: number) {
  const ts = new Date(createdAt).getTime();
  if (Number.isNaN(ts)) return 0;
  return Math.max(0, Math.floor((now - ts) / 60_000));
}

function formatTimeAndElapsed(date: string | Date, now: number) {
  const parsed = new Date(date);
  const ts = parsed.getTime();
  if (Number.isNaN(ts)) return { time: "--:--", elapsed: "" };

  const minutes = Math.max(0, Math.floor((now - ts) / 60_000));
  const hours = Math.floor(minutes / 60);

  const time = parsed.toLocaleTimeString("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  let elapsed: string;
  if (minutes < 1) elapsed = "recién";
  else if (minutes < 60) elapsed = `${minutes}m`;
  else {
    const rem = minutes % 60;
    elapsed = rem > 0 ? `${hours}h ${rem}m` : `${hours}h`;
  }

  return { time, elapsed };
}

function formatCurrency(value: number | null) {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(value);
}

function getDelayMeta(minutes: number) {
  if (minutes >= 30) {
    return {
      tag: "+30m crítica",
      dot: "bg-red-500",
      text: "text-red-700",
      border: "border-l-red-500",
      isCritical: true,
    };
  }
  if (minutes >= 15) {
    return {
      tag: "+15m demora",
      dot: "bg-orange-500",
      text: "text-orange-700",
      border: "border-l-orange-500",
      isCritical: false,
    };
  }
  return null;
}

export function DeliveryTrackingCard({
  item,
  now,
  compact,
  onCancelled,
  onNotifyBase,
}: DeliveryTrackingCardProps) {
  const { stop, command } = item;

  const [copied, setCopied] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");

  const [notifying, setNotifying] = useState(false);
  const [notifyError, setNotifyError] = useState("");
  const [notifyCooldownUntil, setNotifyCooldownUntil] = useState<number>(0);

  const statusKey = stop.status?.toUpperCase() ?? "";
  const statusMeta = getStatusMeta(statusKey);

  const { time, elapsed } = formatTimeAndElapsed(command.createdAt, now);
  const elapsedMinutes = getElapsedMinutes(command.createdAt, now);

  const isWaiting = statusKey === "PENDING";
  const hasCourierActive =
    Boolean(stop.courier) &&
    (statusKey === "ASSIGNED");

  const delay =
    isWaiting || hasCourierActive ? getDelayMeta(elapsedMinutes) : null;

  const canCancel = statusKey === "PENDING" || statusKey === "ASSIGNED";
  // Solo se muestra el botón de avisar a base si ya tiene cadete y lleva 8+ minutos
  const isDelayedEnoughToNotify = elapsedMinutes >= NOTIFY_THRESHOLD_MINUTES;
  const canNotifyBase =
    hasCourierActive && isDelayedEnoughToNotify;
  const isNotifyOnCooldown = notifyCooldownUntil > now;

  useEffect(() => {
    if (notifyCooldownUntil <= 0) return;
    const msLeft = notifyCooldownUntil - Date.now();
    if (msLeft <= 0) {
      setNotifyCooldownUntil(0);
      return;
    }
    const timeoutId = window.setTimeout(() => {
      setNotifyCooldownUntil(0);
    }, msLeft);
    return () => window.clearTimeout(timeoutId);
  }, [notifyCooldownUntil]);

  const failureReason = stop.failureReason || command.failureReason;
  const notesText = [stop.notes, command.notes].filter(Boolean).join(" · ");

  const courier = stop.courier;
  const address = stop.destination.address ?? "Dirección sin definir";
  const stopsCount = command.stops.length;

  async function handleCopyAddress() {
    if (!stop.destination.address) return;
    try {
      await navigator.clipboard.writeText(stop.destination.address);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      setCopied(false);
    }
  }

  async function handleNotifyBase() {
    if (!canNotifyBase || notifying || isNotifyOnCooldown || !onNotifyBase) {
      return;
    }

    setNotifying(true);
    setNotifyError("");

    try {
      await onNotifyBase({
        stopId: stop.id,
        commandId: command.id,
        courierId: (courier as { id?: string } | null)?.id,
        courierNumber: courier?.courierNumber ?? undefined,
        elapsedMinutes,
      });
      setNotifyCooldownUntil(Date.now() + NOTIFY_COOLDOWN_MS);
    } catch (err) {
      console.error("Error al notificar demora a la base:", err);
      setNotifyError(
        err instanceof Error
          ? err.message
          : "No se pudo notificar a la base.",
      );
    } finally {
      setNotifying(false);
    }
  }

  async function handleCancelConfirm() {
    if (!canCancel || cancelling) return;

    setCancelling(true);
    setCancelError("");

    try {
      await fecthCancelStops(stop.id);
      setConfirmCancel(false);
      await onCancelled();
    } catch (err) {
      console.error("Error al cancelar el envío:", err);
      setCancelError(
        err instanceof Error ? err.message : "No se pudo cancelar el envío.",
      );
    } finally {
      setCancelling(false);
    }
  }

  const showActions = canCancel || canNotifyBase;

  return (
    <article
      className={`rounded-xl border border-[#4A0638]/12 border-l-[3px] bg-white transition hover:border-[#4A0638]/25 ${
        delay?.border ?? statusMeta.border
      } ${failureReason ? "bg-red-50/20" : ""} ${
        compact ? "px-2.5 py-2" : "px-3 py-2.5"
      }`}
    >
      {/* Estado + demora + hora */}
      <div className="flex items-center justify-between gap-2 text-[10px]">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusMeta.dot}`}
          />
          <span className={`truncate font-semibold ${statusMeta.text}`}>
            {statusMeta.label}
          </span>
          {stopsCount > 1 && (
            <span className="shrink-0 rounded bg-neutral-100 px-1 py-0.2 font-semibold text-neutral-600">
              Lote {stopsCount}
            </span>
          )}
          {delay && (
            <span
              className={`inline-flex shrink-0 items-center gap-1 font-bold ${delay.text}`}
            >
              ·
              <span className={`h-1.5 w-1.5 rounded-full ${delay.dot}`} />
              {delay.tag}
            </span>
          )}
        </div>

        <span className="shrink-0 tabular-nums text-neutral-400">
          {time}
          {elapsed ? ` · ${elapsed}` : ""}
        </span>
      </div>

      {/* Dirección */}
      <div className="mt-1 flex items-start justify-between gap-1.5">
        <p
          className={`min-w-0 flex-1 font-semibold leading-snug text-neutral-900 ${
            compact ? "truncate text-xs" : "line-clamp-2 text-xs"
          }`}
          title={address}
        >
          {address}
        </p>

        {stop.destination.address && (
          <button
            type="button"
            onClick={() => void handleCopyAddress()}
            title={copied ? "Copiada" : "Copiar dirección"}
            aria-label={copied ? "Copiada" : "Copiar dirección"}
            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-neutral-400 hover:bg-[#FAF7F9] hover:text-[#4A0638]"
          >
            {copied ? (
              <Check className="h-3 w-3 text-emerald-600" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
          </button>
        )}
      </div>

      {/* Cadete + costo */}
      <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-neutral-100 pt-1.5">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {courier ? (
            <>
              {courier.courierNumber ? (
                <span className="shrink-0 rounded-md border border-[#4A0638]/20 bg-[#FAF7F9] px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums text-[#4A0638]">
                  #{courier.courierNumber}
                </span>
              ) : (
                <span className="shrink-0 rounded-md bg-neutral-100 px-1.5 py-0.5 text-[10px] font-semibold text-neutral-600">
                  S/N
                </span>
              )}

              <span
                className="min-w-0 truncate text-[11px] font-medium text-neutral-700"
                title={courier.fullName}
              >
                {courier.fullName}
              </span>
            </>
          ) : (
            <span className="text-[10px] font-medium text-neutral-400">
              Sin cadete
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 text-[10px] tabular-nums">
          {stop.quotedCost !== null && (
            <span className="font-semibold text-neutral-800">
              {formatCurrency(stop.quotedCost)}
            </span>
          )}
          {!compact && stop.distanceKm !== null && (
            <span className="text-neutral-400">· {stop.distanceKm} km</span>
          )}
        </div>
      </div>

      {/* Falla */}
      {failureReason && (
        <p className="mt-1.5 flex items-center gap-1 text-[10px] font-semibold text-red-700">
          <AlertTriangle className="h-3 w-3 shrink-0" />
          <span className="truncate">{failureReason}</span>
        </p>
      )}

      {/* Notas */}
      {!compact && notesText && (
        <p
          className="mt-1 line-clamp-1 text-[10px] text-neutral-500"
          title={notesText}
        >
          <span className="font-semibold text-[#4A0638]/80">Nota:</span>{" "}
          {notesText}
        </p>
      )}

      {/* Acciones: Notificar demora a la base + Cancelación inline */}
      {showActions && (
        <div className="mt-2 space-y-1.5 border-t border-neutral-100 pt-2">
          {!confirmCancel ? (
            <div className="flex items-center gap-1.5">
              {canNotifyBase && (
                <button
                  type="button"
                  onClick={() => void handleNotifyBase()}
                  disabled={notifying || isNotifyOnCooldown || cancelling}
                  title={
                    isNotifyOnCooldown
                      ? "Ya se avisó a la base recientemente"
                      : "Avisar a la base que este cadete está demorado"
                  }
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-65 ${
                    isNotifyOnCooldown
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : delay?.isCritical
                        ? "border-red-300 bg-red-600 text-white hover:bg-red-700"
                        : "border-orange-300 bg-orange-50 text-orange-800 hover:bg-orange-100"
                  }`}
                >
                  {notifying ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Avisando...
                    </>
                  ) : isNotifyOnCooldown ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Aviso enviado
                    </>
                  ) : (
                    <>
                      <BellRing className="h-3.5 w-3.5" />
                      Avisar a base
                    </>
                  )}
                </button>
              )}

              {canCancel && (
                <button
                  type="button"
                  onClick={() => setConfirmCancel(true)}
                  disabled={cancelling || notifying}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-bold text-red-700 transition hover:border-red-300 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50 ${
                    canNotifyBase ? "shrink-0" : "w-full"
                  }`}
                >
                  <XCircle className="h-3.5 w-3.5" />
                  {canNotifyBase ? "Cancelar" : "Cancelar envío"}
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setConfirmCancel(false)}
                disabled={cancelling}
                className="flex-1 rounded-lg border border-neutral-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
              >
                No
              </button>
              <button
                type="button"
                onClick={() => void handleCancelConfirm()}
                disabled={cancelling}
                className="inline-flex flex-[1.5] items-center justify-center gap-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {cancelling ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Cancelando...
                  </>
                ) : (
                  "Confirmar cancelación"
                )}
              </button>
            </div>
          )}

          {notifyError && (
            <p role="alert" className="text-[10px] font-medium text-red-700">
              {notifyError}
            </p>
          )}

          {cancelError && (
            <p role="alert" className="text-[10px] font-medium text-red-700">
              {cancelError}
            </p>
          )}
        </div>
      )}
    </article>
  );
}