// command.queries.ts
import { useQuery } from "@tanstack/react-query";
import { fetchCommands } from "../../network/delivery/command-api";
import { COMMAND_KEYS } from "./command.keys";

export function useCommands(logisticsOriginId: string | null) {
  return useQuery({
    queryKey: COMMAND_KEYS.list(logisticsOriginId ?? ""),
    queryFn: () => fetchCommands(logisticsOriginId!),
    enabled: Boolean(logisticsOriginId),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}