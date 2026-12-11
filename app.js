// ── CFP Bracket Challenge — shared setup ──────────────────────────────
// Every page imports from this file: Firebase connection, admin check,
// the top nav, the sign-in guard, and Eastern-time helpers.

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js";
import { getDatabase, ref, get, update } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-database.js";

export const firebaseConfig = {
  apiKey:            "AIzaSyC9GV5CZ8Qc-90qAH9JA1W5dgEu-8Z3JNk",
  authDomain:        "cfp-bracket.firebaseapp.com",
  databaseURL:       "https://cfp-bracket-default-rtdb.firebaseio.com",
  projectId:         "cfp-bracket",
  storageBucket:     "cfp-bracket.firebasestorage.app",
  messagingSenderId: "959054760981",
  appId:             "1:959054760981:web:f7e6aa25003ec98f03121c"
};

export const app  = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db   = getDatabase(app);

// The admin is whoever signs in with this address AND a verified email.
// Google sign-in is always verified, so the admin should use Google.
// The database rules check exactly the same thing, so this can't be faked.
export const ADMIN_EMAIL = 'steven.goldburg@gmail.com';
export function isAdminUser(user) {
  return !!user && user.emailVerified === true &&
         (user.email || '').toLowerCase() === ADMIN_EMAIL;
}

// ── Small helpers ─────────────────────────────────────────────────────
export function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function toast(msg, type = 'success') {
  let el = document.getElementById('toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; document.body.appendChild(el); }
  el.textContent = msg;
  el.className = `toast ${type} show`;
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 3000);
}

// ── Eastern-time helpers (lock time is always entered/shown in ET) ────
function etOffsetMs(ms) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(ms));
  const p = {};
  parts.forEach(x => p[x.type] = x.value);
  const asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
  return asUTC - Math.floor(ms / 1000) * 1000;
}
// "2026-12-18T19:00" (meaning ET) → milliseconds
export function etInputToMs(str) {
  if (!str) return null;
  const naive = Date.parse(str.length === 16 ? str + ':00Z' : str + 'Z');
  if (isNaN(naive)) return null;
  return naive - etOffsetMs(naive);
}
// milliseconds → "2026-12-18T19:00" in ET (for <input type="datetime-local">)
export function msToEtInput(ms) {
  if (!ms) return '';
  return new Date(ms + etOffsetMs(ms)).toISOString().slice(0, 16);
}
// milliseconds → "Fri, Dec 18 · 7:00 PM ET"
export function formatET(ms) {
  if (!ms) return '—';
  const d = new Date(ms);
  const day  = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'America/New_York' });
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });
  return `${day} · ${time} ET`;
}

// ── Bracket structure ─────────────────────────────────────────────────
// Points per correct pick, by round.
export const ROUNDS = [
  { key: 'R1', name: 'First Round',   short: 'First Round', pts: 1 },
  { key: 'QF', name: 'Quarterfinals', short: 'Quarters',    pts: 1 },
  { key: 'SF', name: 'Semifinals',    short: 'Semis',       pts: 2 },
  { key: 'F',  name: 'Championship',  short: 'Final',       pts: 3 },
];
export const ROUND_PTS = Object.fromEntries(ROUNDS.map(r => [r.key, r.pts]));

