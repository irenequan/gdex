// GDEx API: a small Node server with a JSON file store.
// Run: node server/index.mjs   (PORT defaults to 4000)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import * as seed from './seed.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const UPLOAD_DIR = path.join(__dirname, 'uploads');
const SAMPLE_DIR = path.join(__dirname, 'samples');
const PORT = Number(process.env.PORT || 4000);
const MAX_BODY = 30 * 1024 * 1024;
const DB_VERSION = 2;

export const TOKENS = { caseAccepted: 5, review: 3, practice: 1, match: 2, verify: 5, grandRounds: 2, daily: 2, streakWeek: 5 };

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

function freshDb() {
  return JSON.parse(JSON.stringify({ version: DB_VERSION, users: seed.users, cases: seed.cases, ledger: seed.ledger, redemptions: [], reveals: [], dailies: [], posts: seed.posts }));
}
let db = fs.existsSync(DB_FILE) ? JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) : freshDb();
if (db.version !== DB_VERSION) db = freshDb();
if (!db.dailies) db.dailies = [];
if (!db.dailyPins) db.dailyPins = {};
if (!db.posts) db.posts = JSON.parse(JSON.stringify(seed.posts));
// The illustrative community cases (c1–c6) were removed from the seed: drop them from existing databases too.
const REMOVED_SAMPLES = new Set(['c1', 'c2', 'c3', 'c4', 'c5', 'c6']);
db.cases = db.cases.filter((c) => !REMOVED_SAMPLES.has(c.id));
db.reveals = db.reveals.filter((r) => !REMOVED_SAMPLES.has(r.caseId));
// Bring sample images added to the seed into an existing database without resetting it.
for (const sc of seed.cases) {
  const c = db.cases.find((x) => x.id === sc.id);
  if (!c) continue;
  c.captions ??= {};
  c.imageCredit ??= '';
  if (sc.clinicalImages.length && !c.clinicalImages.length && !c.histoImages.length) {
    Object.assign(c, { clinicalImages: sc.clinicalImages, histoImages: sc.histoImages, captions: sc.captions, imageCredit: sc.imageCredit, distribution: sc.distribution });
  }
}
const save = () => fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
save();

// ---------- helpers ----------
const id = (p) => `${p}-${crypto.randomBytes(5).toString('hex')}`;
const balance = (userId) => db.ledger.filter((l) => l.userId === userId).reduce((s, l) => s + l.amount, 0);
const award = (userId, amount, reason, caseId) =>
  db.ledger.push({ id: id('l'), userId, amount, reason, caseId: caseId ?? null, at: new Date().toISOString() });
const userById = (uid) => db.users.find((u) => u.id === uid);
const isAttending = (u) => !!u?.roles.includes('Dermatopathology attending');
const isEditor = (u) => isAttending(u) || !!u?.roles.includes('Editor');
const publicUser = (u) => u && {
  id: u.id, name: u.name, roles: u.roles, institution: u.institution, region: u.region,
  tokens: balance(u.id), canVerify: isAttending(u), canAccept: isEditor(u),
};
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const diagnosisMatches = (a, b) => {
  const x = norm(a), y = norm(b);
  return !!x && !!y && (x === y || x.includes(y) || y.includes(x));
};
const isPractice = (c) => c.status === 'verified' || c.status === 'teaching';
const revealed = (c, me) => !!me && db.reveals.some((r) => r.userId === me.id && r.caseId === c.id);

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const need = (cond, status, msg) => { if (!cond) throw new HttpError(status, msg); };
const needMe = (me) => need(me, 401, 'Create a profile to continue');

const cleanList = (v) => (Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : []);
function validateProfile(b) {
  const name = String(b?.name || '').trim();
  const institution = String(b?.institution || '').trim();
  const roles = cleanList(b?.roles).filter((r) => seed.ROLES.includes(r));
  need(name.length >= 2, 400, 'Add your name');
  need(roles.length > 0, 400, 'Choose at least one role');
  need(institution.length >= 2, 400, 'Add your institution');
  return { name, roles, institution, region: String(b?.region || '').trim() };
}

