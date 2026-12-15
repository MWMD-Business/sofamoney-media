# Sofa Money v2 (made 15 Dec, nothing here is live; the old app and site are untouched)

- `sofamoney-app-v2/` the app with a white, fresh, animated look (white is the default; dark is one tap away),
  a welcome tour after sign-up (asks light/dark, goal, first room, then 4 animated "how it works" slides) and a floating
  scan button, confetti and a count-up on every scan result. Same server code and rules as `sofamoney-app/`
  (one fix: new password accounts now report `created`, so the welcome toast and tour show).
  Deploy it the same way as the old app, see `sofamoney-app/README-DEPLOY.md` (use this folder instead).
- `sofamoney-v3/index.html` the new one-page website: "You're losing money. Every year." with a live counter of the
  sourced yearly average (EUR 70.68, Revolut survey via The Echo, Nov 2025), coins flying out of a sofa, the waitlist
  form right in the first screen, 4 steps, Free vs Gold, short FAQ. No gold animation. Form is the same Netlify `waitlist` form.
  Deploy it to the sofamoney site only when Mohammed says go (the old page is in `sofamoney/live/`).
- Preview the app locally: `cd sofamoney-app-v2 && ln -s ../sofamoney-app/node_modules node_modules && node test/server.mjs`.
