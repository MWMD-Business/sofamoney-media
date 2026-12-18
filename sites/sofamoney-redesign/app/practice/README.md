# Practice copy (runs in the browser, pretend AI and pretend payments)

Build (from this folder, after `npm install`; entry.js imports the app code by absolute path, edit the paths if the repo moves):

    npx esbuild entry.js --bundle --format=iife --inject:./globals.js \
      --banner:js='globalThis.process=globalThis.process||{env:{},cwd:()=>"/",versions:{},argv:[],nextTick:f=>setTimeout(f,0),platform:"browser"};' \
      --alias:node:crypto=./crypto-shim.js --alias:crypto=./crypto-shim.js --alias:process=./process-shim.js --outfile=out/practice.js

Then put `practice.js` next to the app's `index.html`, `app.js`, `style.css`.

"Go Gold" here shows a pretend pay screen (Apple Pay, Google Pay, card, "save my card"). No real card is ever read or stored.

## Real payments (live app)
The live app uses Stripe Checkout, which already offers card, Apple Pay and Google Pay and saves the card on the Stripe customer for renewals and fee charges. To switch it on: a Stripe account owned by an adult, STRIPE_SECRET_KEY, STRIPE_GOLD_PRICE_ID, STRIPE_WEBHOOK_SECRET in Netlify, wallets enabled in the Stripe dashboard, and the Apple Pay domain verified for the site's domain.
