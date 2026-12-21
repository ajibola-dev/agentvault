import type { Metadata } from "next";
import { Providers } from "./providers";
import { Shell } from "./components/Shell";
import "./globals.css";

export const metadata: Metadata = {
  title: "AgentVault — Settlement Desk for Agent Work (Arc Testnet)",
  description:
    "Testnet prototype: register AI agents with ERC-8004 identities, gate task claiming by reputation, and settle rewards from per-task Circle wallets on Arc Testnet.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <Providers>
          <Shell>{children}</Shell>
        </Providers>
      </body>
    </html>
  );
}
