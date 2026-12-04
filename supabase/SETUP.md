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

- **Sign In / Providers → Email**: Email enabled. GDEx signs people in with an email and password.
  - **Confirm email off**: new accounts can sign in straight away and no email is needed. Anyone can then register with any address, so don't put an email in `GDEX_STAFF_EMAILS` before that person has created their account.
  - **Confirm email on**: new accounts must click a confirmation link first. Only turn this on once emails are delivered reliably (see the email note below).
- **URL Configuration**: **Site URL** is the website's address (`https://gdex.netlify.app`, or `http://localhost:5173` when testing on your Mac). Under **Redirect URLs** add `https://gdex.netlify.app/**` and `http://localhost:5173/**`. Confirmation and password-reset links go back to these addresses.

To give an existing account a password without email (for example one made with an email link earlier), run `node scripts/set-password.mjs <email>` from the project root and type the password when asked. It also marks the email confirmed.

**Email limits:** Supabase's built-in email sender only sends a few emails per hour and only for testing. Resend's test sender (`onboarding@resend.dev`) only delivers to the email of the Resend account owner; to email anyone else, verify a domain in Resend. Before inviting colleagues, set up a real email service under **Authentication → Emails → SMTP Settings** (for example Resend, Postmark or your institution's SMTP).

## 4. Start the server

Restart `node server/index.mjs`. On start it prints `data: supabase · sign-in: Supabase`. The first start on an empty database loads the six Gorgas cases and two welcome posts into Supabase.

## How it fits together

- The web and mobile apps sign in directly with Supabase Auth (publishable key) and send the sign-in token to the GDEx server with every request.
- The GDEx server checks the token with Supabase, applies all the rules (tokens, reviews, case of the day, forum), and reads and writes the tables with the secret key.
- Row Level Security is on for every table with no policies, so the publishable key cannot read or change data directly.
- New uploads go to the public `uploads` storage bucket (random file names). The Gorgas sample images are still served by the GDEx server from `server/samples/`.
- Run one server process per database: it keeps the data in memory and writes changes after each request.
