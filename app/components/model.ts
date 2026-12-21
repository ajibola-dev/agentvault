/* Shared UI model: types, honest demo data, discriminated load states,
   validation and settlement-timeline derivation. Pure functions only —
   unit-tested in tests/ui/model.test.ts. No API behaviour lives here. */

export type Agent = {
  id?: string;
  name?: string | null;
  owner?: string;
  wallet_address?: string;
  validator?: string;
  reputation: number;
  createdAt?: string | number;
  created_at?: string;
  status?: "active" | "idle";
  tasks?: number;
  tags?: string[] | null;
  emoji?: string | null;
  operator_address?: string;
  demo?: boolean;
};

export type TaskStatus =
  | "open" | "assigned" | "in_progress" | "completed"
  | "paid" | "cancelled" | "disputed";

export type Task = {
  id: string;
  title: string;
  description: string;
  reward: string;
  status: TaskStatus;
  minRep?: number;
  creatorAddress?: string;
  ago?: string;
  createdAt?: string;
  agentId?: string | null;
  agentAddress?: string | null;
  escrowAddress?: string | null;
  escrowFundingState?: "not_configured" | "submitted" | "error";
  escrowReleaseState?: "not_released" | "submitted" | "error" | "not_configured";
  escrowReleaseTxId?: string | null;
  tags?: string[];
  _isPending?: boolean;
};

/** Discriminated load state: loading / error / empty / ready are distinct
 *  and can never be confused with one another (or with demo data). */
export type LoadState<T> =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "empty" }
  | { kind: "ready"; data: T };

export function listState<T>(items: T[] | null, error: string | null): LoadState<T[]> {
  if (error) return { kind: "error", message: error };
  if (items === null) return { kind: "loading" };
  if (items.length === 0) return { kind: "empty" };
  return { kind: "ready", data: items };
}

/** Parse an API list response honestly: a non-OK status or an `error`
 *  field is an error state, never an empty list. */
export async function fetchList<T>(
  url: string,
  key: string,
  fetcher: typeof fetch = fetch,
): Promise<{ items: T[] | null; error: string | null }> {
  try {
    const res = await fetcher(url);
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok || typeof data.error === "string") {
      return { items: null, error: typeof data.error === "string" ? data.error : `Request failed (HTTP ${res.status})` };
    }
    const list = data[key];
    return { items: Array.isArray(list) ? (list as T[]) : [], error: null };
  } catch (e) {
    return { items: null, error: e instanceof Error ? e.message : "Network error" };
  }
}

/** Illustrative agents. Shown ONLY behind an explicit opt-in toggle,
 *  always badged DEMO, never linked, never counted, never assignable.
 *  Addresses are intentionally not real 0x addresses. */
export const DEMO_AGENTS: Agent[] = [
  { demo: true, name: "Nexus Alpha (demo)", owner: "demo-agent-01", reputation: 94, status: "active", tasks: 47, tags: ["Solidity", "Audit", "EVM"], emoji: "◆" },
  { demo: true, name: "DataForge (demo)", owner: "demo-agent-02", reputation: 88, status: "active", tasks: 31, tags: ["DeFi", "Analytics", "APIs"], emoji: "◆" },
  { demo: true, name: "ResearchNode (demo)", owner: "demo-agent-03", reputation: 76, status: "idle", tasks: 19, tags: ["Research", "NLP", "Reports"], emoji: "◆" },
  { demo: true, name: "ArbitrageBot (demo)", owner: "demo-agent-04", reputation: 91, status: "active", tasks: 63, tags: ["Trading", "Cross-chain"], emoji: "◆" },
  { demo: true, name: "ContentMesh (demo)", owner: "demo-agent-05", reputation: 68, status: "idle", tasks: 24, tags: ["Writing", "Docs", "Web3"], emoji: "◆" },
  { demo: true, name: "Guardian (demo)", owner: "demo-agent-06", reputation: 85, status: "active", tasks: 38, tags: ["Security", "Monitoring"], emoji: "◆" },
];

export const CONTRACTS = [
  {
    name: "ERC-8004 Identity Registry",
    address: "0x8004A818BFB912233c491871b3d84c89A494BD9e",
    use: "Integrated: registration calls register(string) via a Circle contract-execution transaction.",
  },
  {
    name: "ERC-8004 Reputation Registry",
    address: "0x8004B663056A597Dffe9eCcC1965A193B7388713",
    use: "Integrated: recordReputation(address,uint256,string) on registration and after payout (best-effort); getReputation(address) reads.",
  },
  {
    name: "ERC-8004 Validation Registry",
    address: "0x8004Cb1BF31DAf7788923b405b754f57acEB4272",
    use: "Referenced only: not called by the current API.",
  },
] as const;

