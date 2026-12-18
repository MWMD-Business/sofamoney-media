# Sofa Money app (2026 redesign): how to go live

The redesigned app is in this folder. The older versions are untouched in `sites/sofamoney-app` and `sites/sofamoney-app-v2`. Nothing is deployed yet (Netlify build credits run out until about 5 January).
Everything that costs money is **off** until you add its key, and the app still works without it
(the button just says "coming soon").

## What's in here

| Part | Where |
|---|---|
| The app (phone web app, installable, works offline for the screens) | `public/` (`index.html`, `app.js`, `style.css`, `sw.js`, `manifest.json`, `icons/`) |
| Privacy and Terms pages | `public/privacy.html`, `public/terms.html` |
| Sales check page for the team (not linked anywhere, not indexed) | `public/team/` → open `https://<your-site>/team/` |
| Server code (Netlify Functions) | `netlify/functions/api.mjs` (`/api/app`), `team.mjs` (`/api/team`), `stripe.mjs` (`/api/stripe-webhook`) |
| Rules: nickname filter, XP, ranks, limits, looks, AI scan, sign-in | `lib/` |
| Tests and phone screenshots | `test/`, `screens/` |

## Before launch (owner jobs, all in Mohammed's mom's name)

Mohammed is treated as under 18 for all of this: every account below is owned by his mom (she can use the shared
business email). Everything that is a contract, takes money or pays out money needs an adult (18+) as the owner.
Checked 14 Dec 2026 on each company's own pages where marked.

