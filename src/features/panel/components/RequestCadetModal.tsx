"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bike,
  Building2,
  Calculator,
  FileText,
  Loader2,
  MapPin,
  X,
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
  | {
      success: true;
      coordinates: Coordinates;
    }
  | {
      success: false;
      reason: "EMPTY" | "NOT_FOUND" | "ERROR";
    };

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

export interface RequestCadetData {
  quantity: number;
  address: string | null;
  note: string;
  coordinates?: Coordinates | null;
  quote?: FetchDeliveryQuoteResponse | null;
  price?: number | null;
  distanceKm?: number | null;
  destinationLatitude?: number | null;
  destinationLongitude?: number | null;
}

interface RequestCadetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: RequestCadetData) => Promise<void>;
  originCoordinates?: Coordinates;
  pricingConditions?: PricingConditionsInput;
}

const QUICK_QUANTITIES = [1, 2, 3] as const;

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
  if (!address) {
    return { success: false, reason: "EMPTY" };
  }

  try {
    const clean = cleanAddress(address);
    const query = `${clean || address}, Concepción del Uruguay, Entre Ríos, Argentina`;
    const response = await esriProvider.search({ query });

    const match = (response ?? []).find((item) => {
      const latitude = Number(item.y);
      const longitude = Number(item.x);
      return isInsideCduBounds(latitude, longitude);
    });

    if (!match) {
      return { success: false, reason: "NOT_FOUND" };
    }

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
  const conditions = {
    ...DEFAULT_CONDITIONS,
    ...req.conditions,
  };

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

  if (!result || !result.data) {
    throw new Error("No se pudo cotizar el envío.");
  }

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

export function RequestCadetModal({
  isOpen,
  onClose,
  onSubmit,
  originCoordinates,
  pricingConditions,
}: RequestCadetModalProps) {
  const [quantity, setQuantity] = useState(1);
  const [isCustomQuantity, setIsCustomQuantity] = useState(false);
  const [customQuantityInput, setCustomQuantityInput] = useState("4");

  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [isQuoting, setIsQuoting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [coordinates, setCoordinates] = useState<Coordinates | null>(null);
  const [quote, setQuote] = useState<FetchDeliveryQuoteResponse | null>(null);

  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(0);

  const submitButtonRef = useRef<HTMLButtonElement>(null);
  const customQuantityInputRef = useRef<HTMLInputElement>(null);
  const addressInputRef = useRef<HTMLInputElement>(null);
  const autocompleteBoxRef = useRef<HTMLDivElement>(null);

  const isBusy = isQuoting || isSubmitting;

  const trailingNumber = useMemo(
    () => extractTrailingNumber(address),
    [address],
  );

  const suggestions = useMemo(() => {
    if (address.trim().length < 2) return [];
    return searchLocation(address).slice(0, 6);
  }, [address]);

  const showDropdown = suggestionsOpen && suggestions.length > 0;

  useEffect(() => {
    if (!isOpen) return;

    setQuantity(1);
    setIsCustomQuantity(false);
    setCustomQuantityInput("4");
    setAddress("");
    setNote("");
    setError("");
    setCoordinates(null);
    setQuote(null);
    setIsQuoting(false);
    setIsSubmitting(false);
    setSuggestionsOpen(false);
    setActiveSuggestionIndex(0);

    const timeoutId = window.setTimeout(() => {
      submitButtonRef.current?.focus();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [isOpen]);

  useEffect(() => {
    if (!isCustomQuantity) return;

    const timeoutId = window.setTimeout(() => {
      customQuantityInputRef.current?.focus();
      customQuantityInputRef.current?.select();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [isCustomQuantity]);

  useEffect(() => {
    if (!isOpen) return;

    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isBusy) {
        if (showDropdown) {
          setSuggestionsOpen(false);
          return;
        }
        onClose();
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [isOpen, isBusy, showDropdown, onClose]);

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

  if (!isOpen) return null;

  const effectiveQuantity = isCustomQuantity
    ? Number.parseInt(customQuantityInput, 10)
    : quantity;

  const handleSelectPresetQuantity = (value: number) => {
    setIsCustomQuantity(false);
    setQuantity(value);
    setError("");
  };

  const handleSelectCustomQuantity = () => {
    setIsCustomQuantity(true);
    setError("");
    const parsed = Number.parseInt(customQuantityInput, 10);
    if (!Number.isFinite(parsed) || parsed < 1) {
      setCustomQuantityInput("4");
    }
  };

  const handleCustomQuantityChange = (rawValue: string) => {
    const digitsOnly = rawValue.replace(/[^\d]/g, "");
    setCustomQuantityInput(digitsOnly);
    setError("");

    const parsed = Number.parseInt(digitsOnly, 10);
    if (Number.isInteger(parsed) && parsed >= 1) {
      setQuantity(parsed);
    }
  };

  const resetQuoteState = () => {
    setCoordinates(null);
    setQuote(null);
    setError("");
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
    setCoordinates(barrioCoords);
    setSuggestionsOpen(false);
    setActiveSuggestionIndex(0);
    addressInputRef.current?.focus();
  };

  const resolveQuoteForAddress = async (
    rawAddress: string,
    presetCoords?: Coordinates | null,
  ): Promise<{
    coords: Coordinates;
    quoteData: FetchDeliveryQuoteResponse;
  }> => {
    if (!originCoordinates) {
      throw new Error("No se obtuvieron las coordenadas de origen");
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
            ? "No se encontraron coordenadas válidas dentro de Concepción del Uruguay."
            : "Ocurrió un error al consultar las coordenadas.",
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

  const handleQuoteShipping = async () => {
    if (isBusy) return;

    setSuggestionsOpen(false);

    const trimmed = address.trim();
    if (!trimmed) {
      setError("Ingresá una dirección o barrio para cotizar el envío.");
      return;
    }

    setIsQuoting(true);
    setError("");
    setQuote(null);

    try {
      const { coords, quoteData } = await resolveQuoteForAddress(
        trimmed,
        coordinates,
      );
      setCoordinates(coords);
      setQuote(quoteData);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo cotizar el envío.",
      );
    } finally {
      setIsQuoting(false);
    }
  };

  const handleSubmit = async () => {
    if (isBusy) return;

    const finalQuantity = isCustomQuantity
      ? Number.parseInt(customQuantityInput, 10)
      : quantity;

    if (!Number.isInteger(finalQuantity) || finalQuantity < 1) {
      setError("Indicá una cantidad de cadetes válida (mínimo 1).");
      customQuantityInputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    setError("");

    try {
      const trimmedAddress = address.trim();
      let finalCoordinates = hasValidCoordinates(coordinates)
        ? coordinates
        : null;
      let finalQuote = quote;

      if (trimmedAddress && (!finalCoordinates || !finalQuote)) {
        const resolved = await resolveQuoteForAddress(
          trimmedAddress,
          finalCoordinates,
        );
        finalCoordinates = resolved.coords;
        finalQuote = resolved.quoteData;
        setCoordinates(resolved.coords);
        setQuote(resolved.quoteData);
      }

      const activeCoordinates = trimmedAddress ? finalCoordinates : null;
      const activeQuote = trimmedAddress ? finalQuote : null;

      await onSubmit({
        quantity: finalQuantity,
        address: trimmedAddress || null,
        note: note.trim(),
        coordinates: activeCoordinates,
        quote: activeQuote,
        price: activeQuote ? activeQuote.price : null,
        distanceKm: activeQuote ? activeQuote.distanceKm : null,
        destinationLatitude: activeCoordinates
          ? activeCoordinates.latitude
          : null,
        destinationLongitude: activeCoordinates
          ? activeCoordinates.longitude
          : null,
      });

      onClose();
    } catch (err) {
      console.error("Error al solicitar cadete:", err);
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo realizar la solicitud. Intentá nuevamente.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitLabelQuantity =
    Number.isInteger(effectiveQuantity) && effectiveQuantity >= 1
      ? effectiveQuantity
      : 1;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/45 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      onClick={() => !isBusy && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="request-cadet-title"
        className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-[#4A0638]/15 bg-white shadow-2xl sm:rounded-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        {/* HEADER (compacto) */}
        <div className="flex shrink-0 items-center justify-between border-b border-neutral-100 bg-[#FAF7F9] px-4 py-2.5 sm:px-5 sm:py-3">
          <div className="flex items-center gap-2">
            <Bike className="h-4 w-4 text-[#4A0638]" />
            <h2
              id="request-cadet-title"
              className="text-sm font-bold text-neutral-900 sm:text-base"
            >
              Solicitar cadete
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            className="rounded-lg p-1.5 text-neutral-500 transition hover:bg-neutral-200/60 hover:text-neutral-900 disabled:opacity-50"
            aria-label="Cerrar modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* FORMULARIO (scrolleable si el teclado ocupa pantalla) */}
        <div
          className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5"
          onKeyDown={(event) => {
            if (
              event.key !== "Enter" ||
              event.shiftKey ||
              event.nativeEvent.isComposing ||
              event.target instanceof HTMLTextAreaElement ||
              showDropdown
            ) {
              return;
            }

            event.preventDefault();
            void handleSubmit();
          }}
        >
          {/* CANTIDAD (GRID RÁPIDA + OTRO) */}
          <div>
            <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-[#4A0638]">
              Cantidad de cadetes <span className="text-red-500">*</span>
            </label>

            <div
              role="group"
              aria-label="Cantidad de cadetes"
              className="grid grid-cols-4 gap-2 rounded-xl border border-[#4A0638]/12 bg-[#FAF7F9] p-2"
            >
              {QUICK_QUANTITIES.map((value) => {
                const isSelected = !isCustomQuantity && quantity === value;

                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={isSelected}
                    disabled={isBusy}
                    onClick={() => handleSelectPresetQuantity(value)}
                    className={`flex h-12 flex-col items-center justify-center rounded-xl border text-center transition active:scale-95 disabled:opacity-45 ${
                      isSelected
                        ? "border-[#4A0638] bg-[#4A0638] text-white shadow-xs"
                        : "border-[#4A0638]/15 bg-white text-neutral-900 hover:border-[#4A0638]/40 hover:bg-[#FAF7F9]"
                    }`}
                  >
                    <span className="text-lg font-black leading-none tabular-nums">
                      {value}
                    </span>
                    <span
                      className={`mt-0.5 text-[10px] font-semibold ${
                        isSelected ? "text-white/85" : "text-neutral-500"
                      }`}
                    >
                      {value === 1 ? "cadete" : "cadetes"}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                aria-pressed={isCustomQuantity}
                disabled={isBusy}
                onClick={handleSelectCustomQuantity}
                className={`flex h-12 flex-col items-center justify-center rounded-xl border text-center transition active:scale-95 disabled:opacity-45 ${
                  isCustomQuantity
                    ? "border-[#4A0638] bg-[#4A0638] text-white shadow-xs"
                    : "border-[#4A0638]/15 bg-white text-[#4A0638] hover:border-[#4A0638]/40 hover:bg-[#FAF7F9]"
                }`}
              >
                <span className="text-sm font-extrabold leading-none">
                  Otro
                </span>
                <span
                  className={`mt-0.5 text-[10px] font-semibold ${
                    isCustomQuantity ? "text-white/85" : "text-neutral-500"
                  }`}
                >
                  4 o más
                </span>
              </button>
            </div>

            {isCustomQuantity && (
              <div className="mt-2.5 flex items-center gap-3 rounded-xl border border-[#4A0638]/20 bg-white px-3.5 py-2.5">
                <label
                  htmlFor="custom-cadet-quantity"
                  className="text-xs font-semibold text-neutral-700"
                >
                  ¿Cuántos necesitás?
                </label>
                <input
                  ref={customQuantityInputRef}
                  id="custom-cadet-quantity"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={customQuantityInput}
                  onChange={(event) =>
                    handleCustomQuantityChange(event.target.value)
                  }
                  disabled={isBusy}
                  placeholder="Ej. 4"
                  className="ml-auto w-24 rounded-lg border border-neutral-300 bg-[#FAF7F9] px-3 py-1.5 text-center text-base font-black tabular-nums text-neutral-900 outline-none transition focus:border-[#4A0638] focus:bg-white focus:ring-2 focus:ring-[#4A0638]/15 disabled:opacity-50"
                />
              </div>
            )}
          </div>

          {/* DIRECCIÓN OPCIONAL + COTIZAR */}
          <div ref={autocompleteBoxRef} className="relative">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="cadet-address"
                className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#4A0638]"
              >
                <MapPin className="h-3.5 w-3.5" />
                ¿A dónde va?
              </label>
              <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold text-neutral-600">
                Opcional
              </span>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <input
                  ref={addressInputRef}
                  id="cadet-address"
                  type="text"
                  value={address}
                  onChange={(event) => {
                    setAddress(event.target.value);
                    resetQuoteState();
                    setSuggestionsOpen(true);
                    setActiveSuggestionIndex(0);
                  }}
                  onFocus={() => setSuggestionsOpen(true)}
                  onKeyDown={(event) => {
                    if (!showDropdown) return;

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
                      event.stopPropagation();
                      const chosen =
                        suggestions[activeSuggestionIndex] ?? suggestions[0];
                      if (chosen) {
                        applySuggestion(chosen);
                      }
                    }
                  }}
                  placeholder="Calle, barrio o edificio (ej. 25 de Mayo 123, Edificio Guay...)"
                  autoComplete="off"
                  role="combobox"
                  aria-expanded={showDropdown}
                  aria-controls="cadet-address-suggestions"
                  aria-autocomplete="list"
                  disabled={isBusy}
                  className="w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 pr-9 text-sm text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-[#4A0638] focus:ring-2 focus:ring-[#4A0638]/15 disabled:bg-neutral-50"
                />

                {address && !isBusy && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setAddress("");
                      resetQuoteState();
                      setSuggestionsOpen(false);
                      addressInputRef.current?.focus();
                    }}
                    aria-label="Limpiar dirección"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-neutral-400 hover:bg-[#FAF7F9] hover:text-[#4A0638]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => void handleQuoteShipping()}
                disabled={isBusy || !address.trim()}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#4A0638]/25 bg-[#FAF7F9] px-3.5 text-xs font-bold text-[#4A0638] transition hover:bg-[#4A0638] hover:text-white active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 sm:h-auto"
              >
                {isQuoting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Cotizando...
                  </>
                ) : (
                  <>
                    <Calculator className="h-3.5 w-3.5" />
                    Ver precio
                  </>
                )}
              </button>
            </div>

            <p className="mt-1.5 text-[11px] leading-snug text-neutral-500">
              Si todavía no sabés la dirección,{" "}
              <span className="font-semibold text-neutral-700">
                dejalo en blanco
              </span>{" "}
              y pedí el cadete igual. También podés escribir un lugar libre si
              no sale en la lista.
            </p>

            {showDropdown && (
              <div
                id="cadet-address-suggestions"
                role="listbox"
                className="absolute left-0 right-0 z-20 mt-1 max-h-48 overflow-y-auto rounded-xl border border-[#4A0638]/20 bg-white shadow-xl"
              >
                {suggestions.map((item, index) => {
                  const isSelected = index === activeSuggestionIndex;
                  const isBarrio = item.type === "BARRIO";

                  return (
                    <button
                      key={`${item.type}-${item.id}-${index}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseEnter={() => setActiveSuggestionIndex(index)}
                      onClick={() => applySuggestion(item)}
                      className={`flex w-full items-center justify-between gap-2 border-b border-neutral-100 px-3 py-2.5 text-left transition last:border-b-0 ${
                        isSelected
                          ? "bg-[#FAF7F9] text-[#4A0638]"
                          : "text-neutral-800 hover:bg-[#FAF7F9]/60"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        {isBarrio ? (
                          <Building2 className="h-3.5 w-3.5 shrink-0 text-[#4A0638]/75" />
                        ) : (
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#4A0638]/75" />
                        )}

                        <p className="truncate text-xs font-semibold">
                          {item.name}
                          {trailingNumber && (
                            <span className="font-bold text-[#4A0638]">
                              {trailingNumber}
                            </span>
                          )}
                        </p>
                      </div>

                      <span
                        className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                          isBarrio
                            ? "bg-[#4A0638]/10 text-[#4A0638]"
                            : "bg-neutral-100 text-neutral-600"
                        }`}
                      >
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
            <div className="rounded-xl border border-[#4A0638]/20 bg-[#FAF7F9] px-3.5 py-3 text-xs text-neutral-800">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#4A0638]">
                  Precio estimado
                </span>
                <span className="text-base font-black tabular-nums text-[#4A0638]">
                  ${quote.price.toFixed(0)}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-neutral-500">
                Distancia aprox.: {quote.distanceKm.toFixed(2)} km (
                {quote.distanceCalculationMethod})
              </p>
            </div>
          )}

          {/* NOTA OPCIONAL */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="cadet-note"
                className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#4A0638]"
              >
                <FileText className="h-3.5 w-3.5" />
                Nota para el cadete
              </label>
              <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold text-neutral-600">
                Opcional
              </span>
            </div>

            <textarea
              id="cadet-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Ej. Piso 2 depto B, llevar vuelto de $10.000, o nombre del edificio..."
              rows={2}
              disabled={isBusy}
              className="w-full resize-none rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-[#4A0638] focus:ring-2 focus:ring-[#4A0638]/15 disabled:bg-neutral-50"
            />
          </div>

          {/* ERROR */}
          {error && (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
            >
              {error}
            </p>
          )}
        </div>

        {/* ACCIONES (fijo abajo) */}
        <div className="flex shrink-0 gap-2.5 border-t border-neutral-100 bg-[#FAF7F9] px-4 py-3.5 sm:px-5">
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            className="flex-1 rounded-xl border border-neutral-200 bg-white px-4 py-3 text-xs font-semibold text-neutral-700 transition hover:bg-neutral-50 disabled:opacity-50"
          >
            Cancelar
          </button>

          <button
            ref={submitButtonRef}
            type="button"
            onClick={() => void handleSubmit()}
            disabled={isBusy || submitLabelQuantity < 1}
            className="flex flex-[1.6] items-center justify-center gap-2 rounded-xl bg-[#4A0638] px-4 py-3 text-xs font-bold text-white shadow-xs transition hover:bg-[#360428] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Enviando...
              </>
            ) : (
              <>
                <Bike className="h-4 w-4" />
                Solicitar{" "}
                {submitLabelQuantity === 1
                  ? "cadete"
                  : `${submitLabelQuantity} cadetes`}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
