// ── CFP Bracket Challenge — shared setup ──────────────────────────────
// Every page imports from this file: Firebase connection, admin check,
// the top nav, the sign-in guard, and Eastern-time helpers.

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js";
import { getDatabase, ref, get } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-database.js";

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

// ── Nav ───────────────────────────────────────────────────────────────
export const PAGES = [
  { href: 'index.html',       label: 'Home',        icon: '🏠' },
  { href: 'bracket.html',     label: 'My Bracket',  icon: '🏈' },
  { href: 'rounds.html',      label: 'Round Picks', icon: '🎯' },
  { href: 'leaderboard.html', label: 'Leaderboard', icon: '🏆' },
];

export function initNav({ activePage, isAdmin = false, userName = '' }) {
  const nav = document.getElementById('mainNav');
  if (!nav) return;
  const pages = [...PAGES];
  if (isAdmin) pages.push({ href: 'admin.html', label: 'Admin', icon: '⚙️' });

  nav.innerHTML = `
    <div class="nav-inner">
      <a href="index.html" class="nav-logo">🏆 CFP Bracket</a>
      <div class="nav-links">
        ${pages.map(p => `<a href="${p.href}" class="nav-link${p.href === activePage ? ' active' : ''}">${p.label}</a>`).join('')}
      </div>
      <div class="nav-right">
        <span class="nav-user">${esc(userName)}</span>
        <button class="btn-signout" id="signOutBtn">Sign out</button>
        <button class="hamburger" id="hamburgerBtn" aria-label="Menu" aria-expanded="false"><span></span><span></span><span></span></button>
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
        ${pages.map(p => `<a href="${p.href}" class="drawer-link${p.href === activePage ? ' active' : ''}"><span class="drawer-icon">${p.icon}</span>${p.label}</a>`).join('')}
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
}

// ── Sign-in guard for every page except index.html ────────────────────
// Sends signed-out visitors (or accounts without a member record) to the
// home page, otherwise calls back with { user, member, isAdmin }.
export function requireMember(callback, { adminOnly = false } = {}) {
  onAuthStateChanged(auth, async (user) => {
    if (!user) { window.location.href = 'index.html'; return; }
    const snap = await get(ref(db, `members/${user.uid}`));
    if (!snap.exists()) { window.location.href = 'index.html'; return; }
    const member  = snap.val();
    const isAdmin = isAdminUser(user);
    if (adminOnly && !isAdmin) { window.location.href = 'index.html'; return; }
    callback({ user, member, isAdmin });
  });
}
