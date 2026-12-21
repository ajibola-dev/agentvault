"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { shortAddress, type TimelineStep } from "./model";

export function Feedback({ kind, children }: { kind: "success" | "error" | "info"; children: ReactNode }) {
  if (!children) return null;
  return (
    <div className={`feedback feedback-${kind}`} role={kind === "error" ? "alert" : "status"} aria-live="polite">
      {children}
    </div>
  );
}

export function AddressChip({ address, label }: { address?: string | null; label?: string }) {
  const [copied, setCopied] = useState(false);
  if (!address) return <span className="addr-chip">—</span>;
  return (
    <button
      type="button" className="addr-chip" title={`Copy ${address}`}
      aria-label={`Copy ${label ?? "address"} ${address}`}
      onClick={async () => {
        try { await navigator.clipboard.writeText(address); setCopied(true); setTimeout(() => setCopied(false), 1600); }
        catch { setCopied(false); }
      }}
    >
      {label ? `${label} ` : ""}{shortAddress(address)} {copied ? "✓ copied" : "⧉"}
    </button>
  );
}

export function StateBox({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="state-box">
      <h3>{title}</h3>
      {children ? <p className="muted">{children}</p> : null}
      {action}
    </div>
  );
}

export function Timeline({ steps }: { steps: TimelineStep[] }) {
  return (
    <ol className="timeline">
      {steps.map((s) => (
        <li key={s.label} className={s.state === "todo" ? "" : s.state}>
          <span className="dot" aria-hidden="true">{s.state === "done" ? "✓" : s.state === "failed" ? "✕" : ""}</span>
          <b>{s.label}</b>
          <p>{s.detail}</p>
        </li>
      ))}
    </ol>
  );
}

export function Receipt({ rows }: { rows: [string, string][] }) {
  return (
    <div className="receipt" aria-label="Receipt">
      {rows.map(([k, v]) => (
        <div key={k}><span className="muted">{k}</span><span>{v}</span></div>
      ))}
    </div>
  );
}

/** Accessible modal dialog: labelled, Escape closes, focus moves in on
 *  open, is trapped while open, and returns to the opener on close. */
export function Dialog({
  title, onClose, children, labelledBy = "dialog-title",
}: { title: string; onClose: () => void; children: ReactNode; labelledBy?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const node = ref.current;
    const focusables = () =>
      node ? Array.from(node.querySelectorAll<HTMLElement>('button, [href], input, textarea, select, [tabindex]:not([tabindex="-1"])')).filter((el) => !el.hasAttribute("disabled")) : [];
    (focusables()[0] ?? node)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); onClose(); }
      if (e.key === "Tab") {
        const items = focusables();
        if (!items.length) return;
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); opener?.focus?.(); };
  }, [onClose]);
  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div ref={ref} className="dialog" role="dialog" aria-modal="true" aria-labelledby={labelledBy}
        tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <h2 id={labelledBy}>{title}</h2>
        {children}
      </div>
    </div>
  );
}
