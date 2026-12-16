export const COMMAND_KEYS = {
  all: ["commands"] as const,

  lists: () => [...COMMAND_KEYS.all, "list"] as const,

  list: (logisticsOriginId: string) =>
    [...COMMAND_KEYS.lists(), logisticsOriginId] as const,
};
