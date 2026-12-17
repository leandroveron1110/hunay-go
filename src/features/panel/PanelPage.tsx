"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Bike, Calculator, LogOut, Plus, X } from "lucide-react";
import {
  clearSession,
  getSession,
  LoginLogisticsOriginResponse,
} from "@/mini-back/infrastructure/stores/session/session";
import { DeliveryTrackingPanel } from "./components/tracking/DeliveryTrackingPanel";
import {
  RequestCadetData,
  RequestCadetModal,
} from "./components/RequestCadetModal";
import {
  QuickQuoteCard,
  QuickQuoteSubmitData,
} from "./components/QuickQuoteCard";
import { fetchCreateCommand } from "@/mini-back/infrastructure/network/delivery/command-api";
import { CreateStopsDto } from "@/mini-back/infrastructure/network/delivery/request/stops-request";
import { COMMAND_KEYS } from "@/mini-back/infrastructure/stores/delivery/command.keys";
import {
  buildCreatedCommand,
  CommandListResponse,
} from "@/mini-back/infrastructure/network/delivery/response/command-respose";

export default function PanelPage() {
  const router = useRouter();

  const [session, setSession] = useState<LoginLogisticsOriginResponse | null>(
    null,
  );
  const [isRequestOpen, setIsRequestOpen] = useState(false);
  const [isQuoteOpen, setIsQuoteOpen] = useState(false);

  useEffect(() => {
    const currentSession = getSession();
    if (
      !currentSession?.accessToken ||
      !currentSession?.account?.logisticsOriginId
    ) {
      router.replace("/login");
      return;
    }
    setSession(currentSession);
  }, [router]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey) return;
      if (!event.altKey) return;

      const key = event.key.toLowerCase();

      if (key === "c") {
        event.preventDefault();
        setIsRequestOpen(false);
        setIsQuoteOpen((prev) => !prev);
      } else if (key === "n") {
        event.preventDefault();
        setIsQuoteOpen(false);
        setIsRequestOpen((prev) => !prev);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  function handleLogout() {
    clearSession();
    router.replace("/login");
  }

  const origin = session?.account?.logisticsOrigin ?? null;
  const logisticsOriginId = session?.account?.logisticsOriginId ?? null;

  const originCoordinates =
    origin &&
    Number.isFinite(Number(origin.latitude)) &&
    Number.isFinite(Number(origin.longitude))
      ? {
          latitude: Number(origin.latitude),
          longitude: Number(origin.longitude),
        }
      : undefined;

  const queryClient = useQueryClient();

  async function handleCreateDispatch(data: {
    quantity: number;
    address: string | null;
    note?: string;
    price?: number | null;
    distanceKm?: number | null;
    destinationLatitude?: number | null;
    destinationLongitude?: number | null;
  }) {
    if (!logisticsOriginId || !origin) return;

    const trimmedAddress = data.address?.trim() || undefined;
    const trimmedNote = data.note?.trim() || undefined;

    const stops: CreateStopsDto[] = Array.from(
      { length: data.quantity },
      () => ({
        destinationAddress: trimmedAddress,
        destinationLatitude:
          typeof data.destinationLatitude === "number"
            ? data.destinationLatitude
            : undefined,
        destinationLongitude:
          typeof data.destinationLongitude === "number"
            ? data.destinationLongitude
            : undefined,
        notes: trimmedNote,
        distanceKm:
          typeof data.distanceKm === "number" ? data.distanceKm : undefined,
        quotedCost: typeof data.price === "number" ? data.price : undefined,
      }),
    );

    // 1. Crear pedido en el backend.
    await fetchCreateCommand({
      deliveryCompanyId: "",
      logisticsOriginId,
      originName: origin.name?.trim() || undefined,
      originAddress: origin.address || "",
      originLatitude: Number(origin.latitude),
      originLongitude: Number(origin.longitude),
      notes: trimmedNote,
      stops,
    });
  }

  return (
    <main className="min-h-screen w-full overflow-x-hidden bg-[#FAF7F9] text-neutral-900">
      <header className="sticky top-0 z-30 border-b border-[#4A0638]/12 bg-white/95 backdrop-blur-xs shadow-2xs">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          {/* IDENTIDAD DEL LOCAL */}
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#4A0638] text-white shadow-2xs">
              <Bike className="h-5 w-5" />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-center gap-2">
                <span className="shrink-0 text-base font-black tracking-tight text-neutral-900">
                  Hunay Go
                </span>
                {origin?.name && (
                  <span className="truncate rounded-md bg-[#4A0638]/10 px-2 py-0.5 text-[11px] font-bold text-[#4A0638] sm:text-xs">
                    {origin.name}
                  </span>
                )}
              </div>
              <p className="truncate text-[11px] text-neutral-500 sm:text-xs">
                {origin?.address || "Panel de envíos en tiempo real"}
              </p>
            </div>
          </div>

          {/* BOTONERA RESPONSIVE */}
          <div className="grid grid-cols-[1fr_1.25fr_auto] items-center gap-1.5 sm:flex sm:shrink-0 sm:gap-2">
            <button
              type="button"
              onClick={() => setIsQuoteOpen(true)}
              title="Cotizar envío (Alt + C)"
              aria-label="Cotizar envío (Alt + C)"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[#4A0638]/20 bg-[#FAF7F9] px-2.5 text-xs font-bold text-[#4A0638] transition hover:bg-[#4A0638]/10 sm:h-10 sm:px-3.5"
            >
              <Calculator className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
              <span className="truncate">Cotizar</span>
              <kbd className="hidden rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-neutral-500 ring-1 ring-[#4A0638]/15 lg:inline">
                Alt+C
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setIsRequestOpen(true)}
              title="Pedir cadete (Alt + N)"
              aria-label="Pedir cadete (Alt + N)"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#4A0638] px-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#360428] sm:h-10 sm:px-3.5"
            >
              <Plus className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
              <span className="truncate">Pedir cadete</span>
              <kbd className="hidden rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold text-white/90 lg:inline">
                Alt+N
              </kbd>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              title="Salir"
              aria-label="Salir"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[#4A0638]/15 bg-white px-2.5 text-xs font-semibold text-neutral-700 transition hover:bg-[#FAF7F9] hover:text-[#4A0638] sm:h-10 sm:px-3"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden xs:inline sm:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-7xl px-3 py-4 sm:px-6">
        <DeliveryTrackingPanel logisticsOriginId={logisticsOriginId} />
      </div>

      {isQuoteOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-end justify-center bg-black/45 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
          onClick={() => setIsQuoteOpen(false)}
        >
          <div
            className="relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-2xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setIsQuoteOpen(false)}
              aria-label="Cerrar cotizador"
              className="absolute right-3.5 top-3.5 z-10 rounded-lg p-1.5 text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900"
            >
              <X className="h-4 w-4" />
            </button>

            <QuickQuoteCard
              originCoordinates={originCoordinates}
              onSubmit={async (data: QuickQuoteSubmitData) => {
                await handleCreateDispatch(data);
              }}
            />
          </div>
        </div>
      )}

      <RequestCadetModal
        isOpen={isRequestOpen}
        onClose={() => setIsRequestOpen(false)}
        originCoordinates={originCoordinates}
        onSubmit={async (data: RequestCadetData) => {
          await handleCreateDispatch(data);
        }}
      />
    </main>
  );
}
