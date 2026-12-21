"use client";
import { useCallback, useEffect, useState } from "react";
import { useAccount, useSignMessage } from "wagmi";

/** Wallet-signature session (custom nonce flow, not SIWE).
 *  Preserves the existing /api/auth/* contract exactly. */
export function useAuth() {
  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const [isAuthed, setIsAuthed] = useState(false);
  const [authenticating, setAuthenticating] = useState(false);
  const [authStatus, setAuthStatus] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!isConnected || !address) {
        if (!cancelled) { setIsAuthed(false); setAuthStatus(""); }
        return;
      }
      try {
        const res = await fetch("/api/auth/session");
        const data = (await res.json()) as { authenticated?: boolean; address?: string };
        const matches = Boolean(data.authenticated && data.address?.toLowerCase() === address.toLowerCase());
        if (!cancelled) {
          setIsAuthed(matches);
          setAuthStatus(matches ? "Wallet authenticated." : "Sign a message to authenticate this wallet.");
        }
      } catch {
        if (!cancelled) { setIsAuthed(false); setAuthStatus("Could not verify the auth session."); }
      }
    })();
    return () => { cancelled = true; };
  }, [address, isConnected]);

  const authenticate = useCallback(async (): Promise<boolean> => {
    if (isAuthed) { setAuthStatus("Wallet authenticated."); return true; }
    if (!isConnected || !address) { setAuthStatus("Connect a wallet first."); return false; }
    setAuthenticating(true);
    setAuthStatus("Requesting a sign-in nonce…");
    try {
      const nonceRes = await fetch("/api/auth/nonce", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address }),
      });
      const nonceData = (await nonceRes.json()) as { nonce?: string; message?: string; address?: string; error?: string };
      if (!nonceRes.ok || !nonceData.nonce || !nonceData.message || !nonceData.address) {
        throw new Error(nonceData.error ?? "Failed to get an auth nonce.");
      }
      setAuthStatus("Sign the message in your wallet…");
      const signature = await signMessageAsync({ message: nonceData.message });
      const verifyRes = await fetch("/api/auth/verify", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address: nonceData.address, nonce: nonceData.nonce, signature }),
      });
      const verifyData = (await verifyRes.json()) as { ok?: boolean; error?: string };
      if (!verifyRes.ok || !verifyData.ok) throw new Error(verifyData.error ?? "Signature verification failed.");
      setIsAuthed(true);
      setAuthStatus("Wallet authenticated.");
      return true;
    } catch (err) {
      setIsAuthed(false);
      setAuthStatus("Authentication failed: " + (err instanceof Error ? err.message : "unknown error"));
      return false;
    } finally {
      setAuthenticating(false);
    }
  }, [address, isAuthed, isConnected, signMessageAsync]);

  return { address, isConnected, isAuthed, authenticating, authStatus, authenticate };
}
export type Auth = ReturnType<typeof useAuth>;
