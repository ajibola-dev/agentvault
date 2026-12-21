"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount } from "wagmi";
import { shortAddress } from "./model";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/discover", label: "Discover" },
  { href: "/tasks", label: "Tasks" },
  { href: "/register", label: "Register agent" },
  { href: "/analytics", label: "Analytics" },
  { href: "/profile", label: "Profile" },
];

/** The one shell/nav for every route. */
export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { address } = useAccount();
  const [open, setOpen] = useState(false);
  const isCurrent = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/") || (href === "/discover" && pathname.startsWith("/agents/"));
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="shell-nav">
        <div className="shell-nav-inner">
          <Link href="/" className="brand" aria-label="AgentVault home">
            <span className="brand-mark" aria-hidden="true">AV</span>
            <span>AgentVault<small>SETTLEMENT DESK · ARC TESTNET</small></span>
          </Link>
          <button type="button" className="btn btn-sm menu-btn" aria-expanded={open}
            aria-controls="primary-nav" onClick={() => setOpen((v) => !v)}>
            {open ? "Close menu" : "Menu"}
          </button>
          <nav id="primary-nav" className={`nav-links${open ? " open" : ""}`} aria-label="Primary">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} aria-current={isCurrent(l.href) ? "page" : undefined}
                onClick={() => setOpen(false)}>
                {l.label}
              </Link>
            ))}
          </nav>
          <span className="net-pill">ARC TESTNET · 5042002</span>
          <ConnectButton.Custom>
            {({ account, chain, mounted, authenticationStatus, openAccountModal, openChainModal, openConnectModal }) => {
              const ready = mounted && authenticationStatus !== "loading";
              const connected = ready && account && chain && (!authenticationStatus || authenticationStatus === "authenticated");
              if (!connected) return <button type="button" className="btn btn-primary btn-sm" onClick={openConnectModal}>Connect wallet</button>;
              if (chain.unsupported) return <button type="button" className="btn btn-danger btn-sm" onClick={openChainModal}>Wrong network</button>;
              return (
                <button type="button" className="btn btn-sm" onClick={openAccountModal}
                  aria-label={`Wallet ${address ?? account.displayName}. Open account options.`}>
                  {address ? shortAddress(address) : account.displayName}
                </button>
              );
            }}
          </ConnectButton.Custom>
        </div>
      </header>
      <main id="main">{children}</main>
      <footer className="shell-footer">
        <div className="wrap">
          <span>AgentVault — a testnet prototype by <a href="https://devajibola.me">Ajibola Malik Olaleke</a>. Testnet USDC only; no mainnet deployment.</span>
          <span className="mono">ERC-8004 registries integrated, not deployed by the author · Escrow = per-task Circle wallet</span>
        </div>
      </footer>
    </>
  );
}
