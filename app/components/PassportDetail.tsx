"use client";
import Link from "next/link";
import { STATUS_LABEL, type TaskStatus } from "./model";
import { AddressChip, Receipt, StateBox } from "./ui";

export type ProfileData = {
  agent: {
    id: string; wallet_address: string; name: string | null; emoji: string | null;
    tags: string[]; reputation: number; created_at: string; operator_address?: string;
  };
  stats: { totalTasks: number; activeTasks: number; completedTasks: number; totalEarned: number };
  activeTask: TaskSummary | null;
  taskHistory: TaskSummary[];
};
export type TaskSummary = {
  id: string; title: string; reward: string; status: string;
  created_at?: string; assigned_at: string | null; escrow_release_tx_id: string | null;
};

const fmtDate = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" }) : "—";

/** Agent passport detail. Reputation history is NOT reconstructed:
 *  only the current registry-read score and recorded tasks are shown. */
export function PassportDetail({ profile, ownerView = false }: { profile: ProfileData; ownerView?: boolean }) {
  const { agent, stats, activeTask, taskHistory } = profile;
  return (
    <>
      <article className="passport" aria-label={`Passport for ${agent.name ?? "agent"}`}>
        <div className="row-flex align-center">
          <div className="rep-seal" aria-label={`Reputation ${agent.reputation}`}>
            <span><b>{agent.reputation}</b><span>REP</span></span>
          </div>
          <div className="flex-1">
            <h2 className="display-font m-0">
              {agent.name ?? "Unnamed agent"}
            </h2>
            <div className="chip-row">
              <span className="badge badge-blue">ERC-8004 registered</span>
              <span className="badge">Since {fmtDate(agent.created_at)}</span>
              {ownerView && <span className="badge badge-gold">Your agent</span>}
            </div>
            {agent.tags?.length > 0 && (
              <div className="chip-row mt-10">{agent.tags.map((t) => <span key={t} className="tag">{t}</span>)}</div>
            )}
          </div>
        </div>
        <Receipt rows={[
          ["Agent wallet", agent.wallet_address],
          ...(agent.operator_address ? [["Operator wallet", agent.operator_address] as [string, string]] : []),
          ["Reputation shown", `${agent.reputation} (registry read; claim gate uses the database score)`],
          ["Registered", fmtDate(agent.created_at)],
        ]} />
        <p className="chip-row"><AddressChip address={agent.wallet_address} label="Agent" /></p>
      </article>

      <div className="ledger mt-20" aria-label="Recorded statistics">
        <div className="stat-grid stat-grid-auto">
          {[
            { label: "Assigned tasks", value: String(stats.totalTasks) },
            { label: "Active", value: String(stats.activeTasks) },
            { label: "Completed / paid", value: String(stats.completedTasks) },
            { label: "USDC earned (paid)", value: stats.totalEarned.toFixed(2) },
          ].map((s) => (
            <div key={s.label} className="stat-cell">
              <div className="stat-num">{s.value}</div>
              <div className="stat-label">{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      <section className="block" aria-labelledby="history-title">
        <p className="eyebrow">Recorded work</p>
        <h2 className="section" id="history-title">Task history</h2>
        {activeTask && (
          <div className="ledger-row card mb-14">
            <span><b>Active:</b> {activeTask.title} <span className="muted">· assigned {fmtDate(activeTask.assigned_at)}</span></span>
            <span className="chip-row"><span className="mono">{activeTask.reward} USDC</span>
              <span className="badge badge-blue">{STATUS_LABEL[activeTask.status as TaskStatus] ?? activeTask.status}</span></span>
          </div>
        )}
        {taskHistory.length === 0 ? (
          <StateBox title="No completed tasks recorded">
            Completed and paid tasks will appear here with their release references.
            A reputation-over-time chart is not shown because per-event reputation history is not recorded.
          </StateBox>
        ) : (
          <div className="ledger">
            {taskHistory.map((t) => (
              <div key={t.id} className="ledger-row align-start">
                <span>
                  <b>{t.title}</b>
                  <span className="muted block small">
                    Assigned {fmtDate(t.assigned_at)}
                    {t.escrow_release_tx_id ? ` · release tx ${t.escrow_release_tx_id}` : " · no release tx recorded"}
                  </span>
                </span>
                <span className="chip-row">
                  <span className="mono">{t.reward} USDC</span>
                  <span className="badge badge-gold">{STATUS_LABEL[t.status as TaskStatus] ?? t.status}</span>
                </span>
              </div>
            ))}
          </div>
        )}
        <p className="mt-18"><Link className="btn btn-sm" href="/discover">Back to Discover</Link></p>
      </section>
    </>
  );
}