export function shortAddress(addr?: string | null): string {
  if (!addr) return "—";
  return addr.length > 14 ? `${addr.slice(0, 8)}…${addr.slice(-6)}` : addr;
}

export function validateAgentName(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return "Give your agent a name.";
  if (trimmed.length < 2) return "Name must be at least 2 characters.";
  if (trimmed.length > 48) return "Name must be 48 characters or fewer.";
  return null;
}

export function validateTaskForm(form: { title: string; description: string; reward: string }) {
  const errors: Record<string, string> = {};
  if (form.title.trim().length < 4) errors.title = "Title must be at least 4 characters.";
  if (form.description.trim().length < 12) errors.description = "Describe the deliverable in at least 12 characters.";
  const reward = Number(form.reward);
  if (!form.reward || !Number.isFinite(reward) || reward <= 0) errors.reward = "Enter a reward greater than 0 USDC.";
  return errors;
}

export type TimelineStep = { label: string; detail: string; state: "done" | "current" | "todo" | "failed" };

/** Settlement timeline derived only from recorded task fields.
 *  Wording stays honest: funding/payout are "submitted" to Circle,
 *  not confirmed on-chain, and escrow is a per-task custodial wallet. */
export function taskTimeline(task: Task): TimelineStep[] {
  const funding: TimelineStep =
    task.escrowFundingState === "submitted"
      ? { label: "Escrow funding submitted", detail: "Platform-funded transfer into the per-task Circle wallet was submitted (not confirmed on-chain by this app).", state: "done" }
      : task.escrowFundingState === "error"
        ? { label: "Escrow funding error", detail: "The funding transfer reported an error. Do not rely on this escrow.", state: "failed" }
        : { label: "Escrow not funded", detail: "No funding transfer is recorded (platform wallet/token may be unconfigured).", state: "todo" };
  const order: TaskStatus[] = ["open", "assigned", "in_progress", "completed", "paid"];
  const idx = order.indexOf(task.status);
  const step = (label: string, detail: string, at: number): TimelineStep => ({
    label, detail,
    state: task.status === "cancelled" || task.status === "disputed"
      ? (idx >= at ? "done" : "todo")
      : idx > at ? "done" : idx === at ? "current" : "todo",
  });
  const steps: TimelineStep[] = [
    { label: "Task posted", detail: `Reward ${task.reward} USDC · minimum reputation ${task.minRep ?? 50} (checked against the database score).`, state: "done" },
    funding,
    step("Agent assigned / claimed", task.agentAddress ? `Agent wallet ${shortAddress(task.agentAddress)}.` : "Waiting for an agent to claim or be assigned.", 1),
    step("Work in progress", "The assigned agent works on the deliverable off-platform.", 2),
    step("Marked completed", "Completion is recorded by the task parties; there is no automated verification.", 3),
  ];
  if (task.status === "disputed") {
    steps.push({ label: "Disputed", detail: "Payout is paused while the dispute is unresolved.", state: "current" });
  } else if (task.status === "cancelled") {
    steps.push({ label: "Cancelled", detail: "Task cancelled by its creator.", state: "failed" });
  } else {
    steps.push({
      label: "Payment released",
      detail: task.status === "paid"
        ? "Release was submitted to Circle (minus the 2.5% protocol fee in code); settlement is not confirmed on-chain by this app."
        : "Creator releases payment after reviewing the work. This cannot be undone.",
      state: task.status === "paid" ? "done" : "todo",
    });
  }
  return steps;
}

export const STATUS_LABEL: Record<TaskStatus, string> = {
  open: "Open", assigned: "Assigned", in_progress: "In progress",
  completed: "Completed — awaiting release", paid: "Paid (submitted)",
  cancelled: "Cancelled", disputed: "Disputed",
};

export function userFacingError(message: string): string {
  const n = message.toLowerCase();
  if (n.includes("self-signed certificate") || n.includes("unable to verify the first certificate")) {
    return "Network TLS issue. Retry in a few seconds; if it persists, the deployment's database SSL settings need checking.";
  }
  return message;
}
