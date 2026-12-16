"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bike,
  Building2,
  FileText,
  Loader2,
  MapPin,
  Minus,
  Plus,
  X,
} from "lucide-react";
import { searchLocation } from "@/utils/search-location";
import type { LocationSuggestion } from "@/utils/delivery.types";

export interface RequestCadetData {
  quantity: number;
  address: string | null;
  note: string;
}

interface RequestCadetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: RequestCadetData) => Promise<void>;
}

function extractTrailingNumber(raw: string): string {
  const match = raw.trim().match(/(\s+\d+[a-zA-Z0-9/-]*)$/);
  return match ? match[1] : "";
}

export function RequestCadetModal({
  isOpen,
  onClose,
  onSubmit,
}: RequestCadetModalProps) {
  const [quantity, setQuantity] = useState(1);
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(0);

  const submitButtonRef = useRef<HTMLButtonElement>(null);
  const addressInputRef = useRef<HTMLInputElement>(null);
  const autocompleteBoxRef = useRef<HTMLDivElement>(null);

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
    setAddress("");
    setNote("");
    setError("");
    setIsSubmitting(false);
    setSuggestionsOpen(false);
    setActiveSuggestionIndex(0);

    const timeoutId = window.setTimeout(() => {
      submitButtonRef.current?.focus();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) {
        if (showDropdown) {
          setSuggestionsOpen(false);
          return;
        }
        onClose();
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [isOpen, isSubmitting, showDropdown, onClose]);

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

  const applySuggestion = (item: LocationSuggestion) => {
    const nextValue = trailingNumber
      ? `${item.name}${trailingNumber}`
      : item.type === "CALLE"
        ? `${item.name} `
        : item.name;

    setAddress(nextValue);
    setSuggestionsOpen(false);
    setActiveSuggestionIndex(0);
    addressInputRef.current?.focus();
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;

    if (!Number.isInteger(quantity) || quantity < 1) {
      setError("La cantidad de cadetes debe ser al menos 1.");
      return;
    }

    setIsSubmitting(true);
    setError("");

    try {
      await onSubmit({
        quantity,
        address: address.trim() || null,
        note: note.trim(),
      });

      onClose();
    } catch (err) {
      console.error("Error al solicitar cadete:", err);
      setError("No se pudo realizar la solicitud. Intentá nuevamente.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]"
      onClick={() => !isSubmitting && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="request-cadet-title"
        className="w-full max-w-md overflow-hidden rounded-2xl border border-[#4A0638]/15 bg-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        {/* HEADER */}
        <div className="flex items-center justify-between border-b border-neutral-100 bg-[#FAF7F9] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#4A0638] text-white">
              <Bike className="h-5 w-5" />
            </div>

            <div>
              <h2
                id="request-cadet-title"
                className="text-base font-bold text-neutral-900"
              >
                Solicitar cadete
              </h2>

              <p className="text-xs text-neutral-500">
                Indicá la cantidad y los detalles de la solicitud.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-lg p-2 text-neutral-500 transition hover:bg-neutral-200/60 hover:text-neutral-900 disabled:opacity-50"
            aria-label="Cerrar modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* FORMULARIO */}
        <div
          className="space-y-4 p-5"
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
          {/* CANTIDAD */}
          <div>
            <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-[#4A0638]">
              Cantidad de cadetes <span className="text-red-500">*</span>
            </label>

            <div className="flex items-center justify-center gap-6 rounded-xl border border-[#4A0638]/12 bg-[#FAF7F9] p-3.5">
              <button
                type="button"
                onClick={() =>
                  setQuantity((current) => Math.max(1, current - 1))
                }
                disabled={isSubmitting || quantity <= 1}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#4A0638]/20 bg-white text-[#4A0638] transition hover:bg-[#4A0638] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
                aria-label="Reducir cantidad"
              >
                <Minus className="h-4 w-4" />
              </button>

              <span
                className="min-w-10 text-center text-3xl font-black tabular-nums text-neutral-900"
                aria-live="polite"
              >
                {quantity}
              </span>

              <button
                type="button"
                onClick={() => setQuantity((current) => current + 1)}
                disabled={isSubmitting}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#4A0638]/20 bg-white text-[#4A0638] transition hover:bg-[#4A0638] hover:text-white disabled:opacity-40"
                aria-label="Aumentar cantidad"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* DIRECCIÓN OPCIONAL CON searchLocation */}
          <div ref={autocompleteBoxRef} className="relative">
            <label
              htmlFor="cadet-address"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#4A0638]"
            >
              <MapPin className="h-3.5 w-3.5" />
              Dirección o barrio
              <span className="font-normal lowercase text-neutral-400">
                (opcional)
              </span>
            </label>

            <div className="relative">
              <input
                ref={addressInputRef}
                id="cadet-address"
                type="text"
                value={address}
                onChange={(event) => {
                  setAddress(event.target.value);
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
                placeholder="Ej. 25 de Mayo 123, 9 del norte, Rincón..."
                autoComplete="off"
                role="combobox"
                aria-expanded={showDropdown}
                aria-controls="cadet-address-suggestions"
                aria-autocomplete="list"
                disabled={isSubmitting}
                className="w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 pr-9 text-sm text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-[#4A0638] focus:ring-2 focus:ring-[#4A0638]/15 disabled:bg-neutral-50"
              />

              {address && !isSubmitting && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setAddress("");
                    setSuggestionsOpen(false);
                    addressInputRef.current?.focus();
                  }}
                  aria-label="Limpiar dirección"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-neutral-400 hover:bg-[#FAF7F9] hover:text-[#4A0638]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {showDropdown && (
              <div
                id="cadet-address-suggestions"
                role="listbox"
                className="absolute left-0 right-0 z-20 mt-1.5 max-h-52 overflow-y-auto rounded-xl border border-[#4A0638]/20 bg-white shadow-xl"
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
                      className={`flex w-full items-center justify-between gap-2 border-b border-neutral-100 px-3 py-2 text-left transition last:border-b-0 ${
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

          {/* NOTA OPCIONAL */}
          <div>
            <label
              htmlFor="cadet-note"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#4A0638]"
            >
              <FileText className="h-3.5 w-3.5" />
              Nota
              <span className="font-normal lowercase text-neutral-400">
                (opcional)
              </span>
            </label>

            <textarea
              id="cadet-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Agregá alguna indicación para el cadete..."
              rows={2}
              disabled={isSubmitting}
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

        {/* ACCIONES */}
        <div className="flex gap-2.5 border-t border-neutral-100 bg-[#FAF7F9] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="flex-1 rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-xs font-semibold text-neutral-700 transition hover:bg-neutral-50 disabled:opacity-50"
          >
            Cancelar
          </button>

          <button
            ref={submitButtonRef}
            type="button"
            onClick={() => void handleSubmit()}
            disabled={isSubmitting || quantity < 1}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#4A0638] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#360428] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Enviando...
              </>
            ) : (
              <>
                <Bike className="h-4 w-4" />
                Solicitar
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}