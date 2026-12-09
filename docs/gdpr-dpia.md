# Sofa Money: Data Protection Impact Assessment (DPIA), DRAFT v0.1

> **Status:** first draft for review by a solicitor or data protection adviser. This is not legal advice and has not been reviewed.
> **Prepared:** December 2026 · **Controller:** Sofa Money (Mohammed, Navan, Co. Meath, Ireland. Legal entity to be confirmed once registered with the CRO.)
> **Contact:** see the privacy policy · **Lead supervisory authority:** Data Protection Commission (Ireland)
>
> Items marked **[CONFIRM]** are assumptions to check against the final app build before launch.

---

## 1. Why a DPIA

Under GDPR Art. 35, a DPIA is needed where processing is "likely to result in a high risk". Sofa Money is not obviously high risk, but we are doing one because:

- it uses **new technology** (AI image analysis by a third-party model, Google Gemini) on **photos of the inside of people's homes**. Those photos can show people, children, documents, addresses or valuables;
- it handles **financial-adjacent data** (which subscriptions a person pays for and how much);
- it is a **consumer app open to the public**, so vulnerable users may use it despite the 18+ requirement.

The DPC's list of processing that needs a DPIA includes "innovative technology", so doing one now is the safer choice.

## 2. Description of the processing

### 2.1 Nature: what the app does

| Feature | What happens to data |
|---|---|
| **Account** | The user signs up with email and password through **Firebase Authentication** (Google). Firebase stores the email, a salted password hash, a user ID, sign-in timestamps and the IP address used. |
| **AI room scan** | The user takes or picks a photo. The app sends it over HTTPS to our **Netlify Function (`scan`)**, which sends it to the **Google Gemini API**. Gemini returns the items it found and price ranges. **[CONFIRM]** We do not store the photo after the request ends. |
| **Ad writer** | Item details (name, condition, price) go through our Netlify Function (`listing`) to Gemini, which returns ad text. The user copies it and pastes it into a marketplace **themselves**. The app does not post anywhere. |
| **Sub Slayer** | The user **types in** their subscriptions (name, price, renewal date). **[CONFIRM]** These are stored **on the device only** and are not synced to a server. We do **not** connect to bank accounts (no open banking or PSD2 access). |
| **Gamification** | XP, streaks, badges and money goal. **[CONFIRM]** Stored on the device and/or under the user's Firebase ID. |
| **Sofa Gold (paid)** | Purchases go through the Apple App Store and Google Play, managed by **RevenueCat**. We never see card details. RevenueCat holds an anonymous app user ID, purchase history and the store receipt. |
| **Waitlist (website)** | First name, email, phone type (iPhone or Android) and an 18+ confirmation, collected through Netlify Forms. |

### 2.2 Scope

- **Data subjects:** adult app users (18+) in Ireland first, then possibly the EU and UK. Incidentally, **anyone or anything that appears in a scanned photo** (family members, children, visitors).
- **Personal data categories:** contact data (email, first name); credentials (password hash, via Firebase); images of the user's home; user-entered subscription data; purchase status; technical data (IP address, device type).
- **Special category data (Art. 9):** not intended. A photo **could** incidentally reveal health information (for example, medical equipment), religion (religious items) or biometric-type images of faces. We do not process photos to identify people or infer any of these traits.
- **Volume:** pre-launch. Expected to be small (hundreds to low thousands of users) in year one.
- **Retention (proposed):**
  - Account data: kept while the account exists, deleted within 30 days of account deletion.
  - Scan photos: not retained (processed in transit only) **[CONFIRM]**.
  - Gemini: when using the **paid** Gemini API, Google keeps prompts and responses only for a limited period to detect abuse and does not use them for training. Check the current Gemini API terms before launch.
  - Waitlist: deleted 12 months after launch, or earlier if the person asks.

### 2.3 Context

- Users expect a photo of their room to be used to value their stuff, and nothing else.
- Users are adults, but younger family members may appear in photos.
- There is public concern about AI and home imagery, so transparency matters.

### 2.4 Purposes and lawful bases

| Purpose | Lawful basis (Art. 6) |
|---|---|
| Creating and running the account | Contract (6(1)(b)) |
| AI scan and ad writing | Contract (6(1)(b)), since it is the core service the user asks for |
| Subscription reminders | Contract (6(1)(b)) |
| Paid subscription (Gold) | Contract (6(1)(b)); legal obligation (6(1)(c)) for tax records held by the stores |
| Waitlist emails | Consent (6(1)(a)), via the checkbox on the site |
| Security and abuse prevention (rate limiting the scan endpoint) | Legitimate interests (6(1)(f)) |

No marketing tracking, no advertising SDKs and **no sale of data** **[CONFIRM no analytics or ad SDKs in the build]**.

### 2.5 Processors and international transfers