| Account / job | Needed for | Adult? | When |
|---|---|---|---|
| Netlify (hosting) | web launch | treat as 18+ (not checked; add her as **Owner** of the existing team, with her card if you ever pay) | now |
| Anthropic Console (AI key + billing) | AI scan | 18+ (checked: Anthropic terms) | now |
| Bank account / card for the bills and payouts | paying Netlify/Anthropic, getting Stripe money | 18+ | now |
| Contact email for the privacy page | web launch | done: the shared business email (on `public/privacy.html`) | done |
| Stripe (Sofa Gold) | Gold payments | 18+ owner (checked: Stripe says under-18s need a guardian as owner) | when Gold or fees go on |
| eBay developer account + eBay seller account | posting listings to eBay for users | 18+ (eBay accounts are for adults) | before launch, for eBay posting |
| Domain name (e.g. sofamoney.app, ~€10-15 a year) | email codes, nicer web address | 18+ (registrars' terms) | later |
| Resend (email codes) | email sign-in | treat as 18+ (business account, not checked) | later |
| Google Cloud (Google sign-in) | "Continue with Google" | treat as 18+ (not checked) | later |
| Google Play Console ($25 once) | Samsung/Android app | 18+ (checked: Google Play help) | after web launch |
| Apple Developer ($99 a year) | iPhone app | age of majority, 18 here (checked: Apple enrol page) | after web launch |
| Business name registration and tax on the money | once money comes in | her name, ask an accountant | when Gold earns money |

Also: Sofa Gold stays "coming soon" until a price is picked and Stripe is set up. 
## Step by step

1. **Install the Netlify tool once** (on a computer with Node 20+): `npm install -g netlify-cli`, then `netlify login`.
2. **Make the site**: `cd sites/sofamoney-app` then `netlify sites:create --name sofamoney-app`
   (or `netlify link` to reuse an existing site such as `sofamoney-v1`, which replaces the old app there).
3. **Team logins** (same names, codes and levels as the Project 307 members page):
   `node tools/team-env.mjs`. It copies the hashed codes and signing key from
   `sites/project307/netlify/secrets.mjs` to the site's settings without showing them.
4. **AI scans**: create an Anthropic API key at console.anthropic.com (Settings → API keys, add billing credit),
   then add it in Netlify: Site configuration → Environment variables → `ANTHROPIC_API_KEY` (scope: Functions).
   Do not paste it anywhere else.
5. **Deploy**: `npm install` then `netlify deploy --prod`. (Each production deploy uses Netlify credits, so it only works when the account has credits left.)
   Then delete `node_modules/` if you like (it is gitignored).
6. Open the site on your phone, make an account, scan something. Open `/team/` and sign in with your member code.

### Optional switches (add any time, then deploy again)

| Variable | What it turns on |
|---|---|
| `GOOGLE_CLIENT_ID` | "Continue with Google" |
| `RESEND_API_KEY` and `RESEND_FROM` (for example `Sofa Money <codes@yourdomain.com>`) | Email 6-digit codes |
| `STRIPE_SECRET_KEY`, `STRIPE_GOLD_PRICE_ID`, `STRIPE_WEBHOOK_SECRET`, `GOLD_PRICE_LABEL` (for example `€4.99 a month`, must match Stripe) | Sofa Gold payments |
| `FREE_SCAN_EVERY_DAYS` | Days between free AI scans for the free plan (default `0` = AI scans are Gold only). |
| `AI_BUDGET_USD` | Spending cap: the most the AI may cost in a calendar month, in US dollars (default 20). The app adds up the real cost of every AI reply; past the cap, AI pauses until the 1st and everything else keeps working. Free Gold days stop at 80% of it. Set it a bit below the Anthropic auto top-up limit. |
| `TRIALS_PER_DAY` | Most free Gold days that can start per day, across everyone (default 20). |
| `GOLD_AI_PER_MONTH` | AI scans + AI listings each Gold member gets per calendar month (default 15). Raise it once the real AI cost per scan is measured. |
| `EBAY_CLIENT_ID`, `EBAY_CLIENT_SECRET`, `EBAY_RUNAME`, `EBAY_ENV` (`sandbox` to test) | Post listings to eBay Ireland for users |
| `SESSION_SECRET` | Optional. If not set, the app makes its own random key and keeps it in Blobs |

**Google sign-in (free):** console.cloud.google.com → new project "Sofa Money" → APIs & Services → OAuth consent screen
(External; app name Sofa Money; your support email; privacy link `https://<your-site>/privacy.html`; publish it) →
Credentials → Create credentials → OAuth client ID → Web application → Authorised JavaScript origins:
`https://<your-site>.netlify.app` → copy the Client ID into `GOOGLE_CLIENT_ID`.

**Email codes (Resend):** resend.com → sign up → Domains → add a domain you own and add the DNS records it shows
(a `netlify.app` address cannot be used; without your own domain Resend only sends to your own inbox) →
API Keys → create → put it in `RESEND_API_KEY`, and set `RESEND_FROM` to an address on that domain.
Free plan: 3,000 emails a month, 100 a day.

**Stripe (Sofa Gold):** stripe.com → create account and finish the business checks → Product catalogue → add product
"Sofa Gold" with a monthly recurring price (choose the price; the old site said "price set at launch") → copy the price id
(`price_...`) into `STRIPE_GOLD_PRICE_ID` → Developers → API keys → secret key into `STRIPE_SECRET_KEY` →
Developers → Webhooks → add endpoint `https://<your-site>/api/stripe-webhook` with events `checkout.session.completed`,
`customer.subscription.updated`, `customer.subscription.deleted` → copy its signing secret into `STRIPE_WEBHOOK_SECRET` →
Settings → Billing → Customer portal → turn it on (so people can cancel). Test first with Stripe's test keys.

**eBay (automatic posting):** developer.ebay.com → join the Developers Program (mom's details) → Application Keys →
create a **Production** keyset (eBay first asks about "marketplace account deletion" notifications: the app keeps only
the connection key, no eBay names, addresses or orders, so opting out is likely fine; if eBay refuses, ask Claude to add the
notification endpoint) → copy App ID into `EBAY_CLIENT_ID` and Cert ID into `EBAY_CLIENT_SECRET` → User Tokens →
"Get a Token from eBay via Your Application" → add a redirect URL (RuName): set **accept URL** and **decline URL** both to
`https://<your-site>/api/ebay-callback` and the privacy policy URL to `https://<your-site>/privacy.html` → copy the RuName
(looks like `Name-Name-App-abcde`) into `EBAY_RUNAME`. Try it first with a Sandbox keyset and `EBAY_ENV=sandbox`.
Users need an eBay seller account with postage, payment and returns options set once (the app tells them if not).

## Store apps (Google Play / App Store)

The app is ready to wrap with Capacitor (manifest, icons, offline shell, mobile layout). Accounts: Google Play $25 once,
Apple Developer $99 a year. Inside store apps, digital subscriptions must use the stores' own in-app purchase,
so the app hides the Stripe "Go Gold" button when it runs inside Capacitor. Google sign-in inside the store app
also needs Google's native sign-in plugin (Google blocks its web button inside apps). Name/password and email codes work as they are.

## How the rules work

- **Sign-in:** name + password (scrypt, 8+ characters, 5 wrong tries lock that name for 15 minutes), email code
  (6 digits, 10 minutes, 5 tries, stored hashed; the email itself is only kept as a one-way fingerprint), or Google
  (token checked with Google). One account can have all three. Sessions are signed tokens that last 90 days.
- **Leaderboard:** every account is on it from the start, at 0 XP, under its nickname only (never an email or real name).
  Refreshes every 15 seconds. Two boards: this week and all time. Top 3 this week get a crown.
- **Scan:** the photo is shrunk and stripped of location data on the phone, sent to Claude, which names the item and
  searches the web for real sold prices. A price is only shown if it is backed by pages the search really returned;
  otherwise the app says "not sure" and asks for another photo or the brand/model. Photos are not stored.
- **Room scan:** one photo of a room; Claude spots up to 8 things worth selling with rough values and where they are in
  the photo (no web search, so cheaper). The user ticks what to keep and saves it to My Stuff. "Get exact price" on an
  item then runs the single-item scan above and updates that item. If the AI refuses or returns nothing usable, the
  scan is not counted.
- **My Stuff, subscriptions, goals:** stored in the user's account (Netlify Blobs), included in "Download my data" and
  removed by "Delete my account". Free plan: 5 live subscriptions; Gold: unlimited. Renewal reminders are shown in the
  app, plus an "Add to calendar" file with an alarm. Push and email reminders are not built yet.
- **Selling (Sell it):** the AI lists the photos to take for that item, then writes the title, description, condition,
  item details and 3 prices (quick, fair, top) from the photos. One item = 1 AI listing (Gold only, counts towards the 15 a month, and covers up to 3 rewrites. A failed AI step is not counted. Photos stay on the phone, except the ones sent
  to the AI for that listing and the ones uploaded to eBay. eBay: posted for the user through eBay's API (eBay Ireland,
  euro). Vinted and Facebook Marketplace have no listing API, so the app saves the photos, copies the text and opens
  their sell page in one tap.
- **Money model (18 Dec):** no sale fees. Marking things sold, My Stuff, subscriptions, goals and the leaderboard are free.
  AI scans and AI listings are Sofa Gold only (€4.99 a month): 15 a month in total, plus a 1-day free trial (3 AI uses)
  once per Google account. Worst case at about 15c per AI use, 15 uses cost about €2.25 of the roughly €3.74 kept after
  VAT and card fees.
- **Sales and XP:** a user sends item, price, where, the day and a screenshot. Screenshots go to a private store that only
  `/team/` can read, and are deleted once checked. Same screenshot or same item + price + day twice is refused; similar
  sales from other accounts are flagged for the reviewer. The reviewer types the XP (normal: 1 XP per €1).
  CREW and IDEAS who type more XP than the sale price are refused, logged and locked out until ADMIN unlocks them
  in the same page. ADMIN can't be locked out. Every award, refusal and unlock is logged.
- **Sofa Gold looks** (themes, nickname colours and fonts, reactive badges) are checked on the server. Once someone
  has had Gold, the looks stay theirs for good; scan limits follow the current plan. Every nickname colour is
  contrast-checked against every theme in the self-test.

### XP balance

Leaderboard XP = **only** team-checked sales (1 XP per €1). Missions and check-ins give a small bonus that counts toward
your own rank, never the leaderboard.

| Source | XP | Limit |
|---|---|---|
| Approved sale | 1 per €1 sold | reviewer can't give more than the price |
| Mission: scan a new item (photo not scanned before) | 1 | once a day |
| Mission: write a listing (scan or My Stuff item) | 1 | once a day |
| Mission: add or check a subscription | 1 | once a day |
| Mission: add money to a savings goal | 1 | once a day |
| Daily check-in, days 1 to 6 | 2 each | once a day; new unverified accounts wait a day |
| Daily check-in, day 7 (+ "7-day check-in" badge) | 10 | then the 7 days start again; a missed day restarts at day 1 |
| Logging in, repeat scans, button taps | 0 | |

Most a non-seller can get from everything free: about 25 from missions (scans only every 2 days on the free plan) + 22 from check-ins = **about 47 XP a week**, and 0 on the leaderboard. Gold doubles this bonus XP.
A typical seller (3 sales a week, about €50 each) gets about 150 XP a week.

| Rank | XP needed | Typical seller (150 XP a week) | Small seller (3 × €20 a week = 60) | Free actions only (47 a week) |
|---|---|---|---|---|
| Couch Potato | 0 | start | start | start |
| Cushion Hunter | 150 | 1 week | 2.5 weeks | 3 weeks |
| Sofa Scout | 600 | 4 weeks | 10 weeks | 13 weeks |
| Sofa Boss | 2,000 | 13 weeks | 33 weeks | 43 weeks |
| Sofa Millionaire | 6,000 | 40 weeks | about 2 years | about 2.5 years |

Sofa Gold doubles mission and check-in XP (rank only, never the leaderboard).

Achievements (13, each with a progress bar): First scan, Room raider, Collector (10 items), €100 / €500 / €1,000 found,
Sub Slayer, €100 a year saved, Goal getter, First sale, €500 sold, 7-day streak, Full week of check-ins. Plus a crown for
the weekly top 3. No prizes, cash or free months: just bragging rights.

## Costs (rough)

| What | Cost |
|---|---|
| AI scan (Claude Sonnet 5.5 with web search) | about €0.10–0.20 per scan (photo + up to 5 web searches at $10 per 1,000 + text). Free scans are paid by you: 100 free scans a day is about €10–20 a day. Raise `FREE_SCAN_EVERY_DAYS` if needed. Room scans and listings use no web search, so they cost less. |
| Netlify | Functions and Blobs use credits on your plan. |
| Stripe | about 1.5% + €0.25 per EU card payment. |
| Resend | free up to 3,000 emails a month (needs your own domain, about €10–15 a year). |
| Google sign-in | free. |
| Stores | Google Play $25 once, Apple $99 a year; they take 15–30% of in-app subscriptions. |

## Test it on your computer

```
node test/selftest.mjs      # 100+ checks: nickname filter, XP and lockout rules, cheater vs honest seller, limits, sign-in, sales, Stripe webhook
node test/server.mjs        # local copy at http://localhost:8788 with fake AI and memory storage (SEED=1 adds sample players)
node test/screens.cjs       # phone screenshots into screens/ (needs Playwright)
```
**Live proof the AI scan works** (real Claude, real web search, costs about 10-20 cents a photo):
```
cd sites/sofamoney-app && npm install
ANTHROPIC_API_KEY=... node tools/scan-live-test.mjs            # the 5 test photos in test/live-photos/
ANTHROPIC_API_KEY=... node tools/scan-live-test.mjs lamp.jpg   # or your own photos
```
It runs the same scan code as the app and fails if a photo comes back with no sources, a missing or back-to-front price
range, or high confidence without sources. With no key it prints "skipped: no key" and fakes nothing.

Local test team logins (only in the local copy): Boss / BOSS1 (ADMIN), Crewy / CREW1, Ideasy / IDEA1.
