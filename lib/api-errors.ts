import { NextResponse } from "next/server";

/**
 * Honest datastore-unavailable response.
 *
 * The configured Supabase/Postgres project can be paused, deleted, or
 * unreachable (observed live: pooler "tenant/user ... not found" and
 * PostgREST "fetch failed"). That is an upstream/configuration outage,
 * not an empty marketplace and not a generic 500. Return 503 with a
 * stable code, log the real cause server-side only, and never leak
 * connection details (hosts, tenant refs, credentials) to clients.
 */
export function datastoreUnavailable(resource: string, cause: unknown) {
  console.error(`[agentvault] ${resource} datastore unavailable:`, cause);
  return NextResponse.json(
    {
      error: `${resource} unavailable: the configured database could not be reached. This is not an empty result.`,
      code: "DATASTORE_UNAVAILABLE",
    },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}
