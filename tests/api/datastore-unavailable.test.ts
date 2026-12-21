import { describe, expect, it, vi, beforeEach } from "vitest";

const { mockListTasks, mockFrom } = vi.hoisted(() => ({
  mockListTasks: vi.fn(),
  mockFrom: vi.fn(),
}));

vi.mock("@/lib/task-repo", () => ({ listTasks: mockListTasks }));
vi.mock("@/lib/supabase", () => ({
  getSupabaseServerClient: () => ({ from: mockFrom }),
}));

import { GET as getTasks } from "@/app/api/get-tasks/route";
import { GET as getAgents } from "@/app/api/get-agents/route";
import { GET as nanoStats } from "@/app/api/nanopayments/stats/route";

function query(result: unknown) {
  const q: Record<string, unknown> = {};
  for (const m of ["select", "order", "eq", "limit"]) q[m] = () => q;
  q.then = (resolve: (v: unknown) => void) => resolve(result);
  return q;
}

describe("datastore outage honesty", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockListTasks.mockReset();
    mockFrom.mockReset();
  });

  it("get-tasks returns 503 DATASTORE_UNAVAILABLE, not 500/empty", async () => {
    mockListTasks.mockRejectedValue(new Error("tenant/user postgres.x not found"));
    const res = await getTasks();
    expect(res.status).toBe(503);
    const data = await res.json() as { error: string; code: string; tasks?: unknown };
    expect(data.code).toBe("DATASTORE_UNAVAILABLE");
    expect(data.tasks).toBeUndefined();
    expect(data.error).not.toContain("postgres.x");
  });

  it("get-agents returns 503 when Supabase query fails", async () => {
    mockFrom.mockReturnValue(query({ data: null, error: { message: "fetch failed" } }));
    const res = await getAgents();
    expect(res.status).toBe(503);
    const data = await res.json() as { code: string; agents?: unknown };
    expect(data.code).toBe("DATASTORE_UNAVAILABLE");
    expect(data.agents).toBeUndefined();
  });

  it("get-agents returns honest empty list when registry is empty", async () => {
    mockFrom
      .mockReturnValueOnce(query({ data: [], error: null }))
      .mockReturnValueOnce(query({ data: [], error: null }));
    const res = await getAgents();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ agents: [] });
  });

  it("nanopayment stats does not fake zeros on failure", async () => {
    mockFrom.mockReturnValue(query({ data: null, count: null, error: { message: "fetch failed" } }));
    const res = await nanoStats();
    expect(res.status).toBe(503);
    const data = await res.json() as { code: string; totalTransactions?: unknown };
    expect(data.code).toBe("DATASTORE_UNAVAILABLE");
    expect(data.totalTransactions).toBeUndefined();
  });
});
