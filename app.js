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