// ---------- case of the day ----------
// One verified or teaching case per UTC day, the same for everyone.
const DAY = 86400000;
const dayKey = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
const dailyPool = () => db.cases.filter(isPractice).sort((a, b) => a.id.localeCompare(b.id));
function dailyCaseFor(key) {
  const pinned = db.dailyPins?.[key] && db.cases.find((c) => c.id === db.dailyPins[key] && isPractice(c));
  if (pinned) return pinned;
  const pool = dailyPool();
  if (!pool.length) return null;
  const n = Math.floor(Date.parse(`${key}T00:00:00Z`) / DAY);
  return pool[((n * 7) % pool.length + pool.length) % pool.length];
}
const isDailyToday = (c) => dailyCaseFor(dayKey())?.id === c.id;
/** Consecutive days answered, ending today (or yesterday, if today isn't done yet). */
function streakOf(userId) {
  const days = new Set(db.dailies.filter((d) => d.userId === userId).map((d) => d.date));
  let t = Date.now();
  if (!days.has(dayKey(t))) t -= DAY;
  let n = 0;
  while (days.has(dayKey(t))) { n++; t -= DAY; }
  return n;
}
function bestStreakOf(userId) {
  const days = [...new Set(db.dailies.filter((d) => d.userId === userId).map((d) => d.date))].sort();
  let best = 0, run = 0, prev = null;
  for (const d of days) {
    run = prev && Date.parse(d) - Date.parse(prev) === DAY ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}
function recordDaily(c, me, matched) {
  const date = dayKey();
  if (!isDailyToday(c) || db.dailies.some((d) => d.userId === me.id && d.date === date && d.caseId === c.id)) return;
  db.dailies.push({ userId: me.id, date, caseId: c.id, matched, at: new Date().toISOString() });
  award(me.id, TOKENS.daily, 'Case of the day', c.id);
  const streak = streakOf(me.id);
  if (streak > 0 && streak % 7 === 0) award(me.id, TOKENS.streakWeek, `${streak}-day streak`, c.id);
}
// Sample history so the leaderboard isn't empty on a fresh install.
if (!db.dailies.length) {
  for (const [userId, days] of [['nu-attending', 12], ['lima-clinician', 8], ['rdtc-resident', 5], ['kem-clinician', 3]]) {
    for (let i = 1; i <= days; i++) {
      const date = dayKey(Date.now() - i * DAY);
      db.dailies.push({ userId, date, caseId: dailyCaseFor(date)?.id ?? null, matched: i % 3 !== 0, at: `${date}T12:00:00.000Z` });
    }
  }
  save();
}

// ---------- case views ----------
const mediaOf = (c) => [
  c.dermoscopy && 'Dermoscopy',
  c.clinicalImages.length > 0 && 'Clinical images',
  c.histoImages.length > 0 && 'Histology images',
  !!c.wsiLink && 'Whole-slide link',
].filter(Boolean);
const stainsOf = (c) => String(c.stains || '').split(',').map((s) => s.trim()).filter(Boolean);
const sourceOf = (c) => (c.source ? 'Gorgas Course' : 'Community');

// Every filterable attribute, derived from the case itself.
const FACETS = {
  region: (c) => [c.region],
  institution: (c) => [c.site],
  category: (c) => [c.category],
  status: (c) => [c.status],
  fitz: (c) => [c.fitzpatrick],
  age: (c) => [c.ageRange],
  sex: (c) => [c.sex],
  site: (c) => c.distribution,
  stain: stainsOf,
  media: mediaOf,
  source: (c) => [sourceOf(c)],
};

function caseSummary(c) {
  return {
    id: c.id, title: c.title, category: c.category, fitzpatrick: c.fitzpatrick, status: c.status,
    site: c.site, region: c.region, ageRange: c.ageRange, sex: c.sex, dermoscopy: c.dermoscopy,
    reviewCount: c.reviews.length, colors: c.colors, program: c.program, source: c.source,
    thumb: { clinical: c.clinicalImages[0] ?? null, histo: c.histoImages[0] ?? null },
    createdAt: c.createdAt,
  };
}

const reviewerLabel = (u) => (u ? `${u.name} · ${u.roles[0]}` : 'Reviewer');

function caseDetail(c, me) {
  const submitter = userById(c.submitterId);
  const myReview = c.reviews.find((r) => r.userId === me?.id) ?? null;
  const owner = !!me && c.submitterId === me.id;
  const seesAll = !!myReview || owner || isAttending(me) || (isPractice(c) && revealed(c, me));
  const answerHidden = isPractice(c) && !seesAll;
  return {
    ...caseSummary(c),
    history: c.history, distribution: c.distribution,
    clinicalImages: c.clinicalImages, histoImages: c.histoImages, captions: c.captions ?? {}, imageCredit: c.imageCredit ?? '',
    wsiLink: c.wsiLink, stains: c.stains,
    differential: c.differential, question: c.question,
    submitter: submitter && { id: submitter.id, name: submitter.name, role: submitter.roles[0], institution: submitter.institution },
    verified: answerHidden ? null : c.verified,
    answerHidden,
    practice: isPractice(c),
    daily: isDailyToday(c),
    reviewsVisible: seesAll,
    myReviewId: myReview?.id ?? null,
    revealed: revealed(c, me),
    reviews: c.reviews.map((r) => {
      const who = { id: r.id, reviewer: reviewerLabel(userById(r.userId)), createdAt: r.createdAt };
      return seesAll ? { ...r, ...who } : { ...who, hidden: true };
    }),
  };
}

function profileStats(u) {
  const mine = db.cases.flatMap((c) => c.reviews.filter((r) => r.userId === u.id));
  return {
    submitted: db.cases.filter((c) => c.submitterId === u.id).length,
    reviews: mine.length,
    matched: mine.filter((r) => r.matched === true).length,
    scored: mine.filter((r) => r.matched !== undefined).length,
  };
}

// ---------- routing ----------
const routes = [];
const route = (method, pattern, handler) => {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => (keys.push(k), '([^/]+)')) + '$');
  routes.push({ method, re, keys, handler });
};

