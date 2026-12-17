
"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  XCircle,
  Loader2,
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
}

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

  if (Number.isNaN(ts)) {
    return { time: "--:--", elapsed: "" };
  }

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
    };
  }

  if (minutes >= 15) {
    return {
      tag: "+15m demora",
      dot: "bg-orange-500",
      text: "text-orange-700",
      border: "border-l-orange-500",
    };
  }

  return null;
}

export function DeliveryTrackingCard({
  item,
  now,
  compact,
  onCancelled,
}: DeliveryTrackingCardProps) {
  const { stop, command } = item;

  const [copied, setCopied] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");

  const statusKey = stop.status?.toUpperCase() ?? "";
  const statusMeta = getStatusMeta(statusKey);

  const { time, elapsed } = formatTimeAndElapsed(
    command.createdAt,
    now,
  );

  const elapsedMinutes = getElapsedMinutes(command.createdAt, now);

  const isWaiting = statusKey === "PENDING";
  const delay = isWaiting ? getDelayMeta(elapsedMinutes) : null;

  const canCancel =
    statusKey === "PENDING" || statusKey === "ASSIGNED";

  const failureReason = stop.failureReason || command.failureReason;
  const notesText = [stop.notes, command.notes]
    .filter(Boolean)
    .join(" · ");

  const courier = stop.courier;
  const address = stop.destination.address ?? "Dirección sin definir";

  async function handleCopyAddress() {
    if (!stop.destination.address) return;

    try {
      await navigator.clipboard.writeText(stop.destination.address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      setCopied(false);
    }
  }

  async function handleCancel() {
    if (!canCancel || cancelling) return;

    const confirmed = window.confirm(
      `¿Estás seguro de cancelar este envío?\n\n${address}\n\nEsta acción no se puede deshacer.`,
    );

    if (!confirmed) return;

    setCancelling(true);
    setCancelError("");

    try {
      await fecthCancelStops(stop.id);
      await onCancelled();
    } catch (error) {
      console.error("Error al cancelar el envío:", error);

      setCancelError(
        error instanceof Error
          ? error.message
          : "No se pudo cancelar el envío.",
      );
    } finally {
      setCancelling(false);
    }
  }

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
            onClick={handleCopyAddress}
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
            <span className="text-neutral-400">
              · {stop.distanceKm} km
            </span>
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
          <span className="font-semibold text-[#4A0638]/80">
            Nota:
          </span>{" "}
          {notesText}
        </p>
      )}

      {/* Cancelación */}
      {canCancel && (
        <div className="mt-2 border-t border-neutral-100 pt-2">
          <button
            type="button"
            onClick={handleCancel}
            disabled={cancelling}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-bold text-red-700 transition hover:border-red-300 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {cancelling ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Cancelando...
              </>
            ) : (
              <>
                <XCircle className="h-3.5 w-3.5" />
                Cancelar envío
              </>
            )}
          </button>

          {cancelError && (
            <p className="mt-1 text-[10px] font-medium text-red-700">
              {cancelError}
            </p>
          )}
        </div>
      )}
    </article>
  );
}
