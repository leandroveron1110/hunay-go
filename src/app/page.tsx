"use client";

import PanelPage from "@/features/panel/PanelPage";
import { useEffect, useState } from "react";

const SESSION_MIGRATION_KEY = "hunay_session_migrated";

export default function Home() {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const migrated =
      localStorage.getItem(SESSION_MIGRATION_KEY) === "true";

    if (!migrated) {
      localStorage.clear();
      window.location.replace("/login");
      return;
    }

    setIsReady(true);
  }, []);

  if (!isReady) return null;

  return <PanelPage />;
}