route('GET', '/api/health', () => ({ ok: true }));
route('GET', '/api/config', () => ({ tokens: TOKENS, roles: seed.ROLES }));
route('GET', '/api/rewards', () => seed.rewards);
route('GET', '/api/users', () => db.users.map(publicUser));

route('POST', '/api/users', ({ body }) => {
  const p = validateProfile(body);
  const u = { id: id('u'), ...p, createdAt: new Date().toISOString() };
  db.users.push(u);
  save();
  return publicUser(u);
});

route('GET', '/api/me', ({ me }) => {
  needMe(me);
  return { ...publicUser(me), stats: profileStats(me), ledger: db.ledger.filter((l) => l.userId === me.id).reverse() };
});

route('POST', '/api/me', ({ me, body }) => {
  needMe(me);
  Object.assign(me, validateProfile(body));
  save();
  return publicUser(me);
});

route('GET', '/api/cases', ({ query, me }) => {
  const visible = db.cases.filter((c) => c.status !== 'pending' || c.submitterId === me?.id || isEditor(me));

  // Facet options come from all visible cases, with counts.
  const facets = {};
  for (const [key, get] of Object.entries(FACETS)) {
    const counts = new Map();
    for (const c of visible) for (const v of new Set(get(c))) if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
    facets[key] = [...counts].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
  }

  const q = norm(query.get('q'));
  const fitzGroups = { 'I–II': ['I', 'II'], 'III–IV': ['III', 'IV'], 'V–VI': ['V', 'VI'] };
  let list = visible.filter((c) => {
    for (const key of Object.keys(FACETS)) {
      const want = query.get(key);
      if (!want) continue;
      const have = FACETS[key](c);
      // media accepts several values, all required
      const wants = key === 'media' ? want.split(',') : key === 'fitz' && fitzGroups[want] ? fitzGroups[want] : [want];
      const ok = key === 'media' ? wants.every((w) => have.includes(w)) : wants.some((w) => have.includes(w));
      if (!ok) return false;
    }
    if (q) {
      const hay = norm([c.title, c.history, c.category, c.differential, c.question, `fitzpatrick ${c.fitzpatrick}`, c.site, c.region, c.stains, c.program, c.distribution.join(' ')].join(' '));
      if (!q.split(' ').every((w) => hay.includes(w))) return false;
    }
    return true;
  });

  const sort = query.get('sort') || 'newest';
  list.sort((a, b) =>
    sort === 'reviews' ? b.reviews.length - a.reviews.length || b.createdAt.localeCompare(a.createdAt)
      : sort === 'oldest' ? a.createdAt.localeCompare(b.createdAt)
        : b.createdAt.localeCompare(a.createdAt));

  return {
    total: visible.length,
    sites: new Set(visible.map((c) => c.site)).size,
    facets,
    cases: list.map(caseSummary),
  };
});

