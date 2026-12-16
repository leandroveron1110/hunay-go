export interface DeliveryCommandResponse {
  command: {
    commandId: string;
    source: string;
    logisticsOriginId: string;
    deliveryCompanyId: string;
    logisticsStatus: string;
  };
  stops: {
    commandId: string;
    stopIds: string[];
  };
}
export interface CommandOriginResponse {
  name: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  nodeId: string | null;
  nodeName: string | null;
  nodeCode: string | null;
}

export interface CommandCourierResponse {
  id: string;
  fullName: string;
  phone: string | null;
  courierNumber: number | null;
}

export interface CommandStopResponse {
  id: string;
  destination: {
    address: string | null;
    latitude: number | null;
    longitude: number | null;
    status: string;
  };
  status: string;
  courier: CommandCourierResponse | null;
  distanceKm: number | null;
  quotedCost: number | null;
  paymentAmount: number | null;
  notes: string | null;
  failureReason: string | null;
}

export interface CommandListResponse {
  id: string;
  source: string;
  logisticsOriginId: string | null;
  businessId: string | null;
  logisticsStatus: string;
  businessStatus: string | null;
  createdAt: string;
  updatedAt: string;
  notes: string | null;
  failureReason: string | null;
  origin: CommandOriginResponse;
  stops: CommandStopResponse[];
}

export type CommandListItemResponse = CommandListResponse;