// Every game in the bracket. A slot is either a seed ({seed: 5}) or the
// winner of an earlier game ({from: 'r1b'}). "home" = higher seed / top line.
export const GAME_DEFS = [
  { key: 'r1a', round: 'R1', home: { seed: 8 },     away: { seed: 9 } },
  { key: 'r1b', round: 'R1', home: { seed: 5 },     away: { seed: 12 } },
  { key: 'r1c', round: 'R1', home: { seed: 6 },     away: { seed: 11 } },
  { key: 'r1d', round: 'R1', home: { seed: 7 },     away: { seed: 10 } },
  { key: 'qfa', round: 'QF', home: { seed: 1 },     away: { from: 'r1a' } },
  { key: 'qfb', round: 'QF', home: { seed: 4 },     away: { from: 'r1b' } },
  { key: 'qfc', round: 'QF', home: { seed: 3 },     away: { from: 'r1c' } },
  { key: 'qfd', round: 'QF', home: { seed: 2 },     away: { from: 'r1d' } },
  { key: 'sfa', round: 'SF', home: { from: 'qfa' }, away: { from: 'qfb' } },
  { key: 'sfb', round: 'SF', home: { from: 'qfd' }, away: { from: 'qfc' } },
  { key: 'f',   round: 'F',  home: { from: 'sfa' }, away: { from: 'sfb' } },
];
export const GAME_KEYS = GAME_DEFS.map(g => g.key);
export const GAME_BY_KEY = Object.fromEntries(GAME_DEFS.map(g => [g.key, g]));

// Starting values for the admin page (the admin can edit / verify vs ESPN).
// 2026–27 bracket as announced Dec 6, 2026 (team IDs + times checked against ESPN Dec 10).
export const DEFAULT_TEAMS = {
  1:  { school: 'Georgia',     name: 'Georgia Bulldogs',          abbrev: 'UGA',  id: '61',   record: '12-1' },
  2:  { school: 'Utah',        name: 'Utah Utes',                 abbrev: 'UTAH', id: '254',  record: '13-0' },
  3:  { school: 'Notre Dame',  name: 'Notre Dame Fighting Irish', abbrev: 'ND',   id: '87',   record: '11-1' },
  4:  { school: 'Wake Forest', name: 'Wake Forest Demon Deacons', abbrev: 'WAKE', id: '154',  record: '12-1' },
  5:  { school: 'Texas',       name: 'Texas Longhorns',           abbrev: 'TEX',  id: '251',  record: '10-3' },
  6:  { school: 'Tennessee',   name: 'Tennessee Volunteers',      abbrev: 'TENN', id: '2633', record: '10-2' },
  7:  { school: 'Miami',       name: 'Miami Hurricanes',          abbrev: 'MIA',  id: '2390', record: '10-2' },
  8:  { school: 'BYU',         name: 'BYU Cougars',               abbrev: 'BYU',  id: '252',  record: '10-2' },
  9:  { school: 'Indiana',     name: 'Indiana Hoosiers',          abbrev: 'IU',   id: '84',   record: '11-2' },
  10: { school: 'Texas Tech',  name: 'Texas Tech Red Raiders',    abbrev: 'TTU',  id: '2641', record: '11-2' },
  11: { school: 'Iowa',        name: 'Iowa Hawkeyes',             abbrev: 'IOWA', id: '2294', record: '10-2' },
  12: { school: 'Boise State', name: 'Boise State Broncos',       abbrev: 'BSU',  id: '68',   record: '11-2' },
};
// Kickoffs in ET ("YYYY-MM-DDTHH:MM"), plus the bowl / site name.
export const DEFAULT_SCHEDULE = {
  r1a: { et: '2026-12-18T20:00', bowl: 'First Round · Provo, UT',         espnId: '401874295' },
  r1c: { et: '2026-12-19T12:00', bowl: 'First Round · Knoxville, TN',     espnId: '401874296' },
  r1b: { et: '2026-12-19T15:30', bowl: 'First Round · Austin, TX',        espnId: '401874297' },
  r1d: { et: '2026-12-19T19:30', bowl: 'First Round · Miami Gardens, FL', espnId: '401874298' },
  qfd: { et: '2026-12-30T19:30', bowl: 'Fiesta Bowl',                     espnId: '401874299' },
  qfc: { et: '2027-01-01T12:00', bowl: 'Cotton Bowl',                     espnId: '401874320' },
  qfa: { et: '2027-01-01T16:00', bowl: 'Peach Bowl',                      espnId: '401874342' },
  qfb: { et: '2027-01-01T20:00', bowl: 'Rose Bowl',                       espnId: '401874321' },
  sfa: { et: '2027-01-14T19:30', bowl: 'Orange Bowl',                     espnId: '401874300' },
  sfb: { et: '2027-01-15T19:30', bowl: 'Sugar Bowl',                      espnId: '401874301' },
  f:   { et: '2027-01-25T19:30', bowl: 'National Championship · Las Vegas', espnId: '401874322' },
};
// ESPN scoreboard for the whole college postseason (all CFP games are in
// "week 1" of the postseason). Note: ESPN rejects date *ranges* (HTTP 400).
export const ESPN_POSTSEASON_URL =
  'https://site.api.espn.com/apis/site/v2/sports/football/college-football/scoreboard?seasontype=3&week=1&groups=80&limit=200';

