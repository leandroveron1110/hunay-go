"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bike,
  Building2,
  Calculator,
  CheckCircle2,
  Loader2,
  MapPin,
  Send,
  X,
  Navigation2,
  ArrowRight,
  AlertCircle,
  Package,
  RefreshCw,
} from "lucide-react";
import { EsriProvider } from "leaflet-geosearch";
import { searchLocation } from "@/utils/search-location";
import type { LocationSuggestion } from "@/utils/delivery.types";
import { apiPost } from "@/lib/apiFetch";

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export type GeocodeResult =
  | { success: true; coordinates: Coordinates }
  | { success: false; reason: "EMPTY" | "NOT_FOUND" | "ERROR" };

export type DemandLevel = "NORMAL" | "ELEVATED" | "HIGH" | "CRITICAL";
export type WeatherLevel = "NORMAL" | "ADVERSE" | "VERY_ADVERSE";
export type DistanceCalculationMethod = "OSRM" | "HAVERSINE";

export interface PricingConditionsInput {
  demandLevel?: DemandLevel;
  weatherLevel?: WeatherLevel;
  serviceSuspended?: boolean;
}

export interface FetchDeliveryQuoteRequest {
  origin: Coordinates;
  destination: Coordinates;
  conditions?: PricingConditionsInput;
}

export interface FetchDeliveryQuoteResponse {
  price: number;
  basePrice: number;
  distanceKm: number;
  measuredDistanceKm: number;
  distanceCalculationMethod: DistanceCalculationMethod;
  distanceAdjustmentKm: number;
  appliedAdditionalPercentage: number;
  configVersion?: string;
}

export interface QuickQuoteSubmitData {
  quantity: 1;
  address: string | null;
  coordinates: Coordinates | null;
  quote: FetchDeliveryQuoteResponse | null;
  price: number | null;
  distanceKm: number | null;
  destinationLatitude: number | null;
  destinationLongitude: number | null;
}

interface QuickQuoteCardProps {
  originCoordinates?: Coordinates;
  pricingConditions?: PricingConditionsInput;
  onSubmit: (data: QuickQuoteSubmitData) => Promise<void>;
}

const CDU_BOUNDS = {
  minLat: -32.545,
  maxLat: -32.425,
  minLon: -58.32,
  maxLon: -58.175,
};

const DEFAULT_CONDITIONS: Required<PricingConditionsInput> = {
  demandLevel: "NORMAL",
  weatherLevel: "NORMAL",
  serviceSuspended: false,
};

function hasValidCoordinates(
  coords: Partial<Coordinates> | null | undefined,
): coords is Coordinates {
  return (
    typeof coords?.latitude === "number" &&
    typeof coords?.longitude === "number" &&
    Number.isFinite(coords.latitude) &&
    Number.isFinite(coords.longitude) &&
    !(coords.latitude === 0 && coords.longitude === 0)
  );
}

function getBarrioCoordinates(
  item: LocationSuggestion | undefined,
): Coordinates | null {
  if (!item || item.type !== "BARRIO") return null;
  return hasValidCoordinates(item)
    ? { latitude: item.latitude, longitude: item.longitude }
    : null;
}

function isInsideCduBounds(latitude: number, longitude: number): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= CDU_BOUNDS.minLat &&
    latitude <= CDU_BOUNDS.maxLat &&
    longitude >= CDU_BOUNDS.minLon &&
    longitude <= CDU_BOUNDS.maxLon
  );
}

function cleanAddress(address: string): string {
  return address
    .replace(
      /concepción del uruguay|concepcion del uruguay|entre ríos|entre rios|argentina/gi,
      "",
    )
    .replace(/,\s*$/, "")
    .trim();
}

const esriProvider = new EsriProvider({
  params: {
    searchExtent: JSON.stringify({
      xmin: CDU_BOUNDS.minLon,
      ymin: CDU_BOUNDS.minLat,
      xmax: CDU_BOUNDS.maxLon,
      ymax: CDU_BOUNDS.maxLat,
      spatialReference: { wkid: 4326 },
    }),
  },
});

