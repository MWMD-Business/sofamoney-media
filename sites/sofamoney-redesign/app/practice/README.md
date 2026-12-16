# Practice copy

The whole app (screens + real server code, pretend AI, storage on the phone only) in one browser page.
Published privately as a claude.ai artifact so Mohammed can tap through it before launch.

Build: `npx esbuild entry.js --bundle --format=iife --platform=browser --target=es2020 --minify --charset=ascii --inject:globals.js --alias:node:crypto=./crypto-shim.js --external:@netlify/blobs --outfile=out/practice.js`
(needs `esbuild`, `@noble/hashes`, `buffer`; afterwards replace the one literal accent range regex with `\u0300-\u036f`).
Then load `practice.js` before `app.js`, and swap `shrink` for one that always returns `sample-room.jpg`.
