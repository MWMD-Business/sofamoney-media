# Sofa Money redesign (December 2026)

A complete redesign of the Sofa Money app and website. White first, forest green brand, champagne gold as an accent.

| Folder | What it is |
|---|---|
| `app/` | The redesigned app: Home, Scan (whole room or one item), My Stuff, Subscriptions, Goals, Level Up, Leaderboard, Profile, plus the server and tests. How to go live: `app/README-DEPLOY.md`. |
| `website/` | The new website: hero with app preview, AI room scanner demo, how it works, Sub Slayer, Level Up, plans, early access form, FAQ. One file (`index.html`) plus two room pictures and a privacy page. |

The old versions are kept exactly as they were: `sites/sofamoney/live` (the live website), `sites/sofamoney-app`,
`sites/sofamoney-app-v2` and `sites/sofamoney-v3`.

## Try it on a computer

```bash
cd sites/sofamoney-redesign/app && npm install
```

```bash
SEED=1 node test/server.mjs 8787
```

Then open http://localhost:8787. AI answers are pretend ones in this test server.

```bash
node test/selftest.mjs
```

The website needs no build step: open `website/index.html`, or run `python3 -m http.server` inside `website/`.

## What needs a key before it works for real

| Feature | Needs |
|---|---|
| AI room scan, exact price, AI listings | `ANTHROPIC_API_KEY` in Netlify. Without it the app says AI is off, and you can still add things by hand or see a sample scan. |
| Sofa Gold payments | Stripe keys (`STRIPE_SECRET_KEY`, `STRIPE_GOLD_PRICE_ID`, `STRIPE_WEBHOOK_SECRET`, `GOLD_PRICE_LABEL`) |
| Google sign-in, email codes | `GOOGLE_CLIENT_ID`, `RESEND_API_KEY` |
| Early access form | Works on Netlify by itself (Netlify Forms, form name `waitlist`) |

Not built yet: renewal reminders by push notification or email (today: in the app, plus an "Add to calendar" file).
Sofa Money never connects to a bank, on purpose.
