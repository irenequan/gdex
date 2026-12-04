# GDEx · Global Dermatology Exchange

Web and mobile apps for sharing de-identified dermatology and dermatopathology cases between partner sites: browse and filter the case library, submit cases, review them, practice on verified teaching cases, and earn tokens toward rewards.

```
server/   Node API (no dependencies): rules, Supabase sign-in checks, data in Supabase (or server/data offline)
supabase/ Database schema and setup steps for Supabase
web/      React + Vite + React Router web app
mobile/   Expo (SDK 58) + Expo Router app for iOS and Android
```

All three share one API, so a case submitted on a phone shows up on the web and the other way round.

## Requirements

Node 20 or newer. This Mac's system Node is v17, so Node 22 was installed to `~/.local/share/node22` without changing your PATH. Put it first in your shell before running anything:

```bash
export PATH="$HOME/.local/share/node22/bin:$PATH"
```

## Supabase (database and sign-in)

Sign-in and data use [Supabase](https://supabase.com). Follow [supabase/SETUP.md](supabase/SETUP.md) once: it covers the `.env` file (copy [.env.example](.env.example)), creating the tables, and the sign-in settings. Without `SUPABASE_SECRET_KEY` the server keeps data in `server/data/db.json`, but sign-in always needs `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`.

## Run

Each in its own terminal, from this folder:

```bash
npm run server
```

```bash
npm run web
```

```bash
npm run mobile
```

- Web: http://localhost:5173
- Mobile: scan the QR code with the **Expo Go** app (phone on the same Wi-Fi as this Mac), or press `w` for a browser preview. The app finds the API at `http://<this Mac's LAN IP>:4000` on its own. Set `EXPO_PUBLIC_API_URL` to point it somewhere else.

`npm run reset-data` (with the server stopped) resets the local `server/data` file; it does not touch Supabase.

## Put it online (Render + Netlify)

- **Server on Render** (free): Render → New → **Blueprint** → this repo. It reads [render.yaml](render.yaml); enter `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` and `GDEX_STAFF_EMAILS` when asked. Free services sleep when idle (first request then takes ~30 s).
- **Website on Netlify** (free): Netlify → Add new project → Import from GitHub → this repo. It reads [netlify.toml](netlify.toml); add the environment variable `API_URL` = your Render address (e.g. `https://gdex-api.onrender.com`). Netlify forwards `/api`, `/samples` and `/uploads` there.
- **Supabase**: Authentication → URL Configuration → Site URL = the Netlify address; add `https://<your-site>.netlify.app/**` to Redirect URLs.
- **Only one server per database**: once Render is live, don't run `npm run server` against the same Supabase project at the same time (or clear `SUPABASE_SECRET_KEY` in your local `.env` to use the local file).
- **Phone app** against the hosted server: start Expo with `EXPO_PUBLIC_API_URL=https://<your-service>.onrender.com npm run mobile`.

## Trying the flow

Sign in with an email and password; "New here? Create an account" makes one. New accounts then create a profile (name, one or more roles, institution, country). Editor and Dermatopathology attending permissions only take effect for emails listed in `GDEX_STAFF_EMAILS` in `.env`. To set a password on an existing account without email (for example one made earlier with an email link), run `node scripts/set-password.mjs <email>` from the project root and type the new password when asked.

1. A **Clinician** submits a case. It waits in *Editor check*.
2. An **Editor** or **Dermatopathology attending** accepts it (submitter +5). An attending can later verify the diagnosis (+5 for the attending, +2 for each reviewer whose diagnosis matches) and send it to grand rounds (submitter +2).
3. **Fellows, residents and students** review open cases (+3). Other reviewers' answers stay hidden until you submit your own.
4. **Practice cases** (verified and teaching-file cases) hide the answer until you submit (+1, +2 more if you match) or choose *Skip and show answer*.
5. **Case of the day**: one verified or teaching case per day, the same for everyone (changes at midnight UTC). Solving it earns a +2 bonus on top of the practice tokens, builds a daily streak (+5 every 7 days in a row), and shows how many people solved it and the longest current streaks. It appears at the top of the Library and Review screens.
6. Spend tokens under **Profile**: Advanced case set (20), One-on-one mentorship (100), Dermatoscope (250).

The library starts with six teaching cases adapted from the [Gorgas Course 2026 case blog](https://www.uab.edu/medicine/gorgas/cases-blog/2026), each linking back to its source page. The review queue starts empty until someone submits a case. The sample people and token balances are fictional.

## Branding

Logo concept C, the "reversed microscope G": the microscope's arm forms the G of GDEx, with a pink globe at its center. Colors: night #251C30, pink #D1628F, lilac #C0AFEB; the wordmark is Poppins Bold, the interface is Outfit. The mark is drawn as SVG in `web/src/components/Logo.tsx` and `mobile/src/components/ui.tsx`; the app icon, splash and favicons are in `web/public/favicon.svg` and `mobile/assets/images/`.

## Community forum

The **Forum** (web nav and a mobile tab) lets anyone with a profile start a post (title, topic, text, and optionally a linked case) and comment on posts. Topics: Case discussion, Question, Resources, Events, General. Posts are sorted by latest activity and searchable. Authors and editors can delete posts and comments. A post linked to a practice case you haven't solved is hidden behind a spoiler warning. The API is `GET/POST /api/forum`, `GET /api/forum/:id`, `POST /api/forum/:id/comments`, and `POST …/delete` for removal.

## Sample images

The six Gorgas Course 2026 cases (2026-1, 2, 3, 6, 7 and 8) use the lettered panels from the UAB Gorgas cases blog, cut into separate images in `server/samples/` (`gorgas-2026-<case>-<panel>.jpg`) and credited to Universidad Peruana Cayetano Heredia. Histology, stains and culture go in the H&E rail; panels that give the diagnosis away (the spider in 2026-1, the post-treatment photos in 2026-6) are left out. Cases 2026-1 and 2026-7 have no H&E on the blog. Panels are wired up in `G_IMAGES` in `server/seed.mjs`; existing databases pick them up on the next API start.

These images are for this pilot only: get UPCH / Gorgas Course permission before showing them to anyone outside your team.

## Not done yet

A working email service (Supabase SMTP settings) so new accounts can confirm their email and forgotten passwords can be reset by email, a business associate agreement before any patient data, push notifications, and app-store builds (`npx eas-cli build` from `mobile/`). Uploaded images are not scanned for identifying details: the de-identification checklist relies on the submitter.
