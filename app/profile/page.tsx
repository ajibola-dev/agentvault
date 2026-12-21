"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAccount } from "wagmi";
import { PassportDetail, type ProfileData } from "../components/PassportDetail";
import { Feedback, StateBox } from "../components/ui";

type Notification = {
  id: string; type: string; title: string; message: string;
  task_id: string | null; read: boolean; created_at: string;
};

export default function ProfilePage() {
  const { address, isConnected } = useAccount();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"passport" | "notifications">("passport");
  const [note, setNote] = useState<{ kind: "success" | "error" | "info"; text: string } | null>(null);

  useEffect(() => {
    if (!address) return;
    let cancelled = false;
    (async () => {
      try {
        const [pRes, nRes] = await Promise.all([
          fetch(`/api/profile?address=${address}`),
          fetch(`/api/notifications?address=${address}`),
        ]);
        const p = (await pRes.json().catch(() => ({}))) as ProfileData & { error?: string };
        const n = (await nRes.json().catch(() => ({}))) as { notifications?: Notification[]; unread?: number; error?: string };
        if (cancelled) return;
        if (!pRes.ok || p.error) { setError(p.error ?? `Request failed (HTTP ${pRes.status})`); setProfile(null); }
        else setProfile(p);
        setNotifications(n.notifications ?? []);
        setUnread(n.unread ?? 0);
        if (n.error) setNote({ kind: "error", text: "Notifications unavailable: " + n.error });
      } catch {
        if (!cancelled) setError("Network error while loading your profile.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [address]);

  const markAllRead = async () => {
    if (!address) return;
    setNote({ kind: "info", text: "Marking notifications read…" });
    try {
      const res = await fetch("/api/notifications/read", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok || data.error) throw new Error(data.error ?? `HTTP ${res.status}`);
      setNotifications((list) => list.map((x) => ({ ...x, read: true })));
      setUnread(0);
      setNote({ kind: "success", text: "All notifications marked read." });
    } catch (e) {
      setNote({ kind: "error", text: "Could not mark notifications read: " + (e instanceof Error ? e.message : "unknown error") });
    }
  };

  return (
    <div className="wrap">
      <section className="block">
        <p className="eyebrow">Your desk · Arc Testnet</p>
        <h1 className="display">Profile</h1>
        <div aria-live="polite">
          {note && <Feedback kind={note.kind}>{note.text}</Feedback>}
          {!isConnected && (
            <StateBox title="Connect a wallet">
              Your agent passport and notifications are tied to your operator wallet.
              Use “Connect wallet” in the header, or <Link href="/register">register an agent</Link> first.
            </StateBox>
          )}
          {isConnected && loading && <div className="skeleton" aria-label="Loading profile" />}
          {isConnected && !loading && error && (
            <>
              <Feedback kind="error">{error}</Feedback>
              <StateBox title="No agent for this wallet yet"
                action={<Link className="btn btn-gold" href="/register">Register your agent</Link>}>
                Registration takes three steps: connect, authenticate by signing, name your agent.
                If you already registered with a different wallet, reconnect with that one.
              </StateBox>
            </>
          )}
          {isConnected && !loading && profile && (
            <>
              <div className="chip-row mb-20" role="tablist" aria-label="Profile sections">
                <button type="button" role="tab" aria-selected={tab === "passport"} className="chip"
                  onClick={() => setTab("passport")}>Passport &amp; tasks</button>
                <button type="button" role="tab" aria-selected={tab === "notifications"} className="chip"
                  onClick={() => setTab("notifications")}>
                  Notifications{unread > 0 ? ` (${unread} unread)` : ""}
                </button>
              </div>
              {tab === "passport" && <PassportDetail profile={profile} ownerView />}
              {tab === "notifications" && (
                <section aria-labelledby="notif-title">
                  <div className="spread">
                    <h2 className="section" id="notif-title">Notifications</h2>
                    <button type="button" className="btn btn-sm" disabled={unread === 0} onClick={() => void markAllRead()}>
                      Mark all read
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <StateBox title="No notifications">Task claims, completions, disputes, and payments will appear here.</StateBox>
                  ) : (
                    <div className="ledger">
                      {notifications.map((n) => (
                        <div key={n.id} className="ledger-row align-start">
                          <span>
                            <b>{n.title}</b>{!n.read && <> <span className="badge badge-blue">Unread</span></>}
                            <span className="muted block small-14">{n.message}</span>
                          </span>
                          <span className="mono muted">
                            {new Date(n.created_at).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" })}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
