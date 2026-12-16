import type { Socket } from "socket.io-client";
import type { QueryClient } from "@tanstack/react-query";

import { LOGISTICS_ORIGIN_EVENTS } from "./contracts/realtime.contracts";
import { COMMAND_KEYS } from "../stores/delivery/command.keys";
import type {
  CommandListResponse,
  CommandStopResponse,
} from "../network/delivery/response/command-respose";

type StopDestinationUpdatedPayload = {
  commandId: string;
  stopId: string;
  destination: Partial<CommandStopResponse["destination"]>;
  distanceKm: number | null;
  quotedCost: number | null;
  paymentAmount: number | null;
  notes: string | null;
};

type StopStatusUpdatedPayload = {
  commandId: string;
  stopId: string;
  newStatus: string;
};

type StopAssingUpdatedPayload = {
  commandId: string;
  stopId: string;
  courierId: string;
  fullName: string;
  courierNumber: number;
  phone: string | null;
};

type CommandCreatedStopPayload = {
  id: string;
  commandId: string;
  deliveryCompanyId: string;
  destinationStatus?: string;
  status: string;
  notes?: string;
  destinationAddress?: string;
  destinationLatitude?: number;
  destinationLongitude?: number;
  distanceKm?: number;
  paymentAmount?: number;
  quotedCost?: number;
};

type CommandCreatedPayload = {
  command: {
    commandId: string;
    source?: string;
    logisticsOriginId?: string | null;
    deliveryCompanyId?: string | null;
    logisticsStatus?: string;
    createdAt?: string;
    notes?: string | null;
    failureReason?: string | null;
  };
  stops: CommandCreatedStopPayload[];
};

function mapCreatedStopToResponse(
  stop: CommandCreatedStopPayload,
): CommandStopResponse {
  return {
    id: stop.id,
    status: stop.status,
    destination: {
      address: stop.destinationAddress ?? null,
      latitude: stop.destinationLatitude ?? null,
      longitude: stop.destinationLongitude ?? null,
      status: stop.destinationStatus ?? "PENDING",
    },
    distanceKm: stop.distanceKm ?? null,
    quotedCost: stop.quotedCost ?? null,
    paymentAmount: stop.paymentAmount ?? null,
    notes: stop.notes ?? null,
    failureReason: null,
    courier: null,
  } as CommandStopResponse;
}

export function registerLogisticsOriginListeners(
  socket: Socket,
  queryClient: QueryClient,
  logisticsOriginId: string,
) {
  const queryKey = COMMAND_KEYS.list(logisticsOriginId);

  const handleCommandCreated = (data: CommandCreatedPayload) => {
    const incomingOriginId = data.command?.logisticsOriginId;
    if (incomingOriginId && incomingOriginId !== logisticsOriginId) {
      return;
    }

    if (!Array.isArray(data.stops) || data.stops.length === 0) {
      void queryClient.invalidateQueries({ queryKey });
      return;
    }

    const mappedStops = data.stops.map(mapCreatedStopToResponse);

    queryClient.setQueryData<CommandListResponse[]>(queryKey, (commands) => {
      const current = commands ?? [];
      const existingIndex = current.findIndex(
        (c) => c.id === data.command.commandId,
      );

      // Si el comando ya existe en caché, actualizamos sus stops sin duplicarlo
      if (existingIndex !== -1) {
        return current.map((cmd, idx) =>
          idx === existingIndex
            ? {
                ...cmd,
                notes: data.command.notes ?? cmd.notes,
                failureReason: data.command.failureReason ?? cmd.failureReason,
                stops: mappedStops,
              }
            : cmd,
        );
      }

      const newCommand = {
        id: data.command.commandId,
        createdAt: data.command.createdAt ?? new Date().toISOString(),
        notes: data.command.notes ?? null,
        failureReason: data.command.failureReason ?? null,
        stops: mappedStops,
      } as CommandListResponse;

      return [newCommand, ...current];
    });
  };

  const handleDestinationUpdated = (data: StopDestinationUpdatedPayload) => {
    let stopFound = false;

    queryClient.setQueryData<CommandListResponse[]>(queryKey, (commands) => {
      if (!commands) return commands;

      return commands.map((command) => {
        if (command.id !== data.commandId) return command;

        return {
          ...command,
          stops: command.stops.map((stop) => {
            if (stop.id !== data.stopId) return stop;
            stopFound = true;

            return {
              ...stop,
              destination: {
                ...stop.destination,
                ...data.destination,
              },
              distanceKm: data.distanceKm,
              quotedCost: data.quotedCost,
              paymentAmount: data.paymentAmount,
              notes: data.notes,
            };
          }),
        };
      });
    });

    if (!stopFound) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };

  const handleStatusUpdated = (data: StopStatusUpdatedPayload) => {
    let stopFound = false;

    queryClient.setQueryData<CommandListResponse[]>(queryKey, (commands) => {
      if (!commands) return commands;

      return commands.map((command) => {
        if (command.id !== data.commandId) return command;

        return {
          ...command,
          stops: command.stops.map((stop) => {
            if (stop.id !== data.stopId) return stop;
            stopFound = true;

            return {
              ...stop,
              status: data.newStatus,
            };
          }),
        };
      });
    });

    if (!stopFound) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };

  const handleStatusUpdatedAsssing = (data: StopAssingUpdatedPayload) => {
    let stopFound = false;

    queryClient.setQueryData<CommandListResponse[]>(queryKey, (commands) => {
      if (!commands) return commands;

      return commands.map((command) => {
        if (command.id !== data.commandId) return command;

        return {
          ...command,
          stops: command.stops.map((stop) => {
            if (stop.id !== data.stopId) return stop;
            stopFound = true;

            return {
              ...stop,
              courier: {
                courierNumber: data.courierNumber,
                fullName: data.fullName,
                id: data.courierId,
                phone: data.phone,
              },
            };
          }),
        };
      });
    });

    if (!stopFound) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };

  const handleReconnect = () => {
    void queryClient.invalidateQueries({ queryKey });
  };

  socket.on(
    LOGISTICS_ORIGIN_EVENTS.LOGISTICS_ORIGIN_CREATE_COMMAND,
    handleCommandCreated,
  );
  socket.on(
    LOGISTICS_ORIGIN_EVENTS.STOP_DESTINATION_UPDATED,
    handleDestinationUpdated,
  );
  socket.on(LOGISTICS_ORIGIN_EVENTS.STOP_STATUS_UPDATED, handleStatusUpdated);
  socket.on(
    LOGISTICS_ORIGIN_EVENTS.STOP_STATUS_UPDATED_ASSING,
    handleStatusUpdatedAsssing,
  );
  socket.on("connect", handleReconnect);

  return () => {
    socket.off(
      LOGISTICS_ORIGIN_EVENTS.LOGISTICS_ORIGIN_CREATE_COMMAND,
      handleCommandCreated,
    );
    socket.off(
      LOGISTICS_ORIGIN_EVENTS.STOP_DESTINATION_UPDATED,
      handleDestinationUpdated,
    );
    socket.off(
      LOGISTICS_ORIGIN_EVENTS.STOP_STATUS_UPDATED,
      handleStatusUpdated,
    );
    socket.off(
      LOGISTICS_ORIGIN_EVENTS.STOP_STATUS_UPDATED_ASSING,
      handleStatusUpdatedAsssing,
    );
    socket.off("connect", handleReconnect);
  };
}
