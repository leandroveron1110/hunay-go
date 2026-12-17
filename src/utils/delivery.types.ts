// src/mini-back/core/deliverycore/domain/delivery.types.ts
export type SuggestionType = "BARRIO" | "CALLE";

export interface BaseSuggestion {
  id: string;
  name: string;
  normalized: string;
  tokens?: string[];
  aliases?: string[];
  active?: boolean;
}

export interface BarrioSuggestion extends BaseSuggestion {
  type: "BARRIO";
  latitude: number;
  longitude: number;
}

export interface CalleSuggestion extends BaseSuggestion {
  type: "CALLE";
}

export type LocationSuggestion = BarrioSuggestion | CalleSuggestion;