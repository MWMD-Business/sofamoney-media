# Waitlist form fix (saved 4 Dec, do it when Mohammed says go)

> **RESOLVED (8 Dec):** the live form already has the hidden form-name field and sign-ups are saving (3 in Netlify). Nothing to do.

**Problem:** the bio link https://sofamoney.netlify.app says "You're on the list!" but saves nothing.
The Netlify form `waitlist` has 0 submissions; Mohammed's own test sign-up never arrived.

**Why:** the page posts the form with JavaScript:
`fetch('/', {method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'}, body:new URLSearchParams(new FormData(wf)).toString()})`
but the form has no hidden `form-name` field, so Netlify can't tell which form it is and drops the entry.
Live markup: `<form class="wform" id="wform" method="POST" name="waitlist">` with fields bot-field (honeypot),
name, email, phone (iPhone/Android), age18 (checkbox).

**Fix:** inside `#wform` add `<input type="hidden" name="form-name" value="waitlist">` and keep
`data-netlify="true" netlify-honeypot="bot-field"` on the form tag. Nothing else changes.

**The site's source is not in git or Drive; Netlify has it.** Steps:
1. Get a Netlify personal access token from Mohammed with `request_credential` (host api.netlify.com, short
   expiry). He can make it on his phone: app.netlify.com > User settings > Applications > Personal access tokens.
2. `GET /api/v1/deploys/<live deploy>/files` for every path + SHA1. Get the raw page with
   `GET /api/v1/deploys/<live deploy>/files/index.html` and header `Accept: application/vnd.bitballoon.v1.raw`.
3. Patch index.html (assert the form tag appears exactly once).
4. `POST /api/v1/sites/<site>/deploys` with `draft: true`, every file by SHA1 (the new SHA1 for index.html),
   and the live deploy's functions by digest (`available_functions[].d`) with their routes, so /api/listing
   and /api/scan keep working. Then upload index.html with `PUT /api/v1/deploys/<new>/files/index.html`.
5. Mohammed signs up on the draft preview link on his phone. Check the form's submission count goes up
   (Netlify MCP, get-forms-for-project).
6. Publish with `POST /api/v1/sites/<site>/deploys/<new>/restore`, then check the live page once more.

**IDs:** site `e5362d81-a75a-4069-9f46-eac6cde6dc3c` · form `6b0c282042c02ec76135d835` · live deploy
`6b0c6d3754326dc4ce8d0ebc` (functions `_shared`, `listing` = /api/listing, `scan` = /api/scan; pages app,
privacy, terms; 1 redirect, 1 header rule).

Notes: the sandbox proxy blocks `*.netlify.app`, so read the live page with Firecrawl scrape (`rawHtml`).
Leave the Irish bits on the site as they are (Mohammed, 4 Dec: "Leave them").