export function logoUrl(teamId) {
  return teamId ? `https://a.espncdn.com/i/teamlogos/ncaa/500/${teamId}.png` : '';
}

// teams = { "1": {...}, ... } keyed by seed → { teamId: {...team, seed} }
export function teamsById(teams) {
  const out = {};
  for (const [seed, t] of Object.entries(teams || {})) {
    if (t?.id) out[String(t.id)] = { ...t, seed: +seed };
  }
  return out;
}

// Team id sitting in a slot, given who won earlier games (winners =
// {gameKey: teamId}, either a member's picks or the real results).
export function slotTeamId(slot, winners, teams) {
  if (slot.seed) return teams?.[slot.seed]?.id ? String(teams[slot.seed].id) : null;
  return winners?.[slot.from] ? String(winners[slot.from]) : null;
}
export function participants(gameKey, winners, teams) {
  const def = GAME_BY_KEY[gameKey];
  return { homeId: slotTeamId(def.home, winners, teams), awayId: slotTeamId(def.away, winners, teams) };
}

// Remove any pick whose team can no longer be in that game (e.g. you
// changed a first-round pick, so your quarterfinal pick of the old
// winner is no longer possible). Returns a new picks object.
export function prunePicks(picks, teams) {
  const out = { ...(picks || {}) };
  for (const def of GAME_DEFS) {
    if (!out[def.key]) continue;
    const { homeId, awayId } = participants(def.key, out, teams);
    if (String(out[def.key]) !== homeId && String(out[def.key]) !== awayId) delete out[def.key];
  }
  return out;
}

// Real winners so far: { gameKey: teamId } from games/{key}/winnerId
export function actualWinners(games) {
  const w = {};
  for (const k of GAME_KEYS) if (games?.[k]?.winnerId) w[k] = String(games[k].winnerId);
  return w;
}

// Teams knocked out so far (set of team ids)
export function eliminatedTeams(games) {
  const out = new Set();
  for (const k of GAME_KEYS) {
    const g = games?.[k];
    if (!g?.winnerId) continue;
    for (const id of [g.homeId, g.awayId]) if (id && String(id) !== String(g.winnerId)) out.add(String(id));
  }
  return out;
}

// Score a bracket against real results.
// Returns { points, correct, maxPossible, byRound: {R1: {pts, correct}} }
export function scoreBracket(picks, games) {
  const winners = actualWinners(games);
  const out = new Set(eliminatedTeams(games));
  let points = 0, correct = 0, maxPossible = 0;
  const byRound = Object.fromEntries(ROUNDS.map(r => [r.key, { pts: 0, correct: 0 }]));
  for (const def of GAME_DEFS) {
    const pick = picks?.[def.key] ? String(picks[def.key]) : null;
    const pts  = ROUND_PTS[def.round];
    if (winners[def.key]) {
      if (pick && pick === winners[def.key]) {
        points += pts; correct++; maxPossible += pts;
        byRound[def.round].pts += pts; byRound[def.round].correct++;
      }
    } else if (pick && !out.has(pick)) {
      maxPossible += pts;   // still alive → could still score
    }
  }
  return { points, correct, maxPossible, byRound };
}

