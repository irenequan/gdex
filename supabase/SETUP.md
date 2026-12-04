# Setting up Supabase for GDEx

You do these steps once, in the Supabase dashboard (https://supabase.com/dashboard) and in the `.env` file in the project root.

## 1. Project URL and keys → `.env`

Dashboard → your project → **Project Settings**.

- **Data API** (or **API**): copy the **Project URL** (`https://<ref>.supabase.co`) into `SUPABASE_URL=` in `.env`.
- **API keys**: the publishable key is already in `.env`. Under **Secret keys**, create a new secret key, copy it into `SUPABASE_SECRET_KEY=` in `.env`, and **delete any secret key that has ever been pasted into a chat, email or document**.

The secret key stays in `.env` on the server only. It must never go into `web/` or `mobile/` code or into git (`.env` is git-ignored).

Optional: put your own email in `GDEX_STAFF_EMAILS=` so you can accept and verify cases (you also need to choose Editor or Dermatopathology attending in your profile).

## 2. Create the tables

Dashboard → **SQL Editor** → **New query** → paste all of [`schema.sql`](schema.sql) → **Run**. It should say "Success. No rows returned".

## 3. Sign-in settings

Dashboard → **Authentication**:

- **Sign In / Providers → Email**: Email enabled, **Confirm email** on. Set **Email OTP length** to 6 if the option is shown.
- **URL Configuration**: **Site URL** `http://localhost:5173` for now (change it when the site has a real address), and under **Redirect URLs** add `http://localhost:5173/**`. Links in emails go back to these addresses; codes work everywhere, including the phone app.
- **Emails → Templates**: GDEx asks people to type a 6-digit code, so each of these templates must include `{{ .Token }}`. Replace the message body of each with the text below (keep the subject or use the one shown).

**Magic Link** (used by "Email me a code"). Subject: `Your GDEx sign-in code`
```html
<h2>Your GDEx sign-in code</h2>
<p>Enter this code in Global Dermatology Exchange:</p>
<p style="font-size:28px;font-weight:bold;letter-spacing:6px">{{ .Token }}</p>
<p>It expires in one hour. If you didn't ask for it, you can ignore this email.</p>
```

**Confirm signup** (used when creating an account with a password). Subject: `Confirm your GDEx account`
```html
<h2>Confirm your GDEx account</h2>
<p>Enter this code in Global Dermatology Exchange to confirm your email:</p>
<p style="font-size:28px;font-weight:bold;letter-spacing:6px">{{ .Token }}</p>
```

**Reset Password**. Subject: `Reset your GDEx password`
```html
<h2>Reset your GDEx password</h2>
<p>Enter this code in Global Dermatology Exchange, then choose a new password:</p>
<p style="font-size:28px;font-weight:bold;letter-spacing:6px">{{ .Token }}</p>
<p>If you didn't ask for this, you can ignore this email.</p>
```

**Email limits:** Supabase's built-in email sender only sends a few emails per hour and only for testing. Before inviting colleagues, set up a real email service under **Authentication → Emails → SMTP Settings** (for example Resend, Postmark or your institution's SMTP).

## 4. Start the server

Restart `node server/index.mjs`. On start it prints `data: supabase · sign-in: Supabase`. The first start on an empty database loads the six Gorgas cases and two welcome posts into Supabase.

## How it fits together

- The web and mobile apps sign in directly with Supabase Auth (publishable key) and send the sign-in token to the GDEx server with every request.
- The GDEx server checks the token with Supabase, applies all the rules (tokens, reviews, case of the day, forum), and reads and writes the tables with the secret key.
- Row Level Security is on for every table with no policies, so the publishable key cannot read or change data directly.
- New uploads go to the public `uploads` storage bucket (random file names). The Gorgas sample images are still served by the GDEx server from `server/samples/`.
- Run one server process per database: it keeps the data in memory and writes changes after each request.
