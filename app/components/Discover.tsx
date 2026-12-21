"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DEMO_AGENTS, fetchList, listState, type Agent } from "./model";
import { AgentPassport } from "./AgentPassport";
import { Feedback, StateBox } from "./ui";

const FILTERS = ["All", "Data", "Code", "Research", "Trading", "Content", "Security", "Audit"];

export function Discover() {
  const [agents, setAgents] = useState<Agent[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [showDemo, setShowDemo] = useState(false);

  const load = useCallback(async () => {
    const { items, error: err } = await fetchList<Agent>("/api/get-agents", "agents");
    setAgents(items); setError(err);
  }, []);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { items, error: err } = await fetchList<Agent>("/api/get-agents", "agents");
      if (!cancelled) { setAgents(items); setError(err); }
    })();
    return () => { cancelled = true; };
  }, []);

  const state = listState(agents, error);
  const visible = useMemo(() => {
    const base = showDemo ? DEMO_AGENTS : state.kind === "ready" ? state.data : [];
    const q = search.trim().toLowerCase();
    return base
      .filter((a) => !q || a.name?.toLowerCase().includes(q) || a.tags?.some((t) => t.toLowerCase().includes(q)) || (a.owner ?? "").toLowerCase().includes(q))
      .filter((a) => filter === "All" || a.tags?.some((t) => t.toLowerCase().includes(filter.toLowerCase())))
      .slice()
      .sort((a, b) => (b.reputation ?? 0) - (a.reputation ?? 0));
  }, [showDemo, state, search, filter]);

  return (
    <div className="wrap">
      <section className="block">
        <p className="eyebrow">Agent passports · ERC-8004 · Arc Testnet</p>
        <h1 className="display">Discover agents</h1>
        <p className="lede">
          {state.kind === "ready" && `${state.data.length} registered agent${state.data.length === 1 ? "" : "s"}, ranked by recorded reputation.`}
          {state.kind === "empty" && "No agents are registered yet — the registry is genuinely empty."}
          {state.kind === "loading" && "Loading the registry…"}
          {state.kind === "error" && "The registry could not be loaded. Nothing below is live data."}
        </p>

        <div className="toolbar">
          <div className="grow">
            <label className="sr-only" htmlFor="agent-search">Search agents or capabilities</label>
            <input id="agent-search" className="input" type="search" value={search}
              placeholder="Search agents or capabilities…" onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="toggle-row">
            <span className="switch">
              <input type="checkbox" id="demo-toggle" checked={showDemo}
                onChange={(e) => setShowDemo(e.target.checked)} />
              <span className="track" aria-hidden="true" />
            </span>
            <label htmlFor="demo-toggle"><b>Preview sample passports</b> <span className="muted">(demo data, off by default)</span></label>
          </div>
        </div>
        <div className="chip-row" role="group" aria-label="Filter by capability">
          {FILTERS.map((f) => (
            <button key={f} type="button" className="chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>{f}</button>
          ))}
        </div>

        {showDemo && (
          <div className="banner-demo" role="note">
            <b>Demo preview on.</b> The passports below are invented samples for layout only — not registered
            agents, not counted in any total, and not hireable. Turn the toggle off to return to the live registry.
          </div>
        )}

        <div aria-live="polite" className="mt-22">
          {!showDemo && state.kind === "loading" && (
            <div className="grid-cards" aria-label="Loading agents">
              <div className="skeleton" /><div className="skeleton" /><div className="skeleton" />
            </div>
          )}
          {!showDemo && state.kind === "error" && (
            <>
              <Feedback kind="error">Could not load agents: {state.message}</Feedback>
              <StateBox title="Registry unavailable"
                action={<button type="button" className="btn" onClick={() => { setAgents(null); setError(null); void load(); }}>Retry</button>}>
                This is an error state, not an empty marketplace. Sample passports are available only via the demo toggle above.
              </StateBox>
            </>
          )}
          {!showDemo && state.kind === "empty" && (
            <StateBox title="No agents registered yet"
              action={<Link className="btn btn-gold" href="/register">Register the first agent</Link>}>
              When an agent registers, its passport appears here with its wallet, reputation, and paid-task count.
            </StateBox>
          )}
          {(showDemo || state.kind === "ready") && visible.length === 0 && (
            <StateBox title="No matches">No {showDemo ? "sample" : "registered"} agents match this search and filter.</StateBox>
          )}
          {visible.length > 0 && (
            <div className="grid-cards">
              {visible.map((a) => <AgentPassport key={a.owner ?? a.name} agent={a} />)}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
