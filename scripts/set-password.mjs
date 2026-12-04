// Sets (or resets) the password of an existing GDEx account and marks its email confirmed,
// without sending any email. Use it for accounts made with an email link, or when reset emails
// don't arrive. Run from the project root (it reads SUPABASE_URL and SUPABASE_SECRET_KEY from .env):
//
//   node scripts/set-password.mjs someone@example.org
//
// It asks for the new password in the terminal (the characters aren't shown).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

if (typeof fetch !== 'function') {
  console.error(`This script needs Node 18 or newer (this is ${process.version}). On this Mac run:\n  ~/.local/share/node22/bin/node scripts/set-password.mjs <email>`);
  process.exit(1);
}

// Read .env by hand (process.loadEnvFile needs Node 20.12+). Values already in the environment win.
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
try {
  for (const line of fs.readFileSync(path.join(root, '.env'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
} catch { /* no .env: use the environment as is */ }

const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const key = process.env.SUPABASE_SECRET_KEY || '';
const email = (process.argv[2] || '').trim().toLowerCase();
if (!url || !key) { console.error('SUPABASE_URL and SUPABASE_SECRET_KEY must be set in .env'); process.exit(1); }
if (!email.includes('@')) { console.error('Usage: node scripts/set-password.mjs someone@example.org'); process.exit(1); }

const headers = { apikey: key, 'Content-Type': 'application/json' };
if (!key.startsWith('sb_secret_')) headers.Authorization = `Bearer ${key}`;

async function findUser() {
  for (let page = 1; page < 100; page++) {
    const r = await fetch(`${url}/auth/v1/admin/users?page=${page}&per_page=200`, { headers });
    if (!r.ok) throw new Error(`Supabase answered ${r.status}: ${await r.text()}`);
    const { users = [] } = await r.json();
    const hit = users.find((u) => (u.email || '').toLowerCase() === email);
    if (hit || users.length < 200) return hit;
  }
}

function askHidden(prompt) {
  return new Promise((resolve) => {
    const { stdin, stdout } = process;
    stdout.write(prompt);
    let value = '';
    stdin.setRawMode?.(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    const onData = (ch) => {
      for (const c of ch) {
        if (c === '\r' || c === '\n') { stdin.setRawMode?.(false); stdin.pause(); stdin.off('data', onData); stdout.write('\n'); return resolve(value); }
        if (c === '\u0003') { stdout.write('\n'); process.exit(130); }
        if (c === '\u007f' || c === '\b') value = value.slice(0, -1); else value += c;
      }
    };
    stdin.on('data', onData);
  });
}

const user = await findUser();
if (!user) { console.error(`No account with that email. Create one on the sign-in page instead.`); process.exit(1); }

const pw = await askHidden('New password (at least 8 characters): ');
if (pw.length < 8) { console.error('Too short; nothing changed.'); process.exit(1); }
if (await askHidden('Type it again: ') !== pw) { console.error('The two passwords differ; nothing changed.'); process.exit(1); }

const r = await fetch(`${url}/auth/v1/admin/users/${user.id}`, { method: 'PUT', headers, body: JSON.stringify({ password: pw, email_confirm: true }) });
if (!r.ok) { console.error(`Supabase answered ${r.status}: ${await r.text()}`); process.exit(1); }
console.log('Password set. Sign in with this email and the new password.');
