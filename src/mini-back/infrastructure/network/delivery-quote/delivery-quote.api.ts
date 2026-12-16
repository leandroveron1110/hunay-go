import { apiPost } from "@/lib/apiFetch";

export type DemandLevel = "NORMAL" | "ELEVATED" | "HIGH" | "CRITICAL";
export type WeatherLevel = "NORMAL" | "ADVERSE" | "VERY_ADVERSE";
export type DistanceCalculationMethod = "OSRM" | "HAVERSINE";

export interface DestinationCoordinates {
  latitude: number;
  longitude: number;
}

export interface PricingConditionsInput {
  demandLevel?: DemandLevel;
  weatherLevel?: WeatherLevel;
  serviceSuspended?: boolean;
}

export interface FetchDeliveryQuoteRequest {
  origin: DestinationCoordinates;
  destination: DestinationCoordinates;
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

const DEFAULT_CONDITIONS: Required<PricingConditionsInput> = {
  demandLevel: "NORMAL",
  weatherLevel: "NORMAL",
  serviceSuspended: false,
};

export async function fetchDeliveryQuoteFromApi(
  req: FetchDeliveryQuoteRequest,
  signal?: AbortSignal,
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
    const msg = "No se pudo cotizar el envío.";
    throw new Error(msg);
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