route('GET', '/api/review-queue', ({ me }) => {
  needMe(me);
  const untouched = (c) => c.submitterId !== me.id && !c.reviews.some((r) => r.userId === me.id) && !revealed(c, me);
  const byAge = (a, b) => a.createdAt.localeCompare(b.createdAt);
  return {
    cases: db.cases.filter((c) => c.status === 'open' && untouched(c)).sort(byAge).map(caseSummary),
    practice: db.cases.filter((c) => isPractice(c) && untouched(c)).sort(byAge).map(caseSummary),
    pendingAcceptance: isEditor(me) ? db.cases.filter((c) => c.status === 'pending').map(caseSummary) : [],
  };
});

route('GET', '/api/daily', ({ me }) => {
  needMe(me);
  const date = dayKey();
  const c = dailyCaseFor(date);
  need(c, 404, 'No case of the day yet');
  const mine = db.dailies.find((d) => d.userId === me.id && d.date === date && d.caseId === c.id);
  const myReview = c.reviews.find((r) => r.userId === me.id);
  const today = db.dailies.filter((d) => d.date === date && d.caseId === c.id);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = dayKey(Date.now() - (6 - i) * DAY);
    const e = db.dailies.find((x) => x.userId === me.id && x.date === d);
    return { date: d, answered: !!e, matched: e ? !!e.matched : null };
  });
  const leaderboard = db.users
    .map((u) => ({ id: u.id, name: u.name, institution: u.institution, streak: streakOf(u.id) }))
    .filter((x) => x.streak > 0).sort((a, b) => b.streak - a.streak || a.name.localeCompare(b.name)).slice(0, 5);
  return {
    date,
    case: caseSummary(c),
    status: mine ? 'answered' : myReview ? 'reviewed-before' : revealed(c, me) ? 'revealed' : 'todo',
    matched: mine ? !!mine.matched : myReview ? !!myReview.matched : null,
    streak: streakOf(me.id),
    best: bestStreakOf(me.id),
    week,
    players: today.length,
    matchedPct: today.length ? Math.round((100 * today.filter((d) => d.matched).length) / today.length) : null,
    leaderboard,
    bonus: { daily: TOKENS.daily, streakWeek: TOKENS.streakWeek },
    nextAt: new Date(Date.parse(`${date}T00:00:00Z`) + DAY).toISOString(),
  };
});

// Editors can pin a verified or teaching case as the case of the day (today by default).
route('POST', '/api/daily', ({ me, body }) => {
  needMe(me);
  need(isEditor(me), 403, 'Only editors can choose the case of the day');
  const c = db.cases.find((x) => x.id === body?.caseId);
  need(c, 404, 'Case not found');
  need(isPractice(c), 400, 'Only verified or teaching cases can be the case of the day');
  const date = /^\d{4}-\d{2}-\d{2}$/.test(body?.date ?? '') ? body.date : dayKey();
  db.dailyPins[date] = c.id;
  save();
  return { date, caseId: c.id };
});

route('GET', '/api/cases/:id', ({ params, me }) => {
  const c = db.cases.find((x) => x.id === params.id);
  need(c, 404, 'Case not found');
  return caseDetail(c, me);
});

