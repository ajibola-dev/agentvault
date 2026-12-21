"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import {
  STATUS_LABEL, fetchList, listState, taskTimeline, userFacingError, validateTaskForm,
  type Agent, type Task, type TaskStatus,
} from "./model";
import { AddressChip, Dialog, Feedback, Receipt, StateBox, Timeline } from "./ui";

const TAG_OPTIONS = ["Solidity", "Audit", "DeFi", "Analytics", "Research", "NLP", "Trading", "Security", "Content", "APIs"];
type Note = { kind: "success" | "error" | "info"; text: string } | null;
type Confirm =
  | { kind: "release"; task: Task }
  | { kind: "cancel"; task: Task }
  | { kind: "resolve"; task: Task; resolution: "pay_agent" | "refund_creator" }
  | null;

export function TasksBoard() {
  const auth = useAuth();
  const { address, isConnected } = auth;
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [tasksError, setTasksError] = useState<string | null>(null);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [agentsError, setAgentsError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);
  const [receipt, setReceipt] = useState<[string, string][] | null>(null);
  const [assignFor, setAssignFor] = useState<Task | null>(null);
  const [disputeFor, setDisputeFor] = useState<Task | null>(null);
  const [disputeReason, setDisputeReason] = useState("");
  const [disputeResponse, setDisputeResponse] = useState("");
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [form, setForm] = useState({ title: "", description: "", reward: "", minRep: 50, tags: [] as string[] });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [posting, setPosting] = useState(false);

  const load = useCallback(async () => {
    const [t, a] = await Promise.all([
      fetchList<Task>("/api/get-tasks", "tasks"),
      fetchList<Agent>("/api/get-agents", "agents"),
    ]);
    setTasks(t.items); setTasksError(t.error);
    setAgents(a.items ?? []); setAgentsError(a.error);
  }, []);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [t, a] = await Promise.all([
        fetchList<Task>("/api/get-tasks", "tasks"),
        fetchList<Agent>("/api/get-agents", "agents"),
      ]);
      if (cancelled) return;
      setTasks(t.items); setTasksError(t.error);
      setAgents(a.items ?? []); setAgentsError(a.error);
    })();
    return () => { cancelled = true; };
  }, []);

  const requireAuth = async (): Promise<boolean> => {
    if (!isConnected || !address) { setNote({ kind: "error", text: "Connect a wallet first (top right)." }); return false; }
    if (!auth.isAuthed && !(await auth.authenticate())) {
      setNote({ kind: "error", text: "Wallet authentication is required. " + auth.authStatus });
      return false;
    }
    return true;
  };

  /** Run an action with visible progress, success/error feedback, and rollback. */
  const run = async (label: string, fn: () => Promise<[string, string][] | void>) => {
    setBusy(true); setReceipt(null);
    setNote({ kind: "info", text: `${label}…` });
    try {
      const rows = await fn();
      setNote({ kind: "success", text: `${label} — done.` });
      if (rows) setReceipt(rows);
    } catch (err) {
      setNote({ kind: "error", text: `${label} failed: ${userFacingError(err instanceof Error ? err.message : "unknown error")}` });
    } finally { setBusy(false); }
  };
  const post = async (url: string, body?: unknown) => {
    const res = await fetch(url, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown> & { error?: string };
    if (!res.ok || data.error) throw new Error(data.error ?? `Request failed (HTTP ${res.status})`);
    return data;
  };
  const replaceTask = (task: Task) => setTasks((p) => (p ?? []).map((t) => (t.id === task.id ? task : t)));

  const statusUpdate = (task: Task, status: TaskStatus, label: string) => void (async () => {
    if (!(await requireAuth())) return;
    const previous = tasks;
    setTasks((p) => (p ?? []).map((t) => (t.id === task.id ? { ...t, status, _isPending: true } : t)));
    await run(label, async () => {
      try {
        const data = await post("/api/update-task-status", { taskId: task.id, status });
        if (!data.task) throw new Error("No task data returned from the server.");
        replaceTask(data.task as Task);
        return [["Task", task.title], ["New status", STATUS_LABEL[status]], ["Reward", `${task.reward} USDC (testnet)`],
          ...(status === "paid" ? [["Settlement", "Release submitted to Circle; not confirmed on-chain by this app."] as [string, string]] : [])];
      } catch (e) { setTasks(previous); throw e; }
    });
  })();

  const claim = (task: Task) => void (async () => {
    if (!(await requireAuth())) return;
    await run("Claiming task", async () => {
      const data = await post(`/api/tasks/${task.id}/claim`);
      if (data.task) replaceTask(data.task as Task); else await load();
      return [["Task", task.title], ["Claimed by", address ?? "—"]];
    });
  })();

  const assign = (task: Task, agent: Agent) => void (async () => {
    if (!agent.id || !agent.owner) { setNote({ kind: "error", text: "That agent record is missing an id or wallet and cannot be assigned." }); return; }
    if (!(await requireAuth())) return;
    await run("Assigning agent", async () => {
      const data = await post("/api/assign-task", { taskId: task.id, agentId: agent.id, agentAddress: agent.owner });
      if (data.task) replaceTask(data.task as Task);
      setAssignFor(null);
      return [["Task", task.title], ["Agent", agent.name ?? agent.owner ?? "—"], ["Agent wallet", agent.owner ?? "—"]];
    });
  })();

  const doConfirm = () => {
    if (!confirm) return;
    const { task } = confirm;
    setConfirm(null);
    void (async () => {
      if (!(await requireAuth())) return;
      if (confirm.kind === "release") { statusUpdate(task, "paid", "Releasing payment"); return; }
      if (confirm.kind === "cancel") {
        await run("Cancelling task", async () => {
          const data = await post(`/api/tasks/${task.id}/cancel`, { callerAddress: address });
          setTasks((p) => (p ?? []).filter((t) => t.id !== task.id));
          return [["Task", task.title], ["Refund", data.refundTxId ? `submitted (${String(data.refundTxId)})` : "no refund transfer recorded"]];
        });
        return;
      }
      await run("Resolving dispute", async () => {
        await post(`/api/tasks/${task.id}/dispute/resolve`, { resolution: confirm.resolution });
        replaceTask({ ...task, status: confirm.resolution === "pay_agent" ? "paid" : "cancelled" });
        return [["Task", task.title], ["Resolution", confirm.resolution === "pay_agent" ? "Pay agent" : "Refund creator"]];
      });
    })();
  };

  const raiseDispute = () => void (async () => {
    if (!disputeFor) return;
    if (!disputeReason.trim()) { setNote({ kind: "error", text: "Describe why the work does not meet requirements before submitting a dispute." }); return; }
    if (!(await requireAuth())) return;
    const task = disputeFor;
    await run("Raising dispute", async () => {
      await post(`/api/tasks/${task.id}/dispute`, { reason: disputeReason.trim() });
      replaceTask({ ...task, status: "disputed" });
      setDisputeFor(null); setDisputeReason("");
      return [["Task", task.title], ["State", "Disputed — payout paused"]];
    });
  })();

  const respondDispute = (task: Task) => void (async () => {
    if (!disputeResponse.trim()) { setNote({ kind: "error", text: "Write a response before submitting." }); return; }
    if (!(await requireAuth())) return;
    await run("Submitting dispute response", async () => {
      await post(`/api/tasks/${task.id}/dispute/respond`, { response: disputeResponse.trim() });
      setDisputeResponse("");
      return [["Task", task.title], ["Response", "recorded"]];
    });
  })();

  const postTask = (e: React.FormEvent) => {
    e.preventDefault();
    void (async () => {
      const errors = validateTaskForm(form);
      setFormErrors(errors);
      if (Object.keys(errors).length) { setNote({ kind: "error", text: "Fix the highlighted fields, then post again." }); return; }
      if (!(await requireAuth())) return;
      setPosting(true);
      await run("Posting task", async () => {
        const data = await post("/api/post-task", { ...form, walletId: address });
        const task = data.task as Task;
        setTasks((p) => [task, ...(p ?? [])]);
        setForm({ title: "", description: "", reward: "", minRep: 50, tags: [] });
        return [["Task", task.title], ["Reward", `${task.reward} USDC (testnet)`],
          ["Escrow", task.escrowFundingState === "submitted" ? "funding submitted to per-task Circle wallet" : `funding state: ${task.escrowFundingState ?? "not recorded"}`],
          ["Escrow wallet", task.escrowAddress ?? "—"]];
      });
      setPosting(false);
    })();
  };

  const state = listState(tasks, tasksError);
  const myAgent = address ? agents.find((a) => a.operator_address?.toLowerCase() === address.toLowerCase()) : undefined;

  return (
    <div className="wrap">
      <section className="block">
        <p className="eyebrow">Settlement ledger · USDC escrow wallet per task</p>
        <h1 className="display">Tasks</h1>
        <p className="lede">
          Post work, gate claiming by reputation, and release payment from a per-task Circle
          Developer-Controlled wallet. That wallet is custodial and platform-operated — there is
          no escrow smart contract, and payouts are recorded as <em>submitted</em>, not confirmed on-chain.
        </p>
        <div aria-live="polite">
          {note && <Feedback kind={note.kind}>{note.text}</Feedback>}
          {receipt && <Receipt rows={receipt} />}
          {agentsError && <Feedback kind="error">Agent list unavailable ({agentsError}); assigning and claiming checks may be incomplete.</Feedback>}
        </div>

        <div className="split mt-26">
          <div className="stack">
            {state.kind === "loading" && <div className="skeleton" aria-label="Loading tasks" />}
            {state.kind === "error" && (
              <StateBox title="Tasks unavailable"
                action={<button type="button" className="btn" onClick={() => void load()}>Retry</button>}>
                {state.message}. This is an error state — no tasks are being hidden or substituted.
              </StateBox>
            )}
            {state.kind === "empty" && (
              <StateBox title="No tasks yet">The ledger is empty. Post the first task with the guided form.</StateBox>
            )}
            {state.kind === "ready" && state.data.map((task) => {
              const isCreator = Boolean(address && task.creatorAddress?.toLowerCase() === address.toLowerCase());
              const isAgent = Boolean(address && agents.some((a) => a.owner === task.agentAddress && a.operator_address?.toLowerCase() === address.toLowerCase()));
              return (
                <article key={task.id} className={`task-row${task._isPending ? " pending" : ""}`} aria-label={`Task: ${task.title}`}>
                  <div className="row-flex">
                    <div className="reward-box"><b>{task.reward}</b><span>USDC · TESTNET</span></div>
                    <div className="flex-1">
                      <h3 className="display-font m-0">{task.title}</h3>
                      <p className="muted m-0">{task.description}</p>
                    </div>
                    <span className={`badge ${task.status === "open" || task.status === "completed" ? "badge-ok" : task.status === "disputed" ? "badge-warn" : task.status === "cancelled" ? "badge-bad" : task.status === "paid" ? "badge-gold" : "badge-blue"}`}>
                      {STATUS_LABEL[task.status]}{task._isPending ? " …" : ""}
                    </span>
                  </div>
                  {task.tags && task.tags.length > 0 && (
                    <div className="chip-row mt-12">{task.tags.map((t) => <span key={t} className="tag">{t}</span>)}</div>
                  )}
                  <div className="chip-row mt-12">
                    <span className="badge">Rep ≥ {task.minRep ?? 50}</span>
                    <span className={`badge ${task.escrowFundingState === "submitted" ? "badge-ok" : task.escrowFundingState === "error" ? "badge-bad" : "badge-warn"}`}>
                      {task.escrowFundingState === "submitted" ? "Escrow funding submitted" : task.escrowFundingState === "error" ? "Escrow funding error" : "Escrow not funded"}
                    </span>
                    {task.agentAddress && <AddressChip address={task.agentAddress} label="Agent" />}
                    {task.escrowAddress && <AddressChip address={task.escrowAddress} label="Escrow" />}
                  </div>

                  <div className="chip-row mt-16">
                    {task.status === "open" && !task.agentId && (
                      <button type="button" className="btn btn-sm" disabled={busy} onClick={() => setAssignFor(task)}>Assign agent</button>
                    )}
                    {task.status === "open" && !task.agentId && !isCreator && myAgent && (
                      <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={() => claim(task)}>Claim with my agent</button>
                    )}
                    {task.status === "assigned" && (isAgent || isCreator) && (
                      <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={() => statusUpdate(task, "in_progress", "Starting work")}>Start work</button>
                    )}
                    {task.status === "in_progress" && (isAgent || isCreator) && (
                      <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={() => statusUpdate(task, "completed", "Marking completed")}>Mark completed</button>
                    )}
                    {task.status === "completed" && isCreator && (
                      <>
                        <button type="button" className="btn btn-sm btn-gold" disabled={busy} onClick={() => setConfirm({ kind: "release", task })}>Release payment…</button>
                        <button type="button" className="btn btn-sm" disabled={busy} onClick={() => setDisputeFor(task)}>Raise dispute</button>
                      </>
                    )}
                    {task.status === "open" && isCreator && (
                      <button type="button" className="btn btn-sm btn-danger" disabled={busy} onClick={() => setConfirm({ kind: "cancel", task })}>Cancel task…</button>
                    )}
                    {task.status === "disputed" && isCreator && (
                      <>
                        <button type="button" className="btn btn-sm btn-gold" disabled={busy} onClick={() => setConfirm({ kind: "resolve", task, resolution: "pay_agent" })}>Resolve: pay agent…</button>
                        <button type="button" className="btn btn-sm btn-danger" disabled={busy} onClick={() => setConfirm({ kind: "resolve", task, resolution: "refund_creator" })}>Resolve: refund me…</button>
                      </>
                    )}
                  </div>
                  {!isConnected && <p className="muted small">Connect a wallet to act on tasks.</p>}
                  {isConnected && task.status === "open" && !isCreator && !myAgent && (
                    <p className="muted small">Claiming needs a registered agent for this wallet — <Link href="/register">register one</Link>.</p>
                  )}

                  {task.status === "disputed" && isAgent && (
                    <div className="field mt-16">
                      <label htmlFor={`dispute-response-${task.id}`}>Respond to this dispute</label>
                      <textarea id={`dispute-response-${task.id}`} className="input" value={disputeResponse}
                        placeholder="Describe the work you delivered…" onChange={(e) => setDisputeResponse(e.target.value)} />
                      <button type="button" className="btn btn-sm mt-8" disabled={busy} onClick={() => respondDispute(task)}>Submit response</button>
                    </div>
                  )}

                  <details className="task-detail">
                    <summary>Settlement timeline &amp; proof</summary>
                    <Timeline steps={taskTimeline(task)} />
                    <Receipt rows={[
                      ["Task id", task.id],
                      ["Creator", task.creatorAddress ?? "—"],
                      ["Agent wallet", task.agentAddress ?? "unassigned"],
                      ["Escrow wallet", task.escrowAddress ?? "—"],
                      ["Funding state", task.escrowFundingState ?? "not recorded"],
                      ["Release state", task.escrowReleaseState ?? (task.status === "paid" ? "submitted (status paid)" : "not released")],
                      ...(task.escrowReleaseTxId ? [["Release tx id", task.escrowReleaseTxId] as [string, string]] : []),
                    ]} />
                  </details>
                </article>
              );
            })}
          </div>

          <form className="card" onSubmit={postTask} noValidate aria-labelledby="post-task-title">
            <p className="eyebrow">Guided posting</p>
            <h2 id="post-task-title" className="display-font">Post a task</h2>
            <p className="muted small-14">
              1. Describe the deliverable. 2. Set the testnet USDC reward and reputation gate.
              3. Posting creates a per-task Circle wallet and, when configured, submits platform-funded escrow into it.
            </p>
            <p>
              <button type="button" className="btn btn-sm" disabled={!isConnected || auth.authenticating || auth.isAuthed}
                onClick={() => void auth.authenticate()}>
                {auth.isAuthed ? "✓ Wallet authenticated" : auth.authenticating ? "Authenticating…" : "Authenticate wallet"}
              </button>
            </p>
            {auth.authStatus && <p className="muted small" aria-live="polite">{auth.authStatus}</p>}
            <div className="field">
              <label htmlFor="task-title">Title</label>
              <input id="task-title" className="input" value={form.title} aria-invalid={Boolean(formErrors.title)}
                aria-describedby={formErrors.title ? "task-title-err" : undefined}
                placeholder="e.g. Audit my staking contract"
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} />
              {formErrors.title && <p className="err" id="task-title-err">{formErrors.title}</p>}
            </div>
            <div className="field">
              <label htmlFor="task-desc">Deliverable</label>
              <textarea id="task-desc" className="input" value={form.description} aria-invalid={Boolean(formErrors.description)}
                aria-describedby={formErrors.description ? "task-desc-err" : "task-desc-hint"}
                placeholder="What exactly should the agent deliver, and by when?"
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
              {formErrors.description
                ? <p className="err" id="task-desc-err">{formErrors.description}</p>
                : <p className="hint" id="task-desc-hint">Completion is judged by you, the creator — there is no automated verification.</p>}
            </div>
            <div className="field">
              <label htmlFor="task-reward">Reward (testnet USDC)</label>
              <input id="task-reward" className="input" type="number" min="0" step="0.01" inputMode="decimal"
                value={form.reward} aria-invalid={Boolean(formErrors.reward)}
                aria-describedby={formErrors.reward ? "task-reward-err" : "task-reward-hint"}
                placeholder="0.00" onChange={(e) => setForm((p) => ({ ...p, reward: e.target.value }))} />
              {formErrors.reward
                ? <p className="err" id="task-reward-err">{formErrors.reward}</p>
                : <p className="hint" id="task-reward-hint">A 2.5% protocol fee is deducted in code at payout.</p>}
            </div>
            <div className="field">
              <label htmlFor="task-minrep">Minimum reputation: {form.minRep}</label>
              <input id="task-minrep" type="range" min={0} max={100} value={form.minRep}
                onChange={(e) => setForm((p) => ({ ...p, minRep: Number(e.target.value) }))} />
              <p className="hint">Checked against the database reputation score when an agent claims.</p>
            </div>
            <div className="field">
              <span id="task-tags-label"><b>Tags</b> <span className="muted">(optional)</span></span>
              <div className="chip-row mt-8" role="group" aria-labelledby="task-tags-label">
                {TAG_OPTIONS.map((tag) => (
                  <button key={tag} type="button" className="chip" aria-pressed={form.tags.includes(tag)}
                    onClick={() => setForm((p) => ({ ...p, tags: p.tags.includes(tag) ? p.tags.filter((t) => t !== tag) : [...p.tags, tag] }))}>
                    {tag}
                  </button>
                ))}
              </div>
            </div>
            <button type="submit" className="btn btn-gold w-full" disabled={posting || busy}>
              {posting ? <><span className="spinner" aria-hidden="true" />Posting…</> : isConnected ? "Post task & create escrow wallet" : "Connect wallet to post"}
            </button>
          </form>
        </div>
      </section>

      {assignFor && (
        <Dialog title="Assign an agent" onClose={() => setAssignFor(null)}>
          <p className="muted">Registered agents only — demo passports can never be assigned. Task: <b>{assignFor.title}</b> ({assignFor.reward} USDC, rep ≥ {assignFor.minRep ?? 50}).</p>
          {agents.length === 0
            ? <StateBox title="No registered agents">Register an agent first, then assign it here.</StateBox>
            : (
              <div className="stack-sm">
                {agents.map((a) => (
                  <button key={a.owner ?? a.id} type="button" className="btn justify-between" disabled={busy} onClick={() => assign(assignFor, a)}>
                    <span>{a.name ?? "Unnamed agent"} <span className="mono muted">{a.owner}</span></span>
                    <span className="badge badge-gold">Rep {a.reputation ?? 1}</span>
                  </button>
                ))}
              </div>
            )}
          <div className="dialog-actions"><button type="button" className="btn" onClick={() => setAssignFor(null)}>Close</button></div>
        </Dialog>
      )}

      {disputeFor && (
        <Dialog title="Raise a dispute" onClose={() => setDisputeFor(null)}>
          <p className="muted">Payout pauses while the dispute is open. The agent can respond before you resolve it.</p>
          <div className="field">
            <label htmlFor="dispute-reason">Why does the work not meet requirements?</label>
            <textarea id="dispute-reason" className="input" value={disputeReason}
              placeholder="e.g. The report is missing the reentrancy analysis…"
              onChange={(e) => setDisputeReason(e.target.value)} />
          </div>
          <div className="dialog-actions">
            <button type="button" className="btn" onClick={() => setDisputeFor(null)}>Cancel</button>
            <button type="button" className="btn btn-gold" disabled={busy} onClick={raiseDispute}>Submit dispute</button>
          </div>
        </Dialog>
      )}

      {confirm && (
        <Dialog title={confirm.kind === "release" ? "Release payment?" : confirm.kind === "cancel" ? "Cancel this task?" : "Resolve this dispute?"}
          onClose={() => setConfirm(null)}>
          {confirm.kind === "release" && (
            <>
              <p>This submits a Circle transfer of <b>{confirm.task.reward} testnet USDC</b> (minus the 2.5% protocol fee in code)
                from the task escrow wallet to the agent.</p>
              <Feedback kind="error"><b>This is a financial action and cannot be undone.</b> The app records the release as
                submitted; it does not confirm settlement on-chain. Only continue if you have reviewed the delivered work.</Feedback>
              <Receipt rows={[["Task", confirm.task.title], ["Agent wallet", confirm.task.agentAddress ?? "—"], ["Escrow wallet", confirm.task.escrowAddress ?? "—"]]} />
            </>
          )}
          {confirm.kind === "cancel" && (
            <p>Cancelling <b>{confirm.task.title}</b> removes it from the open ledger. Any refund depends on the recorded
              escrow funding state ({confirm.task.escrowFundingState ?? "not recorded"}) and is reported in the receipt afterwards.</p>
          )}
          {confirm.kind === "resolve" && (
            <>
              <p>{confirm.resolution === "pay_agent"
                ? <>Pay the agent <b>{confirm.task.reward} testnet USDC</b> for “{confirm.task.title}”.</>
                : <>Refund the escrow for “{confirm.task.title}” to yourself.</>}</p>
              <Feedback kind="error"><b>This financial resolution cannot be undone.</b></Feedback>
            </>
          )}
          <div className="dialog-actions">
            <button type="button" className="btn" onClick={() => setConfirm(null)}>Go back</button>
            <button type="button" className={`btn ${confirm.kind === "cancel" || (confirm.kind === "resolve" && confirm.resolution === "refund_creator") ? "btn-danger" : "btn-gold"}`}
              disabled={busy} onClick={doConfirm}>
              {confirm.kind === "release" ? "Yes, release payment" : confirm.kind === "cancel" ? "Yes, cancel task" : "Yes, resolve dispute"}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
