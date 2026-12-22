"use client";

import { useEffect, useMemo, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { apiPost } from "@/lib/apiFetch";
import { useCommands } from "@/mini-back/infrastructure/stores/delivery/command.queries";
import type { CommandListResponse } from "@/mini-back/infrastructure/network/delivery/response/command-respose";
import { COMMAND_KEYS } from "@/mini-back/infrastructure/stores/delivery/command.keys";
import {
  DeliveryTrackingCard,
  type DeliveryItem,
} from "./components/DeliveryTrackingCard";
import { notifyBaseDelay } from "@/mini-back/infrastructure/network/notifications/notifications-api";

interface DeliveryTrackingPanelProps {
  logisticsOriginId: string | null;
}

type FilterTab = "ACTIVE" | "WAITING" | "IN_PROGRESS" | "DONE";
type ViewMode = "DETAILED" | "COMPACT";

const TERMINAL_STATUSES = new Set(["DELIVERED", "FAILED", "CANCELLED"]);

function normalizeStatus(status: string | null | undefined) {
  return status?.toUpperCase() ?? "";
}

function isTerminal(status: string | null | undefined) {
  return TERMINAL_STATUSES.has(normalizeStatus(status));
}

function getCreatedAtTimestamp(iso: string) {
  const ts = new Date(iso).getTime();
  return Number.isNaN(ts) ? 0 : ts;
}

export function DeliveryTrackingPanel({
  logisticsOriginId,
}: DeliveryTrackingPanelProps) {
  const {
    data: commands = [],
    isPending,
    isFetching,
    isError,
    error,
    refetch,
  } = useCommands(logisticsOriginId);

  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<FilterTab>("ACTIVE");
  const [viewMode, setViewMode] = useState<ViewMode>("DETAILED");
  const [search, setSearch] = useState("");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(Date.now());
    }, 30_000);
    return () => window.clearInterval(interval);
  }, []);

  const { counts, criticalWaitingCount, filteredItems } = useMemo(() => {
    const allItems: DeliveryItem[] = commands.flatMap((command) =>
      command.stops.map((stop) => ({ stop, command })),
    );

    const active = allItems.filter(({ stop }) => !isTerminal(stop.status));
    const waiting = active.filter(
      ({ stop }) => normalizeStatus(stop.status) === "PENDING",
    );
    const inProgress = active.filter(
      ({ stop }) => normalizeStatus(stop.status) !== "PENDING",
    );
    const done = allItems.filter(({ stop }) => isTerminal(stop.status));

    const criticalWaiting = waiting.filter(({ command }) => {
      const elapsedMin = Math.floor(
        (now - getCreatedAtTimestamp(command.createdAt)) / 60_000,
      );
      return elapsedMin >= 30;
    }).length;

    let list = active;
    if (activeTab === "WAITING") list = waiting;
    if (activeTab === "IN_PROGRESS") list = inProgress;
    if (activeTab === "DONE") list = done;

    const term = search.trim().toLowerCase();
    if (term) {
      list = list.filter(({ stop, command }) => {
        return (
          stop.destination.address?.toLowerCase().includes(term) ||
          stop.courier?.fullName?.toLowerCase().includes(term) ||
          String(stop.courier?.courierNumber ?? "").includes(term) ||
          stop.notes?.toLowerCase().includes(term) ||
          stop.failureReason?.toLowerCase().includes(term) ||
          command.notes?.toLowerCase().includes(term) ||
          command.id.toLowerCase().includes(term)
        );
      });
    }

    list = [...list].sort((a, b) => {
      const dateA = getCreatedAtTimestamp(a.command.createdAt);
      const dateB = getCreatedAtTimestamp(b.command.createdAt);

      if (activeTab === "DONE") return dateB - dateA;

      if (activeTab === "ACTIVE") {
        const pendingA = normalizeStatus(a.stop.status) === "PENDING";
        const pendingB = normalizeStatus(b.stop.status) === "PENDING";
        if (pendingA !== pendingB) return pendingA ? -1 : 1;
      }

      return dateA - dateB;
    });

    return {
      counts: {
        active: active.length,
        waiting: waiting.length,
        inProgress: inProgress.length,
        done: done.length,
      },
      criticalWaitingCount: criticalWaiting,
      filteredItems: list,
    };
  }, [commands, activeTab, search, now]);

  if (!logisticsOriginId) {
    return (
      <div className="rounded-xl border border-[#4A0638]/15 bg-[#FAF7F9] px-3.5 py-3 text-xs text-[#4A0638]">
        Este local todavía no tiene configurado un punto de despacho logístico.
      </div>
    );
  }

  const tabs: {
    key: FilterTab;
    label: string;
    count: number;
    alert?: boolean;
  }[] = [
    { key: "ACTIVE", label: "Activos", count: counts.active },
    {
      key: "WAITING",
      label: "Sin cadete",
      count: counts.waiting,
      alert: criticalWaitingCount > 0,
    },
    { key: "IN_PROGRESS", label: "En curso", count: counts.inProgress },
    { key: "DONE", label: "Finalizados", count: counts.done },
  ];

  const isCompact = viewMode === "COMPACT";

  const handleStopCancelled = async (stopId: string) => {
    queryClient.setQueryData<CommandListResponse[]>(
      COMMAND_KEYS.list(logisticsOriginId),
      (previous) =>
        previous?.map((command) => ({
          ...command,
          stops: command.stops.map((stop) =>
            stop.id === stopId ? { ...stop, status: "CANCELLED" } : stop,
          ),
        })),
    );

    await queryClient.invalidateQueries({
      queryKey: COMMAND_KEYS.list(logisticsOriginId),
    });
  };

