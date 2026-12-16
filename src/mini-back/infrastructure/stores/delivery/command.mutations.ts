
// import {
//     useMutation,
//     useQueryClient,
// } from "@tanstack/react-query";

// import { COMMAND_KEYS } from "./command.keys";

// import { fetchCreateCommand } from "../../network/delivery/command-api";

// import type { CreateCommandDto } from "../../network/delivery/request/command-request";
// import type { DeliveryCommandResponse } from "../../network/delivery/response/command-respose";

// function upsertCommand(
//     current: DeliveryCommandResponse[] | undefined,
//     command: DeliveryCommandResponse,
// ): DeliveryCommandResponse[] {
//     const commands = current ?? [];

//     const index = commands.findIndex(
//         (item) => item.command.commandId === command.command.commandId
//     );

//     if (index === -1) {
//         return [...commands, command];
//     }

//     return commands.map((item) =>
//         item.command.commandId === command.command.commandId ? command : item
//     );
// }

// export function useCreateCommand() {
//     const queryClient = useQueryClient();

//     return useMutation({
//         mutationFn: (dto: CreateCommandDto) =>
//             fetchCreateCommand(dto),

//         onSuccess: (createdCommand) => {
//             queryClient.setQueryData<DeliveryCommandResponse[]>(
//                 COMMAND_KEYS.lists(),
//                 (current) =>
//                     upsertCommand(current, createdCommand)
//             );

//             queryClient.setQueryData(
//                 COMMAND_KEYS.detail(createdCommand.data?.command.commandId),
//                 createdCommand
//             );
//         },
//     });
// }

// export function updateCommandCache(
//     queryClient: ReturnType<typeof useQueryClient>,
//     updatedCommand: DeliveryCommandResponse,
// ) {
//     queryClient.setQueryData<DeliveryCommandResponse[]>(
//         COMMAND_KEYS.lists(),
//         (current) =>
//             upsertCommand(current, updatedCommand)
//     );

//     queryClient.setQueryData(
//         COMMAND_KEYS.detail(updatedCommand.command.commandId),
//         updatedCommand
//     );
// }

// export function removeCommandCache(
//     queryClient: ReturnType<typeof useQueryClient>,
//     commandId: string,
// ) {
//     queryClient.setQueryData<DeliveryCommandResponse[]>(
//         COMMAND_KEYS.lists(),
//         (current) =>
//             current?.filter(
//                 (command) => command.command.commandId !== commandId
//             ) ?? []
//     );

//     queryClient.removeQueries({
//         queryKey: COMMAND_KEYS.detail(commandId),
//         exact: true,
//     });
// }