route('POST', '/api/cases', ({ body, me }) => {
  needMe(me);
  const b = body || {};
  need(String(b.title || '').trim(), 400, 'Add a short case title');
  need(String(b.history || '').trim(), 400, 'Add the clinical history');
  need(b.deidentified?.noFaces && b.deidentified?.noIdentifiers && b.deidentified?.consent, 400, 'Complete all three de-identification checks before submitting');
  const palette = [['#c9b3a8', '#b9a4cf'], ['#b89f93', '#a993c9'], ['#a88f83', '#bba7d6'], ['#d6c3bb', '#c4b3db']];
  const [clin, he] = palette[db.cases.length % palette.length];
  const c = {
    id: id('c'),
    title: String(b.title).trim(),
    ageRange: b.ageRange || '18–39', sex: b.sex || 'Not stated', fitzpatrick: b.fitzpatrick || 'Not stated',
    category: b.category || 'Inflammatory',
    history: String(b.history).trim(),
    distribution: cleanList(b.distribution),
    clinicalImages: cleanList(b.clinicalImages),
    histoImages: cleanList(b.histoImages),
    dermoscopy: !!b.dermoscopy, wsiLink: String(b.wsiLink || ''), stains: String(b.stains || ''),
    differential: String(b.differential || ''), question: String(b.question || ''), program: '', source: null,
    submitterId: me.id, site: me.institution, region: me.region,
    status: 'pending', colors: { clin, he },
    createdAt: new Date().toISOString(), verified: null, reviews: [],
  };
  db.cases.push(c);
  save();
  return caseDetail(c, me);
});

route('POST', '/api/cases/:id/accept', ({ params, me }) => {
  needMe(me);
  need(isEditor(me), 403, 'Only an editor or attending can accept cases');
  const c = db.cases.find((x) => x.id === params.id);
  need(c, 404, 'Case not found');
  need(c.status === 'pending', 400, 'This case has already been accepted');
  c.status = 'open';
  award(c.submitterId, TOKENS.caseAccepted, 'Case accepted', c.id);
  save();
  return caseDetail(c, me);
});

route('POST', '/api/cases/:id/reviews', ({ params, me, body }) => {
  needMe(me);
  const c = db.cases.find((x) => x.id === params.id);
  need(c, 404, 'Case not found');
  need(c.status === 'open' || isPractice(c), 400, 'This case is not open for review yet');
  need(c.submitterId !== me.id, 400, 'You cannot review your own case');
  need(!c.reviews.some((r) => r.userId === me.id), 400, 'You have already reviewed this case');
  need(!revealed(c, me), 400, 'You already viewed the answer for this case');
  const b = body || {};
  need(String(b.diagnosis || '').trim(), 400, 'Add your favored diagnosis');
  const r = {
    id: id('r'), userId: me.id,
    reviewingAs: seed.ROLES.includes(b.reviewingAs) ? b.reviewingAs : me.roles[0],
    pattern: String(b.pattern || ''), findings: String(b.findings || ''),
    stains: cleanList(b.stains),
    diagnosis: String(b.diagnosis).trim(), differential: String(b.differential || ''),
    teachingPoint: String(b.teachingPoint || ''),
    confidence: Math.min(5, Math.max(1, Number(b.confidence) || 3)),
    createdAt: new Date().toISOString(),
  };
  c.reviews.push(r);
  if (isPractice(c)) {
    award(me.id, TOKENS.practice, 'Practiced a teaching case', c.id);
    r.matched = diagnosisMatches(r.diagnosis, c.verified?.diagnosis);
    if (r.matched) award(me.id, TOKENS.match, 'Diagnosis matched the verified answer', c.id);
    recordDaily(c, me, r.matched);
  } else {
    award(me.id, TOKENS.review, 'Reviewed a case', c.id);
  }
  save();
  return caseDetail(c, me);
});

route('POST', '/api/cases/:id/reveal', ({ params, me }) => {
  needMe(me);
  const c = db.cases.find((x) => x.id === params.id);
  need(c, 404, 'Case not found');
  need(isPractice(c), 400, 'This case has no verified answer yet');
  if (!revealed(c, me)) db.reveals.push({ userId: me.id, caseId: c.id, at: new Date().toISOString() });
  save();
  return caseDetail(c, me);
});