| Processor | Role | Location and transfer mechanism |
|---|---|---|
| Google (Firebase Authentication) | Auth | EU/US. Google Cloud DPA, EU–US Data Privacy Framework and SCCs |
| Google (Gemini API) | AI image and text processing | US/global. Google's Gemini API terms and DPA, DPF and SCCs. **Must use the paid tier**: on the free tier Google may use content to improve its products, which would not be acceptable for home photos. |
| Netlify | Hosting, serverless functions, waitlist forms | US. Netlify DPA, SCCs |
| RevenueCat | Subscription management | US. RevenueCat DPA, SCCs |
| Apple and Google Play | App distribution and payments | They act as independent controllers for payments |

Action: sign or accept each provider's DPA, and record it in a Record of Processing Activities (Art. 30).

## 3. Necessity and proportionality

- **Photos are necessary.** The scan feature cannot work without an image. We send only the photo the user chooses, and only when they tap Scan.
- **Data minimisation:**
  - no account details are sent to Gemini with the photo, only the image and a fixed prompt;
  - **[CONFIRM]** photos are not stored, and function logs do not contain image data;
  - **[RECOMMENDED]** strip EXIF metadata (GPS location, device) before upload, and downscale the image to the minimum resolution that still works.
- **Subscriptions are typed in by hand and kept on the device**, rather than read from bank data. That is far less intrusive than open banking.
- **The AI key is not in the app.** Gemini is called from a server-side function, so the API key is never shipped to devices.
- **Transparency:** a privacy policy and a just-in-time notice on the scan screen ("Your photo is sent to Google's Gemini AI to spot items. We don't keep it.").
- **User rights:** in-app account deletion (also required by Apple and Google), plus email requests for access, correction and erasure, answered within one month.

## 4. Risks to individuals

Likelihood and severity are rated Low, Medium or High.

| # | Risk | Likelihood | Severity | Overall |
|---|---|---|---|---|
| R1 | Home photos reveal **third parties or children**, or sensitive items, to an AI provider | Medium | Medium | **Medium** |
| R2 | Photos or EXIF **location data** leak, showing where valuables are kept (burglary risk) | Low | High | **Medium** |
| R3 | The AI provider **reuses photos for model training** | Low with the paid tier, **High on the free tier** | Medium | **Medium** until the paid tier is confirmed |
| R4 | **Account takeover** (weak passwords, credential stuffing) | Medium | Low–Medium | **Medium** |
| R5 | The **scan endpoint is abused** (unauthenticated calls run up costs or are used to send other images) | Medium | Low | **Low–Medium** |
| R6 | **Subscription data** reveals spending habits if the device is lost or a backup leaks | Low | Low–Medium | **Low** |
| R7 | **Wrong AI valuations** lead users to sell items too cheaply | Medium | Low (financial) | **Low** |
| R8 | **Minors** use the app despite the 18+ rule | Medium | Low–Medium | **Low–Medium** |
| R9 | **International transfer** to US processors | Medium | Low | **Low** (DPF and SCCs in place) |
| R10 | Users cannot easily **delete their data** | Low | Medium | **Low** once in-app deletion exists |

## 5. Measures to reduce the risks

| Risk | Measure | Status |
|---|---|---|
| R1, R3 | Use the **paid Gemini API** tier only, check that its terms exclude training, and accept Google's data processing terms | To do |
| R1 | On-screen tip before scanning: "Avoid people, documents and screens in your photo" | To do |
| R2 | Strip EXIF and GPS data on the device before upload; HTTPS only; no image storage; no image data in logs | To do / [CONFIRM] |
| R4 | Firebase password policy (minimum length), email verification, Firebase App Check, sign-in rate limits | To do |
| R5 | `scan` and `listing` functions require a valid Firebase ID token, with per-user rate limits and a request size cap | To do / [CONFIRM] |
| R6 | Keep subscriptions on the device; use encrypted storage (for example `expo-secure-store` or SQLCipher) if any sensitive data is stored; nothing synced without opt-in | [CONFIRM] |
| R7 | Show valuations as **"estimated price range"** with a disclaimer; the user sets the final price | Partly done (site copy says "price range") |
| R8 | 18+ confirmation at sign-up; store age ratings and Terms state 18+ | To do in app |
| R9 | DPAs and SCCs with every processor; list them in the privacy policy | To do |
| R10 | "Delete account" in Settings deletes the Firebase user and all their data, and the RevenueCat customer record is deleted on request | To do |
| All | Privacy policy, Terms, Record of Processing (Art. 30), breach response plan (tell the DPC within 72 hours) | To do |

## 6. Remaining risk and conclusion

If the measures in section 5 are in place, especially **the paid Gemini tier, no photo retention, EXIF stripping, authenticated rate-limited functions and in-app deletion**, the remaining risk is **low**. Prior consultation with the DPC under Art. 36 is **not expected** to be needed.

**Before launch:**
1. A solicitor or data protection adviser reviews this DPIA, the privacy policy and the Terms.
2. Every **[CONFIRM]** item is checked against the production build.
3. Review this DPIA again before adding any new data source, especially **bank connections (open banking)**, which would need a fresh DPIA.

| Role | Name | Date | Sign-off |
|---|---|---|---|
| Controller | | | |
| Reviewer (solicitor / DPO) | | | |
