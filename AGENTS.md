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
- The app says Finder, Scorer and Tailor. The database and n8n still say `scout`, `sentinel` and `support`, and the old status names (`target_spotted`, `locked_in`, `match_played`...) stay in the database because n8n uses them. `src/utils/jobs.ts` turns them into plain words.
- Old XP, armor and badge columns stay in `player_progress`, but the app no longer shows or changes them.
- Any job from Himalayas or Jobicy must show a visible "via ..." link to that site, and **Open post** must use the `job_url` they gave.

Scores of 70 or more are shown in green.

## Not in this repo / not in v1
n8n workflows, AI prompts, the master resume and auto-sending applications.

## Application page (v2)
- **Make my application** adds a `make_pack` request. n8n saves the result in `application_packs`, and the app only shows it. The user always submits it himself.
- The resume must fit one page. `src/utils/resume.ts` measures the real page, and Save as PDF stays off when it doesn't fit.
- No `flex` or `position` in the resume's CSS. Both can change the order in which a PDF reader or an applicant tracking system reads the text.
- The contact line lives in `resume_contact`. Never send it to n8n or an AI model.
- Never put a real resume, contact details or real applications in this repo.

## Public demo
`npm run build:demo` builds the same app with made-up jobs from `src/demo/`. It has no login and no database, and it must always say the data is made up. Never put real companies, real job posts or Vonmar's profile in it.