async function geocodeAddress(rawAddress: string): Promise<GeocodeResult> {
  const address = rawAddress.trim();
  if (!address) return { success: false, reason: "EMPTY" };

  try {
    const clean = cleanAddress(address);
    const query = `${clean || address}, Concepción del Uruguay, Entre Ríos, Argentina`;
    const response = await esriProvider.search({ query });

    const match = (response ?? []).find((item) =>
      isInsideCduBounds(Number(item.y), Number(item.x)),
    );

    if (!match) return { success: false, reason: "NOT_FOUND" };

    return {
      success: true,
      coordinates: {
        latitude: Number(match.y),
        longitude: Number(match.x),
      },
    };
  } catch {
    return { success: false, reason: "ERROR" };
  }
}

async function fetchDeliveryQuoteFromApi(
  req: FetchDeliveryQuoteRequest,
): Promise<FetchDeliveryQuoteResponse> {
  const conditions = { ...DEFAULT_CONDITIONS, ...req.conditions };

  const result = await apiPost<FetchDeliveryQuoteResponse>(
    "/delivery-zones/calculate-distance",
    {
      lat1: req.origin.latitude,
      lon1: req.origin.longitude,
      lat2: req.destination.latitude,
      lon2: req.destination.longitude,
      conditions,
    },
  );

  if (!result?.data) throw new Error("No se pudo cotizar el envío.");

  const data = result.data;

  return {
    price: Number(data.price),
    basePrice: Number(data.basePrice ?? data.price),
    distanceKm: Number(data.distanceKm),
    measuredDistanceKm: Number(data.measuredDistanceKm ?? data.distanceKm),
    distanceCalculationMethod:
      data.distanceCalculationMethod === "HAVERSINE" ? "HAVERSINE" : "OSRM",
    distanceAdjustmentKm: Number(data.distanceAdjustmentKm ?? 0),
    appliedAdditionalPercentage: Number(data.appliedAdditionalPercentage ?? 0),
    configVersion: data.configVersion,
  };
}

function extractTrailingNumber(raw: string): string {
  const match = raw.trim().match(/(\s+\d+[a-zA-Z0-9/-]*)$/);
  return match ? match[1] : "";
}

const formatPrice = (price: number) => `$${price.toLocaleString("es-AR")}`;

