export const DELIVERY_EVENTS = {
  DELIVERY_COMMAND_CREATED: "delivery.command.created",
  DELIVERY_COMMAND_UPDATED: "delivery.command.updated",
  DELIVERY_COMMAND_ASSIGNED: "delivery.command.assigned",
} as const;

export const BUSINESS_EVENTS = {
  BUSINESS_UPDATED: "business.updated",
  BUSINESS_CREATE_COMMAND: "business.create.command",
  BUSINESS_CANCEL_COMMAND: "business.cancel.command",
  BUSINESS_FINISHED_COMMAND: "business.finished.command",
  BUSINESS_QUOTE_COMMAND: "business.quote.command",
  BUSINESS_ACCEPT_COMMAND: "business.accept.command",
  BUSINESS_ASSIGN_COMMAND: "business.assign.command",
  BUSINESS_IN_TRANSIT_COMMAND: "business.in.transit.command",
  BUSINESS_COMPLETE_COMMAND: "business.complete.command",
} as const;

export const LOGISTICS_ORIGIN_EVENTS = {
  LOGISTICS_ORIGIN_CREATE_COMMAND: "logistics-origin.create.command",
  LOGISTICS_ORIGIN_CANCEL_COMMAND: "logistics-origin.cancel.command",
  LOGISTICS_ORIGIN_REASSIGN_COMMAND: "logistics-origin.reassign.command",

  STOP_STATUS_UPDATED: "logistics-origin.stop.status.updated",
  STOP_DESTINATION_UPDATED: "logistics-origin.stop.destination.updated",
  STOP_STATUS_UPDATED_ASSING: "logistics-origin.stop.status.updated.assing",
} as const;

export const BUSINESS_REALTIME_ROOMS = {
  operations: (businessId: string) =>
    `business:${businessId}:operations` as const,
};

export const LOGISTICS_ORIGIN_REALTIME_ROOMS = {
  operations: (logisticsOriginId: string) =>
    `logistics-origin:${logisticsOriginId}` as const,
};
