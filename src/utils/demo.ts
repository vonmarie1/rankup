/** True only in the public demo build (`npm run build:demo`). The real app never includes the demo files. */
export const IS_DEMO = import.meta.env.MODE === 'demo';

export const SCORE_WAIT = IS_DEMO ? 'a few seconds' : 'about 2 minutes';

export const MAKE_WAIT = IS_DEMO ? 'a few seconds' : '2 to 4 minutes';

/** Fills in the post boxes in the demo, so visitors have something to score. */
export const SAMPLE_POST = IS_DEMO
  ? `We are a small travel agency looking for an AI automation builder.

What you will do
- Build n8n workflows that sort booking emails and draft replies
- Connect Gmail, Google Sheets and our booking system through APIs
- Write a short guide for each workflow

What we need
- 1 year of experience with n8n, Zapier or Make
- Comfortable reading API documentation

Fully remote. $7 per hour. Set your own hours.

How to apply
- Send a short video of one workflow you built
- Start your message with the word COMPASS`
  : '';
