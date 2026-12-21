import { NextResponse } from "next/server";
import { datastoreUnavailable } from "@/lib/api-errors";
import { listTasks } from "@/lib/task-repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ tasks: await listTasks() });
  } catch (err: unknown) {
    return datastoreUnavailable("Task list", err);
  }
}
