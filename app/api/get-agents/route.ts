import { NextResponse } from "next/server";
import { datastoreUnavailable } from "@/lib/api-errors";
import { getSupabaseServerClient } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = getSupabaseServerClient();
    const { data: agents, error } = await supabase
      .from("agents")
      .select("id, wallet_address, name, tags, emoji, reputation, created_at, operator_address")
      .order("reputation", { ascending: false });
    if (error) return datastoreUnavailable("Agent registry", error);

    const { data: taskCounts, error: taskError } = await supabase
      .from("tasks")
      .select("agent_address")
      .eq("status", "paid");
    // Do not silently report zero completed tasks when the count query fails.
    if (taskError) return datastoreUnavailable("Agent registry", taskError);

    const countMap: Record<string, number> = {};
    (taskCounts ?? []).forEach((t) => {
      if (t.agent_address) countMap[t.agent_address] = (countMap[t.agent_address] ?? 0) + 1;
    });
    const enriched = (agents ?? []).map((agent) => ({
      ...agent,
      reputation: agent.reputation ?? 1,
      owner: agent.wallet_address,
      tasks: countMap[agent.wallet_address] ?? 0,
    }));
    return NextResponse.json({ agents: enriched });
  } catch (err: unknown) {
    return datastoreUnavailable("Agent registry", err);
  }
}
