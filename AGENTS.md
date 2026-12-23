# Rankup — rules for the coding agent

Rankup is Vonmar's job-hunt pipeline shown as a small pixel-art office. This repo is the **web app only**. The AI agents (Scout, Sentinel, etc.) run in n8n on Vonmar's laptop and are built by Vonmar himself — never create, edit or generate n8n workflows here.

## Stack
- React + Vite + TypeScript, deployed on Vercel.
- Supabase for database, login (Supabase Auth) and Row Level Security.
- The app never calls n8n directly. Buttons write request rows to Supabase (e.g. "scout now", "lock in job 42"); n8n polls Supabase every 2 minutes. Nothing on the laptop is exposed to the internet.
- Prefer few dependencies. Ask before adding any new package.

## How to work with Vonmar
- He directs and reviews. Before a big change, write a short plan (what files, why) and wait for his OK.
- Explain changes in plain words, short. Flag and explain any technical term the first time you use it.
- Small steps: one feature at a time, each ending in something he can click and check.
- Build order: a clickable HUD mockup with fake data first → Vonmar approves → then the real app wired to Supabase.
- Commit after each working step with a clear message. Never force-push. Never rewrite git history.

## Secrets and safety
- Never put keys, passwords or tokens in code, commits or chat. Use `.env.local` (git-ignored) and read with `import.meta.env`. Keep a `.env.example` with empty values.
- Only the Supabase **anon/publishable** key may be used in the browser. Never use the service role key in frontend code.
- Every table has Row Level Security on, with policies so only Vonmar's account can read or write his data.
- Don't run destructive commands (deleting folders, dropping tables, resetting the database) without asking first.

## Visual style (strict, changed Dec 22, 2026)
- One flat pixel-art office drawn in SVG (`src/components/OfficeScene.tsx`): teal wall, wood floor, cream panels with a wooden sign, blue main buttons. `Pixelify Sans` for signs, labels and buttons; `Nunito Sans` for reading text.
- Keep it uncluttered. Every place label is one word: Jobs, Inbox, Week, History, Finder, Scorer. Never show empty or locked rooms.
- A new helper gets a desk only when it really works.
- No emojis, neon, glass effects or gradients. No assets, names or characters from any real game.

## UI wording
- Plain everyday English. **No game terms:** no XP, ranks, levels, armor, badges, squad, match or round.
- The app says Finder and Scorer. The database and n8n still say `scout` and `sentinel`, and the old status names (`target_spotted`, `locked_in`, `match_played`...) stay in the database because n8n uses them. `src/utils/jobs.ts` turns them into plain words.
- Old XP, armor and badge columns stay in `player_progress`, but the app no longer shows or changes them.
- Rule: describe Folded Studio as a shop Vonmar runs. Never use "own", "co-owner", "founder" or similar words about Folded Studio or Night Shift Life in any app text or generated content.
- Any job from Himalayas or Jobicy must show a visible "via ..." link to that site, and **Open post** must use the `job_url` they gave.

Scores of 70 or more are shown in green.

## Not in this repo / not in v1
n8n workflows, AI prompts, auto-sending applications, CV tailoring.

## Public demo
`npm run build:demo` builds the same app with made-up jobs from `src/demo/`. It has no login and no database, and it must always say the data is made up. Never put real companies, real job posts or Vonmar's profile in it.

> The dated notes below are history. Where they describe the old campus design or game wording, the sections above win.

## Current status (Dec 3, 2026)

### Database (managed by Vonmar in Supabase; agent is read-only, never write/run migrations or SQL)
- `public.targets` also has `job_description` (text), `posted_at` (timestamptz), `dedupe_key` (text: `lower(trim(company)) + '|' + lower(trim(role))`), and `sentinel_detail` (jsonb, nullable), with unique index `targets_user_dedupe` on `(user_id, dedupe_key)`.
- `targets.match_rating` is nullable with no default (`null` = Unscored).
- Season 0 imported and verified: 28 targets, 370 XP, 5 armor shards.
- Sentinel (n8n) writes `match_rating` (0-100), one-line plain-text `sentinel_summary`, and `sentinel_detail` jsonb: `{ version: 1, band: "Low"|"Good"|"Strong"|"Top Match", summary: string, reasons: string[], gaps: string[], hidden_instructions: string[], red_flags: string[], parts: { skills|seniority|schedule|pay|track: { score: 0-10, quote: string } }, model: string, scored_at: ISO string }` (arrays are always arrays, never null).