export function QuickQuoteCard({
  originCoordinates,
  pricingConditions,
  onSubmit,
}: QuickQuoteCardProps) {
  const [address, setAddress] = useState("");
  const [isQuoting, setIsQuoting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [sentSuccess, setSentSuccess] = useState(false);
  const [error, setError] = useState("");
  const [coordinates, setCoordinates] = useState<Coordinates | null>(null);
  const [quote, setQuote] = useState<FetchDeliveryQuoteResponse | null>(null);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(0);

  const addressInputRef = useRef<HTMLInputElement>(null);
  const autocompleteBoxRef = useRef<HTMLDivElement>(null);

  const isBusy = isQuoting || isSubmitting;
  const hasDestination = Boolean(address.trim());
  const isQuoted = Boolean(quote && hasDestination);

  const trailingNumber = useMemo(
    () => extractTrailingNumber(address),
    [address],
  );

  const suggestions = useMemo(
    () =>
      address.trim().length < 2 ? [] : searchLocation(address).slice(0, 6),
    [address],
  );

  const showDropdown = suggestionsOpen && suggestions.length > 0;

  useEffect(() => {
    addressInputRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        autocompleteBoxRef.current &&
        !autocompleteBoxRef.current.contains(event.target as Node)
      ) {
        setSuggestionsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    if (!confirmModalOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) {
        setConfirmModalOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [confirmModalOpen, isSubmitting]);

  const resetQuoteState = () => {
    setCoordinates(null);
    setQuote(null);
    setError("");
    setSentSuccess(false);
  };

  const applySuggestion = (item: LocationSuggestion) => {
    const nextValue = trailingNumber
      ? `${item.name}${trailingNumber}`
      : item.type === "CALLE"
        ? `${item.name} `
        : item.name;

    const barrioCoords = getBarrioCoordinates(item);

    setAddress(nextValue);
    setQuote(null);
    setError("");
    setSentSuccess(false);
    setCoordinates(barrioCoords);
    setSuggestionsOpen(false);
    setActiveSuggestionIndex(0);
    addressInputRef.current?.focus();
  };

  const resolveQuoteForAddress = async (
    rawAddress: string,
    presetCoords?: Coordinates | null,
  ) => {
    if (!originCoordinates) {
      throw new Error("No se obtuvieron las coordenadas de origen del local.");
    }

    let targetCoords = hasValidCoordinates(presetCoords) ? presetCoords : null;

    if (!targetCoords) {
      const matchedBarrio = getBarrioCoordinates(searchLocation(rawAddress)[0]);
      if (matchedBarrio) {
        targetCoords = matchedBarrio;
      }
    }

    if (!targetCoords) {
      const geo = await geocodeAddress(rawAddress);

      if (!geo.success) {
        throw new Error(
          geo.reason === "NOT_FOUND"
            ? "No se encontró la dirección."
            : "Error al consultar las coordenadas.",
        );
      }

      targetCoords = geo.coordinates;
    }

    const quoteData = await fetchDeliveryQuoteFromApi({
      origin: originCoordinates,
      destination: targetCoords,
      conditions: pricingConditions,
    });

    return { coords: targetCoords, quoteData };
  };

  const handleQuote = async () => {
    if (isBusy) return;

    setSuggestionsOpen(false);

    const trimmed = address.trim();
    if (!trimmed) {
      setError("Ingresá una dirección para cotizar.");
      return;
    }

    setIsQuoting(true);
    setError("");
    setQuote(null);
    setSentSuccess(false);

    try {
      const { coords, quoteData } = await resolveQuoteForAddress(
        trimmed,
        coordinates,
      );
      setCoordinates(coords);
      setQuote(quoteData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cotizar.");
    } finally {
      setIsQuoting(false);
    }
  };

  const handleOpenRequestModal = () => {
    if (isBusy) return;
    setSuggestionsOpen(false);
    setError("");
    setConfirmModalOpen(true);
  };

  const handleConfirmSendToBase = async () => {
    if (isSubmitting) return;

    setIsSubmitting(true);
    setError("");

    try {
      const trimmed = address.trim();
      const activeCoordinates = trimmed ? coordinates : null;
      const activeQuote = trimmed ? quote : null;

      await onSubmit({
        quantity: 1,
        address: trimmed || null,
        coordinates: activeCoordinates,
        quote: activeQuote,
        price: activeQuote?.price ?? null,
        distanceKm: activeQuote?.distanceKm ?? null,
        destinationLatitude: activeCoordinates?.latitude ?? null,
        destinationLongitude: activeCoordinates?.longitude ?? null,
      });

      setConfirmModalOpen(false);
      setAddress("");
      setCoordinates(null);
      setQuote(null);
      setSentSuccess(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo enviar el pedido.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <section className="w-full max-w-md overflow-visible rounded-2xl border border-neutral-200 bg-white shadow-sm">
        {/* HEADER COMPACTO */}
        <div className="flex items-center gap-2.5 border-b border-neutral-100 px-4 py-3">
          <Calculator className="h-4 w-4 text-[#4A0638]" />
          <h2 className="text-sm font-bold text-neutral-900">Cotizar envío</h2>
        </div>

        <div className="space-y-4 p-4 sm:p-5">
          {/* DIRECCIÓN */}
          <div ref={autocompleteBoxRef} className="relative space-y-2">
            <label
              htmlFor="quick-quote-address"
              className="text-xs font-bold text-neutral-700"
            >
              DIRECCIÓN DE ENTREGA
            </label>

            <div className="flex h-12 items-center rounded-xl border border-neutral-200 bg-white transition focus-within:border-[#4A0638] focus-within:ring-2 focus-within:ring-[#4A0638]/10">
              <MapPin className="ml-3 h-5 w-5 shrink-0 text-[#4A0638]" />

              <input
                ref={addressInputRef}
                id="quick-quote-address"
                value={address}
                onChange={(event) => {
                  setAddress(event.target.value);
                  resetQuoteState();
                  setSuggestionsOpen(true);
                  setActiveSuggestionIndex(0);
                }}
                onFocus={() => setSuggestionsOpen(true)}
                onKeyDown={(event) => {
                  if (showDropdown) {
                    if (event.key === "ArrowDown") {
                      event.preventDefault();
                      setActiveSuggestionIndex((prev) =>
                        Math.min(prev + 1, suggestions.length - 1),
                      );
                      return;
                    }

                    if (event.key === "ArrowUp") {
                      event.preventDefault();
                      setActiveSuggestionIndex((prev) => Math.max(prev - 1, 0));
                      return;
                    }

                    if (event.key === "Enter") {
                      event.preventDefault();
                      const chosen =
                        suggestions[activeSuggestionIndex] ?? suggestions[0];
                      if (chosen) applySuggestion(chosen);
                      return;
                    }

                    if (event.key === "Escape") {
                      setSuggestionsOpen(false);
                      return;
                    }
                  }

                  if (event.key === "Enter" && address.trim()) {
                    event.preventDefault();
                    void handleQuote();
                  }
                }}
                placeholder="Calle y altura, barrio o edificio..."
                autoComplete="off"
                role="combobox"
                aria-expanded={showDropdown}
                aria-controls="quick-quote-suggestions"
                aria-autocomplete="list"
                disabled={isBusy}
                className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm text-neutral-900 outline-none placeholder:text-neutral-400"
              />

              {address && !isBusy && (
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    setAddress("");
                    resetQuoteState();
                    setSuggestionsOpen(false);
                    addressInputRef.current?.focus();
                  }}
                  aria-label="Limpiar"
                  className="mr-2 rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {showDropdown && (
              <div
                id="quick-quote-suggestions"
                role="listbox"
                className="absolute left-0 right-0 top-full z-30 mt-2 max-h-60 overflow-y-auto rounded-xl border border-neutral-200 bg-white p-1.5 shadow-xl"
              >
                {suggestions.map((item, index) => {
                  const selected = index === activeSuggestionIndex;
                  const isBarrio = item.type === "BARRIO";

                  return (
                    <button
                      key={`${item.type}-${item.id}-${index}`}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseEnter={() => setActiveSuggestionIndex(index)}
                      onClick={() => applySuggestion(item)}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left ${
                        selected ? "bg-[#FAF7F9]" : "hover:bg-neutral-50"
                      }`}
                    >
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-[#4A0638]">
                        {isBarrio ? (
                          <Building2 className="h-4 w-4" />
                        ) : (
                          <MapPin className="h-4 w-4" />
                        )}
                      </div>

                      <span className="min-w-0 flex-1 truncate text-xs font-semibold text-neutral-800">
                        {item.name}
                        {trailingNumber}
                      </span>

                      <span className="text-[10px] text-neutral-400">
                        {isBarrio ? "Barrio" : "Calle"}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* RESULTADO DE COTIZACIÓN */}
          {quote && (
            <div className="rounded-xl border border-[#4A0638]/20 bg-[#FAF7F9] p-4">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                  Tarifa estimada
                </span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>

              <div className="mt-1 text-3xl font-black tracking-tight text-[#4A0638] tabular-nums">
                {formatPrice(quote.price)}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-[#4A0638]/10 pt-3">
                <span className="flex items-center gap-1.5 text-xs text-neutral-600">
                  <Navigation2 className="h-3.5 w-3.5" />
                  {quote.distanceKm.toFixed(2)} km
                </span>
                <span className="text-[10px] font-semibold text-emerald-700">
                  Cotización lista
                </span>
              </div>
            </div>
          )}

          {/* ERROR */}
          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          {/* ÉXITO */}
          {sentSuccess && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Solicitud enviada correctamente.
            </div>
          )}

          {/* ACCIONES: PRIMERO COTIZAR, DESPUÉS SOLICITAR */}
          {isQuoted ? (
            <div className="space-y-2">
              <button
                type="button"
                onClick={handleOpenRequestModal}
                disabled={isBusy}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#4A0638] px-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#360428] active:scale-[0.99] disabled:opacity-50"
              >
                <Bike className="h-5 w-5" />
                Solicitar cadete
                <ArrowRight className="ml-auto h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => void handleQuote()}
                disabled={isBusy}
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-600 transition hover:border-[#4A0638]/30 hover:bg-[#FAF7F9] hover:text-[#4A0638] disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Recotizar
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => void handleQuote()}
                disabled={isBusy || !hasDestination}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#4A0638] px-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#360428] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isQuoting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Cotizando...
                  </>
                ) : (
                  <>
                    <Calculator className="h-4 w-4" />
                    Cotizar envío
                  </>
                )}
              </button>

              <div className="text-center">
                <button
                  type="button"
                  onClick={handleOpenRequestModal}
                  disabled={isBusy}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 underline-offset-4 transition hover:text-[#4A0638] hover:underline disabled:opacity-50"
                >
                  <Bike className="h-3.5 w-3.5" />
                  Solicitar sin dirección
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* MODAL DE CONFIRMACIÓN */}
      {confirmModalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onClick={() => !isSubmitting && setConfirmModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-base-title"
            className="w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#4A0638] px-5 py-4 text-white">
              <div className="flex items-center gap-3">
                <Bike className="h-5 w-5" />
                <h3 id="confirm-base-title" className="text-sm font-bold">
                  Confirmar solicitud
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setConfirmModalOpen(false)}
                disabled={isSubmitting}
                aria-label="Cerrar"
                className="rounded-lg p-1.5 text-white/70 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div className="flex items-center gap-3 rounded-xl bg-neutral-50 p-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#FAF7F9] text-[#4A0638]">
                  <Package className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-neutral-900">1 cadete</p>
                  <p className="text-[11px] text-neutral-500">
                    Solicitud a la base
                  </p>
                </div>
              </div>

              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                  Destino
                </p>
                <p className="break-words text-sm font-semibold text-neutral-800">
                  {hasDestination ? address.trim() : "Sin dirección"}
                </p>
              </div>

              {quote && hasDestination && (
                <div className="flex items-center justify-between border-t border-neutral-100 pt-3">
                  <div>
                    <p className="text-[10px] text-neutral-500">Distancia</p>
                    <p className="text-xs font-bold text-neutral-800">
                      {quote.distanceKm.toFixed(2)} km
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-[10px] text-neutral-500">Tarifa</p>
                    <p className="text-xl font-black text-[#4A0638]">
                      {formatPrice(quote.price)}
                    </p>
                  </div>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {error}
                </div>
              )}
            </div>

            <div className="flex gap-2 border-t border-neutral-100 bg-neutral-50 p-4">
              <button
                type="button"
                onClick={() => setConfirmModalOpen(false)}
                disabled={isSubmitting}
                className="h-11 flex-1 rounded-xl border border-neutral-200 bg-white text-xs font-semibold text-neutral-700 hover:bg-neutral-100 disabled:opacity-50"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={() => void handleConfirmSendToBase()}
                disabled={isSubmitting}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#4A0638] text-xs font-bold text-white hover:bg-[#360428] disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Enviando...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Confirmar
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}