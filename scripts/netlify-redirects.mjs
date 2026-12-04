// Writes web/public/_redirects for Netlify from the API_URL environment variable:
// proxy the API paths to the GDEx server, and send every other path to the React app.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const api = (process.env.API_URL || '').trim().replace(/\/+$/, '');
if (!/^https:\/\/\S+$/.test(api)) {
  console.error('API_URL must be set to the GDEx server address, e.g. https://gdex-api.onrender.com');
  process.exit(1);
}
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web', 'public', '_redirects');
fs.writeFileSync(out, [
  `/api/*      ${api}/api/:splat      200`,
  `/samples/*  ${api}/samples/:splat  200`,
  `/uploads/*  ${api}/uploads/:splat  200`,
  `/*          /index.html            200`,
  '',
].join('\n'));
console.log(`Wrote ${out} (API at ${api})`);
