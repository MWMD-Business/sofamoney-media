# Pick up here (saved 13 Dec, evening)

Everything is on GitHub, branch `claude/kind-edison-3nz8u7`. Open a new Claude Code session on this repo and say:
"Read PICK-UP-TOMORROW.md and carry on."

## In progress
1. **Chameleon reel** (Nathan's idea): `kit/scenes/chameleon/` (scene, sound, narrator lines).
   Draft with sound saved: kit/scenes/chameleon/Chameleon-DRAFT.mp4 (22.4 s, -13.6 LUFS). Still to do: voice check, frames check, cover,
   caption `kit/captions/Caption-Chameleon.txt`, add to the posting queue. The video file is not on GitHub
   (out/ is not saved); if it's missing, re-render: `node tools/render.js scenes/chameleon video 0 22.4 out/chameleon_video.mp4`
   (check the total length constant `T` at the top of the scene first) and `.venv/bin/python scenes/chameleon/audio.py`.
2. **New Sofa Money app**: `sites/sofamoney-app/` (built, 102 self-tests pass, not live).
   Waiting on: Netlify credits (reset about 5 Jan), Anthropic API key in Netlify (Mohammed has the key; guide him
   click by click), real scan test `node tools/scan-live-test.mjs`, Sofa Gold price, Stripe account.
   Read `sites/sofamoney-app/README-DEPLOY.md`.

## Saved for later
- 5 quick reels (cake, helicopter, shark, sofa, pawnshop): `kit/scenes/batch5/README.md`.
- 50 reel ideas: `kit/docs/ideas-50.md`.

## Waiting on Netlify credits (scheduled daily check does this)
- Members login (Project 307 + Sofa Money footer link), then the app.

## Private files (never on GitHub)
Member codes, member cards and the login secrets are only in this session's machine (gitignored).
A private backup (zip) is in Mohammed's Google Drive, folder "Sofa Money PRIVATE (member codes) - do not share".
If this machine is wiped, download it and put the files back: the cards, codes.json, users.env.json and secret.txt
go in kit/out/backend-cards/, and secrets.mjs goes in sites/project307/netlify/. Never print or commit them.
