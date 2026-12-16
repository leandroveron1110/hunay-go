"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  connectLogisticsOriginRealtime,
  disconnectLogisticsOriginRealtime,
} from "@/mini-back/infrastructure/ws/logistics-origin.realtime";
import { useCommands } from "@/mini-back/infrastructure/stores/delivery/command.queries";
import { getSession } from "@/mini-back/infrastructure/stores/session/session";

export function LogisticsOriginShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();

  const [authState, setAuthState] = useState<{
    token: string | null;
    logisticsOriginId: string | null;
    checked: boolean;
  }>({
    token: null,
    logisticsOriginId: null,
    checked: false,
  });

  // 1. Leer sesión desde localStorage y proteger rutas que requieren logisticsOriginId
  useEffect(() => {
    const session = getSession();
    const token = session?.accessToken ?? null;
    const logisticsOriginId = session?.account?.logisticsOriginId ?? null;

    setAuthState({
      token,
      logisticsOriginId,
      checked: true,
    });

    const isLoginRoute = pathname === "/login";

    if (!token || !logisticsOriginId) {
      if (!isLoginRoute) {
        router.replace("/login");
      }
      return;
    }

    if (isLoginRoute) {
      router.replace("/");
    }
  }, [pathname, router]);

  // 2. Hidratar la caché de React Query en cuanto existe logisticsOriginId
  useCommands(authState.logisticsOriginId);

  // 3. Conectar al canal del origen logístico cuando hay token y logisticsOriginId
  useEffect(() => {
    const { token, logisticsOriginId } = authState;
    if (!token || !logisticsOriginId) return;

    connectLogisticsOriginRealtime(token, logisticsOriginId, queryClient);

    return () => {
      disconnectLogisticsOriginRealtime();
    };
  }, [authState, queryClient]);

  // En /login no bloqueamos con shell de despacho
  if (pathname === "/login") {
    return <>{children}</>;
  }

  // Evita parpadeo o conectar sockets antes de validar localStorage
  if (!authState.checked || !authState.token || !authState.logisticsOriginId) {
    return null;
  }

  return <>{children}</>;
}
