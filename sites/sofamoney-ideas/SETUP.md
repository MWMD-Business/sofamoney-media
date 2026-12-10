# Sofa Money idea board: setup (about 5 minutes, only once)

The website is ready. It needs a free Firebase project (Google's) for the Google sign-in and to save the ideas.
Only you can make it, because it goes on your Google account.

1. Go to **console.firebase.google.com** and sign in with your Google account.
2. Click **Create a project**. Name it `sofamoney-ideas`. Turn **off** Google Analytics. Click **Create project**.
3. Left menu: **Build > Authentication > Get started**. Click **Google**, switch it **on**, pick your email as the
   support email, click **Save**.
4. Left menu: **Build > Firestore Database > Create database**. Location: **eur3 (europe-west)**.
   Choose **Start in production mode**. Click **Create**.
5. Still in Firestore, open the **Rules** tab. Delete everything in the box, paste in everything from
   `firestore.rules` (in this folder), and click **Publish**. This is the lock: only the 5 school emails get in,
   and everyone can only add ideas on their own side.
6. Click the **gear icon > Project settings**. Under **Your apps** click the **</>** (web) button.
   Nickname: `ideas`. Click **Register app**. You'll see a box called `firebaseConfig`.
   Send Claude the 4 lines: `apiKey`, `authDomain`, `projectId`, `appId`.
   (These aren't secret. Every Firebase website shows them. The rules from step 5 do the locking.)
7. After Claude puts the site online: **Authentication > Settings > Authorized domains > Add domain**, and add
   the website's address (for example `sofamoney-ideas.netlify.app`).

## Who can get in
Mohammed, Billy, Nathan, Lee and Umer, each with their `@stpatscs.com` Google account. To add or remove someone,
change the list at the top of `firestore.rules` and publish it again (step 5). The website works out each
person's side from their email (`24<surname><firstname>@stpatscs.com`), so a new person's first name also
goes in the `SIDES` list in `index.html`.

## Good to know
- Some school Google accounts block signing in to outside websites. If someone sees "Access blocked",
  the school's IT admin has to allow the app.
- Mohammed can remove anyone's idea (to tidy up). Everyone else can only edit or delete their own.
