
export interface CreatedCommandStopResponse {
  id: string;
  commandId: string;
  deliveryCompanyId: string;
  destinationStatus: string;
  status: string;
  destinationAddress: string | null;
  destinationLatitude: number | null;
  destinationLongitude: number | null;
  distanceKm: number | null;
  paymentAmount: number | null;
  quotedCost: number | null;
  notes: string | null;
}

export interface DeliveryCommandResponse {
  command: {
    commandId: string;
    source: string;
    logisticsOriginId: string;
    deliveryCompanyId: string;
    logisticsStatus: string;
  };
  stops: CreatedCommandStopResponse[];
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



interface BuildCreatedCommandInput {
  response: DeliveryCommandResponse;
  origin: CommandOriginResponse;
  notes: string | null;
}

export function buildCreatedCommand(
  input: BuildCreatedCommandInput,
): CommandListResponse {
  const { response, origin, notes } = input;

  const now = new Date().toISOString();

  return {
    id: response.command.commandId,
    source: response.command.source,
    logisticsOriginId: response.command.logisticsOriginId,
    businessId: null,
    logisticsStatus: response.command.logisticsStatus,
    businessStatus: null,
    createdAt: now,
    updatedAt: now,
    notes,
    failureReason: null,
    origin,

    stops: response.stops.map((stop) => ({
      id: stop.id,

      destination: {
        address: stop.destinationAddress,
        latitude: stop.destinationLatitude,
        longitude: stop.destinationLongitude,
        status: stop.destinationStatus,
      },

      status: stop.status,
      courier: null,
      distanceKm: stop.distanceKm,
      quotedCost: stop.quotedCost,
      paymentAmount: stop.paymentAmount,
      notes: stop.notes,
      failureReason: null,
    })),
  };
}