const handleNotifyBase = async (payload: {
  stopId: string;
  commandId: string;
  courierId?: string;
  courierNumber?: number | string;
  elapsedMinutes: number;
}) => {
  if (!logisticsOriginId) return;

  await notifyBaseDelay({
    ...payload,
    logisticsOriginId,
    deliveryBaseId: "3260386a-2d8b-4d33-afdf-c0f8a3deea22",
  });
};

  return (
    <section className="w-full space-y-2.5">
      {/* Barra superior compacta */}
      <div className="rounded-xl border border-[#4A0638]/12 bg-white p-2.5 sm:px-3.5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-neutral-900">Entregas</h2>
            <span className="rounded-md bg-[#FAF7F9] px-2 py-0.5 text-[11px] font-bold text-[#4A0638] tabular-nums">
              {counts.active} activos
            </span>
            {criticalWaitingCount > 0 && (
              <span className="rounded-md bg-red-50 px-2 py-0.5 text-[11px] font-bold text-red-700 ring-1 ring-red-200 tabular-nums">
                {criticalWaitingCount} +30m
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <div className="relative min-w-0 flex-1 sm:w-60 sm:flex-none">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Dirección, cadete o #número..."
                aria-label="Buscar entrega por dirección o cadete"
                className="w-full rounded-lg border border-neutral-200 bg-[#FAF7F9]/50 py-1.5 pl-8 pr-2.5 text-xs text-neutral-900 placeholder:text-neutral-400 outline-none focus:border-[#4A0638] focus:bg-white"
              />
            </div>

            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
              aria-label="Actualizar entregas"
              title="Actualizar"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#4A0638]/15 bg-white text-[#4A0638] hover:bg-[#FAF7F9] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </div>

        {/* Pestañas + vista */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 pt-2">
          <div
            role="tablist"
            aria-label="Filtrar entregas"
            className="flex gap-1 overflow-x-auto pb-0.5"
          >
            {tabs.map((tab) => {
              const selected = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.key)}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    selected
                      ? "bg-[#4A0638] text-white"
                      : "text-neutral-600 hover:bg-[#FAF7F9] hover:text-[#4A0638]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded px-1 text-[10px] tabular-nums ${
                      selected
                        ? "bg-white/20 text-white"
                        : tab.alert
                          ? "bg-red-100 font-bold text-red-700"
                          : "bg-neutral-100 text-neutral-600"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-0.5 rounded-lg bg-[#FAF7F9] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setViewMode("DETAILED")}
              aria-pressed={viewMode === "DETAILED"}
              className={`rounded-md px-2 py-0.5 font-semibold transition ${
                viewMode === "DETAILED"
                  ? "bg-[#4A0638] text-white"
                  : "text-neutral-600 hover:text-[#4A0638]"
              }`}
            >
              Normal
            </button>
            <button
              type="button"
              onClick={() => setViewMode("COMPACT")}
              aria-pressed={viewMode === "COMPACT"}
              className={`rounded-md px-2 py-0.5 font-semibold transition ${
                viewMode === "COMPACT"
                  ? "bg-[#4A0638] text-white"
                  : "text-neutral-600 hover:text-[#4A0638]"
              }`}
            >
              Compacta
            </button>
          </div>
        </div>
      </div>

      {/* Leyenda mínima de espera */}
      {(activeTab === "ACTIVE" ||
        activeTab === "WAITING" ||
        activeTab === "IN_PROGRESS") && (
        <div className="flex flex-wrap items-center gap-3 px-1 text-[10px] text-neutral-500">
          <span className="inline-flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[#4A0638]" />
            menos de 8m normal
          </span>
          <span className="inline-flex items-center gap-1 text-amber-700">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            8m+ avisar a base
          </span>
          <span className="inline-flex items-center gap-1 text-orange-700">
            <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
            15m+ demora
          </span>
          <span className="inline-flex items-center gap-1 text-red-700">
            <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
            30m+ crítica
          </span>
        </div>
      )}

      {isPending && (
        <div className="rounded-xl border border-[#4A0638]/12 bg-white p-6 text-center text-xs text-neutral-500">
          Cargando entregas...
        </div>
      )}

      {isError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs"
        >
          <p className="font-semibold text-red-800">
            No se pudieron cargar los pedidos.
          </p>
          <p className="mt-0.5 text-red-700">{String(error)}</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-2 font-bold text-red-800 underline"
          >
            Reintentar
          </button>
        </div>
      )}

      {!isPending && !isError && filteredItems.length === 0 && (
        <div className="rounded-xl border border-dashed border-[#4A0638]/20 bg-white p-6 text-center text-xs">
          <p className="font-semibold text-neutral-800">
            {search ? "Sin resultados" : "No hay entregas"}
          </p>
          <p className="mt-0.5 text-neutral-500">
            {search
              ? "Probá con otro texto."
              : "Los pedidos nuevos aparecerán acá."}
          </p>
        </div>
      )}

      {!isPending && !isError && filteredItems.length > 0 && (
        <>
          <div
            className={`grid gap-2 ${
              isCompact
                ? "grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
                : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
            }`}
          >
            {filteredItems.map((item) => (
              <DeliveryTrackingCard
                key={item.stop.id}
                item={item}
                now={now}
                compact={isCompact}
                onCancelled={() => handleStopCancelled(item.stop.id)}
                onNotifyBase={handleNotifyBase}
              />
            ))}
          </div>

          <div className="flex items-center justify-between px-1 text-[10px] text-neutral-400">
            <span>
              {filteredItems.length}{" "}
              {filteredItems.length === 1 ? "entrega" : "entregas"}
            </span>
            <span>{isCompact ? "Vista compacta" : "Vista normal"}</span>
          </div>
        </>
      )}
    </section>
  );
}