route('POST', '/api/cases/:id/verify', ({ params, me, body }) => {
  needMe(me);
  need(isAttending(me), 403, 'Only an attending can verify a case');
  const c = db.cases.find((x) => x.id === params.id);
  need(c, 404, 'Case not found');
  need(c.status === 'open', 400, 'Only open cases can be verified');
  need(String(body?.diagnosis || '').trim(), 400, 'Add the verified diagnosis');
  c.verified = { diagnosis: body.diagnosis.trim(), teachingPoint: String(body.teachingPoint || ''), by: me.id, at: new Date().toISOString() };
  c.status = 'verified';
  award(me.id, TOKENS.verify, 'Verified a case', c.id);
  for (const r of c.reviews) {
    r.matched = diagnosisMatches(r.diagnosis, c.verified.diagnosis);
    if (r.matched) award(r.userId, TOKENS.match, 'Diagnosis matched the verified answer', c.id);
  }
  save();
  return caseDetail(c, me);
});

route('POST', '/api/cases/:id/grand-rounds', ({ params, me }) => {
  needMe(me);
  need(isAttending(me), 403, 'Only an attending can pick grand rounds cases');
  const c = db.cases.find((x) => x.id === params.id);
  need(c, 404, 'Case not found');
  need(c.status === 'verified', 400, 'Verify the case before adding it to the teaching file');
  c.status = 'teaching';
  award(c.submitterId, TOKENS.grandRounds, 'Case used at grand rounds', c.id);
  save();
  return caseDetail(c, me);
});

route('POST', '/api/redeem', ({ me, body }) => {
  needMe(me);
  const reward = seed.rewards.find((r) => r.id === body?.rewardId);
  need(reward, 404, 'Reward not found');
  const have = balance(me.id);
  need(have >= reward.cost, 400, `You need ${reward.cost - have} more tokens to qualify for this reward`);
  award(me.id, -reward.cost, `Redeemed: ${reward.title}`);
  db.redemptions.push({ id: id('x'), userId: me.id, rewardId: reward.id, at: new Date().toISOString() });
  save();
  return publicUser(me);
});

