# Rankup

A multi-agent job-search pipeline with a small pixel-art office as its web app.

AI agents built in **n8n** find job posts, score how well each one fits a candidate profile, prepare a one-page resume and message for the ones I approve, and save the results to **Supabase (PostgreSQL)**. The **React** web app shows the jobs, the scores and the reasons behind them in a small office: a job board, an inbox, a weekly whiteboard and a history cabinet.

This repo holds the **web app**. The agents run as n8n workflows and talk to the app only through the database.

## How it works

```
Web app (React)  --writes a request row-->  Supabase (PostgreSQL)
                                                   |
                         n8n Request Poller checks the queue every 2 minutes
                                                   |
                    +------------------------------+------------------------------+
                    |                                                             |
            Scout (Finder)                                              Sentinel (Scorer)
   reads job alert emails and job APIs, filters             Gemini reads the job post and the
   out stale, senior and scam-like posts,                   candidate profile and returns structured
   removes duplicates                                       JSON; code turns it into a 0-100 score
                    |                                                             |
                    +------------------------> saved to Supabase <---------------+
                                                   |
                         Web app shows the job, score, reasons, gaps and red flags
```

- **No direct calls between the app and n8n.** A button in the app (for example "Find jobs") writes a row to an `agent_requests` table. The n8n Poller claims pending rows with `FOR UPDATE SKIP LOCKED`, so two runs never take the same request, and marks each one done or failed. Requests that stay in processing too long (15 minutes for scoring, 45 for a search) are failed automatically.
- **A third agent, Support (Tailor), works the same way.** It runs only when I click "Make my application" on a job I approved.
- **Nothing on the n8n machine is exposed to the internet.** n8n only polls the database.
- **Job sites' rules are respected.** Nothing scrapes LinkedIn, JobStreet or OnlineJobs.ph. Scout reads the job alert emails those sites already send to my Gmail, plus two job APIs (Himalayas and Jobicy). Alert emails don't include the full post, so I paste it into the app before Sentinel scores it. For a job I find myself, **Add a job** takes the title, the post and where I found it, and Sentinel scores it the same way.
- **Every agent action is logged** in a `match_log` table: time, agent, model, cost, result and reason.

## The scoring agent (Sentinel)

Sentinel scores each job on five parts, each from 0 to 10, with a quote from the job post as evidence:

| Part | What it checks |
|---|---|
| Skills | Required tools and skills the candidate has, has something similar to, or is missing |
| Seniority | Entry level, 1-2 years, mid level or senior |
| Schedule | Whether the shift falls in the candidate's working hours (Manila time) |
| Pay | Whether the pay meets the candidate's floor |
| Track | Whether the main work is AI automation. If it isn't, the total score is capped at 45 |

If the main Gemini model fails or gives an incomplete answer, a second model scores the job. The app shows which model was used and why.

It also returns **reasons**, **gaps**, **red flags** and **hidden application instructions**, such as "start your message with..." lines that employers use to filter applicants. Office and hybrid jobs get a warning that quotes the post.

**What I learned while building it:**
- Letting the model do time-zone math was unreliable, so Gemini only extracts the raw shift and n8n code converts it to Manila time and scores it.
- I tested Sentinel against jobs I had labeled by hand. The first model matched my labels only 6 out of 13 times, mostly because its skills scores changed between runs on the same job. Switching to a stronger model raised it to 11 out of 13. In a later test on nine new jobs with Gemini Helium, I decided before seeing each score: it matched all eight clear answers, and the job I was torn on scored one point below the line.

## The application agent (Tailor)

For an approved job, Tailor prepares a resume, a message and answers to what the post asks for. I check everything and submit it myself.

- **The AI picks, it doesn't write the resume.** Gemini only returns codes for approved lines in my master resume. Code checks every code, adds the tools the post names that I really have, and builds the page, so nothing can be invented.
- **Always one page.** Code drops the least important lines until the resume fits, and refuses to hand over one that doesn't. The app then measures the real page before it allows a PDF.
- **Every instruction is accounted for.** Exact subject lines and code words are copied from the post. Each request is marked ready, check it, or do it yourself.
- **AI drafts are limited.** Gemini may only draft plans for questions like "How would you approach this?". Code cuts sentences that claim experience, add new numbers or contain links, and the app marks every draft for review.
- **Contact details never reach the AI.** They're stored in a separate table and added in the browser.

## The office

- **Jobs:** a board with up to 10 new jobs, plus a separate list of up to 20 that still need their post pasted. Approve or skip each one, then track it from applied to offer.
- **Inbox:** jobs on hold and applications that have been quiet for 14 to 30 days.
- **Week:** a goal of 5-10 quality applications a week.
- **History:** what each agent did, and why.
- In the app, Scout is called **Finder**, Sentinel is called **Scorer** and Support is called **Tailor**.

## Tech stack

- **Web app:** React, Vite, TypeScript
- **Database and login:** Supabase (PostgreSQL, Supabase Auth, Row Level Security on every table)
- **Agents:** n8n workflows (Request Poller, Scout, Sentinel, Tailor) with JavaScript Code nodes
- **AI:** Google Gemini API with structured JSON output
- **Built with AI coding agents:** I designed the system and built the n8n agents with Claude; the web app was built with an AI coding agent working from the rules in `AGENTS.md`, with every change reviewed by me.

## Security

- Only the Supabase **publishable (anon) key** is used in the browser; the service role key is never in frontend code.
- **Row Level Security** policies limit every table to the signed-in user's own rows.
- Keys live in `.env.local`, which is git-ignored. See `.env.example` for the variable names.

## Run it locally

```bash
npm install
cp .env.example .env.local   # then add your Supabase URL and publishable key
npm run dev
```

To try it with made-up jobs and no database, run `npm run dev -- --mode demo`. `npm run build:demo` builds the same demo for hosting.

The database schema is in `supabase/schema.sql`.

## Status

- **Live:** Scout (Finder), Sentinel (Scorer), Support (Tailor), the Request Poller, and the web app's job board, score details, application page, inbox, weekly goal and history.
- **Planned:** application tracking from email replies, and a manager agent that runs the whole team.
