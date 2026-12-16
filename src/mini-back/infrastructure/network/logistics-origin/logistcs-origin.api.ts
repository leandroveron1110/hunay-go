import { apiPost } from "@/lib/apiFetch";
import { LoginLogisticsOriginResponse, saveSession } from "../../stores/session/session";

export async function login(
  username: string,
  password: string,
): Promise<LoginLogisticsOriginResponse> {
  const result = await apiPost<LoginLogisticsOriginResponse>(
    "auth/login/logistics-origin",
    { username, password },
  );

  if(result.data) {
      saveSession(result.data);
      return result.data;
  }

  throw new Error("Error en el login")
}