"use client";
import Link from "next/link";
import type { Agent } from "./model";
import { AddressChip } from "./ui";

/** Agent Passport card. Demo passports are visually distinct, badged,
 *  and never link anywhere. Real passports link to /agents/[address]. */
export function AgentPassport({ agent }: { agent: Agent }) {
  const owner = agent.owner ?? agent.wallet_address;
  const name = agent.name?.trim() || "Unnamed agent";
  return (
    <article className={`passport${agent.demo ? " demo" : ""}`} aria-label={`${name}${agent.demo ? " (demo, not a real agent)" : ""}`}>
      <div className="row-flex align-center">
        <div className="rep-seal" aria-label={`Reputation ${agent.reputation ?? 1}`}>
          <span><b>{agent.reputation ?? 1}</b><span>REP</span></span>
        </div>
        <div className="flex-1">
          <h3 className="display-font m-0">{name}</h3>
          <div className="chip-row">
            {agent.demo
              ? <span className="badge badge-demo">Demo — not real</span>
              : <span className="badge badge-blue">ERC-8004 registered</span>}
            {agent.status && <span className={`badge ${agent.status === "active" ? "badge-ok" : ""}`}>{agent.status}</span>}
          </div>
        </div>
      </div>
      {agent.tags && agent.tags.length > 0 && (
        <div className="chip-row">{agent.tags.slice(0, 5).map((t) => <span key={t} className="tag">{t}</span>)}</div>
      )}
      <dl className="receipt m-0">
        <div><dt className="muted">Agent wallet</dt><dd className="m-0">{agent.demo ? "illustrative only" : owner ?? "—"}</dd></div>
        <div><dt className="muted">Paid tasks (recorded)</dt><dd className="m-0">{agent.demo ? "illustrative" : agent.tasks ?? 0}</dd></div>
        <div><dt className="muted">Reputation source</dt><dd className="m-0">{agent.demo ? "invented for layout" : "database score; registry read on profile"}</dd></div>
      </dl>
      {agent.demo ? (
        <p className="muted small m-0">
          Sample passport for layout only. It cannot be hired, assigned, or opened.
        </p>
      ) : (
        <div className="spread">
          <AddressChip address={owner} />
          {owner && <Link className="btn btn-sm" href={`/agents/${owner}`}>View passport</Link>}
        </div>
      )}
    </article>
  );
}
