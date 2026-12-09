# App Store Connect listing: Sofa Money (DRAFT)

Paste these in once the Apple Developer account exists. Character limits are shown in brackets. Check every **[CONFIRM]** item against the final build.

## Basics

- **App name** (30): `Sofa Money`
- **Subtitle** (30): `Sell your stuff. Slay subs.`
- **Primary category:** Finance · **Secondary:** Lifestyle
- **Bundle ID / SKU:** use the bundle ID from `app.json` (`ios.bundleIdentifier`)
- **Support URL:** https://sofamoney.netlify.app · **Marketing URL:** https://sofamoney.netlify.app
- **Privacy Policy URL:** required. **A privacy policy page needs publishing first** (for example `/privacy` on the site).
- **Copyright:** `© 2026 Sofa Money`

## Promotional text (170)

```
There's money in your sofa. Scan a room and see what your stuff could sell for, get the ad written for you, and slay the subscriptions you forgot about.
```

## Description (4000)

```
There's money in your sofa. Sofa Money helps you find it.

SCAN A ROOM
Point your camera at a room. Sofa Money's AI spots things worth selling and gives you an estimated price range for each one.

KEEP, SELL OR DONATE
Swipe through your finds. Everything you save lands in My Stuff with its value, so you always know your number.

YOUR AD, WRITTEN FOR YOU
Pick an item and Sofa Money writes a ready-to-go ad: title, description and a suggested price. Copy it and paste it into the marketplace you use, like DoneDeal, Adverts.ie, eBay, Vinted or Facebook Marketplace.

SLAY YOUR SUBSCRIPTIONS
Add your subscriptions and get a reminder before each one renews. See what you spend a month and a year, and what you'd keep by cancelling the ones you don't use. No bank login needed: you add them yourself.

LEVEL UP
Daily missions, XP, streaks and badges turn decluttering into a game. Go from Couch Potato to Sofa Millionaire.

FREE
• 3 AI room scans
• 1 ad written for you
• Up to 5 subscriptions with reminders
• Money goal, streaks, XP and badges

SOFA GOLD
• 30 AI room scans
• More ads written for you
• Unlimited subscriptions plus an extra reminder
• Double XP and the Gold badge
• Extra themes and custom app icons

Sofa Gold is an auto-renewing subscription. Payment is charged to your Apple ID when you confirm the purchase. It renews automatically unless you cancel at least 24 hours before the end of the current period. Manage or cancel it in your App Store account settings.

Prices are AI estimates, not guarantees. You set the final price.
Made in Navan, Co. Meath, Ireland. 18+ only.

Terms of Use: [LINK]
Privacy Policy: [LINK]
```

> Note: naming third-party marketplaces in the description is factual, but App Review sometimes questions it. If they do, change it to "the marketplace you use". **Do not** put those brand names in keywords.

## Keywords (100, comma-separated, no spaces)

```
declutter,sell,resell,side hustle,subscription,cancel,budget,save money,AI scan,valuables,ireland
```
(97 characters)

## What's New (version 1.0)

```
First release. Scan a room, get your ads written and slay your subscriptions.
```

## Age rating

Answer **None** to every content question: violence, sexual content, profanity, drugs, gambling (including simulated), horror, mature themes, medical, contests. Also answer:

- **Unrestricted web access:** No
- **User-generated content shared with others:** No (ads are copied out by the user, not posted in the app)
- **Messaging or chat:** No
- **Advertising:** No **[CONFIRM no ad SDKs]**

Expected result: **4+**. Optionally, set the minimum age to **18+** to match the Terms. Justification note: the app has no mature content. Financial information (subscriptions) is entered by the user and stored on the device **[CONFIRM]**. Data is never sold. The app does not facilitate gambling, lending or trading.

## App Privacy ("nutrition label")

**Tracking:** **No.** No data is used to track users across apps or websites, and there is no IDFA or ATT prompt. **[CONFIRM no ad or analytics SDKs]**

| Data type | Collected? | Purpose | Linked to user? | Used for tracking? |
|---|---|---|---|---|
| **Contact Info → Email Address** | Yes | App Functionality (account) | Yes | No |
| **Identifiers → User ID** | Yes (Firebase UID, RevenueCat app user ID) | App Functionality | Yes | No |
| **Purchases → Purchase History** | Yes (Sofa Gold, via RevenueCat) | App Functionality | Yes | No |
| **User Content → Photos or Videos** | See note | App Functionality | No | No |
| **Financial Info** (subscriptions typed in) | **No**, if stored on the device only **[CONFIRM]** | n/a | n/a | n/a |
| Location, Contacts, Health, Browsing, Search, Diagnostics | No **[CONFIRM no crash reporting SDK; if Sentry or Crashlytics is added, declare Diagnostics → Crash Data]** | | | |

**Photos note:** Apple does not count data as "collected" if it is processed only in real time and not kept longer than needed to handle the request. If scan photos are sent to the server and Gemini and **not stored**, you may answer *not collected*. If in doubt, declare **Photos: Collected, App Functionality, Not linked**. That is the safer answer.

## Review notes (for App Review)

```
Sofa Money uses the camera to photograph a room. The photo is sent to our server and analysed by Google Gemini to identify sellable items and estimate prices. Photos are not stored.
Ads are generated as text for the user to copy. The app does not post to any third-party marketplace.
Subscriptions are entered manually by the user. There is no bank connection.
Demo account: [EMAIL] / [PASSWORD]  (create before submitting)
```

## Also required in the binary or Connect

- **Camera usage string** (`NSCameraUsageDescription`): "Sofa Money uses your camera to scan a room and spot things worth selling."
- **Photo library string** (`NSPhotoLibraryUsageDescription`), if picking from the gallery: "Pick a photo of a room to scan for things worth selling."
- **In-app account deletion** (Guideline 5.1.1(v)).
- **Subscription group** "Sofa Gold" with monthly and yearly products, plus a **paywall showing price, period and links to Terms and Privacy** (Guideline 3.1.2).
- **Screenshots:** 6.9" iPhone required (1320×2868 or 1290×2796); add 13" iPad ones only if iPad is supported.
