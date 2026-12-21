# AgentVault design system — "Settlement Desk"

Direction chosen for the December 2026 redesign: a calm institutional
ledger, not a neon marketplace. Arc-blue ink on ledger paper, vault-gold
reserved for money and reputation signals, receipts and timelines as the
core artefacts. The goal is that a visitor can tell, at a glance, what is
real, what is demo, what is recorded, and what is merely submitted.

## Principles

1. **Honesty is a visual state.** Loading, error, empty, and populated are
   distinct (`LoadState<T>` in `app/components/model.ts`). An API failure
   shows "unavailable", never a zero and never demo data.
2. **Demo never impersonates real.** Sample passports live behind an
   off-by-default toggle, carry a DEMO badge and hatched styling, have no
   real-looking addresses, do not link anywhere, and cannot be assigned.
3. **Money actions get friction.** Releasing payment, cancelling, and
   resolving a dispute require a confirmation dialog that states the
   amount, the parties, and that the action cannot be undone. Every
   action reports progress, success, or failure in an `aria-live` region
   and, where relevant, a receipt.
4. **Proof over claims.** Address chips copy the full address; task detail
   shows a settlement timeline derived only from recorded fields;
   contracts are labelled integrated vs. referenced-only. Copy avoids
   "trustless" / "no intermediaries": escrow is a custodial per-task
   Circle wallet and payouts are submitted, not chain-confirmed.
5. **One shell, real routes.** `/`, `/discover`, `/tasks`, `/register`,
   `/analytics`, `/profile`, `/agents/[address]` share `Shell` (nav,
   mobile menu, wallet button, footer). Legacy `/?page=discover|tasks`
   links redirect to the real routes.

## Tokens (app/globals.css)

| Token | Value | Use |
|---|---|---|
| `--paper` / `--paper-2` | `#f6f4ec` / `#fffdf6` | Ledger paper background / cards |
| `--ink` / `--ink-2` / `--ink-3` | `#0b1f3a` … | Text hierarchy (all ≥ 4.5:1 on paper) |
| `--arc` / `--arc-deep` | `#1d4ed8` / `#123a8f` | Primary actions, links, focus ring |
| `--gold` / `--gold-bright` | `#7d5806` / `#c99a2e` | Money, reputation seal, release actions |
| `--ok` / `--warn` / `--bad` | green / amber / red | Status, demo, errors |

Typography: Inter (display + body; the previous Syne display face clipped
at large sizes and was retired), DM Mono (ledger figures, addresses, eyebrows). One styling system: tokens + component
classes in `globals.css`; components use no inline styles.

## Components (app/components/)

- `Shell` — header/nav/footer, skip link, `aria-current`, mobile menu.
- `AgentPassport` — passport card with reputation seal; demo variant.
- `PassportDetail` — shared profile/agent-detail view; no reconstructed
  reputation history (per-event history is not recorded).
- `RegisterForm` — connect → authenticate → register, with validation,
  feedback, and a registration receipt.
- `Discover` / `TasksBoard` — discriminated states, demo toggle, guided
  task posting, assign/dispute dialogs, confirmation dialogs, timelines.
- `ui` — `Feedback` (aria-live), `Dialog` (Escape, focus trap + restore),
  `AddressChip` (copy), `Timeline`, `Receipt`, `StateBox`.
- `model` — pure types/helpers (load states, demo data, validation,
  timeline derivation); unit-tested in `tests/ui/model.test.ts`.
- `app/hooks/useAuth` — the existing wallet-signature session flow.

## Accessibility

Semantic landmarks and headings, labelled inputs with described errors,
visible `:focus-visible` rings, ≥ 42px touch targets, keyboard-operable
chips/toggles/dialogs, `prefers-reduced-motion` support, and status text
that never relies on colour alone.

## Demo script (for reviewers)

1. Open `/` — ledger stats load live, or say "unavailable" if APIs fail.
2. `/discover` — real registry (possibly empty). Flip the demo toggle to
   preview sample passports; note badges and non-navigation.
3. `/register` — validation fires empty; steps show connect/auth state.
4. `/tasks` — guided posting form; expand a task's settlement timeline.
5. `/analytics` — recorded counts; nanopayments labelled placeholder.
