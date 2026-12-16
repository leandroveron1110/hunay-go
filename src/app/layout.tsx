import type { Metadata } from "next";
import "./globals.css";
import { LogisticsOriginShell } from "@/features/realtime/LogisticsOriginShell";
import { QueryProvider } from "@/mini-back/infrastructure/providers/query-provider";

export const metadata: Metadata = {
  title: "Hunay Go",
  description: "Panel de mensajería y envíos en tiempo real",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="bg-[#FAF7F9] text-neutral-900 antialiased">
        <QueryProvider>
          <LogisticsOriginShell>{children}</LogisticsOriginShell>
        </QueryProvider>
      </body>
    </html>
  );
}