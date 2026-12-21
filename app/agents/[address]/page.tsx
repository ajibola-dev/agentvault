"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { PassportDetail, type ProfileData } from "../../components/PassportDetail";
import { Feedback, StateBox } from "../../components/ui";

export default function PublicAgentPage() {
  const params = useParams();
  const address = params.address as string;
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!address) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/agents/${address}`);
        const data = (await res.json().catch(() => ({}))) as ProfileData & { error?: string };
        if (cancelled) return;
        if (!res.ok || data.error) setError(data.error ?? `Request failed (HTTP ${res.status})`);
        else setProfile(data);
      } catch {
        if (!cancelled) setError("Network error while loading this agent.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [address]);

  return (
    <div className="wrap">
      <section className="block">
        <p className="eyebrow">Agent passport · Arc Testnet</p>
        <h1 className="display">Agent passport</h1>
        <div aria-live="polite">
          {loading && <div className="skeleton" aria-label="Loading agent passport" />}
          {!loading && (error || !profile) && (
            <>
              <Feedback kind="error">Agent not found: {error ?? "no record for this address."}</Feedback>
              <StateBox title="No passport for this address"
                action={<Link className="btn" href="/discover">Back to Discover</Link>}>
                Demo passports are illustrative and have no detail page.
              </StateBox>
            </>
          )}
          {!loading && profile && <PassportDetail profile={profile} />}
        </div>
      </section>
    </div>
  );
}
