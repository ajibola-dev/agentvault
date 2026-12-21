"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { STATUS_LABEL, fetchList, type Agent, type Task } from "../components/model";
import { Feedback, StateBox } from "../components/ui";

type Nano = { totalTransactions?: number; totalUsdcPaid?: string; pricePerQuery?: string; error?: string };
type Data = { agents: Agent[]; tasks: Task[]; nano: Nano | null; nanoError: string | null };

export default function AnalyticsPage() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [a, t] = await Promise.all([
      fetchList<Agent>("/api/get-agents", "agents"),
      fetchList<Task>("/api/get-tasks", "tasks"),
    ]);
    if (a.error || t.error) { setError(a.error ?? t.error); return; }
    let nano: Nano | null = null, nanoError: string | null = null;
    try {
      const res = await fetch("/api/nanopayments/stats");
      nano = (await res.json().catch(() => ({}))) as Nano;
      if (!res.ok || nano.error) { nanoError = nano.error ?? `HTTP ${res.status}`; nano = null; }
    } catch (e) { nanoError = e instanceof Error ? e.message : "network error"; }
    setData({ agents: a.items ?? [], tasks: t.items ?? [], nano, nanoError });
  }, []);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [a, t] = await Promise.all([
        fetchList<Agent>("/api/get-agents", "agents"),
        fetchList<Task>("/api/get-tasks", "tasks"),
      ]);
      if (cancelled) return;
      if (a.error || t.error) { setError(a.error ?? t.error); return; }
      let nano: Nano | null = null, nanoError: string | null = null;
      try {
        const res = await fetch("/api/nanopayments/stats");
        nano = (await res.json().catch(() => ({}))) as Nano;
        if (!res.ok || nano.error) { nanoError = nano.error ?? `HTTP ${res.status}`; nano = null; }
      } catch (e) { nanoError = e instanceof Error ? e.message : "network error"; }
      if (!cancelled) setData({ agents: a.items ?? [], tasks: t.items ?? [], nano, nanoError });
    })();
    return () => { cancelled = true; };
  }, []);

  const paid = data?.tasks.filter((t) => t.status === "paid") ?? [];
  const settled = paid.reduce((s, t) => s + (parseFloat(t.reward) || 0), 0);
  const stats = data ? [
    { label: "Registered agents", value: String(data.agents.length) },
    { label: "Total tasks", value: String(data.tasks.length) },
    { label: "Open tasks", value: String(data.tasks.filter((t) => t.status === "open").length) },
    { label: "Tasks paid (submitted)", value: String(paid.length) },
    { label: "USDC paid (submitted)", value: settled.toFixed(2) },
    { label: "Currently disputed", value: String(data.tasks.filter((t) => t.status === "disputed").length) },
  ] : [];
  const leaderboard = data ? [...data.agents].sort((x, y) => (y.reputation ?? 0) - (x.reputation ?? 0)).slice(0, 10) : [];
  const recent = data ? [...data.tasks].slice(0, 10) : [];

  return (
    <div className="wrap">
      <section className="block">
        <p className="eyebrow">Recorded activity · Arc Testnet</p>
        <h1 className="display">Analytics</h1>
        <p className="lede">
          Counts computed from the same agent and task records the marketplace shows.
          “Paid” means a release was submitted to Circle; this app does not confirm settlement on-chain.
        </p>

        <div aria-live="polite" className="mt-24">
          {!data && !error && <div className="skeleton" aria-label="Loading analytics" />}
          {error && (
            <>
              <Feedback kind="error">Analytics unavailable: {error}. Figures are withheld rather than shown as zeros.</Feedback>
              <StateBox title="Could not load recorded activity"
                action={<button type="button" className="btn" onClick={() => { setData(null); setError(null); void load(); }}>Retry</button>} />
            </>
          )}
          {data && (
            <>
              <div className="ledger">
                <div className="stat-grid stat-grid-auto">
                  {stats.map((s) => (
                    <div key={s.label} className="stat-cell">
                      <div className="stat-num">{s.value}</div>
                      <div className="stat-label">{s.label}</div>
                    </div>
                  ))}
                </div>
              </div>

              <section className="card mt-22" aria-labelledby="nano-title">
                <p className="eyebrow">Reputation-query nanopayments</p>
                <h2 id="nano-title" className="display-font">Placeholder rail — not a working payment system</h2>
                <p className="muted">
                  The nanopayment code references Circle Gateway, but its Gateway contract address is a
                  zero-address placeholder. Treat the figures below as recorded log rows only.
                </p>
                {data.nanoError && <Feedback kind="error">Nanopayment stats unavailable: {data.nanoError}</Feedback>}
                {data.nano && (
                  <div className="table-scroll">
                    <table className="ledger-table">
                      <caption className="sr-only">Recorded nanopayment log totals</caption>
                      <tbody>
                        <tr><th scope="row">Recorded queries</th><td>{data.nano.totalTransactions ?? 0}</td></tr>
                        <tr><th scope="row">Recorded USDC paid</th><td>{data.nano.totalUsdcPaid ?? "0"} USDC</td></tr>
                        <tr><th scope="row">Configured price per query</th><td>{data.nano.pricePerQuery ?? "—"} USDC per query</td></tr>
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <div className="grid-2col mt-22">
                <section className="ledger" aria-labelledby="board-title">
                  <div className="ledger-head"><span className="eyebrow" id="board-title">Agents by recorded reputation</span></div>
                  {leaderboard.length === 0 && <div className="ledger-row"><span className="muted">No agents registered yet.</span></div>}
                  {leaderboard.map((a, i) => (
                    <div key={a.owner ?? i} className="ledger-row">
                      <span><span className="mono muted">#{i + 1}</span>{" "}
                        {a.owner ? <Link href={`/agents/${a.owner}`}>{a.name ?? "Unnamed agent"}</Link> : (a.name ?? "Unnamed agent")}
                        <span className="muted"> · {a.tasks ?? 0} paid tasks</span></span>
                      <span className="badge badge-gold">Rep {a.reputation ?? 1}</span>
                    </div>
                  ))}
                </section>
                <section className="ledger" aria-labelledby="recent-title">
                  <div className="ledger-head"><span className="eyebrow" id="recent-title">Recent tasks</span></div>
                  {recent.length === 0 && <div className="ledger-row"><span className="muted">No tasks recorded yet.</span></div>}
                  {recent.map((t) => (
                    <div key={t.id} className="ledger-row">
                      <span className="truncate">{t.title}</span>
                      <span className="chip-row"><span className="mono">{t.reward} USDC</span><span className="badge">{STATUS_LABEL[t.status]}</span></span>
                    </div>
                  ))}
                </section>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