// ── Round picks ───────────────────────────────────────────────────────
// First-round round picks DEFAULT to your bracket picks (same 4 games), but
// can be changed on the Round Picks page until each game kicks off.
// Later rounds are always picked by hand.
// The round-picks prize tiebreaker (title-game total points) is open while
// the title-game matchup is set and it hasn't kicked off.
export function titleGuessOpen(f, now = Date.now()) {
  return !!(f?.homeId && f?.awayId && f?.startMs && now < f.startMs && !f?.winnerId);
}
export const isBracketRound = key => GAME_BY_KEY[key]?.round === 'R1';
export function effectiveRoundPick(key, uid, roundPicks, brackets) {
  const own = roundPicks?.[key]?.[uid];
  if (own) return String(own);
  const b = isBracketRound(key) ? brackets?.[uid]?.picks?.[key] : null;
  return b ? String(b) : null;
}

// ── Nav ───────────────────────────────────────────────────────────────
export const PAGES = [
  { href: 'index.html',       label: 'Home',        icon: '🏠' },
  { href: 'bracket.html',     label: 'My Bracket',  icon: '🏈', badge: 'bracket' },
  { href: 'rounds.html',      label: 'Round Picks', icon: '🎯', badge: 'rounds' },
  { href: 'leaderboard.html', label: 'Leaderboard', icon: '🏆' },
];

export function initNav({ activePage, isAdmin = false, userName = '' }) {
  const nav = document.getElementById('mainNav');
  if (!nav) return;
  const pages = [...PAGES];
  if (isAdmin) pages.push({ href: 'admin.html', label: 'Admin', icon: '⚙️', badge: 'admin' });

  nav.innerHTML = `
    <div class="nav-inner">
      <a href="index.html" class="nav-logo">🏆 CFP Bracket</a>
      <div class="nav-links">
        ${pages.map(p => `<a href="${p.href}" class="nav-link${p.href === activePage ? ' active' : ''}">${p.label}${p.badge ? `<span class="nav-badge" data-badge="${p.badge}" hidden></span>` : ''}</a>`).join('')}
      </div>
      <div class="nav-right">
        <span class="nav-user">${esc(userName)}</span>
        <button class="btn-signout" id="signOutBtn">Sign out</button>
        <button class="hamburger" id="hamburgerBtn" aria-label="Menu" aria-expanded="false"><span></span><span></span><span></span><i class="hb-dot" id="hbDot" hidden></i></button>
      </div>
    </div>`;

  document.getElementById('mobileDrawer')?.remove();
  document.getElementById('drawerOverlay')?.remove();
  document.body.insertAdjacentHTML('beforeend', `
    <div class="mobile-drawer" id="mobileDrawer">
      <div class="drawer-header">
        <span class="drawer-title">🏆 CFP Bracket</span>
        <button class="drawer-close" id="drawerClose" aria-label="Close menu">✕</button>
      </div>
      ${userName ? `<div class="drawer-user">${esc(userName)}</div>` : ''}
      <nav class="drawer-nav">
        ${pages.map(p => `<a href="${p.href}" class="drawer-link${p.href === activePage ? ' active' : ''}"><span class="drawer-icon">${p.icon}</span>${p.label}${p.badge ? `<span class="drawer-badge" data-badge="${p.badge}" hidden></span>` : ''}</a>`).join('')}
      </nav>
      <button class="drawer-signout" id="drawerSignOutBtn">Sign out</button>
    </div>
    <div class="drawer-overlay" id="drawerOverlay"></div>`);

  const hamburger = document.getElementById('hamburgerBtn');
  const drawer    = document.getElementById('mobileDrawer');
  const overlay   = document.getElementById('drawerOverlay');
  const open  = () => { drawer.classList.add('open'); overlay.classList.add('show'); hamburger.setAttribute('aria-expanded', 'true'); document.body.style.overflow = 'hidden'; };
  const close = () => { drawer.classList.remove('open'); overlay.classList.remove('show'); hamburger.setAttribute('aria-expanded', 'false'); document.body.style.overflow = ''; };
  hamburger.addEventListener('click', open);
  document.getElementById('drawerClose').addEventListener('click', close);
  overlay.addEventListener('click', close);

  const doSignOut = () => { localStorage.removeItem('cfp_authed'); signOut(auth).then(() => window.location.href = 'index.html'); };
  document.getElementById('signOutBtn').addEventListener('click', doSignOut);
  document.getElementById('drawerSignOutBtn').addEventListener('click', doSignOut);

  for (const [k, n] of Object.entries(badgeCounts)) paintBadge(k, n);
  refreshNavBadges();
}

