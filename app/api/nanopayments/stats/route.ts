import { NextResponse } from "next/server";
import { datastoreUnavailable } from "@/lib/api-errors";
import { getSupabaseServerClient } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = getSupabaseServerClient();
    const { data, count, error } = await supabase
      .from("nanopayment_logs")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .limit(50);
    // Previously a failed query was reported as 0 transactions / 0 USDC.
    if (error) return datastoreUnavailable("Nanopayment stats", error);

    const totalUsdc = data?.reduce(
      (sum, row) => sum + parseFloat(row.amount_usdc ?? "0"),
      0
    ) ?? 0;
    return NextResponse.json({
      totalTransactions: count ?? 0,
      totalUsdcPaid: totalUsdc.toFixed(6),
      recentTransactions: data ?? [],
      pricePerQuery: "0.001",
      network: "Arc Testnet",
      settlement: "Circle Gateway Nanopayments (batched)",
    });
  } catch (err: unknown) {
    return datastoreUnavailable("Nanopayment stats", err);
  }
}
