// Persistence for the GDEx server.
// The server keeps the whole dataset in memory (it is small) and, after each request,
// writes what changed. Two backends:
//   - Supabase (SUPABASE_URL + SUPABASE_SECRET_KEY set): one Postgres table per collection,
//     see supabase/schema.sql. Rows are { id, doc }, where doc is the record as JSON.
//   - Local JSON file (server/data/db.json): for working offline.
// Run a single server process per database: two processes would overwrite each other.
import fs from 'node:fs';
import path from 'node:path';

// collection in memory -> table, and how to derive each row's id
const COLLECTIONS = {
  users: { table: 'profiles', key: (r) => r.id },
  cases: { table: 'cases', key: (r) => r.id },
  ledger: { table: 'ledger', key: (r) => r.id },
  redemptions: { table: 'redemptions', key: (r) => r.id },
  reveals: { table: 'reveals', key: (r) => `${r.userId}:${r.caseId}` },
  dailies: { table: 'dailies', key: (r) => `${r.userId}:${r.date}:${r.caseId}` },
  posts: { table: 'posts', key: (r) => r.id },
};
const PINS_TABLE = 'daily_pins';

/** Rows per table for a db object: Map<table, Map<id, json>> */
function rowsOf(db) {
  const out = new Map();
  for (const [name, { table, key }] of Object.entries(COLLECTIONS)) {
    out.set(table, new Map((db[name] ?? []).map((r) => [key(r), JSON.stringify(r)])));
  }
  out.set(PINS_TABLE, new Map(Object.entries(db.dailyPins ?? {}).map(([date, caseId]) => [date, JSON.stringify({ caseId })])));
  return out;
}

export function localStore(file) {
  return {
    kind: 'local',
    async load() {
      return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
    },
    async persist(db) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(db, null, 2));
    },
    uploadImage: null,
  };
}

export function supabaseStore({ url, secretKey }) {
  const base = url.replace(/\/+$/, '');
  const headers = { apikey: secretKey, 'Content-Type': 'application/json' };
  let snapshot = new Map();

  async function rest(pathAndQuery, init = {}) {
    const res = await fetch(`${base}/rest/v1/${pathAndQuery}`, { ...init, headers: { ...headers, ...init.headers } });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Supabase ${init.method ?? 'GET'} ${pathAndQuery.split('?')[0]} failed (${res.status}): ${text.slice(0, 300)}`);
    }
    return res;
  }

  async function readTable(table) {
    const rows = [];
    for (let from = 0; ; from += 1000) {
      const res = await rest(`${table}?select=id,doc&order=id`, { headers: { Range: `${from}-${from + 999}`, 'Range-Unit': 'items' } });
      const page = await res.json();
      rows.push(...page);
      if (page.length < 1000) return rows;
    }
  }

  return {
    kind: 'supabase',
    async load() {
      const db = {};
      for (const [name, { table }] of Object.entries(COLLECTIONS)) db[name] = (await readTable(table)).map((r) => r.doc);
      db.dailyPins = Object.fromEntries((await readTable(PINS_TABLE)).map((r) => [r.id, r.doc.caseId]));
      snapshot = rowsOf(db);
      return db.users.length || db.cases.length ? db : null;
    },
    async persist(db) {
      const next = rowsOf(db);
      for (const [table, rows] of next) {
        const before = snapshot.get(table) ?? new Map();
        const changed = [...rows].filter(([id, json]) => before.get(id) !== json).map(([id, json]) => ({ id, doc: JSON.parse(json), updated_at: new Date().toISOString() }));
        const removed = [...before.keys()].filter((id) => !rows.has(id));
        for (let i = 0; i < changed.length; i += 500) {
          await rest(table, { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(changed.slice(i, i + 500)) });
        }
        for (let i = 0; i < removed.length; i += 100) {
          const list = removed.slice(i, i + 100).map((id) => `"${id.replace(/["\\]/g, '\\$&')}"`).join(',');
          await rest(`${table}?id=in.(${encodeURIComponent(list)})`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
        }
        snapshot.set(table, rows);
      }
    },
    /** Upload to the public 'uploads' bucket; returns the public URL. */
    async uploadImage(name, buf, mime) {
      const res = await fetch(`${base}/storage/v1/object/uploads/${name}`, {
        method: 'POST',
        // New-style sb_secret_ keys go in the apikey header only (they are not JWTs).
        headers: { apikey: secretKey, 'Content-Type': mime, 'x-upsert': 'false' },
        body: buf,
      });
      if (!res.ok) throw new Error(`Supabase upload failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
      return `${base}/storage/v1/object/public/uploads/${name}`;
    },
  };
}
