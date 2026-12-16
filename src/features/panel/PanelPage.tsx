"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Bike, LogOut, Plus } from "lucide-react";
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
import { fetchCreateCommand } from "@/mini-back/infrastructure/network/delivery/command-api";
import { CreateStopsDto } from "@/mini-back/infrastructure/network/delivery/request/stops-request";

export default function PanelPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [session, setSession] = useState<LoginLogisticsOriginResponse | null>(
    null,
  );
  const [isRequestOpen, setIsRequestOpen] = useState(false);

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

  function handleLogout() {
    clearSession();
    router.replace("/login");
  }

  const origin = session?.account?.logisticsOrigin ?? null;
  const logisticsOriginId = session?.account?.logisticsOriginId ?? null;

  return (
    <main className="min-h-screen w-full bg-[#FAF7F9] text-neutral-900">
      <header className="border-b border-[#4A0638]/12 bg-white shadow-2xs">
        <div className="flex w-full items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4A0638] text-white shadow-2xs">
              <Bike className="h-5 w-5" />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-black tracking-tight text-neutral-900">
                  Hunay Go
                </span>
                {origin?.name && (
                  <span className="rounded-md bg-[#4A0638]/10 px-2 py-0.5 text-xs font-bold text-[#4A0638]">
                    {origin.name}
                  </span>
                )}
              </div>
              <p className="text-xs text-neutral-500">
                {origin?.address || "Panel de envíos en tiempo real"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsRequestOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#4A0638] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#360428]"
            >
              <Plus className="h-4 w-4" />
              <span>Pedir cadete</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#4A0638]/15 bg-white px-3 py-2 text-xs font-semibold text-neutral-700 transition hover:bg-[#FAF7F9] hover:text-[#4A0638]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Salir</span>
            </button>
          </div>
        </div>
      </header>

      <div className="w-full px-3 py-4 sm:px-6">
        <DeliveryTrackingPanel logisticsOriginId={logisticsOriginId} />
      </div>

      <RequestCadetModal
        isOpen={isRequestOpen}
        onClose={() => setIsRequestOpen(false)}
        onSubmit={async (data: RequestCadetData) => {
          if (logisticsOriginId && origin) {
            const stops: CreateStopsDto[] = [];

            for (let num = 1; num <= data.quantity; num++) {
              stops.push({
                destinationAddress: data.address || undefined,
              });
            }

            await fetchCreateCommand({
              logisticsOriginId: logisticsOriginId,
              deliveryCompanyId: "",
              originName: origin.name || "",
              originAddress: origin.address || "",
              originLatitude: origin.latitude,
              originLongitude: origin.longitude,

              // isShareable: data.quantity > 1 ? false : true,
              stops: stops,
            });
          }
        }}
      />
    </main>
  );
}
