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
import { QuickOneCadetButton } from "./components/QuickOneCadetButton";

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
      stops,
    });
  }

return (
    <main className="min-h-screen w-full overflow-x-hidden bg-[#FAF7F9] text-neutral-900">
      <header className="sticky top-0 z-30 border-b border-[#4A0638]/12 bg-white/95 shadow-2xs backdrop-blur-xs">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-2.5 px-3 py-2.5 sm:px-6 sm:py-3">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            {/* IDENTIDAD DEL LOCAL */}
            <div className="flex min-w-0 items-center justify-between gap-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#4A0638] text-white shadow-2xs">
                  <Bike className="h-5 w-5" />
                </div>

                <div className="min-w-0">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="shrink-0 text-sm font-black tracking-tight text-neutral-900 sm:text-base">
                      Hunay Go
                    </span>
                    {origin?.name && (
                      <span className="truncate rounded-md bg-[#4A0638]/10 px-2 py-0.5 text-[11px] font-bold text-[#4A0638]">
                        {origin.name}
                      </span>
                    )}
                  </div>
                  <p className="truncate text-[11px] text-neutral-500">
                    {origin?.address || "Panel de envíos en tiempo real"}
                  </p>
                </div>
              </div>

              {/* SALIR: separado en móvil para evitar toques accidentales */}
              <button
                type="button"
                onClick={handleLogout}
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
                className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-2.5 text-xs font-semibold text-neutral-600 transition hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-900 lg:hidden"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Salir</span>
              </button>
            </div>

            {/* BOTONERA DE DESPACHO */}
            <nav
              aria-label="Acciones de envío"
              className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:gap-2"
            >
              <QuickOneCadetButton
                className="col-span-2 sm:col-span-1"
                disabled={!logisticsOriginId || !origin}
                onRequest={async () => {
                  await handleCreateDispatch({
                    quantity: 1,
                    address: null,
                    note: "Solicitud rápida (1 cadete)",
                  });
                }}
              />

              <button
                type="button"
                onClick={() => setIsRequestOpen(true)}
                aria-expanded={isRequestOpen}
                title="Pedir cadete con cantidad o dirección (Alt + N)"
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#4A0638] px-3 text-xs font-bold text-white shadow-xs transition hover:bg-[#360428] active:scale-[0.98] sm:h-10 sm:px-3.5"
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span>Pedir cadete</span>
                <kbd className="hidden rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold text-white/90 xl:inline">
                  Alt+N
                </kbd>
              </button>

              <button
                type="button"
                onClick={() => setIsQuoteOpen(true)}
                aria-expanded={isQuoteOpen}
                title="Cotizar envío (Alt + C)"
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[#4A0638]/20 bg-[#FAF7F9] px-3 text-xs font-bold text-[#4A0638] transition hover:bg-[#4A0638]/10 active:scale-[0.98] sm:h-10 sm:px-3.5"
              >
                <Calculator className="h-4 w-4 shrink-0" />
                <span>Cotizar</span>
                <kbd className="hidden rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-neutral-500 ring-1 ring-[#4A0638]/15 xl:inline">
                  Alt+C
                </kbd>
              </button>

              <button
                type="button"
                onClick={handleLogout}
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
                className="hidden h-10 items-center justify-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3 text-xs font-semibold text-neutral-600 transition hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-900 lg:inline-flex"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span>Salir</span>
              </button>
            </nav>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-7xl px-3 py-4 sm:px-6">
        <DeliveryTrackingPanel logisticsOriginId={logisticsOriginId} />
      </div>

      {isQuoteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Cotizador de envío"
          className="fixed inset-0 z-[100] flex items-end justify-center bg-black/45 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
          onClick={() => setIsQuoteOpen(false)}
        >
          <div
            className="relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setIsQuoteOpen(false)}
              aria-label="Cerrar cotizador"
              className="absolute right-3 top-2.5 z-10 rounded-lg p-1.5 text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900"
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
