// command-api.ts
import { apiGet, apiPatch, apiPost } from "@/lib/apiFetch";
import { CancelCommandParams, CreateCommandDto } from "./request/command-request";
import {
  CommandListResponse,
  DeliveryCommandResponse,
} from "./response/command-respose";

export async function fetchCreateCommand(dto: CreateCommandDto) {
  dto.deliveryCompanyId = "cf4cac8c-1582-477d-b497-1c8020bdd6c8";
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