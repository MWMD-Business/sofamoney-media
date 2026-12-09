# Google Play Console listing: Sofa Money (DRAFT)

Paste these in once the Google Play developer account exists. Check every **[CONFIRM]** item against the final build.

## Main store listing

- **App name** (30): `Sofa Money`
- **Category:** Finance · **Tags:** Budgeting, Shopping, Lifestyle
- **Contact email:** your support email · **Website:** https://sofamoney.netlify.app
- **Privacy policy URL:** required. **A privacy policy page needs publishing first.**

### Short description (80)

```
Scan a room, see what your stuff is worth, get ads written, slay your subs.
```
(75 characters)

### Full description (4000)

```
There's money in your sofa. Sofa Money helps you find it.

📸 SCAN A ROOM
Point your camera at a room. Sofa Money's AI spots things worth selling and gives you an estimated price range for each one.

👍 KEEP, SELL OR DONATE
Swipe through your finds. Everything you save lands in My Stuff with its value, so you always know your number.

✍️ YOUR AD, WRITTEN FOR YOU
Pick an item and Sofa Money writes a ready-to-go ad: title, description and a suggested price. Copy it and paste it into the marketplace you use, like DoneDeal, Adverts.ie, eBay, Vinted or Facebook Marketplace.

⚔️ SLAY YOUR SUBSCRIPTIONS
Add your subscriptions and get a reminder before each one renews. See what you spend a month and a year, and what you'd keep by cancelling the ones you don't use. No bank login needed: you add them yourself.

🏆 LEVEL UP
Daily missions, XP, streaks and badges turn decluttering into a game. Go from Couch Potato to Sofa Millionaire.

FREE
• 3 AI room scans
• 1 ad written for you
• Up to 5 subscriptions with reminders
• Money goal, streaks, XP and badges

SOFA GOLD (subscription)
• 30 AI room scans
• More ads written for you
• Unlimited subscriptions plus an extra reminder
• Double XP and the Gold badge
• Extra themes and custom app icons

Sofa Gold renews automatically until cancelled. Manage or cancel it any time in Google Play → Payments & subscriptions.

Prices are AI estimates, not guarantees. You set the final price.
Made in Navan, Co. Meath, Ireland. 18+ only.
```

> Google Play policy does not allow keyword stuffing and limits emoji use. The emoji above are only section markers, which is fine; remove them if review flags it.

## Content rating (IARC questionnaire)

- **Category:** "All other app types" (utility, productivity, communication or other)
- Violence, sexuality, language, controlled substances, gambling: **No** to all
- **Users can interact or exchange content:** No
- **Shares user location:** No
- **Allows digital purchases:** **Yes** (Sofa Gold)
- **Unrestricted internet or web browser:** No

Expected result: **PEGI 3 / Everyone / USK 0**. Note that a low content rating doesn't stop you requiring 18+ in your Terms.

## Target audience and content

- **Target age groups:** **18 and over** only. Do **not** tick any under-18 group, or the Families policy applies.
- **Appeals to children:** No
- **Ads:** "No, my app does not contain ads" **[CONFIRM]**
- **Financial features declaration:** choose **"My app doesn't provide any financial features"**, or "Other" with the note: "Personal subscription tracker. The user enters data by hand. No banking, lending, payments between users, trading or crypto." **[CONFIRM wording in Console at submission]**
- **Government app / News app / Health app:** No

## Data safety form

**Data encrypted in transit:** Yes (HTTPS)
**Users can request data deletion:** Yes (in-app "Delete account" plus email). Google also requires a **web link** where users can request deletion.
**Data sold to third parties:** **No** · **Data shared with third parties:** No. Sending data to service providers that process it on your behalf (Google Gemini, Firebase, Netlify, RevenueCat) **does not count as sharing** under Play's definition.

| Data type | Collected | Shared | Ephemeral? | Required or optional | Purposes |
|---|---|---|---|---|---|
| **Personal info → Email address** | Yes | No | No | Required | Account management, App functionality |
| **Personal info → User IDs** | Yes | No | No | Required | Account management, App functionality |
| **Photos and videos → Photos** | Yes | No | **Yes, processed ephemerally** **[CONFIRM not stored]** | Optional (only when scanning) | App functionality |
| **Financial info → Purchase history** | Yes (Sofa Gold status, via RevenueCat and Play Billing) | No | No | Optional | App functionality |
| **Financial info → Other financial info** (subscriptions typed in) | **No**, if kept on the device only **[CONFIRM]**. If they are ever synced to a server, change this to Yes, App functionality. | | | | |
| **App activity → Other user-generated content** (item names, ad text) | Yes, sent for AI ad writing, processed ephemerally **[CONFIRM]** | No | Yes | Optional | App functionality |
| Location, Contacts, Messages, Audio, Health, Web history, Device IDs | No **[CONFIRM no ad or analytics SDK collects the advertising ID]** | | | | |
| **App info and performance → Crash logs / Diagnostics** | No **[CONFIRM. If Crashlytics or Sentry is added, declare Yes, Analytics]** | | | | |

## Also required

- **Camera permission** justification: used only for room scans.
- **Account deletion URL** (web form or support page).
- **Subscriptions:** create the "Sofa Gold" subscription with monthly and yearly base plans in Play Console → Monetize. The product IDs must match RevenueCat.
- **Graphics:** 512×512 icon, 1024×500 feature graphic, at least 2 phone screenshots.
- **New personal developer accounts** must run a **closed test with at least 12 testers for 14 days** before production access. Plan for this in the launch timeline.