// ── "Needs picks" badges in the nav ───────────────────────────────────
// Red count on My Bracket / Round Picks, plus a red dot on the phone menu
// button, so nobody forgets there are two places to pick.
const badgeCounts = {};
const pageSetBadges = new Set();   // badges the current page keeps up to date itself

function paintBadge(key, n) {
  document.querySelectorAll(`[data-badge="${key}"]`).forEach(el => {
    el.textContent = n > 9 ? '9+' : String(n);
    el.hidden = !(n > 0);
    el.title = n > 0 ? `${n} pick${n > 1 ? 's' : ''} needed` : '';
  });
  const dot = document.getElementById('hbDot');
  if (dot) dot.hidden = !Object.values(badgeCounts).some(v => v > 0);
}

export function setNavBadge(key, n) {
  pageSetBadges.add(key);
  badgeCounts[key] = n;
  paintBadge(key, n);
}

export async function refreshNavBadges() {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  try {
    const [lSnap, bSnap, gSnap, tSnap, ...pSnaps] = await Promise.all([
      get(ref(db, 'settings/lockTime')),
      get(ref(db, `brackets/${uid}`)),
      get(ref(db, 'games')),
      get(ref(db, `roundTiebreak/${uid}`)),
      ...GAME_DEFS.map(d => get(ref(db, `roundPicks/${d.key}/${uid}`))),
    ]);
    const lockTime = lSnap.exists() ? lSnap.val() : null;
    const b = bSnap.exists() ? bSnap.val() : {};
    const games = gSnap.exists() ? gSnap.val() : {};
    const now = Date.now();
    const counts = {
      bracket: lockTime && now < lockTime
        ? (GAME_DEFS.length - Object.keys(b.picks || {}).length) + (typeof b.tiebreak === 'number' ? 0 : 1)
        : 0,
      rounds: GAME_DEFS.filter((d, i) => {
        const g = games[d.key] || {};
        const hasPick = pSnaps[i].exists() || (isBracketRound(d.key) && !!b.picks?.[d.key]);
        return g.homeId && g.awayId && g.startMs && now < g.startMs && !g.winnerId && !hasPick;
      }).length + (titleGuessOpen(games.f, now) && !tSnap.exists() ? 1 : 0),
    };
    // Admin: members who joined since you last opened the Admin page
    if (isAdminUser(auth.currentUser)) {
      const [mSnap, seenSnap] = await Promise.all([get(ref(db, 'members')), get(ref(db, 'settings/adminSeenAt'))]);
      const seenAt = seenSnap.exists() ? seenSnap.val() : 0;
      counts.admin = seenAt ? Object.values(mSnap.exists() ? mSnap.val() : {}).filter(m => (m.joinedAt || 0) > seenAt).length : 0;
    }
    for (const [k, n] of Object.entries(counts)) {
      if (pageSetBadges.has(k)) continue;     // the page itself has fresher numbers
      badgeCounts[k] = n;
      paintBadge(k, n);
    }
  } catch (e) { console.warn('Nav badges failed', e); }
}

