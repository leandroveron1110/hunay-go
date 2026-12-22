import { apiPost } from "@/lib/apiFetch";

export interface NotifyBaseDelayPayload {
  stopId: string;
  commandId: string;
  courierId?: string;
  courierNumber?: number | string;
  elapsedMinutes: number;
  logisticsOriginId: string;
  /** UUID v4 de la base de Hunay Go */
  deliveryBaseId: string;
}

export async function notifyBaseDelay(payload: NotifyBaseDelayPayload) {
  const {
    stopId,
    commandId,
    courierId,
    courierNumber,
    elapsedMinutes,
    logisticsOriginId,
    deliveryBaseId,
  } = payload;

  return apiPost("/notifications", {
    category: "LOGISTICS",
    type: "COURIER_DELAY_REPORTED",
    priority: elapsedMinutes >= 15 ? "HIGH" : "MEDIUM",
    title: "Demora en despacho",
    message: courierNumber
      ? `Cadete #${courierNumber} lleva ${elapsedMinutes}m de demora.`
      : `Un envío lleva ${elapsedMinutes}m de demora.`,
    targetEntityId: deliveryBaseId,
    targetEntityType: "DELIVERY_BASE",
    sourceEntityId: logisticsOriginId,
    sourceEntityType: "LOGISTICS_ORIGIN",
    dedupeKey: `delay:${stopId}:${logisticsOriginId}`,
    metadata: {
      stopId,
      commandId,
      courierId,
      courierNumber,
      elapsedMinutes,
      logisticsOriginId,
    },
  });
}
