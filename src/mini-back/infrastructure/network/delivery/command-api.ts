// command-api.ts
import { apiGet, apiPatch, apiPost } from "@/lib/apiFetch";
import { CancelCommandParams, CreateCommandDto } from "./request/command-request";
import {
  CommandListResponse,
  DeliveryCommandResponse,
} from "./response/command-respose";

export async function fetchCreateCommand(dto: CreateCommandDto) {
  dto.deliveryCompanyId = "3260386a-2d8b-4d33-afdf-c0f8a3deea22";
  return await apiPost<DeliveryCommandResponse>(
    `delivery-commands-v2/business`,
    dto,
  );
}

export async function fetchCancelCommand(dto: CancelCommandParams) {
  return await apiPatch<DeliveryCommandResponse>(
    `delivery-commands-v2/business`,
    dto,
  );
}

export async function fetchCommands(
  logisticsOriginId: string,
): Promise<CommandListResponse[]> {
  const result = await apiGet<CommandListResponse[]>(
    `delivery-commands-v2/business/${logisticsOriginId}/dispatches`,
  );

  return result.data ?? [];
}