// ── Sign-in guard for every page except index.html ────────────────────
// Sends signed-out visitors (or accounts without a member record) to the
// home page, otherwise calls back with { user, member, isAdmin, data }.
// Pass load(user) to start a page's own database reads at the same time
// as the member check (faster than waiting for one, then the other).
export function requireMember(callback, { adminOnly = false, load = null } = {}) {
  onAuthStateChanged(auth, async (user) => {
    if (!user) { window.location.href = 'index.html'; return; }
    const [snap, data] = await Promise.all([
      get(ref(db, `members/${user.uid}`)),
      load ? load(user).catch(err => ({ __error: err })) : Promise.resolve(null),
    ]);
    if (!snap.exists()) { window.location.href = 'index.html'; return; }
    const member  = snap.val();
    const isAdmin = isAdminUser(user);
    if (adminOnly && !isAdmin) { window.location.href = 'index.html'; return; }
    try { localStorage.setItem('cfp_uid', user.uid); } catch (e) {}
    callback({ user, member, isAdmin, data });
  });
}

// ── Small on-device cache (lets pages draw instantly on repeat visits) ─
const CACHE_KEY = 'cfp_cache_v1';
export function readCache() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY)) || {}; } catch (e) { return {}; }
}
export function writeCache(patch) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ ...readCache(), ...patch, savedAt: Date.now() })); } catch (e) {}
}
export function cachedUid() { try { return localStorage.getItem('cfp_uid'); } catch (e) { return null; } }

// ── ESPN results ──────────────────────────────────────────────────────
// ESPN works from browsers (it blocks Google's servers), so every page can
// show live scores. Only the admin's browser WRITES results to the database.
export async function fetchEspn() {
  const res = await fetch(ESPN_POSTSEASON_URL);
  if (!res.ok) throw new Error(`ESPN answered with error ${res.status}`);
  return parseEspn(await res.json());
}

// → { espnEventId: { startMs, final, detail, scores: {teamId: number}, winnerId } }
export function parseEspn(data) {
  const out = {};
  for (const ev of data?.events || []) {
    const c = ev.competitions?.[0];
    if (!c) continue;
    const st = c.status?.type || ev.status?.type || {};
    const scores = {};
    let winnerId = null;
    for (const x of c.competitors || []) {
      const id = String(x.team?.id ?? '');
      if (!id || id.startsWith('-')) continue;          // TBD slots
      const n = parseInt(x.score, 10);                   // ESPN scores are strings
      scores[id] = isNaN(n) ? null : n;
      if (x.winner === true) winnerId = id;
    }
    const final = st.completed === true;
    if (final && !winnerId) {                            // fallback: compare scores
      const ids = Object.keys(scores);
      if (ids.length === 2 && scores[ids[0]] != null && scores[ids[1]] != null && scores[ids[0]] !== scores[ids[1]]) {
        winnerId = scores[ids[0]] > scores[ids[1]] ? ids[0] : ids[1];
      }
    }
    out[String(ev.id)] = {
      startMs: Date.parse(c.date || ev.date) || null,
      final, detail: st.shortDetail || st.detail || '',
      scores, winnerId: final ? winnerId : null,
    };
  }
  return out;
}

// Fill each game's teams from earlier winners, in bracket order.
function fillParticipants(g, teams) {
  for (const def of GAME_DEFS) {
    const x = g[def.key] || (g[def.key] = {});
    const p = participants(def.key, actualWinners(g), teams);
    if (def.home.from) x.homeId = p.homeId || null;
    if (def.away.from) x.awayId = p.awayId || null;
    if (!x.homeId && p.homeId) x.homeId = p.homeId;
    if (!x.awayId && p.awayId) x.awayId = p.awayId;
  }
  return g;
}

// Games as stored, with live ESPN scores/results layered on top for display
// and scoring. A result the admin entered by hand ("manual") always wins.
export function mergeEspn(games, espn, teams) {
  const g = JSON.parse(JSON.stringify(games || {}));
  for (const def of GAME_DEFS) {
    const x = g[def.key] || (g[def.key] = {});
    const e = x.espnId ? espn?.[String(x.espnId)] : null;
    if (!e || x.manual) continue;
    x.detail = e.detail;
    if (e.final && e.winnerId && !x.winnerId) x.winnerId = e.winnerId;
    x._scores = e.scores;
  }
  fillParticipants(g, teams);
  for (const def of GAME_DEFS) {
    const x = g[def.key];
    if (!x._scores) continue;
    if (x.homeId && x._scores[x.homeId] != null) x.homeScore = x._scores[x.homeId];
    if (x.awayId && x._scores[x.awayId] != null) x.awayScore = x._scores[x.awayId];
    delete x._scores;
  }
  return g;
}