### Built & working
- Web app: Approve, Skip, and Clear Hold update `public.targets` directly; only `scout_now` and `score_target` use `agent_requests`. `Find Jobs` shows `"Scout is searching..."` while `pending`/`processing`.
- Inbox only surfaces follow-ups due (14-30 days silent, `pings_sent = 0`); 30d+ silent jobs stay in Finished as `"No reply (closed)"`.
- Local n8n (on Vonmar's laptop): Workflow 1 "Request Poller" is live (2-min poll, `FOR UPDATE SKIP LOCKED`, 15-min stuck-processing auto-fail). Workflows 2 "Scout" (Himalayas API smoke test, then Gmail alerts, Jobicy, small PH-friendly watchlist) and 3 "Sentinel" (Gemini scoring + `match_log` rows) are in progress on n8n.

### Next round (wait for real Scout data before starting)
- Job card: render `job_description` safely as plain text (stripped in Scout, also never render raw HTML), show `posted_at` as `"Posted X days ago"`, and add `"Open job"` using `job_url`.
- **Himalayas credit rule (required):** any job with `source = 'Himalayas'` must display a visible `"via Himalayas"` link to `https://himalayas.app`, and its Open/Apply button must use `job_url` (their `applicationLink`).
- Sentinel display: if `sentinel_detail` is present, render band, summary, reasons, gaps, highlighted `hidden_instructions` (must follow when applying), warning-styled `red_flags`, and the 5 `parts` scores with quotes. If `sentinel_detail` is null, show `sentinel_summary` as plain text (Season 0 and manual jobs). Never parse `sentinel_summary` as JSON.
- Deploy to Vercel once verified.

## Dec 4 status
- 18 rows in `public.targets` now have real `job_description`, `match_rating`, `sentinel_summary`, and `sentinel_detail` (jsonb) data.
- Himalayas rows (`source = 'Himalayas'`) have `posted_at`; Season 0 rows have `job_description` with no `posted_at` and some have no `job_url` — UI hides missing fields cleanly.
- Sentinel scoring rules (schedule, seniority, SMM track) will evolve; UI treats `match_rating` and `sentinel_detail.band` as data without hardcoding thresholds on top of `sentinel_detail`.
- Sentinel UI panel built: score + band badge + summary, 5 part bars (`skills`, `seniority`, `track`, `pay`, `schedule`) with hover/tap quotes, color-coded Reasons (green) / Gaps (amber) / Red flags (red), impossible-to-miss `"Before you apply, do this"` checklist for `hidden_instructions`, and `"Scored by <model> · <scored_at relative>"` footer.

## Dec 5–6 status (Sentinel updates, live in n8n)
- **Schedule scored in code (not by Gemini):** Gemini extracts the raw shift; n8n code converts to Manila time (fully inside 9 PM–7 AM Manila = 10, partly = 6, fully daytime = 0, async/flexible = 10, unclear/not stated = 5). Daytime or partly daytime shifts prepend a gap like `"Shift is 12:00 PM–8:00 PM Manila (daytime)"` to `sentinel_detail.gaps`.
- **New optional fields on `sentinel_detail.parts.schedule`:** `kind` (`"fixed" | "async" | "unclear"`) and `manila` (e.g. `"11:00 PM–3:00 AM Manila"`, empty string unless `kind === "fixed"`). Older rows may lack these fields; UI must handle both. Rest of `sentinel_detail` (version 1) is unchanged.
- **Updated scoring rules:** Seniority (entry/intern/0–1 yr = 10; 1–2 yrs or unquantified "experience required" = 6; 2–4 yrs/mid = 4; 5+/senior = 0; not stated = 7); Track (automation/dev OR social media/content = 10; else 0); Skills (similar tool counts half; industry experience goes in `gaps` without lowering skills score).
- **Model testing:** Switched from `gemini-3.5-flash-lite` to `gemini-3.8-flash` (free tier: ~13–20 calls/day, 30s–3m each). The `"Scored by <model>"` footer reflects this automatically.
- **Strict testing & safety rules:** Never click `Find Jobs` or Re-score, never insert into `agent_requests`, and never trigger n8n while building/testing — use existing `targets` rows only. Keep standing rules: no migrations, no write SQL on Supabase (read-only OK), no n8n changes.
- **Pending:** Vercel deploy remains on hold until public sign-ups are verified off in Supabase Auth. Coming in a separate UI task (do not build yet): display the Manila shift hours under the Schedule bar in the Sentinel panel.