route('POST', '/api/uploads', ({ body, me }) => {
  needMe(me);
  const m = /^data:(image\/(png|jpe?g|webp|gif));base64,(.+)$/s.exec(body?.dataUrl || '');
  need(m, 400, 'Upload a JPG, PNG, WebP or GIF image');
  const buf = Buffer.from(m[3], 'base64');
  need(buf.length <= 15 * 1024 * 1024, 413, 'Images must be under 15 MB');
  const name = `${crypto.randomBytes(8).toString('hex')}.${m[2] === 'jpeg' ? 'jpg' : m[2]}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
  return { url: `/uploads/${name}` };
});

// ---------- community forum ----------
const author = (uid) => {
  const u = userById(uid);
  return u ? { id: u.id, name: u.name, role: u.roles[0] ?? '', institution: u.institution } : { id: uid, name: 'Former member', role: '', institution: '' };
};
const canModerate = (item, me) => !!me && (item.authorId === me.id || isEditor(me));
const lastActivity = (p) => p.comments.reduce((t, c) => (c.createdAt > t ? c.createdAt : t), p.createdAt);
const linkedCase = (caseId, me, isAuthor = false) => {
  const c = caseId && db.cases.find((x) => x.id === caseId);
  return c ? { id: c.id, title: c.title, practice: isPractice(c), solved: isAuthor || (!!me && (revealed(c, me) || c.reviews.some((r) => r.userId === me.id))) } : null;
};
const postSummary = (p, me) => ({
  id: p.id, title: p.title, topic: p.topic, excerpt: p.body.length > 220 ? `${p.body.slice(0, 217).trimEnd()}…` : p.body,
  author: author(p.authorId), createdAt: p.createdAt, lastActivity: lastActivity(p), commentCount: p.comments.length,
  case: linkedCase(p.caseId, me, p.authorId === me?.id),
});
const postDetail = (p, me) => ({
  ...postSummary(p, me), body: p.body, canDelete: canModerate(p, me),
  comments: p.comments.map((c) => ({ id: c.id, body: c.body, createdAt: c.createdAt, author: author(c.authorId), canDelete: canModerate(c, me) })),
});
const text = (v, label, min, max) => {
  const s = String(v ?? '').trim();
  need(s.length >= min, 400, min > 1 ? `${label} needs at least ${min} characters` : `Add ${label.toLowerCase()}`);
  need(s.length <= max, 400, `${label} must be under ${max} characters`);
  return s;
};
const findPost = (pid) => {
  const p = db.posts.find((x) => x.id === pid);
  need(p, 404, 'Post not found');
  return p;
};

route('GET', '/api/forum', ({ query, me }) => {
  needMe(me);
  const topic = query.get('topic') || '';
  const q = norm(query.get('q'));
  const posts = db.posts
    .filter((p) => !topic || p.topic === topic)
    .filter((p) => !q || norm(`${p.title} ${p.body} ${p.comments.map((c) => c.body).join(' ')}`).includes(q))
    .sort((a, b) => lastActivity(b).localeCompare(lastActivity(a)));
  const counts = Object.fromEntries(seed.FORUM_TOPICS.map((t) => [t, db.posts.filter((p) => p.topic === t).length]));
  return { topics: seed.FORUM_TOPICS, counts, total: db.posts.length, posts: posts.map((p) => postSummary(p, me)) };
});

route('GET', '/api/forum/:id', ({ params, me }) => {
  needMe(me);
  return postDetail(findPost(params.id), me);
});

route('POST', '/api/forum', ({ body, me }) => {
  needMe(me);
  const b = body || {};
  const topic = seed.FORUM_TOPICS.includes(b.topic) ? b.topic : 'General';
  let caseId = null;
  if (b.caseId) {
    const c = db.cases.find((x) => x.id === b.caseId);
    need(c && c.status !== 'pending', 400, 'That case cannot be linked');
    caseId = c.id;
  }
  const p = { id: id('fp'), authorId: me.id, topic, caseId, title: text(b.title, 'Title', 5, 140), body: text(b.body, 'Your post', 1, 5000), createdAt: new Date().toISOString(), comments: [] };
  db.posts.push(p);
  save();
  return postDetail(p, me);
});

route('POST', '/api/forum/:id/comments', ({ params, body, me }) => {
  needMe(me);
  const p = findPost(params.id);
  p.comments.push({ id: id('fc'), authorId: me.id, body: text(body?.body, 'A comment', 1, 3000), createdAt: new Date().toISOString() });
  save();
  return postDetail(p, me);
});

route('POST', '/api/forum/:id/delete', ({ params, me }) => {
  needMe(me);
  const p = findPost(params.id);
  need(canModerate(p, me), 403, 'Only the author or an editor can delete this post');
  db.posts = db.posts.filter((x) => x !== p);
  save();
  return { ok: true };
});

route('POST', '/api/forum/:id/comments/:cid/delete', ({ params, me }) => {
  needMe(me);
  const p = findPost(params.id);
  const c = p.comments.find((x) => x.id === params.cid);
  need(c, 404, 'Comment not found');
  need(canModerate(c, me), 403, 'Only the author or an editor can delete this comment');
  p.comments = p.comments.filter((x) => x !== c);
  save();
  return postDetail(p, me);
});

// ---------- server ----------
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' };

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(new HttpError(413, 'Request too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve(null);
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { reject(new HttpError(400, 'Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-User-Id');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }

  const url = new URL(req.url, 'http://x');

  if (req.method === 'GET' && (url.pathname.startsWith('/uploads/') || url.pathname.startsWith('/samples/'))) {
    const dir = url.pathname.startsWith('/samples/') ? SAMPLE_DIR : UPLOAD_DIR;
    const file = path.join(dir, path.basename(url.pathname));
    if (!fs.existsSync(file)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'public, max-age=31536000' });
    return fs.createReadStream(file).pipe(res);
  }

  const send = (status, data) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
  };

  try {
    for (const r of routes) {
      if (r.method !== req.method) continue;
      const m = r.re.exec(url.pathname);
      if (!m) continue;
      const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      const me = userById(req.headers['x-user-id']) ?? null;
      const body = req.method === 'POST' ? await readBody(req) : null;
      return send(200, await r.handler({ params, query: url.searchParams, body, me }));
    }
    send(404, { error: 'Not found' });
  } catch (e) {
    if (!(e instanceof HttpError)) console.error(e);
    send(e.status || 500, { error: e.status ? e.message : 'Server error' });
  }
});

server.listen(PORT, '0.0.0.0', () => console.log(`GDEx API on http://localhost:${PORT}`));