// Status of a game, by kickoff time rather than ESPN's many status names.
export function gameState(x) {
  if (x?.winnerId) return 'final';
  if (x?.startMs && Date.now() >= x.startMs) return 'live';
  return 'upcoming';
}

// ADMIN ONLY: pull results from ESPN and write them to the database.
// Returns a list of human-readable changes.
export async function syncResultsFromEspn() {
  const [espn, gSnap, tSnap] = await Promise.all([
    fetchEspn(), get(ref(db, 'games')), get(ref(db, 'teams')),
  ]);
  const before = gSnap.exists() ? gSnap.val() : {};
  const teams  = tSnap.exists() ? tSnap.val() : {};
  const after  = JSON.parse(JSON.stringify(before));
  const changes = [];

  for (const def of GAME_DEFS) {
    const x = after[def.key] || (after[def.key] = {});
    const e = x.espnId ? espn[String(x.espnId)] : null;
    if (!e || x.manual) continue;
    // Kickoff moved? Only update games that haven't started.
    if (e.startMs && x.startMs && e.startMs !== x.startMs && Date.now() < x.startMs && Date.now() < e.startMs) {
      changes.push(`${x.bowl || def.key}: kickoff moved to ${formatET(e.startMs)}`);
      x.startMs = e.startMs;
    }
    if (e.final && e.winnerId && x.winnerId !== e.winnerId) {
      x.winnerId = e.winnerId;
      x.final = true;
    }
    x._scores = e.scores;
    x.detail = e.detail || '';
  }
  fillParticipants(after, teams);

  const updates = {};
  for (const def of GAME_DEFS) {
    const a = after[def.key], b = before[def.key] || {};
    if (a._scores) {
      if (a.homeId && a._scores[a.homeId] != null) a.homeScore = a._scores[a.homeId];
      if (a.awayId && a._scores[a.awayId] != null) a.awayScore = a._scores[a.awayId];
      delete a._scores;
    }
    for (const f of ['startMs', 'homeId', 'awayId', 'homeScore', 'awayScore', 'winnerId', 'final', 'detail']) {
      const nv = a[f] ?? null, ov = b[f] ?? null;
      if (nv !== ov) updates[`games/${def.key}/${f}`] = nv;
    }
    if (a.winnerId && a.winnerId !== (b.winnerId ?? null)) {
      const tb = teamsById(teams);
      changes.push(`${(a.bowl || def.key).split(' ·')[0]}: ${tb[a.winnerId]?.school || a.winnerId} won ${a.homeScore ?? '?'}–${a.awayScore ?? '?'}`.replace(/(\d+)–(\d+)/, (m, h, w) => `${Math.max(h, w)}–${Math.min(h, w)}`));
    }
    for (const side of ['homeId', 'awayId']) {
      if (a[side] && a[side] !== (b[side] ?? null) && GAME_BY_KEY[def.key][side === 'homeId' ? 'home' : 'away'].from) {
        changes.push(`${(a.bowl || def.key).split(' ·')[0]}: matchup set (${teamsById(teams)[a[side]]?.school || a[side]})`);
      }
    }
  }
  if (Object.keys(updates).length) await update(ref(db), updates);
  return { changes, wrote: Object.keys(updates).length, games: after };
}

// Competition ranking: [1, 2, 2, 4]. sameAs(a, b) says whether two rows tie.
export function assignRanks(rows, sameAs) {
  rows.forEach((r, i) => { r.rank = i > 0 && sameAs(r, rows[i - 1]) ? rows[i - 1].rank : i + 1; });
  return rows;
}
