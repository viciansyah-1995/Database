# Keuangan bersama

The Keuangan tab joins Playlist, Chat, Contact and Pengaturan in the existing navigation. Each two-person direct room can create one plan per calendar month (IDR). A duplicate creation opens the existing plan. Both participants can add, edit and remove any income/expense item, including items originally added by the other participant. Item titles, categories, optional notes and creator/last-editor identity are shown.

The summary shows all planned income, all expense allocations (including savings allocations), and their difference. Overspending becomes “Kurang anggaran”; it is not hidden by a zero floor. Amounts are positive whole rupiah, accepting plain digits or Indonesian thousands separators. Individual items are limited to Rp999.999.999.999. PostgreSQL sums the full plan and returns totals as decimal strings; the client uses BigInt for exact balance/formatting. Paginating the 50-item list never changes totals. The snapshot reads the plan, totals and page in one SQL statement.

Details refresh every 15 seconds while the document is visible, on returning to the tab and on reconnect. There is also a manual refresh. Draft forms remain intact during refresh. Editing and deleting require the original revision, preventing a stale client from overwriting a peer's newer change. “Muat versi terbaru” explicitly reloads an edit before it can be resubmitted. New-item retries reuse a UUID so a committed request with a lost response does not create a second copy. Database defaults/column grants protect creator identity, room/plan ownership, revision and audit fields.

UI uses the existing font and theme tokens and the Unslop direction credited in UI-REFINEMENT.md. It includes loading/empty/error states, refresh/retry, expense categories, clear shortage labels, a focused modal editor, keyboard dismissal/focus restoration and an explicit deletion confirmation. Five navigation labels fit 320px. No stock financial advice or example financial rows are inserted into the shipped app.

## Release

Apply `supabase/migrations/20261213000000_monthly_finances.sql` before deploying the application. This adds monthly_budgets, budget_entries, their RLS policies and monthly_budget_snapshot. There are no changes to existing chat/playlist tables or rows. The migration and this branch have not been applied to production. Do not run the SQL tests against production: they create disposable schemas, roles and sample records.

## Verification

- `node tests/finances.mjs`: exact rupiah parsing/arithmetic including values beyond Number precision; zero/negative/decimal/bounds/month/category validation; scoped snapshot and paging; optimistic update/delete filters; retry of an already-committed item.
- `tests/monthly-finances.sql` on disposable PostgreSQL 17: both participants' CRUD, creator/room/revision protection, outsider and anonymous isolation, rejection of single-person rooms and duplicate months, category validation, revision conflicts, audit identity, empty totals, 50+7 pagination with unchanged totals, and exact totals across 10,000 large entries.
- Existing chat-navigation, media-categories, message-links, playlist-links and places-route Node tests passed. Production Next.js build passed (network access was needed for the existing Google-hosted Poppins font).
- Browser → actual FinanceService → isolated local test adapter → PostgreSQL/RLS → UI. Browser authentication and room data were explicitly synthetic; the finance schema, SQL snapshot, service and components were real. Two separate tabs represented the two authenticated PostgreSQL roles. Verified shared creation and duplicate-month reopening, add/edit, automatic totals, rejected stale edits and explicit conflict reload, shortage state, invalid nominal, outsider empty list, Escape/focus return and data persistence after reload.
- Connection interruption: shutting down the disposable PostgreSQL server produced error feedback while retaining clearly labeled last-loaded data; automatic refresh restored the summary after restart. Browser error logs were empty in the final working state.
- Responsive widths actually measured at 1440, 768, 390 and 320 CSS px: no page overflow and all five nav labels fit. Editor checked at 320px. Paper and Arang themes visually checked; sampled text contrast ratios were 5.62–13.27:1. This is not a complete accessibility audit.
- Local example: income Rp5.000.000, expenses Rp2.000.000 plus savings Rp750.000 → Rp2.250.000 remaining. The screenshot is explicitly labeled local demo data.

Real Supabase Auth/PostgREST, production accounts, physical iOS/PWA and browser-confirmed deletion were not exercised. The deletion SQL/RLS path and confirmation/cancel UI were tested separately. No production deployment is included.
