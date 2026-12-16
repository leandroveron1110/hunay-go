import { CreateStopsDto } from "./stops-request";

export interface CreateCommandDto {
  deliveryCompanyId: string;
  businessId?: string;
  logisticsOriginId?: string;
  orderId?: string;
  originName?: string;
  originAddress: string;
  originLatitude: number;
  originLongitude: number;
  notes?: string;
  stops: CreateStopsDto[];
}