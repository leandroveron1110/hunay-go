import { CreateStopsDto } from "./stops-request";

export interface CreateCommandDto {
    deliveryCompanyId: string;
    logisticsOriginId: string;
    originName: string;
    originAddress: string;
    originLatitude: number;
    originLongitude: number;
    nodeId?: string;
    stops: CreateStopsDto[]
}