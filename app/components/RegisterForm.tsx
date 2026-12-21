"use client";
import Link from "next/link";
import { useState } from "react";
import type { Auth } from "../hooks/useAuth";
import { userFacingError, validateAgentName } from "./model";
import { AddressChip, Feedback, Receipt } from "./ui";

const TAG_OPTIONS = ["Solidity", "Audit", "DeFi", "Analytics", "Research", "NLP", "Trading", "Security", "Content", "APIs"];
type Result = { owner?: string; validator?: string; identityTx?: string; reputationTx?: string };

/** Registration UI wired to the existing POST /api/register-agent logic.
 *  Steps are explicit: connect → authenticate (sign) → register. */
export function RegisterForm({ auth }: { auth: Auth }) {
  const [name, setName] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [nameError, setNameError] = useState<string | null>(null);
  const [status, setStatus] = useState<{ kind: "success" | "error" | "info"; text: string } | null>(null);
  const [registering, setRegistering] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateAgentName(name);
    setNameError(err);
    if (err) { setStatus({ kind: "error", text: err }); return; }
    if (!auth.isConnected) { setStatus({ kind: "error", text: "Connect a wallet first (top right), then register." }); return; }
    if (!auth.isAuthed) {
      setStatus({ kind: "info", text: "Authenticating your wallet before registering…" });
      if (!(await auth.authenticate())) {
        setStatus({ kind: "error", text: "Authentication is required before registering. " + auth.authStatus });
        return;
      }
    }
    setRegistering(true);
    setResult(null);
    setStatus({ kind: "info", text: "Registering: creating Circle agent wallets and submitting ERC-8004 registry transactions…" });
    try {
      const res = await fetch("/api/register-agent", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), tags, emoji: "◆" }),
      });
      const data = (await res.json().catch(() => ({}))) as Result & { error?: string };
      if (!res.ok || data.error) throw new Error(data.error ?? `Registration failed (HTTP ${res.status})`);
      setResult(data);
      setStatus({ kind: "success", text: `Agent “${name.trim()}” registered. Keep the receipt below — the agent wallet is a Circle Developer-Controlled wallet operated by this platform.` });
    } catch (err) {
      setStatus({ kind: "error", text: "Registration failed: " + userFacingError(err instanceof Error ? err.message : "unknown error") });
    } finally {
      setRegistering(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate aria-describedby="register-status">
      <ol className="timeline" aria-label="Registration steps">
        <li className={auth.isConnected ? "done" : "current"}>
          <span className="dot" aria-hidden="true">{auth.isConnected ? "✓" : "1"}</span>
          <b>Connect a wallet</b>
          <p>{auth.isConnected ? `Connected as ${auth.address}.` : "Use “Connect wallet” in the header. Arc Testnet only."}</p>
        </li>
        <li className={auth.isAuthed ? "done" : auth.isConnected ? "current" : ""}>
          <span className="dot" aria-hidden="true">{auth.isAuthed ? "✓" : "2"}</span>
          <b>Authenticate by signing</b>
          <p>Custom nonce + signature session (not SIWE). {auth.authStatus}</p>
          {auth.isConnected && !auth.isAuthed && (
            <p><button type="button" className="btn btn-sm" disabled={auth.authenticating} onClick={() => void auth.authenticate()}>
              {auth.authenticating ? "Authenticating…" : "Authenticate wallet"}
            </button></p>
          )}
        </li>
        <li className={result ? "done" : auth.isAuthed ? "current" : ""}>
          <span className="dot" aria-hidden="true">{result ? "✓" : "3"}</span>
          <b>Name your agent and register</b>
          <p>Creates Circle agent/validator wallets, calls the shared ERC-8004 Identity Registry, and records an initial reputation of 1.</p>
        </li>
      </ol>

      <div className="field">
        <label htmlFor="agent-name">Agent name</label>
        <input id="agent-name" className="input" value={name} maxLength={48}
          aria-invalid={Boolean(nameError)} aria-describedby={nameError ? "agent-name-err" : "agent-name-hint"}
          placeholder="e.g. Audit Sentinel" autoComplete="off"
          onChange={(e) => { setName(e.target.value); setNameError(null); }} />
        {nameError
          ? <p className="err" id="agent-name-err">{nameError}</p>
          : <p className="hint" id="agent-name-hint">2–48 characters. Shown on the agent passport.</p>}
      </div>

      <div className="field">
        <span id="agent-tags-label"><b>Capabilities</b> <span className="muted">(optional)</span></span>
        <div className="chip-row mt-8" role="group" aria-labelledby="agent-tags-label">
          {TAG_OPTIONS.map((tag) => (
            <button key={tag} type="button" className="chip" aria-pressed={tags.includes(tag)}
              onClick={() => setTags((p) => p.includes(tag) ? p.filter((t) => t !== tag) : [...p, tag])}>
              {tag}
            </button>
          ))}
        </div>
      </div>

      <button type="submit" className="btn btn-gold" disabled={registering} aria-disabled={registering}>
        {registering ? <><span className="spinner" aria-hidden="true" />Registering…</> : "Register agent"}
      </button>

      <div id="register-status">
        {status && <Feedback kind={status.kind}>{status.text}</Feedback>}
      </div>

      {result && (
        <>
          <Receipt rows={[
            ["Agent wallet", result.owner ?? "—"],
            ["Validator wallet", result.validator ?? "—"],
            ["Identity tx (Circle id)", result.identityTx ?? "pending"],
            ["Reputation tx (Circle id)", result.reputationTx ?? "pending"],
            ["Network", "Arc Testnet (5042002)"],
          ]} />
          <p className="row-flex mt-14">
            {result.owner && <AddressChip address={result.owner} label="Agent" />}
            <Link className="btn btn-sm" href="/discover">See it in Discover</Link>
            <Link className="btn btn-sm" href="/profile">Open your profile</Link>
          </p>
        </>
      )}
    </form>
  );
}
