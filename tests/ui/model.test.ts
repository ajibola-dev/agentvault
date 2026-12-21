import { describe, expect, it } from "vitest";
import {
  DEMO_AGENTS, fetchList, listState, taskTimeline,
  validateAgentName, validateTaskForm, type Task,
} from "@/app/components/model";

describe("discriminated load states", () => {
  it("distinguishes loading, error, empty and ready", () => {
    expect(listState(null, null).kind).toBe("loading");
    expect(listState(null, "boom").kind).toBe("error");
    expect(listState([], null).kind).toBe("empty");
    expect(listState([1], null).kind).toBe("ready");
    // An error must never collapse into empty, even with a list present.
    expect(listState([], "api down").kind).toBe("error");
  });

  it("treats HTTP errors and error payloads as errors, not empty lists", async () => {
    const errFetcher = (async () => ({ ok: false, status: 500, json: async () => ({ error: "db down" }) })) as unknown as typeof fetch;
    expect(await fetchList("/x", "agents", errFetcher)).toEqual({ items: null, error: "db down" });
    const okFetcher = (async () => ({ ok: true, status: 200, json: async () => ({ agents: [] }) })) as unknown as typeof fetch;
    expect(await fetchList("/x", "agents", okFetcher)).toEqual({ items: [], error: null });
    const throwFetcher = (async () => { throw new Error("offline"); }) as unknown as typeof fetch;
    expect((await fetchList("/x", "agents", throwFetcher)).error).toBe("offline");
  });
});

describe("demo agents are never real", () => {
  it("every demo agent is flagged and has no real-looking address", () => {
    expect(DEMO_AGENTS.length).toBeGreaterThan(0);
    for (const a of DEMO_AGENTS) {
      expect(a.demo).toBe(true);
      expect(a.owner).not.toMatch(/^0x[0-9a-fA-F]{40}$/);
      expect(a.name).toContain("(demo)");
    }
  });
});

describe("form validation", () => {
  it("validates agent names", () => {
    expect(validateAgentName("")).toBeTruthy();
    expect(validateAgentName("x")).toBeTruthy();
    expect(validateAgentName("Audit Sentinel")).toBeNull();
    expect(validateAgentName("a".repeat(49))).toBeTruthy();
  });
  it("validates task forms", () => {
    expect(Object.keys(validateTaskForm({ title: "", description: "", reward: "" })).sort())
      .toEqual(["description", "reward", "title"]);
    expect(validateTaskForm({ title: "Audit contract", description: "Full reentrancy review please", reward: "5" }))
      .toEqual({});
    expect(validateTaskForm({ title: "Audit contract", description: "Full reentrancy review please", reward: "-1" }).reward)
      .toBeTruthy();
  });
});

describe("settlement timeline honesty", () => {
  const base: Task = { id: "1", title: "T", description: "D", reward: "5", status: "open", minRep: 50 };
  it("says escrow is not funded when no funding is recorded", () => {
    const steps = taskTimeline({ ...base, escrowFundingState: "not_configured" });
    expect(steps.some((s) => s.label.includes("not funded"))).toBe(true);
  });
  it("describes paid as submitted, not confirmed", () => {
    const steps = taskTimeline({ ...base, status: "paid", escrowFundingState: "submitted" });
    const paid = steps[steps.length - 1];
    expect(paid.state).toBe("done");
    expect(paid.detail).toContain("submitted");
    expect(paid.detail).toContain("not confirmed");
  });
  it("marks disputed tasks as paused", () => {
    const steps = taskTimeline({ ...base, status: "disputed" });
    expect(steps[steps.length - 1].label).toBe("Disputed");
  });
});
