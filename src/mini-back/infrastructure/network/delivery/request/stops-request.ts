export interface CreateStopsDto {
  destinationAddress?: string;
  destinationLatitude?: number;
  destinationLongitude?: number;
  notes?: string;
  distanceKm?: number;
  quotedCost?: number;
  paymentAmount?: number;
}