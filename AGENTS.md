# Rankup — rules for the coding agent

Rankup is Vonmar's job-hunt pipeline shown as a gamified web app. This repo is the **web app only**. The AI agents (Scout, Sentinel, etc.) run in n8n on Vonmar's laptop and are built by Vonmar himself — never create, edit or generate n8n workflows here.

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

## Visual style (strict)
- Warm tactile miniature 3D diorama campus: warm parchment base (`#FBF8F1`), sand secondary surfaces (`#F3EEE2`), elevated cards (`#FFFDF8`), deep espresso ink (`#2B2118`), moss/olive accent (`#4F6B2E`), rounded pills and floating detail drawer, `Fraunces` display serif + `Inter` UI sans, Day/Night toggle.
- Full-viewport interactive low-poly 3D campus where each pavilion/station represents a Squad role or Rankup function, and low-poly figures (Vonmar, Scout, Sentinel) walk along paths between stations with short 1-line callouts on user actions.
- **No emojis anywhere** — not in UI text, labels, buttons, placeholders, commit messages or code comments shown to users.
- All icons are custom, clean line-art SVGs made for this app. No icon packs with emoji-style or cartoon icons.
- No neon, glassmorphism, heavy gradients, or generic "AI-looking" effects.
- No assets, names, logos, fonts, sounds or characters from any real game. Everything is original.

## UI wording (plain, non-technical, non-gaming labels)
- Use plain everyday English on buttons, tabs, and statuses so every action is obvious at a glance:
  - `Find Jobs` (request Scout run), `Approve` / `Skip`, `Clear Hold` (final check hold), `Mark Applied` (+10 XP), `Sent Follow-Up` (+5 XP), `No Reply (14d)`, `Got Interview` (+50 XP), `Rejected` (+5 XP, +1 armor shard), `Got Offer`.
  - Top sections: `Jobs` (`New Jobs`, `In Progress`, `Finished`), `Team`, `Progress`, `Inbox`, `Activity`.
- Show a 1-word function in parentheses beside every Squad role:
  - `Scout (Finder)`, `Sentinel (Scorer)`, `Support (Tailor)`, `Checker (Reviewer)`, `Anchor (Approver)`, `Entry (Applier)`, `Intel (Tracker)`, `Squad leader (Manager)`.
- Rule: describe Folded Studio as a shop Vonmar runs. Never use "own", "co-owner", "founder" or similar words about Folded Studio or Night Shift Life in any app text or generated content.

Fit score bands: Low under 70 · Good 70–79 · Strong 80–89 · Top Match 90+.

## Squad (agents shown in the app)
Scout (Finder), Sentinel (Scorer), Support (Tailor), Checker (Reviewer), Anchor (Approver), Entry (Applier), Intel (Tracker), Squad leader (Manager). In v1 only Scout and Sentinel are live; show the others as locked or "coming in v2".

## Game mechanics
XP: applying +10, follow-up +5, interview +50, rejection +5. Levels, original rank ladder, weekly quest (5–10 applications), streak (weeks the quest is hit), badges, rejection armor (10 shards = badge), squad stats per agent from the Match log. XP rewards quality, not mass applying. No leaderboard.

## v1 screens
Squad screen, target board, Lock in / Dodge, manual match results, XP and rank, Comms, Match log (every agent action: time, agent, model, cost, result, reason). Season 0 = imported old job tracker, counted for XP once.

## Not in this repo / not in v1
n8n workflows, AI prompts, auto-sending applications, CV tailoring, public demo mode.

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
