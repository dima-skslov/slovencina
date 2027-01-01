'use strict';
/* Slovenčina · платформа Діми й Наташі. Пілотна версія: прогрес у браузері (localStorage). */

/* Хмарний режим на GitHub Pages (і localhost для розробки); у попередньому перегляді в Claude працює локальний режим */
const CLOUD = /(^|\.)github\.io$/.test(location.hostname) || location.hostname === 'localhost';
const PILOT = !CLOUD;
let UID = null; const OTHER = {}, OTHER_UID = {}; let OTHERS_IN = false; let SYNC = { state: 'local', err: '' };
const LESSON_FILES = ['lessons/g09.json', 'lessons/v08.json', 'lessons/s01.json', 'lessons/s02.json', 'lessons/s03.json', 'lessons/s04.json', 'lessons/s05.json'];
/* Учасники й ролі. У хмарі беруться з документа config/access (адмін керує ними на сторінці «Учасники»),
   тут — значення для пілоту. Ролі: admin (усе + «Учасники»), editor (+ «Додати урок», перенесення занять),
   student (навчання й заняття курсу), viewer (без занять; його вогник бачить лише адмін). */
let NAMES = { dima: 'Діма', natasha: 'Наташа', marina: 'Марина', vlad: 'Влад' };
let ROLES = { dima: 'admin', natasha: 'editor', marina: 'viewer', vlad: 'viewer' };
let ACC = null, EMAIL_KEY = {};
const ROLE_UA = { admin: 'адмін', editor: 'редактор', student: 'учень', viewer: 'глядач' };
const roleOf = k => ROLES[k] || '';
const isAdmin = (k = PROFILE) => roleOf(k) === 'admin';
const canEdit = (k = PROFILE) => ['admin', 'editor'].includes(roleOf(k));
/** хто ходить на заняття курсу (вт/ср): картка заняття, розминка, нагадування про заняття */
const onCourse = (k = PROFILE) => ['admin', 'editor', 'student'].includes(roleOf(k));
const isViewer = (k = PROFILE) => roleOf(k) === 'viewer';
/** на якому уроці курс: спільне число для всіх (config/access), у пілоті — з власного прогресу */
const courseNum = () => (ACC && ACC.course) || (S && S.course) || 1;
/** з якого уроку платформа дає дні в «Сьогодні» (кожен обирає сам) */
const focusNum = () => (S && S.focus) || 1;
/** застосувати документ доступу: імена, ролі, відповідність пошта → профіль */
function applyAccess(acc) {
  if (!acc || !acc.people) return;
  ACC = acc; NAMES = {}; ROLES = {}; EMAIL_KEY = {}; DAYFIX = {};
  Object.entries(acc.people).forEach(([em, p]) => { if (!p || !p.key) return; NAMES[p.key] = p.name || p.key; ROLES[p.key] = (acc.roles || {})[em] || 'viewer'; EMAIL_KEY[em] = p.key; if (p.days && typeof p.days === 'object') DAYFIX[p.key] = p.days; });
}
/** правки днів від адміна (config/access → people[пошта].days: { 'YYYY-MM-DD': 1 | 0 }): 1 — день зараховано, 0 — не зараховано.
    Прогрес людини не змінюється, правка діє лише на вогник і календар активності у всіх. */
let DAYFIX = {};
function keyOfState(st) { if (st === S) return PROFILE; if (typeof OTHER !== 'undefined') for (const k in OTHER) if (OTHER[k] === st) return k; return null; }
function dayOn(st, d, key) { const k = key === undefined ? keyOfState(st) : key; const f = k && DAYFIX[k] ? DAYFIX[k][d] : undefined; if (f === 1) return true; if (f === 0) return false; return !!(st && st.sessions && st.sessions[d]); }
const G_TOPICS = { 1: 'Вступний курс', 2: 'Вступний курс', 3: 'Вступний курс', 4: 'Вступний курс', 5: 'Вступний курс', 7: 'Moja izba', 8: 'Moja rodina · chlap, hrdina', 9: 'Ako vyzerá môj pracovný deň?', 10: 'Ako trávim svoj voľný čas? · stroj', 11: 'žena', 12: 'ulica', 13: 'mesto, srdce' };
const V_NUMS = [1, 2, 3, 4, 5, 7, 8];
const V_TOPICS = { 1: 'Абетка, вимова, знайомство', 2: 'М\'якість, tykanie/vykanie, професії', 3: 'Kto je to? Прізвища, країни', 4: 'Дієслова, числівники', 5: 'Числівники', 7: 'Кімната, родина', 8: 'Місто', 9: 'Професії, дорога', 10: 'Покупки, їжа' };
const DIA = ['á', 'ä', 'č', 'ď', 'é', 'í', 'ĺ', 'ľ', 'ň', 'ó', 'ô', 'ŕ', 'š', 'ť', 'ú', 'ý', 'ž'];
const SRS_IV = [0, 1, 3, 7, 14, 30, 60]; /* рівень 0 = нове слово (сьогодні), далі завтра, 3 дні, тиждень, 2 тижні, місяць, 2 місяці */
const APP_VERSION = '4.29.1 (29.12.2026)';

/* ---------- іконки (власні константи) ---------- */
const I = {
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg>',
  sent: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4" width="8" height="6" rx="2"/><rect x="13.5" y="4" width="8" height="6" rx="2"/><rect x="2.5" y="14" width="19" height="6" rx="2"/><path d="M6.5 10v4M17.5 10v4"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-5h4v5"/></svg>',
  path: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h6a4 4 0 0 0 0-8h-4a4 4 0 0 1 0-8h6"/></svg>',
  cards: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="14" height="12" rx="2"/><path d="M7 4h12a2 2 0 0 1 2 2v10"/></svg>',
  camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.4"/></svg>',
  sheet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h4"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>',
  trainer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h10M4 12h16M4 17h7"/><circle cx="18" cy="7" r="2"/></svg>',
  num: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8l2-2v12M10 8.5a2 2 0 0 1 4 0c0 1.5-4 4-4 7.5h4M17 6h3l-2 4a2.5 2.5 0 1 1-2 4"/></svg>',
  det: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4v6h6M5 10l6 6h8"/><circle cx="19" cy="16" r="2"/></svg>',
  redo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 4v4h4"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6c3-1 5-1 8 1 3-2 5-2 8-1v12c-3-1-5-1-8 1-3-2-5-2-8-1z"/><path d="M12 7v12"/></svg>',
  pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19l1-4 10-10 3 3-10 10z"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>',
  link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14l4-4M9 7l2-2a4 4 0 0 1 6 6l-2 2M15 17l-2 2a4 4 0 0 1-6-6l2-2"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeoff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-2.7 3.6M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18"/></svg>',
  spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.6L19.5 10.5 13.9 12.4 12 18l-1.9-5.6L4.5 10.5l5.6-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>',
  flag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4"/><path d="M5 4h12l-2.5 4.5L17 13H5"/></svg>',
  help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M9.3 9.2a2.8 2.8 0 0 1 5.4 1c0 1.9-2.7 2.5-2.7 4.1"/><path d="M12 17.6h.01"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.6a3.4 3.4 0 0 1 0 6.8M18.5 14.8c1.7.8 2.8 2.6 3 5.2"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/></svg>',
  flame: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5.3 1.5 1 2.5 2 3 0-3 .5-5.5 1-8.5z"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  trend: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 17l5-5 4 3 7-8"/><path d="M15 7h5v5"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
  dumbbell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/></svg>',
  headphones: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/></svg>',
  speak: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>',
  grammar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16M4 12h10M4 19h7"/></svg>',
  vocab: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="3"/><path d="M8 10h8M8 14h5"/></svg>'
};

/* ---------- утиліти ---------- */
const $ = (s, r = document) => r.querySelector(s);
/* null/false серед дітей ніколи не показуються текстом «null» (append, replaceChildren, prepend) */
for (const P of [Element.prototype, DocumentFragment.prototype]) for (const m of ['append', 'prepend', 'replaceChildren']) {
  const orig = P[m]; if (typeof orig === 'function') P[m] = function (...a) { return orig.apply(this, a.filter(x => x != null && x !== false)); };
}
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs && attrs.lang === 'sk' && (tag === 'input' || tag === 'textarea') && !('autocorrect' in attrs)) { el.setAttribute('autocorrect', 'off'); if (!('spellcheck' in attrs)) el.setAttribute('spellcheck', 'false'); }
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v; /* лише для власних констант-іконок */
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  /* захист від випадкових величезних вставок: поля без власного обмеження */
  if (!(attrs && (attrs.maxlength || attrs.readonly || attrs['data-big']))) {
    if (tag === 'input' && (!attrs || !attrs.type || attrs.type === 'text' || attrs.type === 'search' || attrs.type === 'email')) el.maxLength = 300;
    else if (tag === 'textarea') el.maxLength = 8000;
  }
  return el;
}
const icon = (name, cls) => h('span', { class: 'svgi ' + (cls || ''), html: I[name], style: 'display:inline-flex' });
/** **жирний** → <b>, решта як текст (вміст уроків ніколи не вставляється як HTML) */
function rich(text) {
  const f = document.createDocumentFragment();
  String(text || '').split(/(\*\*[^*]+\*\*)/).forEach(part => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) f.append(h('b', null, part.slice(2, -2)));
    else if (part) part.split(/(\*[^*\s][^*]*?\*)/).forEach(q => { if (/^\*[^*\s][^*]*\*$/.test(q) && q.length > 2) f.append(h('i', null, q.slice(1, -1))); else if (q) f.append(document.createTextNode(q)); });
  });
  return f;
}
const pad = n => String(n).padStart(2, '0');
function dstr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function today() { return dstr(new Date()); }
function addDays(s, n) { const [y, m, d] = s.split('-').map(Number); const dt = new Date(y, m - 1, d); dt.setDate(dt.getDate() + n); return dstr(dt); }
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function sample(a, n) { return shuffle(a).slice(0, Math.max(0, n)); }
/** зайві пробели (на початку, в кінці, подвійні, перед крапкою) і кінцеві розділові знаки не рахуються */
function norm(s) { return String(s || '').normalize('NFC').toLowerCase().replace(/[’']/g, "'").replace(/[\s\u00a0]+/g, ' ').trim().replace(/\s*[.!?,;:…]+$/, '').replace(/\s+([.!?,;:])/g, '$1').trim(); }
function strip(s) { return norm(s).normalize('NFD').replace(/[̀-ͯ]/g, ''); }
const clone = o => JSON.parse(JSON.stringify(o));
const fmtDate = s => { const [y, m, d] = s.split('-'); return d + '.' + m; };
const UA_DAYS = ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const UA_MONTHS = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
const UA_WD = ['Неділя', 'Понеділок', 'Вівторок', 'Середа', 'Четвер', 'П\'ятниця', 'Субота'];
function plural(n, one, few, many) { const a = n % 10, b = n % 100; if (a === 1 && b !== 11) return one; if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few; return many; }

/* ---------- сховище ---------- */
const mem = {};
const Store = {
  get(k, d) { try { const v = localStorage.getItem('skslov.' + k); if (v != null) return JSON.parse(v); } catch (e) { /* немає доступу */ } return k in mem ? clone(mem[k]) : d; },
  set(k, v) { mem[k] = clone(v); try { localStorage.setItem('skslov.' + k, JSON.stringify(v)); } catch (e) { /* лише в пам'яті */ } },
  del(k) { delete mem[k]; try { localStorage.removeItem('skslov.' + k); } catch (e) { } }
};

/* ---------- тема: світла / темна / як у системі (окремо для кожного пристрою) ---------- */
const darkMQ = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
const themePref = () => Store.get('theme', 'light');
const isDark = () => { const t = themePref(); return t === 'dark' || (t === 'auto' && !!darkMQ && darkMQ.matches); };
function applyTheme() {
  const dark = isDark();
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', dark ? '#0F1722' : '#23854B');
}
function setTheme(t) { Store.set('theme', t); applyTheme(); if (typeof render === 'function' && PROFILE && $('#player').hidden) render(); }
applyTheme();
if (darkMQ) { try { darkMQ.addEventListener('change', () => { if (themePref() === 'auto') applyTheme(); }); } catch (e) { } }

/* ---------- звуки відповідей: синтезовані у браузері, без файлів ---------- */
let AC = null;
function sfx(kind) {
  if (S && S.settings && S.settings.sound === false) return;
  const N = {
    ok: [[880, 0, .14], [1318.5, .085, .32]],
    almost: [[784, 0, .14], [880, .1, .22]],
    bad: [[220, 0, .16, 'triangle'], [174.6, .13, .3, 'triangle']],
    done: [[523.25, 0, .14], [659.25, .11, .14], [783.99, .22, .14], [1046.5, .34, .5]]
  }[kind]; if (!N) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
    const t0 = AC.currentTime + 0.02, out = AC.createGain(); out.gain.value = kind === 'bad' ? 0.22 : 0.16; out.connect(AC.destination);
    N.forEach(([f, st, dur, type]) => {
      [[1, 1], [2, 0.18]].forEach(([mul, vol]) => { /* основний тон + тихий обертон — звук «дзвіночка» */
        if (type && mul > 1) return;
        const o = AC.createOscillator(), g = AC.createGain();
        o.type = type || 'sine'; o.frequency.value = f * mul;
        g.gain.setValueAtTime(0.0001, t0 + st); g.gain.exponentialRampToValueAtTime(vol, t0 + st + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + st + dur);
        o.connect(g); g.connect(out); o.start(t0 + st); o.stop(t0 + st + dur + 0.03);
      });
    });
  } catch (e) { /* без звуку — не страшно */ }
}
function newState() { return { v: 1, rev: 0, reset: {}, course: 9, done: {}, sessions: {}, daily: {}, cards: {}, mistakes: {}, texts: [], links: {}, moves: {}, classLog: [], settings: { tts: true } }; }
let PROFILE = null, S = null;
function loadProfile(p) { PROFILE = p; S = Object.assign(newState(), Store.get('p.' + p, {})); Store.set('profile', p); oneTimeFixes(); }
/** разові правки даних. streak1: Наташі +1 день до вогника (прохання Діми 24.11.2026), лише один раз */
function oneTimeFixes() {
  S.fixes = S.fixes || {}; if (dropTextMistakes(S)) save();
  if (PROFILE === 'natasha' && !S.fixes.streak1 && today() <= '2026-12-01') {
    let d = today(); if (!S.sessions[d]) d = addDays(d, -1);
    while (S.sessions[d]) d = addDays(d, -1);
    S.sessions[d] = true; S.fixes.streak1 = today(); save();
  }
}
/* ---------- перший тиждень новачка: S.nb = { since, full?, asked? } ставиться лише новому акаунту (без жодного дня) ---------- */
const pristine = st => !Object.keys(st.sessions || {}).length && !Object.keys(st.done || {}).length && !Object.keys(st.cards || {}).length;
function nbInit(fresh) { if (fresh && !S.nb && pristine(S)) { S.nb = { since: today() }; save(); track('nb', { a: 'start' }); } }
/** спрощений режим: лише «Сьогодні», поки не буде 3 днів занять або поки не натиснуть «Показати все» */
const nbOn = () => !!(S && S.nb && !S.nb.full && Object.keys(S.sessions || {}).length < 3);
function nbShowAll() { S.nb = Object.assign({}, S.nb, { full: today() }); save(); track('nb', { a: 'full' }); toast('Усе меню відкрито'); render(); }
/** після першої пройденої сесії: запит на сповіщення (так погоджуються частіше, ніж одразу після входу) */
function nbNotifAsk() {
  if (!S.nb || S.nb.asked || !CLOUD || typeof pushSupported !== 'function' || !pushSupported() || (NT.devices && NT.devices[DEV])) return;
  S.nb = Object.assign({}, S.nb, { asked: today() }); save();
  setTimeout(() => dialog('Нагадувати ввечері?', h('div', { class: 'col' }, h('p', { class: 'muted' }, 'Одне коротке сповіщення ввечері, лише якщо ти ще не займався(-лась) у цей день. А в неділю — підсумок тижня.'), h('p', { class: 'tiny muted' }, 'Змінити можна будь-коли: «Ще» → «Сповіщення».')),
    [['Не зараз', () => { track('nb', { a: 'notif_no' }); }, 'ghost'], ['Так, нагадувати', () => { track('nb', { a: 'notif_yes' }); ntEnableHere(); }]]), 600);
}
let cloudT = null;
/** злиття прогресу з двох пристроїв: нічого пройденого не губиться */
function mergeState(a, b) {
  if (!b) return a; if (!a) return b;
  /* «Скинути все» / «Відновити з копії»: стан, записаний до скидання, не зливаємо назад */
  if ((b.wipe || 0) > (a.rev || 0)) return Object.assign(newState(), clone(b));
  if ((a.wipe || 0) > (b.rev || 0)) return Object.assign(newState(), clone(a));
  const newer = (b.rev || 0) > (a.rev || 0) ? b : a, older = newer === a ? b : a;
  const out = Object.assign(newState(), clone(newer));
  out.wipe = Math.max(a.wipe || 0, b.wipe || 0);
  out.accepted = {}; [older, newer].forEach(st => Object.entries(st.accepted || {}).forEach(([k, v]) => { out.accepted[k] = [...new Set((out.accepted[k] || []).concat(v))].slice(-8); }));
  out.reset = Object.assign({}, older.reset || {}, newer.reset || {});
  Object.keys(older.reset || {}).forEach(k => { if ((older.reset[k] || 0) > (out.reset[k] || 0)) out.reset[k] = older.reset[k]; });
  out.done = {};
  [older, newer].forEach(st => { const r = st.reset || {}; Object.entries(st.done || {}).forEach(([k, v]) => { const l = k.split(':')[0]; if ((r[l] || 0) >= (out.reset[l] || 0) && (!out.done[k] || v < out.done[k])) out.done[k] = v; }); });
  out.sessions = Object.assign({}, older.sessions || {}, newer.sessions || {});
  out.daily = Object.assign({}, older.daily || {}, newer.daily || {}); Object.keys(older.daily || {}).forEach(k => { if (older.daily[k] === true) out.daily[k] = true; });
  out.sent = Object.assign({}, older.sent || {}); Object.entries(newer.sent || {}).forEach(([k, v]) => { if (!out.sent[k] || v > out.sent[k]) out.sent[k] = v; });
  out.cards = Object.assign({}, older.cards || {});
  Object.entries(newer.cards || {}).forEach(([k, c]) => { const o = out.cards[k]; if (!o || ((c.r || o.r) ? (c.r || 0) >= (o.r || 0) : String(c.due || '') >= String(o.due || ''))) out.cards[k] = c; });
  /* прибрані картки: окремі (cgone) і всі слова перезапущеного уроку (rcards). Повертається лише те, що вивчили ПІСЛЯ прибирання */
  out.cgone = {}; [older, newer].forEach(st => Object.entries(st.cgone || {}).forEach(([k, v]) => { if (!out.cgone[k] || v > out.cgone[k]) out.cgone[k] = v; }));
  out.rcards = {}; [older, newer].forEach(st => Object.entries(st.rcards || {}).forEach(([k, v]) => { if (!out.rcards[k] || v > out.rcards[k]) out.rcards[k] = v; }));
  Object.keys(out.cards).forEach(k => { const t = out.cards[k].t || 0, l = k.split(':')[0]; if ((out.cgone[k] && out.cgone[k] >= t) || (out.rcards[l] && out.rcards[l] >= t)) delete out.cards[k]; });
  const cg = Object.entries(out.cgone); if (cg.length > 1500) out.cgone = Object.fromEntries(cg.sort((x, y) => y[1] - x[1]).slice(0, 1500));
  const tx = {}; (older.texts || []).forEach(t => { tx[t.id] = t; }); (newer.texts || []).forEach(t => { tx[t.id] = t; }); out.texts = Object.values(tx);
  out.links = Object.assign({}, older.links || {}, newer.links || {});
  out.fixes = Object.assign({}, older.fixes || {}, newer.fixes || {});
  out.moves = {}; [older, newer].forEach(st => Object.entries(st.moves || {}).forEach(([k, v]) => { if (!out.moves[k] || (v.ts || 0) > (out.moves[k].ts || 0)) out.moves[k] = v; }));
  const lg = {}; [older, newer].forEach(st => (st.classLog || []).forEach(e => { lg[e.ts + '|' + e.slot] = e; })); out.classLog = Object.values(lg).sort((x, y) => x.ts - y.ts).slice(-300);
  /* мої слова й виправлені переклади: на кожен запис перемагає новіший (ts), видалення — запис {gone:true} */
  ['mycards', 'fixgloss'].forEach(f => { out[f] = {}; [older, newer].forEach(st => Object.entries(st[f] || {}).forEach(([k, v]) => { if (!out[f][k] || (v.ts || 0) >= (out[f][k].ts || 0)) out[f][k] = v; })); });
  /* розбір помилок: новіший; якщо той самий — де більше пройдено */
  { const mz = [older.mrz, newer.mrz].filter(x => x && Array.isArray(x.c)), n = x => x.c.filter(y => y.res).length; if (mz.length) out.mrz = clone(mz.sort((x, y) => (y.at || 0) - (x.at || 0) || n(y) - n(x))[0]); }
  out.news = Object.assign({}, older.news || {}, newer.news || {});
  /* щоденна статистика з двох пристроїв: для кожного дня й виду — більший лічильник */
  out.st = {}; [older.st, newer.st].forEach(st => Object.entries(st && typeof st === 'object' ? st : {}).forEach(([d, o]) => { const t = out.st[d] = out.st[d] || {}; ['g', 'v', 'c'].forEach(k => { if (o && Array.isArray(o[k]) && (!t[k] || o[k][1] > t[k][1])) t[k] = o[k].slice(0, 2); }); }));
  out.phr = {}; [older, newer].forEach(st => Object.entries(st.phr || {}).forEach(([k, v]) => { if (!out.phr[k] || (v.ts || 0) >= (out.phr[k].ts || 0)) out.phr[k] = v; }));
  /* «Повторення»: на кожне — найкращий результат, більше спроб, свіжіша остання спроба; теми — свіжіший результат */
  out.review = {}; [older, newer].forEach(st => Object.entries(st.review || {}).forEach(([k, v]) => { if (!v || typeof v !== 'object') return; const c = out.review[k];
    if (!c) { out.review[k] = clone(v); return; }
    const base = ((v.last && v.last.at) || 0) > ((c.last && c.last.at) || 0) ? clone(v) : c;
    base.best = Math.max(c.best || 0, v.best || 0); base.tries = Math.max(c.tries || 0, v.tries || 0); base.passed = [c.passed, v.passed].filter(Boolean).sort()[0] || ''; out.review[k] = base; }));
  out.rtopic = {}; [older, newer].forEach(st => Object.entries(st.rtopic || {}).forEach(([k, v]) => { if (v && (!out.rtopic[k] || (v.at || 0) >= (out.rtopic[k].at || 0))) out.rtopic[k] = v; }));
  /* великі тести: тест рівня — свіжіший; B1 — як контрольні (найкращий, більше спроб, свіжіша остання) */
  { const ea = older.ex && typeof older.ex === 'object' ? older.ex : {}, eb = newer.ex && typeof newer.ex === 'object' ? newer.ex : {}; const ex = {};
    const pls = [ea.pl, eb.pl].filter(x => x && typeof x === 'object'); if (pls.length) ex.pl = clone(pls.sort((x, y) => (y.at || 0) - (x.at || 0))[0]);
    const hs = {}; [ea.plh, eb.plh].forEach(l => (Array.isArray(l) ? l : []).forEach(x => { if (x && x.at) hs[x.at] = x; })); const hl = Object.values(hs).sort((x, y) => x.at - y.at).slice(-10); if (hl.length) ex.plh = hl;
    ex.b1 = {}; [ea.b1, eb.b1].forEach(m => Object.entries(m && typeof m === 'object' ? m : {}).forEach(([k, v]) => { if (!v || typeof v !== 'object') return; const c = ex.b1[k];
      if (!c) { ex.b1[k] = clone(v); return; } const base = ((v.last && v.last.at) || 0) > ((c.last && c.last.at) || 0) ? clone(v) : c;
      base.best = Math.max(c.best || 0, v.best || 0); base.tries = Math.max(c.tries || 0, v.tries || 0); base.passed = [c.passed, v.passed].filter(Boolean).sort()[0] || ''; ex.b1[k] = base; }));
    /* говоріння: найкраща оцінка, більше спроб, свіжіша остання; історія — за часом. Завдання тижня й список документів — свіжіша зміна */
    ex.or = {}; [ea.or, eb.or].forEach(m => Object.entries(m && typeof m === 'object' ? m : {}).forEach(([k, v]) => { if (!v || typeof v !== 'object') return; const c = ex.or[k]; if (!c) { ex.or[k] = clone(v); return; }
      const base = ((v.last && v.last.at) || 0) > ((c.last && c.last.at) || 0) ? clone(v) : c; base.best = Math.max(c.best || 0, v.best || 0); base.n = Math.max(c.n || 0, v.n || 0); ex.or[k] = base; }));
    const oh = {}; [ea.orh, eb.orh].forEach(l => (Array.isArray(l) ? l : []).forEach(x => { if (x && x.at) oh[x.at] = x; })); const ohl = Object.values(oh).sort((x, y) => x.at - y.at).slice(-60); if (ohl.length) ex.orh = ohl;
    ex.wk = {}; [ea.wk, eb.wk].forEach(m => Object.entries(m && typeof m === 'object' ? m : {}).forEach(([k, v]) => { if (v && (!ex.wk[k] || (v.at || 0) >= (ex.wk[k].at || 0))) ex.wk[k] = clone(v); }));
    ex.chk = {}; [ea.chk, eb.chk].forEach(m => Object.entries(m && typeof m === 'object' ? m : {}).forEach(([k, v]) => { if (Math.abs(+v || 0) > Math.abs(ex.chk[k] || 0)) ex.chk[k] = +v; }));
    ['or', 'wk', 'chk'].forEach(k => { if (!Object.keys(ex[k]).length) delete ex[k]; });
    if (ex.pl || ex.plh || Object.keys(ex.b1).length || ex.or || ex.orh || ex.wk || ex.chk) out.ex = ex; }
  dropTextMistakes(out);
  out.rev = Math.max(a.rev || 0, b.rev || 0);
  return out;
}
const progressSig = st => Object.values(st.review || {}).reduce((x, r) => x + ((r && r.tries) || 0), 0) + '~' + Object.keys(st.mycards || {}).length + ':' + Object.keys(st.fixgloss || {}).length + '|' + Object.keys(st.done || {}).length + '|' + Object.keys(st.sessions || {}).length + '|' + Object.keys(st.cards || {}).length + '|' + Object.keys(st.mistakes || {}).length + '|' + Object.values(st.moves || {}).reduce((x, m) => Math.max(x, m.ts || 0), 0);
/* ---------- тестовий режим (лише адмін, на цьому пристрої): прогрес не зберігається ні тут, ні в базі,
   в аналітику йдуть лише витрачені токени ШІ, усе відкрито, у сесії є «Пропустити». Вимкнення перезавантажує сторінку — зміни зникають ---------- */
const testOn = () => !!PROFILE && isAdmin() && Store.get('test.' + PROFILE, false) === true;
/* ---------- «Спробувати» (до збереження уроку й у конструкторі): уся проба йде на копії прогресу. Не зберігається нічого:
   ні місце в сесії, ні картки, ні помилки, ні пройдені дні. Після виходу прогрес такий самий, як був ---------- */
let TRY = null;
const noSave = () => !!TRY || testOn();
function tryRun(fn) {
  if (TRY) tryEnd(); if (cloudT) pushCloud(); /* справжні зміни — у базу ще до проби */
  TRY = { s: S, y: window.scrollY, my: $('#main').scrollTop, open: true }; S = clone(S);
  try { fn(); } finally { if (TRY) TRY.open = false; }
  if ($('#player').hidden) tryEnd();
}
function tryEnd() { if (TRY) { S = TRY.s; TRY = null; pubSync(); ntSync(); } }
function setTest(on) {
  if (on) {
    save(); if (cloudT) pushCloud(); if (SLOT_Q.size) slotFlush(); flushAn();
    Store.set('test.' + PROFILE, true); toast('Тестовий режим увімкнено: прогрес не зберігається'); render(); return;
  }
  Store.del('test.' + PROFILE);
  try { Object.keys(localStorage).filter(k => /^skslov\.(ex|exlast)\.T\./.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) { }
  const p = flushAn(); if (p) Promise.race([p, new Promise(ok => setTimeout(ok, 1500))]).then(() => location.reload()); else location.reload();
}
function testBar() {
  return h('div', { class: 'testbar', role: 'status' }, h('span', { class: 'grow' }, h('b', null, 'Тестовий режим. '), 'Прогрес не зберігається, усе відкрито.'),
    h('button', { class: 'btn ghost small', type: 'button', onclick: () => setTest(false) }, 'Вимкнути'));
}
function save() {
  if (noSave()) return;
  S.rev = Date.now(); Store.set('p.' + PROFILE, S);
  if (CLOUD && UID && window.Cloud) { clearTimeout(cloudT); cloudT = setTimeout(pushCloud, 1500); ntSync(); }
}
function pushCloud() {
  clearTimeout(cloudT); cloudT = null;
  if (noSave()) return;
  if (!(CLOUD && UID && window.Cloud)) return;
  let size = 0; try { size = JSON.stringify(S).length; } catch (e) { }
  if (size > 880000) { SYNC = { state: 'err', err: 'прогрес завеликий для бази (' + Math.round(size / 1000) + ' КБ)', at: new Date().toLocaleTimeString('uk-UA') }; if (!pushCloud.warned) { pushCloud.warned = true; toast('Прогрес не зберігся в хмарі: він завеликий. Напиши Дімі.'); track('sync', { big: size }); } return; }
  SYNC.state = 'saving';
  window.Cloud.saveProgress(UID, NAMES[PROFILE], S).then(() => { pubSync(); SYNC = { state: 'ok', err: '', at: new Date().toLocaleTimeString('uk-UA') }; }, e => { SYNC = { state: 'err', err: e.code || e.message, at: new Date().toLocaleTimeString('uk-UA') }; toast('Прогрес не синхронізувався: ' + SYNC.err); if ($('#player').hidden) render(); });
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && cloudT) pushCloud(); if (document.visibilityState === 'hidden' && txT) txSync(); });
/* ---------- «Мої тексти»: окреме приватне сховище (texts/{uid} у базі — читає й пише лише автор), не в прогресі ----------
   TX = {items: {id: {id, title, body, date, ts}}, gone: {id: ts}} — на кожен текст перемагає новіша зміна, видалення не воскресають */
let TX = null, TX_P = null, txT = null;
const txEmpty = () => ({ items: {}, gone: {} });
function txNorm(o) {
  const out = txEmpty(); if (!o || typeof o !== 'object') return out;
  Object.values(o.items || {}).forEach(t => { if (t && typeof t.id === 'string' && typeof t.body === 'string') out.items[t.id] = { id: t.id.slice(0, 40), title: String(t.title || '').slice(0, 300), body: t.body.slice(0, 20000), date: String(t.date || '').slice(0, 10), ts: +t.ts || 1 }; });
  Object.entries(o.gone || {}).forEach(([k, v]) => { if (+v > 0) out.gone[k] = +v; });
  return out;
}
function txMerge(a, b) {
  const o = txEmpty();
  [a, b].forEach(x => Object.entries(x.gone).forEach(([k, v]) => { if (!o.gone[k] || v > o.gone[k]) o.gone[k] = v; }));
  [a, b].forEach(x => Object.values(x.items).forEach(t => { const c = o.items[t.id]; if (!c || t.ts > c.ts) o.items[t.id] = t; }));
  Object.keys(o.items).forEach(k => { if (o.gone[k] && o.gone[k] >= o.items[k].ts) delete o.items[k]; });
  return o;
}
function txGet() {
  if (!TX || TX_P !== PROFILE) { TX = txNorm(Store.get('tx.' + PROFILE, null)); TX_P = PROFILE; }
  return TX;
}
const txSig = X => JSON.stringify(X);
/** старі тексти, що лежали в прогресі (видимому іншим учасникам у базі), переносимо в приватне сховище й прибираємо з прогресу */
function txAdopt() {
  if (!S || !Array.isArray(S.texts) || !S.texts.length) return;
  const add = txEmpty(); S.texts.forEach(t => { if (t && t.id) add.items[t.id] = { id: String(t.id), title: t.title || '', body: String(t.body || ''), date: t.date || '', ts: +t.ts || 1 }; });
  TX = txMerge(txGet(), txNorm(add)); Store.set('tx.' + PROFILE, TX);
  S.texts = []; save(); txPush(0);
}
function txList() { return Object.values(txGet().items).sort((a, b) => (a.ts || 0) - (b.ts || 0)); }
function txPut(t) { const X = txGet(); X.items[t.id] = { id: t.id, title: t.title, body: t.body, date: t.date, ts: Date.now() }; delete X.gone[t.id]; Store.set('tx.' + PROFILE, X); txPush(); }
function txDel(id) { const X = txGet(); delete X.items[id]; X.gone[id] = Date.now(); Store.set('tx.' + PROFILE, X); txPush(); }
function txWipe() { const X = txGet(); Object.keys(X.items).forEach(id => { X.gone[id] = Date.now(); }); X.items = {}; Store.set('tx.' + PROFILE, X); txPush(); }
function txPush(ms) { clearTimeout(txT); txT = setTimeout(txSync, ms == null ? 800 : ms); }
let TX_SYNC = { state: 'local', err: '' };
/** злити з копією в базі й записати; спершу читаємо, щоб не затерти зміни з іншого пристрою */
async function txSync() {
  clearTimeout(txT); txT = null;
  if (!(CLOUD && UID && window.Cloud && window.Cloud.saveTexts)) return;
  const prof = PROFILE;
  try {
    const d = await window.Cloud.loadTexts(UID); let remote = txEmpty();
    if (d && d.json) { try { remote = txNorm(JSON.parse(d.json)); } catch (e) { } }
    if (prof !== PROFILE) return;
    const before = txSig(txGet()); TX = txMerge(txGet(), remote); Store.set('tx.' + PROFILE, TX);
    if (txSig(TX) !== txSig(remote)) await window.Cloud.saveTexts(UID, JSON.stringify(TX));
    TX_SYNC = { state: 'ok', err: '' };
    if (txSig(TX) !== before && /^texts?(-|$)/.test(location.hash.slice(1)) && $('#player').hidden && !$('#dlg')) render();
  } catch (e) { TX_SYNC = { state: 'err', err: e.code || e.message }; }
}
/** усі інші профілі — для вогників і календаря */
/* Чужий прогрес читає лише адмін. Решта отримує з бази (streaks/{uid}) тільки вогник: { d: останній день, n: скільки днів },
   а від редакторів — ще перенесення занять курсу, бо це спільний розклад. */
function pubDoc(st, key) {
  const t = today(), y = addDays(t, -1), n = streakOf(st, key), o = { v: 1, n, d: !n ? '' : dayOn(st, t, key) ? t : y };
  if (canEdit(key)) { const cut = addDays(t, -60), mv = {}; Object.entries((st && st.moves) || {}).forEach(([k, v]) => { if (k >= cut) mv[k] = v; }); o.mv = mv; o.lg = ((st && st.classLog) || []).slice(-60); }
  return o;
}
let PUB_LAST = '', pubT = null;
function pubSync(now) {
  if (!(CLOUD && UID && window.Cloud && window.Cloud.saveStreak) || noSave() || isViewer()) return;
  clearTimeout(pubT); pubT = setTimeout(() => { if (TRY) return; const j = JSON.stringify(pubDoc(S, PROFILE)); if (j === PUB_LAST) return; window.Cloud.saveStreak(UID, window.Cloud.email, j).then(() => { PUB_LAST = j; }, () => { }); }, now ? 0 : 2500);
}
/** адмін виправив дні людини: оновлюємо вогник, який бачать інші */
function pubFor(key, email) {
  if (key === PROFILE) { pubSync(true); return null; } const uid = OTHER_UID[key]; if (!uid || !OTHER[key] || isViewer(key) || !window.Cloud.saveStreak) return null;
  return window.Cloud.saveStreak(uid, email, JSON.stringify(pubDoc(OTHER[key], key))).then(() => true, () => false);
}
/** стан іншого учасника з його публічного документа: лише вогник (і перенесення занять від редакторів) */
function pubState(j) { let o; try { o = JSON.parse(j); } catch (e) { return null; } return Object.assign(newState(), { pub: { n: Math.max(0, Math.min(9999, o.n | 0)), d: String(o.d || '') }, moves: o.mv && typeof o.mv === 'object' ? o.mv : {}, classLog: Array.isArray(o.lg) ? o.lg : [] }); }
function stateOf(p) { if (p === PROFILE) return S; if (CLOUD) return OTHER[p] || null; const st = Store.get('p.' + p, null); return st ? Object.assign(newState(), st) : null; }
/** чиї вогники й календар бачу я: глядачів бачить лише адмін; адмін може сховати будь-кого (видно тоді лише в налаштуваннях) */
function othersAll(hiddenOnly) {
  const hid = (S.settings && S.settings.hide) || [];
  return Object.keys(NAMES).filter(p => p !== PROFILE && (isAdmin() || !isViewer(p)) && (hiddenOnly ? isAdmin() && hid.includes(p) : !(isAdmin() && hid.includes(p)))).map(p => ({ id: p, st: stateOf(p) }));
}
/** стани тих, хто може переносити заняття (адмін і редактор), разом зі своїм */
function editorStates() { return Object.keys(NAMES).filter(p => canEdit(p)).map(stateOf).filter(Boolean); }

/* ---------- вміст ---------- */
const C = { lessons: {}, banks: {}, errors: [] };
function addLessonObj(L, src) {
  const E = validateAny(L);
  if (E.length) { C.errors.push(src + ': ' + E[0]); return false; }
  storeContent(L); return true;
}
function storeContent(L) { if (L.track === 'e') { C.exams = C.exams || {}; C.exams[L.id] = L; return; } if (L.track === 'n') { C.num = L; return; } if (L.track === 'd') { C.dict = C.dict || {}; C.dict[L.id] = L; WIDX = null; GUESS.clear(); return; } if (L.track === 'p') { C.phrases = L; return; } if (L.track === 's') C.banks[L.id] = L; else C.lessons[L.id] = L; WIDX = null; LEMS = null; SIB = null; DIDX = null; CIDX = null; GUESS.clear(); }
const validateAny = L => L && L.track === 'e' ? validateExam(L) : L && L.track === 'n' ? validateNum(L) : L && L.track === 'd' ? validateDict(L) : L && L.track === 'p' ? validatePhrases(L) : L && L.track === 's' ? validateBank(L) : validateLesson(L);
/** банк речень тренажера: {schema:1, id:'s01', track:'s', num:1..5, title, desc, items:[{id, uk, sk:[…], hint}]} */
function validateBank(L) {
  const E = [];
  if (L.schema !== 1) E.push('schema має бути 1');
  if (!Number.isInteger(L.num) || L.num < 1 || L.num > 9) E.push('num: рівень від 1 до 9');
  if (L.id !== 's' + pad(L.num)) E.push('id має бути "s' + pad(L.num) + '"');
  if (typeof L.title !== 'string' || !L.title) E.push('немає title');
  if (!Array.isArray(L.items) || !L.items.length) E.push('немає речень (items)');
  const ids = new Set();
  (L.items || []).forEach((x, i) => {
    if (!x || typeof x.id !== 'string' || typeof x.uk !== 'string' || !x.uk || !Array.isArray(x.sk) || !x.sk.length || x.sk.some(v => typeof v !== 'string' || !v)) E.push('речення ' + (i + 1) + ': потрібні id, uk і sk (масив варіантів)');
    else if (ids.has(x.id)) E.push('речення ' + (i + 1) + ': повторюється id ' + x.id); else ids.add(x.id);
  });
  return E;
}
async function loadContent() {
  C.lessons = {}; C.banks = {}; C.errors = []; C.phrases = null; C.dict = {}; C.num = null;
  if (CLOUD) {
    const docs = await window.Cloud.loadLessons();
    docs.forEach(d => { try { addLessonObj(JSON.parse(d.json), d.id); } catch (e) { C.errors.push(d.id); } });
    return;
  }
  (Store.get('lessons.local', []) || []).forEach(L => addLessonObj(L, 'local'));
  for (const f of LESSON_FILES) {
    try {
      const r = await fetch(f, { cache: 'no-cache' });
      const L = await r.json();
      if (!C.lessons[L.id] && !C.banks[L.id]) addLessonObj(L, f);
    } catch (e) { C.errors.push(f); }
  }
}
const lessonsOf = tr => Object.values(C.lessons).filter(L => L.track === tr).sort((a, b) => a.num - b.num);
const lid = (tr, n) => tr + pad(n);
const dayKey = (L, d) => L.id + ':' + d.n;
const isDone = (L, d) => !!S.done[dayKey(L, d)];
const cardById = (L, id) => (L.cards || []).find(c => c.id === id);
/** перший непройдений день, починаючи з уроку, який користувач обрав («Мій урок») */
/** з якого уроку вчитися в цій доріжці. Уроків лексики менше, ніж граматики: хто йде разом з курсом, бере останній урок лексики */
function focusOf(tr) {
  const f = focusNum(); if (tr !== 'v') return f;
  const all = lessonsOf('v'), last = all.length ? all[all.length - 1].num : 1; return onCourse() && f >= courseNum() ? last : Math.min(f, last);
}
/** наступний непройдений день: спершу з уроку «Я вчу з…» і далі, а коли там усе пройдено — пропущені дні попередніх уроків (strict — без них) */
function nextDay(tr, strict) {
  const f = focusOf(tr), find = ok => { for (const L of lessonsOf(tr)) { if (!ok(L)) continue; for (const d of L.days) if (!isDone(L, d) && !(d.kind === 'review' && skipRev(L))) return { L, d }; } return null; };
  return find(L => L.num >= f) || (strict ? null : find(L => L.num < f));
}
/** перейти до уроку курсу: «Сьогодні» дає його дні, а пропущені лишаються на потім */
function goCourse() {
  const from = (nextDay('g') || { L: { num: 0 } }).L.num, n = courseNum(); S.focus = n; if (savedSession('today')) dropSession('today');
  save(); track('pace', { a: 'go', n, f: from }); render(); toast('«Сьогодні»: урок ' + n + '. Пропущене лишилось у «Уроках»');
}
/** курс попереду: питаємо одразу під сесією, а не в згорнутому блоці. «По порядку» — не питати, доки курс не піде ще на 3 уроки далі */
function paceCard() {
  if (!onCourse() || nbOn() || focusNum() >= courseNum()) return null; const g = nextDay('g', true), n = courseNum();
  if (!g || g.L.num >= n || n - ((S.news && S.news.pace) || 0) < 3) return null;
  return h('div', { class: 'card', style: 'gap:10px' }, h('h3', null, '«Сьогодні» дає урок ' + g.L.num + ', а курс на ' + n + '‑му'),
    h('p', { class: 'small muted' }, 'Сесія йде по порядку: бере перший непройдений день, тому слова й вправи поки з уроку ' + g.L.num + '. Можна перейти до уроку курсу, а пропущене добрати пізніше.'),
    h('div', { class: 'row wrap' }, h('button', { class: 'btn ghost small', type: 'button', onclick: goCourse }, 'Вчити ' + n + '-й'),
      h('button', { class: 'btn ghost small', type: 'button', onclick: () => { S.news = Object.assign({}, S.news, { pace: n }); save(); track('pace', { a: 'stay', n, f: g.L.num }); render(); toast('Гаразд, ідемо по порядку. Змінити можна в блоці «Уроки»'); } }, 'Іти по порядку')));
}
/** наскільки уроків ти позаду курсу в цій доріжці (0 — у темпі або не на курсі) */
function behindBy(tr) { if (!onCourse()) return 0; const L = classLesson(tr), nd = nextDay(tr, true); return L && nd ? Math.max(0, L.num - nd.L.num) : 0; }
/** «Пропускати старі дні повторення»: лише уроки, від яких курс уже пішов далі ніж на 2 (їх повторюють картки, помилки й контрольні) */
const skipRev = L => { if (!(S && S.settings && S.settings.skiprev) || !onCourse()) return false; const top = L.track === 'g' ? courseNum() : Math.max(0, ...Object.values(C.lessons).filter(x => x.track === L.track).map(x => x.num)); return L.num < top - 2; };
const BEHIND = 3; /* більше ніж на 3 уроки позаду: замість розминки — «Мінімум до заняття» */
function chooseFocus() {
  let pick = focusNum(); const svT = savedSession('today');
  const grid = h('div', { class: 'numgrid' }, Array.from({ length: 35 }, (_, i) => i + 1).map(n => h('button', { class: n === pick ? 'on' : '', onclick: () => { pick = n; grid.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.textContent === n)); } }, n)));
  dialog('З якого уроку вчитися?', h('div', { class: 'col' }, h('p', { class: 'muted small' }, '«Сьогодні» даватиме дні граматики й лексики, починаючи з цього уроку (тобто уроки цього тижня курсу). Попередні уроки лишаються в «Уроках», їх можна пройти будь-коли.'),
    svT ? h('p', { class: 'small' }, 'Незавершена сесія на сьогодні почнеться заново з нового уроку.') : null, grid),
    [['Скасувати', () => { }, 'ghost'], ['Зберегти', () => { S.focus = pick; if (svT) resetSession('today'); save(); render(); toast('«Сьогодні»: уроки з ' + pick + '-го'); }]]);
}
function doneSummary() { const m = {}; Object.keys(S.done).forEach(k => { const [l, n] = k.split(':'); (m[l] = m[l] || []).push(+n); }); return Object.keys(m).sort().map(l => (l[0] === 'g' ? 'Г' : 'Л') + (+l.slice(1)) + ': ' + m[l].sort((a, b) => a - b).join(',')).join(' · '); }
function lessonProgress(L) { return L.days.filter(d => isDone(L, d)).length; }

/* ---------- інтервальне повторення ---------- */
/** перше знайомство зі словом. Повертає 'new', якщо картку щойно створено (t — коли: потрібне, щоб скидання не поверталося з інших пристроїв) */
function srsLearn(L, c, knew) {
  const k = L.id + ':' + c.id, o = S.cards[k];
  if (o && !knew) { o.b = 0; o.due = today(); o.lt = Date.now(); return; }
  if (o && cardLvl(o) >= 2) return; /* «вже знаю» не знижує вищий рівень */
  /* те саме слово вже вчиш з іншого уроку: беремо його стан, а не починаємо з нуля */
  const sib = !o && cardSiblings(k).map(x => S.cards[x]).filter(x => x && cardLvl(x) >= 1).sort((a, b) => cardLvl(b) - cardLvl(a))[0];
  if (sib) { S.cards[k] = Object.assign({}, sib, { t: Date.now() }); delete S.cards[k].lt; return ''; }
  S.cards[k] = Object.assign({ b: knew ? 2 : 0, due: knew ? addDays(today(), SRS_IV[2]) : today() }, knew ? {} : { lt: Date.now() }, { t: (o && o.t) || Date.now() });
  return o ? '' : 'new';
}
const cardLvl = c => (c && c.b != null ? c.b : 1);
/** щоденна статистика для «Мого прогресу»: S.st['YYYY-MM-DD'] = { g:[прав, усього], v:[…], c:[…] } (g — граматика й тренажери, v — лексика, c — картки) */
function statAdd(k, ok) {
  S.st = S.st && typeof S.st === 'object' ? S.st : {}; const d = today(), o = S.st[d] = S.st[d] || {};
  const a = Array.isArray(o[k]) ? o[k] : [0, 0]; a[0] += ok ? 1 : 0; a[1]++; o[k] = a;
  const keys = Object.keys(S.st); if (keys.length > 120) keys.sort().slice(0, keys.length - 120).forEach(x => delete S.st[x]);
}
/** сума за дні [from…to]: { g, v, c } у вигляді [прав, усього] */
function statSum(from, to) { const r = { g: [0, 0], v: [0, 0], c: [0, 0] }; Object.entries(S.st || {}).forEach(([d, o]) => { if (d < from || d > to || !o) return; ['g', 'v', 'c'].forEach(k => { if (Array.isArray(o[k])) { r[k][0] += o[k][0] || 0; r[k][1] += o[k][1] || 0; } }); }); return r; }
const statN = d => { const o = (S.st || {})[d]; return o ? ['g', 'v', 'c'].reduce((n, k) => n + (Array.isArray(o[k]) ? o[k][1] || 0 : 0), 0) : 0; };
/** нове слово (рівень 0) з'являється на повтор щонайменше через 2 години після вивчення — увечері того ж дня */
const cardIsDue = (c, t) => !!c && (c.due || '') <= (t || today()) && !(c.b === 0 && c.lt && Date.now() - c.lt < 2 * 3600e3);
/** важке слово: забував 3+ рази і ще не дійшло до двотижневого інтервалу */
const hardCard = c => !!c && (c.l || 0) >= 3 && cardLvl(c) < 4;
const lvlLabel = c => cardLvl(c) === 0 ? 'вчиш' : 'рівень ' + cardLvl(c) + (hardCard(c) ? ' · важке' : '');
const cardMode = () => (S.settings && S.settings.cmode) || 'mix';
/** прибрати картки (з позначкою часу, щоб злиття з іншим пристроєм їх не повернуло) */
function forgetCards(keys) { const now = Date.now(); S.cgone = S.cgone || {}; let n = 0; keys.forEach(k => { if (S.cards[k]) { delete S.cards[k]; n++; } S.cgone[k] = now; }); return n; }
/** скинута незавершена сесія: слова, вперше вивчені в ній у днях, які так і не завершено, — геть з карток */
function forgetSessionCards(key) {
  const sv = savedSession(key); if (!sv || !Array.isArray(sv.items)) return 0;
  const keys = sv.items.filter(it => it.newCard && !(sv.parts && sv.parts[it.part] && sv.parts[it.part].key && S.done[sv.parts[it.part].key])).map(it => it.newCard);
  return keys.length ? forgetCards(keys) : 0;
}
/** скидання незавершеної сесії користувачем (не автоматичне завершення) */
function resetSession(key) { const n = forgetSessionCards(key); dropSession(key); save(); return n; }
/** оцінка картки: 0 — забув (назад на 2 рівні, завтра), 1 — важко (рівень не росте, короткий інтервал), 2 — легко (наступний інтервал) */
function srsReview(key, g) {
  if (g === true) g = 2; else if (g === false) g = 0;
  const c = S.cards[key] || { b: 0, t: Date.now() }, b = cardLvl(c);
  if (g === 0) { c.b = Math.max(0, b - 2); c.l = (c.l || 0) + 1; c.due = addDays(today(), 1); }
  else if (g === 1) { c.b = Math.max(1, b); c.due = addDays(today(), Math.max(1, SRS_IV[c.b - 1])); }
  else { c.b = Math.min(b + 1, 6); c.due = addDays(today(), SRS_IV[c.b]); }
  delete c.lt; c.r = Date.now(); S.cards[key] = c;
  /* те саме слово з інших уроків рухається разом, щоб не повторювати його двічі */
  cardSiblings(key).forEach(k => { if (S.cards[k]) S.cards[k] = Object.assign({}, c, { t: S.cards[k].t || c.t }); });
}
/* ---------- основні й додаткові слова, однакові слова з різних уроків ---------- */
/** додаткове слово (у JSON уроку "core": false): у повтори йде лише з увімкненим перемикачем «Додаткові слова» */
const extraOn = () => !!(S.settings && S.settings.extra);
const isExtra = c => !!c && c.core === false;
const wordNorm = sk => String(sk || '').toLowerCase().replace(/\s*\([^)]*\)/g, '').replace(/[.!?…]+$/, '').replace(/\s+/g, ' ').trim();
let SIB = null;
/** ключі тієї самої картки (те саме слово) в інших уроках */
function cardSiblings(key) {
  if (!SIB) { SIB = new Map(); Object.values(C.lessons).forEach(L => (L.cards || []).forEach(c => { const w = wordNorm(c.sk); if (!w) return; const a = SIB.get(w) || []; a.push(L.id + ':' + c.id); SIB.set(w, a); })); }
  const x = cardFromKey(key); if (!x || x.L.id === 'my') return [];
  return (SIB.get(wordNorm(x.c.sk)) || []).filter(k => k !== key);
}
/** картка бере участь у повторах: свої слова й основні — завжди, додаткові — з перемикачем */
function cardActive(x) { return !!x && (x.L.id === 'my' || extraOn() || !isExtra(x.c)); }
/** одне слово — одна картка в повторі: з однакових лишаємо ту, що чекає найдовше */
function uniqWords(list) {
  const seen = new Map();
  list.forEach(x => { const w = x.L.id === 'my' ? 'my:' + x.key : wordNorm(x.c.sk); const p = seen.get(w); if (!p || ((S.cards[x.key] || {}).due || '') < ((S.cards[p.key] || {}).due || '')) seen.set(w, x); });
  return [...seen.values()];
}
/** мої слова: віртуальний «урок» з картками, які додав сам (S.mycards) */
function myLesson() { return { id: 'my', track: 'm', num: 0, title: 'Мої слова', cheats: [], days: [], cards: Object.entries(S.mycards || {}).filter(([, c]) => !c.gone).map(([id, c]) => ({ id, sk: c.sk, uk: c.uk, ex: c.ex || '' })) }; }
function cardFromKey(key) { const [l, id] = key.split(':'); const L = l === 'my' ? myLesson() : C.lessons[l]; const c = L && cardById(L, id); return c ? { L, c, key } : null; }
function dueCards() { const t = today(); return uniqWords(Object.keys(S.cards).filter(k => cardIsDue(S.cards[k], t)).map(cardFromKey).filter(cardActive)); }
/** скільки карток у сесії «Сьогодні»: до 25 — усі; більше — п'ята частина боргу, від 25 до 40 */
function todayCardN(n) { return n <= 25 ? n : Math.min(40, Math.max(25, Math.ceil(n / 5))); }
/** 65% картки поточних уроків, 35% старі (40% при 10+ старих помилках) */
function pickCards(list, n) {
  const cur = new Set([lid('g', courseNum()), (nextDay('g') || {}).L && nextDay('g').L.id, (nextDay('v') || {}).L && nextDay('v').L.id]);
  /** спершу ті, що чекають найдовше, а серед них — найслабші (нижчий рівень) */
  const urg = arr => shuffle(arr).sort((x, y) => ((S.cards[x.key] || {}).due || '').localeCompare((S.cards[y.key] || {}).due || '') || ((S.cards[x.key] || {}).b || 1) - ((S.cards[y.key] || {}).b || 1));
  const a = urg(list.filter(x => cur.has(x.L.id))), b = urg(list.filter(x => !cur.has(x.L.id)));
  const nb = Math.min(b.length, Math.round(n * oldShare())); const out = a.slice(0, n - nb).concat(b.slice(0, nb));
  return shuffle(out.length < n ? out.concat(b.slice(nb, nb + n - out.length)) : out);
}

/** частка минулих уроків у повторенні: 35%, а при 10+ помилках з минулих уроків — 40% */
function oldShare() { const cur = new Set([(nextDay('g') || {}).L, (nextDay('v') || {}).L].filter(Boolean).map(L => L.id)); return Object.values(S.mistakes).filter(m => m.lid && !cur.has(m.lid)).length >= 10 ? 0.4 : 0.35; }
/* ---------- помилки ---------- */
/** питання до тексту («Питання до тексту», «Правда / неправда», «Що ти почув»): через кілька днів без тексту вони безглузді,
    тож у «Помилки» й повторення не йдуть. Завдання «Послухай і дай відповідь» звучить разом із текстом, його лишаємо */
const isTextTask = (key, task) => /^[gv]\d+:(q|tfn)\d+$/.test(key || '') || (/^[gv]\d+:lq\d+$/.test(key || '') && !(task && task.aud));
const dropTextMistakes = st => { let n = 0; Object.entries((st && st.mistakes) || {}).forEach(([k, m]) => { if (isTextTask(k, m && m.task)) { delete st.mistakes[k]; n++; } }); return n; };
function addMistake(item, st, ua, exp) {
  if (!item.mkey || item.min || isTextTask(item.mkey, item.task)) return;
  const m = S.mistakes[item.mkey] || { lid: item.L ? item.L.id : '', task: item.task, n: 0, ok: 0 };
  m.n++; m.ok = 0; m.last = today(); delete m.fx;
  if (item.type === 'dia') { S.mistakes[item.mkey] = m; save(); return; } /* у тренуванні діакритики лишаємо початкове речення й відповідь */
  if (exp) m.e = String(exp).slice(0, 300);
  /* для розділів «Помилок»: остання оцінка (almost = лише діакритика), скільки разів «майже», остання відповідь */
  m.st = st === 'almost' ? 'almost' : 'bad'; if (st === 'almost') m.al = (m.al || 0) + 1;
  if (ua) m.u = String(ua).slice(0, 200);
  S.mistakes[item.mkey] = m; save();
}
/** правильна відповідь: перша — помилка ховається («ще перевірю»), друга в інший день — зникає зовсім */
function fixMistake(item) {
  const m = S.mistakes[item.mkey]; if (!m) return;
  const t = today();
  if (!m.fx) { m.fx = t; m.ok = 1; save(); }
  else if (m.fx < t) { delete S.mistakes[item.mkey]; save(); }
}
const mOpen = m => m && !m.fx;
/** «ще перевірю» повертається в розминки й дні повторення через 2 дні після першої правильної відповіді */
const mRecheck = m => m && m.fx && m.fx <= addDays(today(), -2);
const mistakeCount = () => Object.values(S.mistakes).filter(mOpen).length;
/** розділ помилки: лише діакритика, форми слів, вибір і пари, речення */
function mCat(m) {
  if (m.st === 'almost') return 'dia';
  const t = (m.task && m.task.t) || '';
  if (t === 'choice' || t === 'match') return 'pick';
  if (t === 'tfn') return 'pick';
  if (t === 'tr' || t === 'build' || t === 'tf') return 'sent';
  return 'form';
}
const M_CATS = [
  { k: 'dia', t: 'Лише діакритика', d: 'Слово правильне, бракує риски чи гачека', ic: 'á', cls: 'o' },
  { k: 'form', t: 'Форми слів', d: 'Відмінки, закінчення, дієслова', ic: '-ou', cls: 'b' },
  { k: 'pick', t: 'Вибір і пари', d: 'Тести, «з\'єднай пари»', ic: '✓', cls: 'g' },
  { k: 'sent', t: 'Речення', d: 'Переклад, «збери речення»', ic: 'Aa', cls: 'n' }];

/* ---------- побудова завдань ---------- */
function expandTask(L, t, base) {
  if (t.t === 'learn') return t.cards.map(id => cardById(L, id)).filter(Boolean).map(c => ({ type: 'learn', L, card: c }));
  if (t.t === 'read') {
    const out = [{ type: 'readp', L, paras: t.p }];
    (t.qs || []).forEach(qi => { const q = L.text.qs[qi]; out.push({ type: 'choice', L, mkey: L.id + ':q' + qi, task: { t: 'choice', q: 'Питання до тексту', sk: q.q, uk: q.uk, o: q.o, a: q.a, why: q.why } }); });
    return out;
  }
  return [{ type: t.t, L, task: t, mkey: base }];
}
/** «Правда / неправда / не сказано» до тексту уроку: n тверджень (одне «не сказано» — обов'язково, якщо є) */
function tfnItems(L, n) {
  const all = ((L.text && L.text.tfn) || []).map((x, i) => ({ type: 'tfn', L, mkey: L.id + ':tfn' + i, task: Object.assign({ t: 'tfn' }, x) }));
  if (!n || n >= all.length) return shuffle(all);
  const ns = all.filter(x => x.task.a === 'n'), rest = all.filter(x => x.task.a !== 'n');
  return shuffle(sample(ns, 1).concat(sample(rest, n - Math.min(1, ns.length))));
}
/** «Перетвори речення» уроку: L.tf, d — день уроку, куди воно стає */
const TF_OVR = { 'g11|Idem do školy.': 'sz', 'g22|Vzali sme úver. Úroky sú nízke.': 'pricina2', 'g22|Máme byt. Rodičia nám pomohli.': 'pricina2',
  'v01|Natália má dvadsaťtri rokov.': 'g02:bytmat', 'v07|Mama má zelené oči.': 'g02:bytmat', 'v02|Martin je študent.': 'v03:zeny',
  'v12|Tu je bunda. Skúste si ju.': 'vobchode', 'v06|To je môj mobil.': 'g17:privl', 'g35|Mesto založili v stredoveku.': 'g30:pasivum',
  'g30|Postavili mu pomník.': 'pasivum', 'g21|Táto topánka je úzka.': 'g18:ten', 'g31|Tento oblek je tmavý.': 'g18:ten',
  'g24|Prišiel načas.': 'v03:slovesa', 'g12|Veziem cigarety.': 'v03:slovesa', 'g07|Bývam v internáte.': 'v03:slovesa', 'g07|Bývam na internáte.': 'v03:slovesa' };
/** шпаргалка для «Перетвори речення»: за типом перетворення, а не за словами в реченні */
function tfCheat(lid, x) {
  if (x.cheat) return x.cheat; const o = TF_OVR[lid + '|' + x.sk]; if (o) return o;
  const q = String(x.q || ''), why = String(x.why || ''), ans = (x.a || []).join(' ');
  if (q.startsWith('Постав у минулий час') && lid !== 'g05') return 'g05:minuly';
  if (q.startsWith('Постав у майбутній час')) return why.includes('byť') ? 'g02:bytmat' : lid === 'g20' ? 'buduci' : 'g20:buduci';
  if (/умовний спосіб/i.test(q) || /умовн/i.test(why) || / by s/.test(ans)) { if (/keby|«ak»/.test(q)) return null; return lid === 'g23' ? 'kondicional' : 'g23:kondicional'; }
  if (q.startsWith('Зроби заперечення')) {
    if (/nikto|nič/.test(q)) return null;
    if (why.includes('byť') || ans.includes('nie je') || ans.includes('nemám')) return lid === 'g02' ? 'bytmat' : 'g02:bytmat';
    return lid === 'v03' ? 'slovesa' : 'v03:slovesa';
  }
  return null;
}
function tfItems(L, day) { return ((L.tf || [])).map((x, i) => { const c = tfCheat(L.id, x); return { type: 'tf', L, mkey: L.id + ':tf' + i, task: Object.assign({ t: 'tf' }, x, c ? { cheat: c } : {}) }; }).filter(x => !day || x.task.d === day); }
const GRADED = ['choice', 'input', 'match', 'det', 'tr', 'build', 'dict', 'fix', 'tf', 'tfn'];
function lessonPool(L) {
  const pool = [];
  L.days.forEach(d => { if (d.kind === 'new') d.tasks.forEach((t, i) => { if (GRADED.includes(t.t)) pool.push({ type: t.t, L, task: t, mkey: L.id + ':' + d.n + ':' + i }); }); });
  return pool.concat(tfItems(L));
}
function mistakeItems(filter, all) {
  return Object.entries(S.mistakes).filter(([k, m]) => m && m.task && (all || mOpen(m) || mRecheck(m)) && (!filter || filter(m))).map(([k, m]) => ({ type: m.task.t, L: C.lessons[m.lid] || null, task: m.task, mkey: k, fromMistakes: true, phr: /^phr:/.test(k) ? k.split(':').slice(1, 3).join(':') : undefined }));
}
function reviewItems(L, count) {
  const nCur = Math.round(count * (1 - oldShare()));
  const cards = (L.cards || []).map(c => ({ type: 'flash', L, card: c, key: L.id + ':' + c.id, dir: Math.random() < 0.5 ? 'sk' : 'uk' }));
  const nCards = Math.min(3, cards.length);
  /* два «Знайди помилку» з завдань на вибір цього уроку (якщо такі є) */
  const fx = sample(lessonPool(L).map(fixItem).filter(Boolean), 2);
  const cur = sample(lessonPool(L).filter(x => !fx.some(f => f.mkey && f.mkey === x.mkey + ':fix')), Math.max(0, nCur - nCards - fx.length)).concat(fx, sample(cards, nCards));
  const nOld = count - nCur;
  let old = sample(mistakeItems(m => m.lid !== L.id), Math.ceil(nOld / 2));
  /** граматика й вправи з уже пройдених уроків, а не лише картки */
  const started = Object.values(C.lessons).filter(X => X.id !== L.id && X.days.some(d => isDone(X, d)));
  old = old.concat(sample(started.flatMap(X => lessonPool(X).filter(x => x.type !== 'match')), nOld - old.length));
  if (old.length < nOld) {
    const others = Object.keys(S.cards).map(cardFromKey).filter(x => x && x.L.id !== L.id).map(x => ({ type: 'flash', L: x.L, card: x.c, key: x.key, dir: 'sk' }));
    old = old.concat(sample(others, nOld - old.length));
  }
  const week = addDays(today(), -7);
  const own = sample(mistakeItems(m => m.lid === L.id), 3).concat(sample(mistakeItems(m => m.lid !== L.id && (m.last || '') >= week), 2));
  let all = cur.concat(old, own);
  if (all.length < count) all = all.concat(sample(lessonPool(L), count - all.length));
  const seen = new Set(); all = all.filter(x => !x.mkey || (seen.has(x.mkey) ? false : (seen.add(x.mkey), true)));
  return shuffle(all);
}
/** «Знайди помилку»: речення із завдання на вибір, у пропуск ставимо неправильний варіант; треба торкнутися хибного слова */
function fixItem(x) {
  if (!x || x.type !== 'choice' || !x.task) return null;
  const t = x.task, sk = String(t.sk || '').replace(/\*\*/g, '');
  if (!Array.isArray(t.o) || t.o.length < 2 || t.o.some(o => CYR.test(o)) || sk.split('___').length !== 2 || /^Як відповісти/.test(t.q || '')) return null;
  const [pre0, post0] = sk.split('___'); const pre = pre0, post = post0.replace(/^\s*\([^)]*\)/, '');
  if (pre && !/[\s„“"(]$/.test(pre) || post && !/^[\s.,!?;:…]/.test(post)) return null;
  const right = String(t.o[t.a] || '').trim();
  const wrongs = t.o.filter((o, i) => i !== t.a && String(o).trim() && String(o).trim().toLowerCase() !== right.toLowerCase() && !/\s/.test(String(o).trim()) === !/\s/.test(right));
  if (!right || !wrongs.length || /\s/.test(right) || !(t.uk || t.ukq)) return null; /* без перекладу речення помилка може бути неоднозначною */
  const d = String(pick(wrongs)).trim();
  const start = pre.trim() ? pre.trim().split(/\s+/).length : 0, n = d.split(/\s+/).length;
  const bad = Array.from({ length: n }, (_, i) => start + i);
  const tidy = x => x.replace(/\s+/g, ' ').replace(/\s+([.,!?;:…])/g, '$1').trim();
  const sent = tidy(pre + d + post), good = tidy(pre + right + post);
  return Object.assign({}, x, { type: 'fix', mkey: x.mkey ? x.mkey + ':fix' : null, task: { t: 'fix', q: 'Знайди помилку', sk: sent, bad, right: good, wrong: d, ok: right, uk: t.uk || t.ukq || '', why: t.why || '' } });
}
/** міні-повтор на початку нового дня: 3–4 вправи з того, що пройдено 1–3 дні тому */
const MINI = ['tr', 'build', 'choice', 'input', 'det'];
function miniReview(L, d) {
  const from = addDays(today(), -3), t0 = today(), pool = [];
  Object.values(C.lessons).forEach(X => X.days.forEach(dd => { const dt = S.done[dayKey(X, dd)]; if (dd.kind === 'new' && dt && dt >= from && dt < t0 && !(X.id === L.id && dd.n === d.n)) dd.tasks.forEach((t, i) => { if (MINI.includes(t.t)) pool.push({ type: t.t, L: X, task: t, mkey: X.id + ':' + dd.n + ':' + i, mini: true }); }); }));
  if (pool.length < 3) L.days.forEach(dd => { if (dd.kind === 'new' && dd.n < d.n) dd.tasks.forEach((t, i) => { if (MINI.includes(t.t)) pool.push({ type: t.t, L, task: t, mkey: L.id + ':' + dd.n + ':' + i, mini: true }); }); });
  const seen = new Set(); return sample(pool.filter(x => !seen.has(x.mkey) && seen.add(x.mkey)), d.n === 1 && !pool.length ? 0 : 4);
}
/** слова, які вчать пізніше, але вправа цього дня їх уже потребує (d.early): показуємо перед вправами, якщо ще не вивчені */
const earlyItems = (L, d) => (d.early || []).filter(id => !S.cards[L.id + ':' + id]).map(id => cardById(L, id)).filter(Boolean).map(c => ({ type: 'learn', L, card: c }));
/** у свій звичайний день таке слово вже не нове */
const wasEarly = (L, d, id) => !!S.cards[L.id + ':' + id] && L.days.some(x => x.n < d.n && ((x.early || []).includes(id) || x.tasks.some(t => t.t === 'learn' && t.cards.includes(id))));
function dayItems(L, d) {
  let out = []; const li = d.tasks.findIndex(t => t.t === 'learn'); if (li < 0) out = earlyItems(L, d);
  /* «Правда / неправда» — лише в останньому дні з текстом, одразу після питань до тексту */
  const lastRead = L.days.reduce((n, x) => x.kind === 'new' && x.tasks.some(t => t.t === 'read') ? x.n : n, 0);
  const lastTi = d.n === lastRead ? d.tasks.map(t => t.t).lastIndexOf('read') : -1;
  d.tasks.forEach((t, i) => { out = out.concat(expandTask(L, t.t === 'learn' ? Object.assign({}, t, { cards: t.cards.filter(id => !wasEarly(L, d, id)) }) : t, L.id + ':' + d.n + ':' + i)); if (i === li) out = out.concat(earlyItems(L, d)); if (i === lastTi) out = out.concat(tfnItems(L, 3)); });
  if (d.kind === 'new') out = out.concat(tfItems(L, d.n));
  if (d.kind === 'review') out = reviewItems(L, d.count || 10).concat(out);
  else out = miniReview(L, d).concat(out);
  return out.concat(audItems(L, d));
}
/* ---------- «Послухай і відповідай»: абзац тексту на слух (без тексту на екрані) + одне питання, у кожному дні уроку ---------- */
const AQ_STOP = new Set('a v na je som si sa so to ako co kto kde kedy preco aky aka ake o do z s za po pre pri k ku ze ma su ich jej jeho nie ano aj ale by bol bola boli ten ta kolko podla textu od u'.split(' '));
const aqTok = x => [...new Set((strip(x).toLowerCase().match(/[a-z0-9]+/g) || []).filter(w => w.length > 1 && !AQ_STOP.has(w)).map(w => w.slice(0, 5)))];
const AQP = new WeakMap();
/** абзац, у якому є відповідь на питання qi (−1 — не впевнені). У JSON уроку можна вказати прямо: qs[i].p */
function qPara(L, qi) {
  let c = AQP.get(L); if (!c) { c = {}; AQP.set(L, c); } if (qi in c) return c[qi];
  const P = L.text.paras, q = L.text.qs[qi]; if (Number.isInteger(q.p) && P[q.p]) return c[qi] = q.p;
  const sets = P.map(p => new Set(aqTok(p.sk))), df = {}; sets.forEach(st => st.forEach(w => { df[w] = (df[w] || 0) + 1; }));
  let where = null; L.days.forEach(d => (d.tasks || []).forEach(t => { if (t.t === 'read' && (t.qs || []).includes(qi)) where = t.p; }));
  const sc = sets.map((st, i) => where && !where.includes(i) ? -1 : aqTok(q.q).reduce((n, w) => n + (st.has(w) ? 1 / df[w] : 0), 0) + aqTok(q.o[q.a]).reduce((n, w) => n + (st.has(w) ? 1.6 / df[w] : 0), 0));
  const ord = sc.map((x, i) => [x, i]).sort((x, y) => y[0] - x[0]);
  return c[qi] = where && where.length === 1 ? where[0] : ord[0][0] >= 0.5 && (ord.length < 2 || ord[0][0] - ord[1][0] >= 0.3) ? ord[0][1] : -1;
}
const audPool = L => L.text && Array.isArray(L.text.qs) ? L.text.qs.map((q, qi) => ({ L, qi, pi: qPara(L, qi) })).filter(x => x.pi >= 0) : [];
function audItems(L, d) {
  if (!canSay() || !L.text || nbOn()) return [];
  const rd = {}; L.days.forEach(x => (x.tasks || []).forEach(t => { if (t.t === 'read') (t.p || []).forEach(p => { rd[p] = Math.min(rd[p] || 99, x.n); }); }));
  const all = audPool(L), used = new Set(), id = x => x.L.id + ':' + x.qi;
  const prev = lessonsOf(L.track).filter(X => X.num < L.num && X.num >= L.num - 2 && X.days.some(x => isDone(X, x))).reverse().flatMap(audPool);
  let out = [];
  /* той самий порядок для всіх днів уроку: сьогодні — те, чого не було в попередні дні */
  for (const x of L.days) {
    if (x.n > d.n) break;
    const asked = new Set((x.tasks || []).filter(t => t.t === 'read').flatMap(t => t.qs || []));
    const cur = all.filter(y => !asked.has(y.qi)), known = cur.filter(y => (rd[y.pi] || 99) <= x.n);
    let q = known.concat(prev, cur.filter(y => !known.includes(y))); if (!q.length) q = all; const n = x.kind === 'review' ? 2 : 1;
    out = q.filter(y => !used.has(id(y))).slice(0, n);
    if (out.length < n) { const rest = q.filter(y => !out.includes(y)), k = rest.length ? x.n % rest.length : 0; out = out.concat(rest.slice(k).concat(rest.slice(0, k)).slice(0, n - out.length)); }
    out.forEach(y => used.add(id(y)));
  }
  return out.map(audItem);
}
function audItem(x) {
  const q = x.L.text.qs[x.qi];
  return { type: 'choice', L: x.L, mkey: x.L.id + ':lq' + x.qi, task: { t: 'choice', aud: 1, q: 'Послухай і дай відповідь', audio: x.L.text.paras[x.pi].sk, auk: x.L.text.paras[x.pi].uk, sk: q.q, uk: q.uk, o: q.o, a: q.a, why: q.why } };
}
/** напрям картки: sk — впізнати, uk — згадати словацьке, w — написати словацьке. «Змішано»: нові — впізнати, знайомі (від 3 днів) — навпіл писати */
function flashDir(key, mode) {
  const b = cardLvl(S.cards[key]);
  if (mode === 'w') return 'w';
  if (mode === 'rec') return Math.random() < 0.6 ? 'sk' : 'uk';
  if (b === 0) return 'sk';
  if (b >= 2 && Math.random() < 0.5) return 'w';
  return Math.random() < 0.6 ? 'sk' : 'uk';
}
function flashItems(list, mode) { return list.map(x => ({ type: 'flash', L: x.L, card: x.c, key: x.key, dir: flashDir(x.key, mode || cardMode()) })); }

/* ---------- маршрутизація ---------- */
const VIEWS = {};
let ROUTE = 'today';
function go(r) { if (location.hash.slice(1) === r) render(); else location.hash = r; }
function render() {
  stopSpeech(); audFlush();
  ROUTE = location.hash.slice(1) || 'today';
  if (AN.route !== ROUTE) { AN.route = ROUTE; track('view', { r: ROUTE }); }
  const [name, ...rest] = ROUTE.split('-');
  const fn = VIEWS[name] || VIEWS.today;
  const main = $('#main'); main.replaceChildren(); main.scrollTop = 0; window.scrollTo(0, 0);
  try { fn(main, rest.join('-')); } catch (e) { main.append(h('div', { class: 'note' }, 'Помилка відображення: ' + e.message)); console.error(e); }
  if (testOn()) main.prepend(testBar());
  /* підсторінки тренажерів: «‹ Граматика» / «‹ Переклад» нагорі */
  if (['fixit', 'tfx', 'num', 'det', 'sent', 'phrases'].includes(name) && !rest.join('')) { const st = main.querySelector('.stack'); if (st && !st.querySelector('.trback')) st.prepend(trBack(name)); }
  renderNav(name);
}
const NAV = [
  ['today', 'Сьогодні', 'home', true], ['lessons', 'Уроки', 'path', true], ['train', 'Тренажери', 'dumbbell', true], ['cards', 'Картки', 'cards', true], ['hw', 'Домашка', 'pen'], ['progress', 'Мій прогрес', 'trend'], ['dict', 'Словник', 'search'], ['cheats', 'Шпаргалки', 'sheet'],
  ['ai', 'ШІ-помічник', 'spark'], ['people', 'Учасники', 'users'], ['analytics', 'Аналітика', 'chart'], ['add', 'Додати урок', 'plus'], ['help', 'Довідка', 'help'], ['more', 'Налаштування', 'gear']
];
/** пункти меню з урахуванням ролі: «Додати урок» — редакторам, «Учасники» — адміну (у хмарі) */
const navItems = () => NAV.filter(([r]) => (r !== 'add' || canEdit() || !CLOUD) && (!['people', 'analytics'].includes(r) || (CLOUD && isAdmin())) && (r !== 'eslovak' || isAdmin()) && (r !== 'hw' || (CLOUD && aiOn())) && (r !== 'ai' || aiOn() || (CLOUD && isAdmin())));
/** позначка біля пункту меню: число помилок, нові повідомлення (адміну), відповідь на твоє повідомлення, немає озвучки */
function navMark(r) {
  if (r === 'mistakes' && mistakeCount()) return h('span', { class: 'badge' }, mistakeCount());
  if (r === 'train') { const n = mistakeCount() || rvOpenN(); return n ? h('span', { class: 'badge', title: mistakeCount() ? 'Помилок чекають: ' + n : 'Контрольних відкрито: ' + n }, n) : null; }
  if (r === 'review') { const n = rvOpenN(); if (n) return h('span', { class: 'badge', title: 'Контрольних чекають на тебе: ' + n }, n); }
  if (r === 'analytics' && CLOUD && isAdmin() && repNew()) return h('span', { class: 'badge', title: 'Нові повідомлення про проблеми' }, repNew());
  if (r === 'help' && repUnseen().length) return h('span', { class: 'ndot', title: 'Є відповідь на твоє повідомлення' });
  if (r === 'more' && ttsDot()) return h('span', { class: 'ndot', title: 'Немає словацької озвучки' });
  return null;
}
/** службові пункти — внизу бічного меню, окремо від навчальних; «Керування» бачить лише адмін */
const NAV_TAIL = ['help', 'more'], NAV_ADMIN = ['people', 'analytics', 'add'];
/** розділи хабу «Тренажери»: [маршрут, назва, іконка, підпис] */
const TRAIN = [
  ['mistakes', 'Помилки', 'redo', ''], ['review', 'Контрольні', 'check', ''],
  ['sent', 'Речення', 'sent', 'переклад, 5 рівнів'], ['phrases', 'Фрази', 'chat', 'за темами'],
  ['trainer', 'Форми слів', 'trainer', 'відмінки й часи'], ['num', 'Числівники', 'num', 'усі види'],
  ['fixit', 'Знайди помилку', 'det', 'речення з твоїх уроків'], ['tfx', 'Перетвори речення', 'redo', 'час, відмінок, заперечення'],
  ['reading', 'Тексти', 'book', 'читання уроків'], ['listen', 'Аудіювання', 'headphones', 'тексти уроків на слух'],
  ['texts', 'Письмо', 'pen', 'пишеш, ШІ перевіряє'],
];
/** групи хабу «Тренажери»: [маршрут, назва, іконка, що всередині] */
const TRAIN_GROUPS = [
  ['gram', 'Граматика', 'trainer', ['Форми слів · 11 тем', 'Знайди помилку', 'Перетвори речення', 'Числівники', 'Розбір кроками']],
  ['trans', 'Переклад', 'sent', ['Речення · 5 рівнів', 'Фрази за темами', 'Хибні друзі']],
  ['txt', 'Тексти', 'book', ['Читання', 'Аудіювання', 'Письмо']],
  ['talk', 'Розмова з ШІ', 'chat', ['Сценки за темами уроків', 'Усний іспит B1']],
  ['oral', 'Говоріння', 'mic', ['20 тем: A2 і B1', 'Картинки', 'Ситуації', 'Оцінка відповіді']],
];
/** групи, які зараз є сенс показувати: розмова — з увімкненим ШІ, говоріння — коли додано теми */
const trainGroups = () => TRAIN_GROUPS.filter(g => (g[0] !== 'talk' || aiOn()) && (g[0] !== 'oral' || exOral())).map(g => g[0] === 'talk' && !talkList().some(x => talkExam(x) && talkOpen(x)) ? [g[0], g[1], g[2], g[3].slice(0, 1)] : g);
/** до якої групи належить сторінка (для «‹ назад» і підсвітки меню) */
const TR_PARENT = { trainer: 'gram', num: 'gram', fixit: 'gram', tfx: 'gram', det: 'gram', sent: 'trans', phrases: 'trans', reading: 'txt', listen: 'txt', texts: 'txt', read: 'txt', text: 'txt' };
const TRAIN_ROUTES = TRAIN.map(t => t[0]).concat(['det', 'read', 'text', 'gram', 'trans', 'txt', 'talk', 'oral', 'prep']);
/** посилання «‹ Граматика» нагорі підсторінки тренажера */
function trBack(r) { const g = TRAIN_GROUPS.find(x => x[0] === TR_PARENT[r]); return g ? h('a', { class: 'small b trback', href: '#' + g[0] }, '‹ ' + g[1]) : h('a', { class: 'small b trback', href: '#train' }, '‹ Тренажери'); }
function rvOpenN() { try { return RV_BLOCKS.filter(b => ['open', 'retry'].includes(rvInfo(b).status)).length; } catch (e) { return 0; } }
function renderNav(cur) {
  const dot = ttsDot() || repUnseen().length > 0 || (CLOUD && isAdmin() && repNew() > 0);
  const navLink = ([r, label, ic]) => h('a', { class: 'nav' + (active === r ? ' on' : ''), href: '#' + r }, icon(ic), label, navMark(r));
  const map = { lesson: 'lessons', cheat: 'cheats', howto: 'add', builder: 'add', person: 'people' };
  const active = TRAIN_ROUTES.includes(cur) ? 'train' : map[cur] || cur;
  const admin = navItems().filter(n => NAV_ADMIN.includes(n[0]));
  if (nbOn()) {
    const full = h('button', { class: 'link small nbfull', type: 'button', onclick: nbShowAll }, 'Показати все меню');
    $('#side').replaceChildren(h('div', { class: 'logo' }, 'slovenčina'), navLink(NAV[0]), h('div', { style: 'padding:10px 12px' }, full), h('div', { class: 'navtail' }, h('div', { style: 'padding:12px 12px 0' }, h('button', { class: 'chip', onclick: switchProfile }, NAMES[PROFILE] + (CLOUD ? ' · вийти' : ' · змінити')))));
    $('#bottom').replaceChildren(); document.body.classList.add('nbmode'); return;
  }
  document.body.classList.remove('nbmode');
  const side = $('#side'); side.replaceChildren(
    h('div', { class: 'logo' }, 'slovenčina'),
    PILOT ? h('div', { class: 'pilot' }, 'Пілот: прогрес зберігається лише в цьому браузері') : '',
    ...navItems().filter(n => !NAV_TAIL.includes(n[0]) && !NAV_ADMIN.includes(n[0])).map(navLink),
    admin.length ? h('div', { class: 'navgrp' }, h('div', { class: 'navh' }, isAdmin() ? 'Керування' : 'Редагування'), ...admin.map(navLink)) : null,
    h('div', { class: 'navtail' }, ...navItems().filter(n => NAV_TAIL.includes(n[0])).map(navLink), h('div', { style: 'padding:12px 12px 0' }, h('button', { class: 'chip', onclick: switchProfile }, NAMES[PROFILE] + (CLOUD ? ' · вийти' : ' · змінити'))))
  );
  const moreActive = !['today', 'lessons', 'train', 'cards'].includes(active);
  $('#bottom').replaceChildren(...NAV.filter(n => n[3]).map(([r, label, ic]) => h('a', { class: 'bnav' + (active === r ? ' on' : ''), href: '#' + r }, icon(ic), label, r === 'train' && (mistakeCount() || rvOpenN()) ? h('span', { class: 'ndot' }) : null)),
    h('a', { class: 'bnav' + (moreActive ? ' on' : ''), href: '#more', 'aria-label': dot ? 'Ще — є нове в налаштуваннях' : null }, icon('more'), 'Ще', dot ? h('span', { class: 'ndot' }) : null));
}

/* ---------- діалоги ---------- */
function dialog(title, body, buttons) {
  closeDialog();
  const box = h('div', { class: 'box', role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('h2', null, title), body, h('div', { class: 'row wrap', style: 'justify-content:flex-end' }, buttons.map(([label, fn, cls]) => h('button', { class: 'btn small ' + (cls || ''), onclick: () => { if (fn() !== false) closeDialog(); } }, label))));
  const d = h('div', { id: 'dlg', onclick: e => { if (e.target.id === 'dlg') closeDialog(); } }, box);
  document.body.append(d);
  const f = box.querySelector('input,textarea,button'); if (f) f.focus();
}
function closeDialog() { const d = $('#dlg'); if (d) d.remove(); }
let toastT;
function toast(msg) { let t = $('#toast'); if (!t) { t = h('div', { id: 'toast', role: 'status' }); document.body.append(t); } t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2600); }
function chooseCourse() {
  if (CLOUD && !canEdit()) { toast('Номер уроку курсу змінює Діма'); return; }
  let pick = courseNum();
  const grid = h('div', { class: 'numgrid' }, Array.from({ length: 35 }, (_, i) => i + 1).map(n => h('button', { class: n === pick ? 'on' : '', onclick: e => { pick = n; grid.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.textContent === n)); } }, n)));
  dialog('На якому уроці зараз курс?', h('div', { class: 'col' }, h('p', { class: 'muted small' }, 'Урок за підручником (заняття у вівторок). Це число спільне для всієї групи: від нього залежать розминка й межі тренажера форм.'), grid), [['Скасувати', () => { }, 'ghost'], ['Зберегти', () => { S.course = pick; save(); if (CLOUD && ACC && window.Cloud.saveCourse) window.Cloud.saveCourse(pick).then(() => { ACC.course = pick; render(); toast('Курс: урок ' + pick + ' — для всіх'); }, e => toast('Не вдалося зберегти: ' + (e.code || e.message))); render(); }]]);
}
function switchProfile() {
  if (CLOUD) { dialog('Вийти з акаунта?', h('p', null, 'Прогрес збережено в базі. Увійти знову можна через Google.'), [['Скасувати', () => { }, 'ghost'], ['Вийти', () => { pushCloud(); window.Cloud.signOut(); }, 'orange']]); return; }
  dialog('Хто зараз вчиться?', h('p', { class: 'muted' }, 'У кожного свій прогрес. Після підключення Firebase вхід буде через Google.'), Object.keys(NAMES).map(p => [NAMES[p], () => { loadProfile(p); render(); }, PROFILE === p ? '' : 'ghost']));
}

/* ---------- озвучка (лише якщо є словацький голос) ---------- */
let SK_VOICE = null, SK_VOICE2 = null;
let VOICE_READY = false;
function findVoice() { try { const vs = speechSynthesis.getVoices(); SK_VOICE = vs.find(v => /^sk/i.test(v.lang)) || null; SK_VOICE2 = SK_VOICE && vs.find(v => /^sk/i.test(v.lang) && v.name !== SK_VOICE.name && v.localService === SK_VOICE.localService) || null; if (vs.length) VOICE_READY = true; } catch (e) { SK_VOICE = null; } }
/** словацького голосу немає на цьому пристрої. Список голосів підвантажується не одразу,
   тож «немає» кажемо лише після того, як браузер його віддав (або через 4 с тиші). */
const ttsMissing = () => !('speechSynthesis' in window) || (VOICE_READY && !SK_VOICE);
const TTS_SEEN = 'sk.ttsHintSeen';
const ttsDot = () => { if (!ttsMissing()) return false; try { return !localStorage.getItem(TTS_SEEN); } catch (e) { return false; } };
function ttsSeen() { if (!ttsDot()) return; try { localStorage.setItem(TTS_SEEN, '1'); } catch (e) { } renderNav(ROUTE.split('-')[0]); }
/** аналітика: чи є словацький голос на цьому пристрої — раз за запуск і щоразу, коли стан змінився */
let TTS_SENT = '';
function ttsReport() {
  if (!UID || !(VOICE_READY || !('speechSynthesis' in window))) return;
  const st = SK_VOICE ? 'ok:' + SK_VOICE.name : 'no'; if (st === TTS_SENT) return; TTS_SENT = st;
  let n = 0; try { n = speechSynthesis.getVoices().length; } catch (e) { }
  const d = devInfo();
  track('tts', { d: DEV, ok: SK_VOICE ? 1 : 0, vn: SK_VOICE ? SK_VOICE.name : '', n, plat: d.plat, br: d.br, pwa: d.pwa });
}
setTimeout(() => {
  /* Safari (iPhone, Mac) часто не надсилає voiceschanged — тож перевіряємо список ще раз самі */
  const had = !!SK_VOICE, ready = VOICE_READY; findVoice(); VOICE_READY = true;
  if (ready && had === !!SK_VOICE) return;
  ttsReport(); if (ONB) ONB.draw();
  if (PROFILE && $('#side')) { if ($('#player').hidden && (ROUTE.split('-')[0] === 'more' || (!had && SK_VOICE))) render(); else renderNav(ROUTE.split('-')[0]); }
}, 4000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !SK_VOICE) { findVoice(); if (SK_VOICE) { ttsReport(); if (PROFILE && $('#side') && $('#player').hidden) render(); } } });
/** «– Ahoj! – Ahoj, ako sa máš?» → окремі репліки. Нова репліка: тире після кінця речення й перед великою літерою.
    talk: справжній діалог (без слів автора), тоді голоси чергуються */
const SAY_GAP = 700;
function sayParts(text) {
  const t = String(text).trim(), p = t.replace(/^[–—-]\s+/, '').replace(/([.!?…]["“”»]?)\s+[–—-]\s+(?=["„“«]?\p{Lu})/gu, '$1\u0001').split('\u0001').map(x => x.trim()).filter(Boolean);
  const talk = p.length > 1 && !/[,.!?…]\s+[–—-]\s+\p{Ll}/u.test(t), nar = talk && !/^[–—-]/.test(t) && (p[0].match(/[.!?…]/g) || []).length > 2;
  return { p, who: i => !talk || (nar && !i) ? 0 : (i + (nar ? 1 : 0)) % 2 ? 2 : 1 };
}
/** хто говорить: 0 — один голос, 1 і 2 — двоє. Є два словацькі голоси — кожному свій, немає — другий говорить нижче */
function sayWho(u, who) { const two = who === 2 && SK_VOICE2; u.voice = two ? SK_VOICE2 : SK_VOICE; u.lang = u.voice.lang; u.pitch = !who || SK_VOICE2 ? 1 : who === 2 ? 0.75 : 1.1; }
/* ---------- живі голоси (4.22): тексти й діалоги озвучує сервер (Gemini TTS), запис лежить у нього й у кеші пристрою.
   Де запису ще немає або мережа підвела — читає голос пристрою, як раніше ---------- */
const AU = { i: null, x: null, el: null, n: 0, at: 0, mem: new Map(), sil: '' };
const auNorm = t => String(t || '').replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();
/** ключ запису: коротка сума тексту (cyrb53 двічі) */
function auHash(t) {
  const one = seed => { let a = 0xdeadbeef ^ seed, b = 0x41c6ce57 ^ seed; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36).padStart(11, '0'); };
  return one(1) + one(7);
}
const auKey = t => auHash(auNorm(t));
const auHas = t => !!(AU.i && AU.i.size && AU.i.has(auKey(t)));
async function auCall(body, raw) {
  const go2 = async re => { const tok = await window.Cloud.idToken(re), ac = new AbortController(), tm = setTimeout(() => ac.abort(), body.a === 'run' ? 120000 : 25000); try { return await fetch(AI.url.replace(/\/$/, '') + '/tts', { method: 'POST', headers: { authorization: 'Bearer ' + tok, 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ac.signal }); } finally { clearTimeout(tm); } };
  let x = await go2(false); if (x.status === 401) x = await go2(true);
  if (raw && x.ok) return x.text(); const j = await x.json(); if (!j.ok) throw Object.assign(new Error(j.detail || j.error || 'tts'), { code: j.error, wait: j.wait }); return j;
}
const auUrlOk = () => CLOUD && /^https:\/\/[a-z0-9.-]+\.workers\.dev\/?$/i.test(AI.url || '');
const auSet = j => { AU.i = new Set(j.off ? [] : j.i); AU.x = j.x || {}; Store.set('au.idx', [...AU.i]); Store.set('au.x', AU.x); if (j.cut && j.cut.length) setTimeout(() => auCutAll(j.cut).catch(() => { }), 1500); };
/** що вже озвучено: раз на відкриття (і не частіше ніж раз на годину); без мережі — останній відомий перелік */
async function auLoad(force) {
  if (!AU.i) { AU.i = new Set(Store.get('au.idx', []) || []); AU.x = Store.get('au.x', {}) || {}; } if (!auUrlOk() || (!force && Date.now() - AU.at < 3600000)) return null; AU.at = Date.now();
  try { const j = await auCall({ a: 'idx' }); auSet(j); if (canEdit() && j.sig !== undefined && !j.off) auQueue(j.sig).catch(() => { }); return j; }
  catch (e) { return null; }
}
/** запис у Blob: Google віддає WAV; якщо прийшов сирий звук без заголовка — додаємо його */
function auBlob(b64) {
  const bin = atob(b64.replace(/\s+/g, '')), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  if (bin.startsWith('RIFF')) return new Blob([u], { type: 'audio/wav' }); if (bin.startsWith('OggS')) return new Blob([u], { type: 'audio/ogg' }); if (bin.startsWith('ID3') || (u[0] === 255 && u[1] >= 224)) return new Blob([u], { type: 'audio/mpeg' });
  const hd = new DataView(new ArrayBuffer(44)), W = (o, x) => [...x].forEach((c, i) => hd.setUint8(o + i, c.charCodeAt(0))); W(0, 'RIFF'); hd.setUint32(4, 36 + u.length, true); W(8, 'WAVEfmt '); hd.setUint32(16, 16, true); hd.setUint16(20, 1, true); hd.setUint16(22, 1, true); hd.setUint32(24, 24000, true); hd.setUint32(28, 48000, true); hd.setUint16(32, 2, true); hd.setUint16(34, 16, true); W(36, 'data'); hd.setUint32(40, u.length, true);
  return new Blob([hd.buffer, u], { type: 'audio/wav' });
}
/** адреса запису: пам'ять → кеш пристрою → сервер. На пристрої лишаємо 80 останніх записів і 400 коротких (слова) */
function auGet(h1) {
  const x = (AU.x || {})[h1] || 0, k = h1 + (x ? '-' + x : ''); if (AU.mem.has(k)) return AU.mem.get(k);
  const p = (async () => {
    let blob = null; const rq = './au/' + k; try { for (const n of ['sk-audio', 'sk-audio-w']) { const m = !blob && await (await caches.open(n)).match(rq); if (m) blob = await m.blob(); } } catch (e) { }
    if (!blob) { blob = auBlob(await auCall({ a: 'get', h: h1, x }, true)); try { const w = blob.size < 200000, c = await caches.open(w ? 'sk-audio-w' : 'sk-audio'); await c.put(rq, new Response(blob, { headers: { 'content-type': blob.type } })); const ks = await c.keys(); for (const x of ks.slice(0, Math.max(0, ks.length - (w ? 400 : 80)))) await c.delete(x); } catch (e) { } }
    return URL.createObjectURL(blob);
  })();
  AU.mem.set(k, p); p.catch(() => AU.mem.delete(k));
  if (AU.mem.size > 8) { const [k0, p0] = AU.mem.entries().next().value; AU.mem.delete(k0); p0.then(x => setTimeout(() => { if (!AU.el || AU.el.src !== x) URL.revokeObjectURL(x); }, 60000)).catch(() => { }); }
  return p;
}
function auStop() { AU.n++; if (AU.el) try { AU.el.pause(); } catch (e) { } }
/** грає запис; не вийшло за 8 с — fail(), і далі читає голос пристрою */
function auRun(text, rate, onStart, onEnd, fail) {
  const me = ++AU.n, el = AU.el || (AU.el = new Audio()); let over = false;
  const no = () => { if (over || me !== AU.n) return; over = true; clearTimeout(tm); try { el.pause(); } catch (e) { } fail(); }, tm = setTimeout(no, 8000);
  if (!AU.sil) { /* iPhone дозволяє звук лише просто в натисканні: «будимо» плеєр тишею, а справжній запис підставимо за мить */
    AU.sil = URL.createObjectURL(new Blob([Uint8Array.from(atob('UklGRigAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQQAAAAAAAAA'), c => c.charCodeAt(0))], { type: 'audio/wav' })); el.src = AU.sil; try { const p = el.play(); if (p) p.catch(() => { }); } catch (e) { } }
  auGet(auKey(text)).then(url => {
    if (over || me !== AU.n) return; let st = false;
    el.onplaying = () => { if (me !== AU.n || st) return; st = true; clearTimeout(tm); if (onStart) onStart(); };
    el.onended = () => { if (me !== AU.n || over) return; over = true; if (onEnd) onEnd(); };
    el.onerror = no; el.src = url; el.preservesPitch = true; el.playbackRate = el.defaultPlaybackRate = Math.max(0.6, Math.min(1.4, (rate || 0.9) / 0.9));
    const p = el.play(); if (p) p.catch(no);
  }).catch(no);
}
/** чий голос потрібен репліці: за формами «som bola / rada» та «som bol / rád»; 0 — не видно */
function auSex(t) {
  const f = (t.match(/(^|[^\p{L}])(rada|sama|chcela|mala|bola|mohla|\p{L}+la\s+(som|by som)|som\s+(sa |si |ho |ju |ti |vám )?\p{L}+la|študentka|lekárka|predavačka|učiteľka|čašníčka)(?![\p{L}])/giu) || []).length, m = (t.match(/(^|[^\p{L}])(rád|sám|chcel|mal|bol|mohol|\p{L}+[aeiouy]l\s+(som|by som)|som\s+(sa |si |ho |ju |ti |vám )?\p{L}+[aeiouyáéíóúýoô]l|študent|lekár|predavač|učiteľ|čašník)(?![\p{L}])/giu) || []).length;
  return f > m ? 'f' : m > f ? 'm' : '';
}
const AU_F = /(^|[^\p{L}])(Lucia|Jana|Eva|Mária|Anna|Zuzana|Katka|Katarína|Oľga|Olena|Olha|Ivana|Petra|Mirka|Monika|Martina|Simona|Renáta|Natália|Nataša|Soňa|Sofia|Oksana|Iryna|Alena|Lenka|Veronika|Tetiana|Júlia|Hana|Viera|Marta|Maryna|mama|mami|teta|pani|slečna)(?![\p{L}])/u, AU_M = /(^|[^\p{L}])(Martin|Peter|Andrej|Ivan|Oleg|Oleh|Tomáš|Marek|Lukáš|Juraj|Taras|Maxim|Michal|Ján|Jano|Pavol|Adam|Igor|Jozef|Milan|Roman|Štefan|Viktor|Dmytro|Dima|Serhij|Vladimír|Filip|Jakub|Mykola|Bohdan|oco|otec|pán|pane)(?![\p{L}])/u;
/** текст → репліки з голосами: {h, s: [[0|1, репліка]…], v: [голос 1, голос 2]} */
function auItem(text) {
  const t = auNorm(text), h = auHash(t), { p, who } = sayParts(t), W = p.map((x, i) => (who(i) === 2 ? 1 : 0)), two = W.includes(1), odd = parseInt(h.slice(0, 6), 36) % 2;
  const sex = k => { const own = auSex(p.filter((x, i) => W[i] === k).join(' ')); if (own || !two) return own; /* як до нього звертаються */ const to = p.filter((x, i) => W[i] !== k).map(x => (x.match(/(^|[,!?.]\s*)(\p{Lu}\p{L}+|pán|pani|mami|oci)\s*[!?,.]/gu) || []).join(' ')).join(' '); return AU_F.test(to) ? 'f' : AU_M.test(to) ? 'm' : ''; };
  let a = sex(0), b = two ? sex(1) : ''; if (!a) a = b ? (b === 'f' ? 'm' : 'f') : odd ? 'f' : 'm'; if (!b) b = a === 'f' ? 'm' : 'f';
  const F = ['Sulafat', 'Kore', 'Leda'], M = ['Iapetus', 'Achird', 'Charon'], v0 = (a === 'f' ? F : M)[odd], pool = b === 'f' ? F : M, v1 = pool.find(x => x !== v0 && x !== pool[odd]) || pool[2];
  return { h, s: p.map((x, i) => [W[i], x]), v: [v0, a === b ? v1 : pool[odd]] };
}
/** текст запису з «Пробного B1» та завдань тижня: репліки «A:» і «B:» стають діалогом */
const auLines = ls => { const d = ls.some(x => /^[AB]:\s/.test(x)); return ls.map(x => d ? '– ' + String(x).replace(/^[AB]:\s*/, '') : String(x)).join(' '); };
/** усе, що варто озвучити, у порядку потреби: поточні уроки курсу, поруч із ними, потім решта; діалоги й тексти раніше за диктанти */
function auWanted() {
  const c = courseNum() || 1, les = Object.values(C.lessons).filter(L => L.track === 'g' || L.track === 'v'), out = [], seen = new Set(), put1 = (x, L, kd) => { const t = auNorm(x); if (t.length < 4 || t.length > 2400 || !/\p{L}{2}/u.test(t)) return; const it = auItem(t); if (!seen.has(it.h)) { seen.add(it.h); out.push(Object.assign(it, { t, L, kd: kd || (it.s.some(y => y[0]) ? 'діалог' : 'текст') })); } };
  const near = les.slice().sort((a, b) => Math.abs(a.num - c - 0.4) - Math.abs(b.num - c - 0.4)), low = les.slice().sort((a, b) => a.num - b.num), ord = []; near.forEach((L, i) => { ord.push(L); if (low[i]) ord.push(low[i]); });
  const uniq = [...new Set(ord)], dict = L => L.days.forEach(d => (d.tasks || []).forEach(t => { if (t.t === 'dict' && t.sk) put1(t.sk, L, 'диктант'); if (t.audio) put1(t.audio, L, 'вправа на слух'); }));
  uniq.slice(0, 6).forEach(L => { ((L.text && L.text.paras) || []).forEach(p => put1(p.sk, L)); dict(L); });
  uniq.forEach(L => ((L.text && L.text.paras) || []).forEach(p => put1(p.sk, L)));
  Object.values(C.exams || {}).forEach(L => { const w = o => { if (Array.isArray(o)) o.forEach(w); else if (o && typeof o === 'object') Object.entries(o).forEach(([k, x]) => { if (k === 'au' && x) put1(auLines([].concat(x)), L, 'аудіювання'); else w(x); }); }; w(L); });
  uniq.forEach(dict); return out;
}
/** черга для сервера: надсилаємо, лише коли змінилися уроки або минув тиждень курсу */
async function auQueue(sig, n) {
  if (Object.keys(C.lessons).filter(k => /^[gv]\d/.test(k)).length < 5) { if ((n || 0) < 4) setTimeout(() => auQueue(sig, (n || 0) + 1).catch(() => { }), 8000); return; } const q = auWanted(), me = q.length + '-' + auHash(q.map(x => x.h + x.v).join()); if (me === sig || !q.length) return;
  await auCall({ a: 'q', q: q.map(({ h, s, v }) => ({ h, s, v })), sig: me });
}
let SAY_T = null, SAY_N = 0;
/** усе скасовує: і голос, і паузу перед наступною реплікою */
function sayCancel() { SAY_N++; clearTimeout(SAY_T); SAY_T = null; auStop(); try { speechSynthesis.cancel(); } catch (e) { } }
function sayRun(text, rate, onStart, onEnd, dev) {
  if (!dev && auHas(text)) { const me = ++SAY_N; auRun(text, rate, onStart, onEnd, () => { if (me !== SAY_N) return; if (SK_VOICE) sayRun(text, rate, onStart, onEnd, true); else if (onEnd) onEnd(); }); return; }
  const { p, who } = sayParts(text), me = ++SAY_N; let i = 0;
  const go1 = () => {
    if (me !== SAY_N) return; if (i >= p.length) { if (onEnd) onEnd(); return; }
    const u = new SpeechSynthesisUtterance(p[i]); sayWho(u, who(i)); u.rate = rate || 0.9;
    if (!i) u.onstart = onStart; i++; let end = false;
    u.onend = u.onerror = () => { if (end || me !== SAY_N) return; end = true; if (i >= p.length) { if (onEnd) onEnd(); } else SAY_T = setTimeout(go1, SAY_GAP); };
    speechSynthesis.speak(u);
  };
  go1();
}
function stopSpeech() { sayCancel(); audStop(); spkDone(); }
/* скільки секунд словацької прозвучало: щоб бачити, чи набирається 20 хв слуху на тиждень */
const AUD = { t0: 0, s: 0 };
const audStart = () => { AUD.t0 = Date.now(); };
function audStop() { if (AUD.t0) { AUD.s += Math.min(120, (Date.now() - AUD.t0) / 1000); AUD.t0 = 0; } }
function audFlush() { if (AUD.s >= 3) track('au', { s: Math.round(AUD.s) }); AUD.s = 0; }
/* що зараз озвучується: повторне натискання тієї самої кнопки зупиняє читання */
let SPK = null;
function spkDone() { if (SPK && SPK.btn && SPK.btn.isConnected) { SPK.btn.classList.remove('speaking'); SPK.btn.setAttribute('aria-pressed', 'false'); } SPK = null; }
function sayToggle(text, rate, btn) {
  if ((!SK_VOICE && !auHas(text)) || S.settings.tts === false) return false;
  const t = String(text).replace(/\(.*?\)/g, '');
  try {
    if (btn && SPK && SPK.btn === btn) { sayCancel(); audStop(); spkDone(); return true; }
    sayCancel(); audStop(); spkDone();
    const me = { t, btn }; SPK = me;
    if (btn) { btn.classList.add('speaking'); btn.setAttribute('aria-pressed', 'true'); }
    sayRun(t, rate, audStart, () => { if (SPK === me) { audStop(); spkDone(); } }); return true;
  } catch (e) { return false; }
}
try { findVoice(); speechSynthesis.onvoiceschanged = () => { const had = !!SK_VOICE, ready = VOICE_READY; findVoice(); ttsReport(); if (ONB) ONB.draw(); if (!PROFILE || !$('#side')) return; if (!had && SK_VOICE && $('#player').hidden) render(); else if (!ready && VOICE_READY && !SK_VOICE) { if (ROUTE.split('-')[0] === 'more' && $('#player').hidden) render(); else renderNav(ROUTE.split('-')[0]); } }; } catch (e) { }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') stopSpeech(); });
window.addEventListener('pagehide', stopSpeech);
function speakBtn(text, light) {
  if ((!SK_VOICE && !auHas(text)) || S.settings.tts === false) return null;
  return h('button', { class: 'iconbtn spk', type: 'button', 'aria-label': 'Озвучити (ще раз — зупинити)', 'aria-pressed': 'false', style: light ? 'color:#fff' : null, onclick: e => sayToggle(text, 0.9, e.currentTarget) }, icon('speak'));
}

/** велике слово картки без переносу посередині: «oranžový / oranžová / oranžové» → «oranžový, -á, -é»;
    форми в дужках — меншим рядком нижче; довга пара «psychológ / psychologička» — кожне слово на своєму рядку */
function skWord(text) {
  const t = String(text || '').trim(), m = t.match(/^(.+?)\s*\(([^)]*)\)$/), main = m ? m[1] : t, p = main.split(/\s+\/\s+/), one = p.length > 1 && p.every(x => !/\s/.test(x));
  const w = x => h('span', { class: 'fwn' }, x), end = p.length === 3 ? ['ý,á,é', 'y,a,e'].map(e => e.split(',')).find(k => { const b = p[0].slice(0, -1); return b.length > 1 && p.every((x, i) => x === b + k[i]); }) : null;
  const big = end ? p[0] + ', -' + end[1] + ', -' + end[2] : main, long = Math.max(...(one && !end ? p : big.split(/\s+/)).map(x => x.length)), size = big.length > 26 || long > 15 ? ' s3' : big.length > 15 || long > 12 ? ' s2' : '';
  return h('span', { class: 'fwx' + size }, h('span', { class: 'fwm' }, ...(one && !end && big.length > 18 ? p.flatMap((x, i) => [i ? ' ' : '', w(x + (i < p.length - 1 ? ' /' : ''))]) : [big.length <= 18 ? w(big) : big])), m ? h('span', { class: 'fws' }, m[2]) : null);
}
/* ---------- блоки шпаргалок ---------- */
function renderBlocks(blocks) {
  return h('div', { class: 'blocks' }, (blocks || []).map(b => {
    if (b.t === 'p') return h('p', null, rich(b.x));
    if (b.t === 'h') return h('h4', null, rich(b.x));
    if (b.t === 'trap') return h('div', { class: 'trap' }, rich(String(b.x).replace(/^Пастк[аи]:\s*/, '')));
    if (b.t === 'list') return h('ul', null, b.items.map(x => h('li', null, rich(x))));
    if (b.t === 'table') return h('div', { class: 'tablewrap' }, h('table', null, b.head ? h('thead', null, h('tr', null, b.head.map(c => h('th', null, rich(c))))) : null, h('tbody', null, b.rows.map(r => h('tr', null, r.map(c => h('td', null, rich(c))))))));
    return null;
  }));
}
const findCheat = (L, id) => L && (L.cheats || []).find(c => c.id === id);
/* ---------- шпаргалка до конкретного завдання: явна (task.cheat / тема тренажера) або найближча за змістом ---------- */
let CIDX = null;
const CH_STOP = new Set('правильно речення слово слова форма форми відповідь заміни постав скажи напиши перетвори зроби поєднай почни спитай який яка яке які коли після перед через також тільки лише разом одразу ніж буде було дуже може треба знайди помилку'.split(' '));
function chTok(s) { return strip(String(s || '').replace(/\*\*/g, ' ')).split(/[^a-z0-9а-яіїєґ']+/).filter(w => w.length >= 3 && !CH_STOP.has(w)).map(w => w.length > 6 ? w.slice(0, 6) : w); }
function chFlat(c) { const out = [c.title]; (c.blocks || []).forEach(b => { if (b.x) out.push(b.x); if (b.head) out.push(b.head.join(' ')); (b.rows || []).forEach(r => out.push(r.join(' '))); (b.items || []).forEach(x => out.push(x)); }); return out.join(' '); }
function cheatIndex() {
  if (CIDX) return CIDX;
  const docs = []; Object.values(C.lessons).filter(L => ['g', 'v'].includes(L.track)).forEach(L => (L.cheats || []).forEach(c => {
    const w = new Map(); chTok(chFlat(c)).forEach(t => w.set(t, 1)); chTok(c.title).forEach(t => w.set(t, 3)); docs.push({ L, c, w });
  }));
  const df = new Map(); docs.forEach(d => d.w.forEach((_, t) => df.set(t, (df.get(t) || 0) + 1)));
  const N = docs.length || 1, idf = t => Math.log(1 + N / (df.get(t) || N));
  CIDX = { docs, idf }; return CIDX;
}
/** теми тренажера форм → шпаргалка ['урок', 'id'] */
const TR_CHEAT = { pres: ['g03', 'prezent'], past: ['g05', 'minuly'], fut: ['g20', 'buduci'], asp: ['g20', 'vid'], cond: ['g23', 'kondicional'], imp: ['g25', 'imperativ'], adj: ['g14', 'aky'] };
function drillCheat(t) {
  const m = t.m || t.mod; if (!m) return null;
  if (m === 'prep') { const p = String(t.hint || '').split('·')[1] || ''; const pr = p.trim().split(' ')[0]; return ['do', 'k', 'ku'].includes(pr) ? ['g09', 'prep'] : ['pre', 'pri'].includes(pr) ? ['g10', 'prepri'] : ['s', 'so', 'z', 'zo'].includes(pr) ? ['g11', 'sz'] : ['g21', 'predlozky']; }
  if (m === 'pron') { const x = String(t.hint || ''); return /^(môj|tvoj|náš|váš|svoj|jeho|oni)$/.test(x) ? ['g17', 'moj'] : /^(ten|všetok|všetko)$/.test(x) ? (x === 'ten' ? ['g18', 'ten'] : ['g18', 'vsetok']) : /^(on|ona|oni|my|vy)$/.test(x) ? ['g16', 'zamena3'] : ['g16', 'zamena']; }
  if (m === 'mot') return /nies|nos/.test(String(t.hint || '') + (Array.isArray(t.o) ? t.o.join(' ') : '')) ? ['g16', 'niest'] : ['g09', 'ist'];
  if (m === 'cond' && Array.isArray(t.o)) return /^(Ak|Keby)$/.test(t.o[0] || '') ? ['g23', 'keby'] : ['g23', 'kondicional'];
  if (m === 'adj' && /cudz/.test(t.hint || '')) return ['g14', 'cudzi'];
  return TR_CHEAT[m] || null;
}
/** {L, c} для завдання або null. Текстові питання (розуміння тексту) шпаргалки не мають */
function cheatFor(it) {
  const t = it.task || {};
  if (!GRADED.includes(it.type) || it.type === 'tfn' || t.aud || /^(Питання до тексту|Що означає|Що ти почув)/.test(t.q || '')) return null;
  const at = (lid, cid) => { const L = C.lessons[lid], c = findCheat(L, cid); return c ? { L, c } : null; };
  if (t.cheat) { const own = findCheat(it.L, t.cheat); if (own) return { L: it.L, c: own }; const ref = String(t.cheat).split(':'); if (ref.length === 2) { const r = at(ref[0], ref[1]); if (r) return r; } }
  const dc = drillCheat(t); if (dc) { const r = at(dc[0], dc[1]); if (r) return r; }
  if (it.L && it.mkey && it.mkey.startsWith(it.L.id + ':')) {
    /* завдання з уроку: лише шпаргалки цього уроку (спершу — з правила того самого дня); без впевненого збігу — без кнопки */
    if (it.type === 'match' || !(it.L.cheats || []).length) return null;
    const { docs: d0, idf: idf0 } = cheatIndex();
    const phon = /вимов|звук|голосн|приголосн|літер|абетк|дзвін|глух|м'як|тверд|наголос/i.test([t.q, t.why, t.rule, t.hint].join(' '));
    const isPhon = c => /голосні|приголосні|дзвінкі|абетка|вимова|наголос|дифтонг/i.test(c.title);
    const q1 = new Map(), a1 = (s, w) => chTok(s).forEach(x => { const ww = /[a-z]/.test(x) ? w * .4 : w * 1.3; q1.set(x, Math.max(q1.get(x) || 0, ww)); });
    a1(t.q, 1); a1(t.hint, 1); a1(t.why, 1.2); a1(t.rule, 1.2); a1(t.sk, .5); a1(Array.isArray(t.a) ? t.a.join(' ') : typeof t.a === 'string' ? t.a : '', .5); a1(Array.isArray(t.o) ? t.o.join(' ') : '', .4); a1(t.right, .5);
    const q2 = new Map(), a2 = (s, w) => chTok(s).forEach(x => { const ww = /[a-z]/.test(x) ? w * .8 : w * 1.3; q2.set(x, Math.max(q2.get(x) || 0, ww)); });
    a2(t.q, 1); a2(t.hint, 1); a2(t.why, 1.2); a2(t.rule, 1.2);
    const sum = (qm, d) => { let sc = 0; qm.forEach((w, tk) => { const v = d.w.get(tk); if (v) sc += w * v * idf0(tk); }); return sc; };
    const own2 = d0.filter(d => d.L === it.L && (phon || !isPhon(d.c))).map(d => ({ c: d.c, s: sum(q2, d) + sum(q1, d) * .3 })).sort((x, y) => y.s - x.s);
    const vz = String(t.q || '').match(/за ([a-záäčďéíĺľňóôŕšťúýž]+)\?/i);
    if (vz) { const hit = (it.L.cheats || []).find(c => strip(c.title).includes(strip(vz[1]))); if (hit) return { L: it.L, c: hit }; }
    const mm = it.mkey.match(/^[^:]+:(\d+):/), dn = mm ? +mm[1] : (it.type === 'tf' ? +t.d || 0 : 0);
    const day = dn ? it.L.days.find(x => x.n === dn) : null;
    const dayC = day ? (day.tasks || []).filter(x => x.t === 'rule' && x.cheat).map(x => findCheat(it.L, x.cheat)).filter(c => c && (phon || !isPhon(c))) : [];
    const sOf = c => (own2.find(x => x.c === c) || { s: 0 }).s;
    const top = own2[0], sure = top && top.s >= 3.5 && (own2.length === 1 || top.s >= own2[1].s * 1.5);
    const gram = /відмін|рід|множин|однин|закінч|час|вид |доконан|відмінок|прийменн|називн|родов|давальн|знахідн|місцев|орудн|дієсл|прикметн|займенн|умовн|наказов|тип |взор|форм|\+ ?[NGDALI]\b|→ \*\*-/i.test([t.q, t.why, t.rule, t.hint].join(' '));
    if (it.L.track === 'g' && ['input', 'choice'].includes(it.type) && !gram && !phon) return null;
    if (sure) return { L: it.L, c: top.c };
    if (dayC.length) { const bestDay = dayC.slice().sort((x, y) => sOf(y) - sOf(x))[0]; if (it.type !== 'tf' || sOf(bestDay) > 0) return { L: it.L, c: bestDay }; }
    if (top && top.s >= 3.5) return { L: it.L, c: top.c };
    return null;
  }
  const q = new Map(); const add = (s, w) => chTok(s).forEach(x => { const ww = /[a-z]/.test(x) ? w * .4 : w * 1.3; q.set(x, Math.max(q.get(x) || 0, ww)); }); /* українські слова — тема (відмінок, час), словацькі — лише приклади */
  add(t.q, 1); add(t.hint, 1); add(t.why, 1.2); add(t.rule, 1.2); add(t.sk, .5); add(Array.isArray(t.a) ? t.a.join(' ') : typeof t.a === 'string' ? t.a : '', .5); add(Array.isArray(t.o) ? t.o.join(' ') : '', .4); add(t.right, .5);
  const { docs, idf } = cheatIndex(), open = new Set(trainerLessons().concat(it.L ? [it.L] : []));
  let best = null, bs = 0, own = null, os = 0;
  docs.forEach(d => { if (!open.has(d.L) || (it.L && d.L.track === it.L.track && d.L.num > it.L.num)) return; let sc = 0; q.forEach((w, tk) => { const v = d.w.get(tk); if (v) sc += w * v * idf(tk); }); if (it.L && d.L === it.L) { sc += .5; if (sc > os) { os = sc; own = d; } } if (sc > bs) { bs = sc; best = d; } });
  /* день уроку: шпаргалка цього уроку, якщо вона не набагато гірша за найкращу; тренажери й «Помилки» без впевненого збігу — без шпаргалки */
  const inLesson = it.L && it.mkey && new RegExp('^' + it.L.id + ':\\d').test(it.mkey);
  if (inLesson && own && os > .5 && os >= bs * .6) return { L: own.L, c: own.c };
  if (best && bs >= (inLesson ? 6 : 5)) return { L: best.L, c: best.c };
  if (inLesson && it.L.cheats && it.L.cheats.length) return { L: it.L, c: own && os > .5 ? own.c : it.L.cheats[0] };
  return null;
}

/* =====================================================================
   ПЛЕЄР СЕСІЇ
   ===================================================================== */
const PL = { items: [], i: 0, parts: [], done: 0, total: 0, stats: { ok: 0, bad: 0, almost: 0 }, onEnd: null, cur: null, title: '', started: 0, retried: new Set() };

function startSession(opts) {
  if (TRY && !TRY.open) tryEnd();
  const parts = (opts.parts || []).filter(p => p && p.items && p.items.length);
  PL.items = []; PL.parts = parts;
  parts.forEach((p, pi) => { p.left = p.items.length; p.items.forEach(it => { it.part = pi; PL.items.push(it); }); });
  if (!PL.items.length) { toast('Тут поки немає завдань'); return; }
  Object.assign(PL, { i: 0, act: 0, ended: false, total: PL.items.filter(x => x.type !== 'pause').length, done: 0, stats: { ok: 0, bad: 0, almost: 0 }, onEnd: opts.onEnd || null, title: opts.title || '', started: Date.now(), retried: new Set(), exam: !!opts.exam, rvn: opts.rvn || 0, more: opts.more || null });
  PL.label = opts.label || opts.title || ''; PL.resumeKey = opts.resumeKey || 'misc:' + (opts.label || opts.title || 'сесія');
  track('ss', { k: PL.resumeKey, n: PL.total, ti: PL.title });
  openPlayer();
  showItem();
}
function testSkipBtn() {
  let b = $('#pl-skip');
  if (!b) { b = h('button', { class: 'btn ghost small', id: 'pl-skip', type: 'button', title: 'Тестовий режим: перейти до наступного завдання', 'aria-label': 'Пропустити завдання' }, h('span', { class: 'svgi', html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5l8 7-8 7z"/><path d="M18 5v14"/></svg>' }), h('span', { class: 'lbl' }, 'Пропустити')); b.onclick = () => { if (!PL.items || PL.i >= PL.items.length) return; stopSpeech(); closeCheat(); if ($('#dlg')) closeDialog(); next(); }; $('#pl-count').after(b); }
  b.hidden = !testOn(); $('#player').classList.toggle('testmode', testOn());
}
function openPlayer() {
  testSkipBtn();
  $('#player').hidden = false; document.body.style.overflow = 'hidden'; document.documentElement.style.overscrollBehavior = 'none';
  plHistPush();
}
function closePlayer(after) { stopSpeech(); audFlush(); if (PL.items && PL.i < PL.items.length && PL.total && PL.items[PL.i].type !== 'pause') track('sx', { k: PL.resumeKey, i: PL.done, n: PL.total, s: Math.round((Date.now() - PL.started) / 1000) }); $('#player').hidden = true; document.body.style.overflow = ''; document.documentElement.style.overscrollBehavior = ''; closeCheat(); const T = TRY; tryEnd(); render(); if (T) { const back = () => { $('#main').scrollTop = T.my; window.scrollTo(0, T.y); }; back(); setTimeout(back, 60); } plHistPop(after); setTimeout(showUpdate, 400); }
function askExit() {
  const saved = PL.i < PL.items.length;
  dialog(TRY ? 'Вийти з проби?' : 'Вийти з сесії?', h('p', null, TRY ? 'Це проба: нічого не збережеться.' : testOn() ? 'Тестовий режим: прогрес не збережеться.' : saved ? (() => { const s = segOf(PL.items, PL.i); return 'Прогрес збережено: наступного разу продовжиш з ' + Math.min(s.done + 1, s.total) + '-го завдання з ' + s.total + (s.n > 1 ? ' (частина ' + s.p + ')' : '') + '.'; })() : 'Сесію завершено.'), [['Продовжити', () => { }, 'ghost'], ['Вийти', () => { closePlayer(); }, 'orange']]);
}
/* Жест «назад» на телефоні (свайп від краю) не закриває застосунок, а питає, чи вийти з сесії */
let PL_HIST = false, POP_CB = null;
function plHistPush() { if (!PL_HIST) { try { history.pushState({ pl: 1 }, ''); PL_HIST = true; } catch (e) { } } }
function plHistPop(after) { if (PL_HIST) { PL_HIST = false; POP_CB = after || (() => { }); history.back(); } else if (after) after(); }
window.addEventListener('popstate', () => {
  if (POP_CB) { const f = POP_CB; POP_CB = null; f(); return; }
  if (!$('#player').hidden) { PL_HIST = false; plHistPush(); if ($('#dlg')) closeDialog(); else askExit(); }
  else if (exOpenNow()) { PL_HIST = false; plHistPush(); if ($('#dlg')) closeDialog(); else exAskExit(); }
});

/* ---------- незавершена сесія: зберігається після кожного кроку в цьому браузері ---------- */
/* Кожна незавершена сесія — окремий «слот» за ключем (день уроку, «today», розминка…).
   Слоти лежать у браузері й у Firestore sessions/{uid}/slots/{id}, тож продовжити можна з іншого пристрою.
   Завершена або скинута сесія лишає маленьку «надгробну» позначку {gone:true}, щоб інші пристрої її не воскресили. */
const SLOT_TTL = 3 * 864e5;
const slotsKey = () => 'sess2.' + PROFILE;
function slotsGet() {
  if (!PROFILE) return {};
  const sl = Store.get(slotsKey(), null) || {};
  const old = Store.get('sess.' + PROFILE, null); // версія 2.0: один слот
  if (old && old.resumeKey && !sl[old.resumeKey]) { sl[old.resumeKey] = old; Store.set(slotsKey(), sl); }
  if (old) Store.del('sess.' + PROFILE);
  return sl;
}
function slotsSet(sl) {
  const now = Date.now();
  Object.keys(sl).forEach(k => { if (now - (sl[k].at || 0) > 14 * 864e5) delete sl[k]; });
  Store.set(slotsKey(), sl);
}
/** id слота в базі: латиниця як є, «:» і пробіли → «_», інші символи (кирилиця) → їхній код, щоб різні назви не злипались в одну */
const slotId = k => {
  const s = [...String(k).toLowerCase()].map(c => /[a-z0-9_-]/.test(c) ? c : /[:\s]/.test(c) ? '_' : '.' + c.codePointAt(0).toString(36)).join('').replace(/\./g, '-');
  if (s.length <= 60) return s || 'x';
  let hs = 5381; for (const c of s) hs = ((hs * 33) ^ c.charCodeAt(0)) >>> 0;
  return s.slice(0, 52) + '-' + hs.toString(36);
};
const slotLes = v => { const m = /^([gv]\d\d):/.exec(v.resumeKey || ''); return !m || !!C.lessons[m[1]]; };
const slotOk = v => v && v.v === 1 && !v.gone && slotLes(v) && Array.isArray(v.items) && v.i < v.items.length && Date.now() - v.at < SLOT_TTL;
function snapSession() {
  if (noSave()) return;
  if (!PROFILE || !PL.resumeKey || !PL.items.length || PL.i >= PL.items.length) return;
  try {
    const ser = it => { const o = {}; Object.keys(it).forEach(k => { const v = it[k]; if (typeof v !== 'function') o[k] = k === 'L' ? (v ? v.id : null) : v; }); return o; };
    const sl = slotsGet();
    sl[PL.resumeKey] = { v: 1, at: Date.now(), dev: DEV, label: PL.label, resumeKey: PL.resumeKey, title: PL.title, exam: !!PL.exam, rvn: PL.rvn || 0, i: PL.i, done: PL.done, total: PL.total, stats: PL.stats, spent: Date.now() - PL.started, act: PL.act || 0, retried: [...PL.retried], parts: PL.parts.map(p => ({ key: p.key || null, left: p.left })), items: PL.items.map(ser) };
    slotsSet(sl); slotQueue(PL.resumeKey);
  } catch (e) { /* немає місця — не страшно */ }
}
/** з ключем — цей слот; без ключа — найсвіжіший */
function savedSession(key) {
  const sl = slotsGet();
  if (key) return slotOk(sl[key]) ? sl[key] : null;
  return Object.values(sl).filter(slotOk).sort((x, y) => y.at - x.at)[0] || null;
}
const savedList = () => Object.values(slotsGet()).filter(slotOk).sort((x, y) => y.at - x.at);
function dropSession(key) {
  if (!PROFILE || !key || noSave()) return;
  const sl = slotsGet(); sl[key] = { v: 1, gone: true, at: Date.now(), resumeKey: key }; slotsSet(sl); slotQueue(key, true);
}
let SLOT_Q = new Set(), slotT = null, slotPullAt = 0;
function slotQueue(key, now) {
  if (!(CLOUD && UID && window.Cloud && window.Cloud.saveSlot)) return;
  SLOT_Q.add(key); clearTimeout(slotT); slotT = setTimeout(slotFlush, now ? 0 : 4000);
}
function slotFlush() {
  clearTimeout(slotT); slotT = null; if (!(CLOUD && UID && window.Cloud && window.Cloud.saveSlot)) return;
  const sl = slotsGet();
  SLOT_Q.forEach(k => { const v = sl[k]; if (v) window.Cloud.saveSlot(UID, slotId(k), JSON.stringify(v)).catch(() => { }); });
  SLOT_Q.clear();
}
async function slotPull(force) {
  if (!(CLOUD && UID && window.Cloud && window.Cloud.loadSlots)) return;
  if (!force && Date.now() - slotPullAt < 20000) return; slotPullAt = Date.now();
  let list; try { list = await window.Cloud.loadSlots(UID); } catch (e) { return; }
  const sl = slotsGet(); let changed = false;
  list.forEach(d => { let v; try { v = JSON.parse(d.json); } catch (e) { return; } const k = v && v.resumeKey; if (!k || SLOT_Q.has(k)) return; if (!sl[k] || (v.at || 0) > (sl[k].at || 0)) { sl[k] = v; changed = true; } });
  if (changed) { slotsSet(sl); if ($('#player').hidden && ['today', 'lessons', 'lesson'].includes(ROUTE.split('-')[0])) render(); }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { if (slotT) slotFlush(); } else if ($('#player').hidden) slotPull(); });
function resumeSession(s, skipPause) {
  if (TRY) tryEnd();
  s = s || savedSession(); if (!s) return false;
  const items = s.items.map(o => Object.assign({}, o, { L: o.L === 'my' ? myLesson() : o.L ? C.lessons[o.L] || null : null }));
  if (items.some((it, k) => s.items[k].L && !it.L)) { dropSession(s.resumeKey); toast('Урок змінився, сесію почато заново'); return false; }
  let i = s.i; if (items[i] && items[i].answered) i++;
  if (skipPause && items[i] && items[i].type === 'pause') { items[i].answered = true; i++; }
  PL.items = items; PL.parts = s.parts;
  Object.assign(PL, { i, act: s.act || 0, ended: false, more: s.resumeKey === 'today' ? todayMore : null, total: s.total, done: s.done, stats: s.stats, onEnd: null, title: s.title, label: s.label, resumeKey: s.resumeKey, started: Date.now() - (s.spent || 0), retried: new Set(s.retried || []), exam: !!s.exam, rvn: s.rvn || 0 });
  track('ss', { k: PL.resumeKey, n: PL.total, i: PL.done, re: 1, ti: PL.title });
  openPlayer(); showItem(); return true;
}
/** рядок «Можна ще»: назва, пояснення, одна тиха кнопка й, за потреби, хрестик */
function moreRow(cls, title, sub, btn, fn, x) {
  return h('div', { class: 'morerow ' + cls }, h('div', { class: 'col grow', style: 'gap:1px;min-width:0' }, h('span', { class: 'b' }, title), h('span', { class: 'tiny muted' }, sub)),
    h('button', { class: 'btn ghost small nw', type: 'button', onclick: fn }, btn), x ? h('button', { class: 'iconbtn', type: 'button', 'aria-label': x[0], title: x[0], onclick: x[1] }, icon('x')) : null);
}
function hwRow() {
  if (!(CLOUD && aiOn() && onCourse())) return null; const c = nextClass(); if (!c || (c.at - new Date()) / 36e5 > 48) return null;
  return moreRow('hwrow', 'Домашка', 'Заняття ' + whenLabel(c.at) + '. Сфотографуй вправу, розберемо разом.', 'Відкрити', () => go('hw'));
}
function resumeCard() {
  const list = savedList().filter(x => x.resumeKey !== 'today').slice(0, 3); if (!list.length) return null;
  const when = x => fmtDate(dstr(new Date(x.at))) + ' о ' + hm(new Date(x.at)) + (x.dev && x.dev !== DEV ? ' · з іншого пристрою' : '');
  const ask = x => dialog('Скинути незавершену сесію?', h('p', null, 'Завершені дні лишаться пройденими. Зникне місце, де ти зупинився в «' + (x.label || x.title) + '», а нові слова з незавершених днів — з карток.'), [['Ні', () => { }, 'ghost'], ['Скинути', () => { const n = resetSession(x.resumeKey); render(); if (n) toast('Прибрано з карток: ' + n + ' ' + plural(n, 'слово', 'слова', 'слів')); }, 'orange']]);
  return list.map(x => moreRow('resrow', x.label || x.title, 'Не завершено: ' + x.done + ' з ' + x.total + ' · ' + when(x), 'Продовжити', () => resumeSession(x), ['Скинути', () => ask(x)]));
}

/** частина сесії, де стоїть завдання i: межі [a, b), номер p з n, скільки пройдено. Частини розділяє екран «Частину 1 пройдено» (type: 'pause') */
function segOf(items, i) {
  let a = 0, b = -1, p = 1, n = 1;
  items.forEach((x, j) => { if (x.type !== 'pause') return; n++; if (j < i) { a = j + 1; p++; } else if (b < 0) b = j; });
  if (b < 0) b = items.length;
  return { a, b, p, n, done: items.slice(a, b).filter(x => x.answered).length, total: b - a };
}
function progressUI() { const s = segOf(PL.items, PL.i); $('#pl-fill').style.width = Math.round(100 * s.done / Math.max(1, s.total)) + '%'; $('#pl-count').textContent = Math.min(s.done + 1, s.total) + '/' + s.total; }

function showItem() {
  closeCheat(); stopSpeech();
  if (PL.i >= PL.items.length) return endSession();
  const it = PL.items[PL.i]; PL.cur = it; PL.shownAt = Date.now(); PL.ended = false;
  progressUI(); const rb = $('#pl-report'); if (rb) rb.hidden = !CLOUD || it.type === 'pause';
  let ch = null; try { ch = cheatFor(it); } catch (e) { ch = null; }
  const cb = $('#pl-cheatbtn'); cb.hidden = !ch || !!PL.exam; cb.onclick = () => ch && openCheat(ch.L, ch.c);
  const body = $('#pl-body'); body.replaceChildren(); body.scrollTop = 0;
  const inner = h('div', { class: 'pl-inner' });
  const kick = !it.L && it.task && it.task.kick ? h('div', { class: 'kicker' }, it.task.kick + (it.fromMistakes ? ' · помилка' : '') + (it.retry ? ' · ще раз' : '')) : it.L ? h('div', { class: 'kicker' + (it.L.track === 'v' ? ' v' : '') }, (it.L.id === 'my' ? 'Мої слова' : (it.L.track === 'g' ? 'Граматика' : 'Лексика') + ' · урок ' + it.L.num) + (it.fromMistakes ? ' · помилка' : '') + (it.mini ? ' · повтор' : '') + (it.retry ? ' · ще раз' : '')) : null;
  if (it.rv) inner.append(h('div', { class: 'row wrap', style: 'gap:6px 10px;align-items:center' }, h('div', { class: 'kicker' + (it.L && it.L.track === 'v' ? ' v' : '') }, 'Контрольна ' + it.rv + ' · ' + (it.tn || '')), h('span', { class: 'rvexam' }, 'без підказок')));
  else if (kick) inner.append(kick);
  body.append(inner);
  const R = RENDER[it.type];
  if (!R) { next(); return; }
  PL.ctl = R(it, inner) || {};
  /* новинка: показуємо один раз кожному, коли в завданні є слова, які можна натиснути */
  if (!(S.news && S.news.tap) && inner.querySelector('.sent .w')) {
    const tip = h('div', { class: 'note small newtip' }, h('span', null, h('b', null, 'Новинка. '), 'Натисни на будь-яке слово в реченні: з\'явиться переклад. Там же слово можна додати в картки («Мої слова») або виправити переклад.'),
      h('button', { class: 'btn small', style: 'margin-top:8px', onclick: () => { S.news = Object.assign({}, S.news, { tap: today() }); save(); tip.remove(); } }, 'Ок, ясно'));
    const sw = inner.querySelector('.sentwrap') || inner.querySelector('.sent'); if (sw) sw.after(tip); else inner.append(tip);
  }
  setFoot(PL.ctl.primary || null);
  snapSession();
  const fe = PL.ctl.focus; if (fe) setTimeout(() => { if (fe.isConnected) fe.focus(); }, 30);
}
/** нижня панель: кнопка дії або фідбек */
function setFoot(primary) {
  const foot = $('#pl-foot'); foot.className = 'pl-foot';
  if (!primary) { foot.replaceChildren(); foot.hidden = true; return; }
  foot.hidden = false;
  const b = h('button', { class: 'btn wide', id: 'pl-primary', onclick: primary.fn }, primary.label);
  if (primary.disabled) b.disabled = true;
  foot.replaceChildren(h('div', { class: 'in' }, h('div', { class: 'fb' }), h('div', { class: 'foot-act' }, b, h('div', { class: 'keys' }, primary.keys || 'Enter'))));
}
function enablePrimary(on) { const b = $('#pl-primary'); if (b) b.disabled = !on; }
/** показати результат. res: {status:'ok'|'almost'|'bad', answer, user, why} */
/** повторювати неправильні відповіді в кінці сесії (налаштування, за замовчуванням так) */
const retryOn = () => !(S.settings && S.settings.retry === false) && !PL.exam;
function feedback(it, res) {
  const first = !it.answered; it.answered = true;
  if (first && it.phr) phrMark(it.phr, res.status === 'ok');
  if (first && it.nm) numMark(it.nm, res.status === 'ok');
  if (first) {
    const body = $('#pl-body'), field = body && body.querySelector('#ans, #detans, textarea'), badOpt = body && (body.querySelector('.opt.bad span[lang]') || body.querySelector('.opt.bad'));
    const uv = res.user || (field && field.value) || (badOpt && badOpt.textContent) || '', ua = res.status === 'ok' ? '' : uv;
    /* для «Повідомити про проблему»: що відповів і що очікувалось (лише в пам'яті сесії) */
    it._st = res.status; it._user = uv; it._exp = res.answer || '';
    if (it.type !== 'flash') statAdd(it.L && it.L.track === 'v' ? 'v' : 'g', res.status === 'ok');
    track('ans', { k: it.mkey || (it.task && it.task.sid ? 'sent:' + it.task.sid : ''), l: it.L ? it.L.id : '', so: res.soft ? 1 : 0, y: isAud(it) || /:lq\d+$/.test(it.mkey || '') ? 'listen' : /:q\d+$/.test(it.mkey || '') ? 'read' : (it.task && it.task.t) || it.type, st: res.status, ms: PL.shownAt ? Date.now() - PL.shownAt : 0, u: ua, h: it._hint ? 1 : 0, c: it._cheat ? 1 : 0, rt: it.retry ? 1 : 0, mi: it.fromMistakes ? 1 : 0, mn: it.mini ? 1 : 0, sk: PL.resumeKey });
  }
  sfx(res.status);
  if (it.task && it.task.sid && res.status !== 'bad') { S.sent = S.sent || {}; S.sent[it.task.sid] = today(); }
  if (res.status === 'ok') { PL.stats.ok++; fixMistake(it); }
  else if (res.status === 'almost') { PL.stats.almost++; addMistake(it, 'almost', it._user, it._exp); }
  else { PL.stats.bad++; addMistake(it, 'bad', it._user, it._exp); if (retryOn() && !PL.retried.has(PL.i) && !it.retry) { PL.retried.add(PL.i); PL.items.splice(segOf(PL.items, PL.i).b, 0, Object.assign({}, it, { retry: true, answered: false, part: -1 })); PL.total++; } }
  const titles = { ok: ['Правильно!', 'Так!', 'Чудово!', 'Точно!'], almost: ['Майже!'], bad: ['Не зовсім'] };
  const t = titles[res.status]; const title = t[Math.floor(Math.random() * t.length)];
  const foot = $('#pl-foot'); foot.hidden = false; foot.className = 'pl-foot ' + res.status;
  const fb = h('div', { class: 'fb', role: 'status' }, h('div', { class: 't' }, title));
  if (res.status === 'almost') fb.append(h('div', null, 'Правильно: ', highlightMissing(res.answer, res.user), /[.!?…:;]["»“”)]*\s*$/.test(String(res.answer || '')) ? ' Перевір діакритику.' : '. Перевір діакритику.'));
  const fpop = wpop();
  if (res.status === 'bad' && res.diff) fb.append(h('div', { class: 'wdiff' }, h('span', { class: 'tiny b' }, res.diff.typo && res.diff.n - res.diff.ok === 1 ? 'Майже все правильно, одна описка: ' : 'Правильних слів: ' + res.diff.ok + ' з ' + res.diff.n + '. '), h('span', { lang: 'sk' }, res.diff.w.flatMap(([x, c], i) => [i ? ' ' : '', h('span', { class: 'wd-' + c, title: { dia: 'Перевір риски й гачки', near: 'Майже: перевір літери чи закінчення', bad: 'Тут інше слово', miss: 'Пропущено слово' }[c] || null }, x)]))));
  if (res.status === 'ok' && res.soft) fb.append(h('div', null, 'Так теж можна. Інший варіант: ', h('b', { lang: 'sk' }, tapText(res.soft, fpop))), fpop);
  if (res.status === 'bad' && res.answer) fb.append(h('div', { class: 'fbans' }, h('span', null, 'Правильна відповідь: '), h('b', { lang: 'sk' }, tapText(res.answer, fpop))));
  if (res.why) fb.append(h('div', null, h('b', null, (it.task && it.task.whyLabel) || 'Чому: '), it.task && it.task.whyLabel ? h('span', { lang: 'sk' }, tapText(res.why, fpop)) : rich(res.why)));
  if ((res.status === 'bad' && res.answer) || (it.task && it.task.whyLabel)) fb.append(fpop);
  if (res.status !== 'ok' && it.mkey) fb.append(h('div', { class: 'tiny fbnote' }, res.status === 'bad' && retryOn() && !it.retry ? (it.min ? 'Повториш його ще раз у кінці.' : 'Повториш його в кінці сесії. Правильно — і воно не піде в «Помилки».') : it.min ? '' : 'Завдання збережено в «Помилки».'));
  if (res.status !== 'ok') {
    const act = h('div', { class: 'fbact' });
    if (aiOn()) act.append(aiExplainBtn(it, res));
    if (CLOUD) act.append(h('button', { class: 'link tiny replink', type: 'button', onclick: () => reportDialog(it) }, icon('flag'), 'Повідомити про проблему'));
    if (act.childNodes.length) fb.append(act);
  }
  /* новинка: один раз, при першій неправильній відповіді */
  if (res.status === 'bad' && !(S.news && S.news.retry)) {
    const inner = $('#pl-body .pl-inner');
    if (inner) { const tip = h('div', { class: 'note small newtip' }, h('span', null, h('b', null, 'Новинка. '), retryOn() ? 'Неправильні відповіді повторюються в кінці сесії. Якщо хочеш, щоб вони одразу йшли в «Помилки», вимкни це: «Ще» → «Повтор помилок у кінці сесії».' : 'Повтор помилок у кінці сесії вимкнено: неправильні відповіді одразу йдуть у «Помилки». Увімкнути можна в «Ще».'),
      h('button', { class: 'btn small', style: 'margin-top:8px', onclick: () => { S.news = Object.assign({}, S.news, { retry: today() }); save(); tip.remove(); } }, 'Ок, ясно'));
      inner.append(tip); }
  }
  const nb = h('button', { class: 'btn wide ' + (res.status === 'ok' ? '' : 'orange'), id: 'pl-primary', onclick: next }, res.status === 'ok' ? 'Далі' : 'Зрозуміло');
  foot.replaceChildren(h('div', { class: 'in' }, fb, h('div', { class: 'foot-act' }, nb, h('div', { class: 'keys' }, 'Enter · далі'))));
  PL.ctl = Object.assign(PL.ctl || {}, { locked: true });
  if (first) markPart(it);
  setTimeout(() => nb.focus(), 30);
}
function highlightMissing(ans, user) {
  const a = String(ans).normalize('NFC'), u = String(user || '').normalize('NFC').toLowerCase().trim();
  const sp = h('b'); [...a].forEach((ch, i) => { if (u[i] !== undefined && ch.toLowerCase() !== u[i]) sp.append(h('span', { class: 'miss' }, ch)); else sp.append(ch); });
  return sp;
}
function markPart(it) {
  if (it.type !== 'pause') PL.done = Math.min(PL.done + 1, PL.total);
  if (it.part >= 0) { const p = PL.parts[it.part]; p.left--; if (p.left <= 0 && p.key) { S.done[p.key] = today(); save(); } }
  progressUI(); snapSession();
}
function next() { if (PL.ended) return; if (PL.shownAt) PL.act = (PL.act || 0) + Math.min(120, (Date.now() - PL.shownAt) / 1000); if (PL.cur && !PL.cur.answered) { PL.cur.answered = true; markPart(PL.cur); } PL.i++; showItem(); }
/** темп: у скільки разів твій час відрізняється від середнього (для чесної оцінки «≈ N хв») */
function tempoAdd(sec, items) {
  if (noSave() || PL.exam) return; const its = items.filter(x => x.answered && !x.retry && !x.again && x.type !== 'pause'); if (its.length < 8) return;
  const base = its.reduce((n, x) => n + itemSec(x), 0), r = Math.max(0.5, Math.min(2, sec / Math.max(30, base))), t = S.tempo && Number.isFinite(S.tempo.r) ? S.tempo : null;
  S.tempo = { r: Math.round((t ? t.r * 0.75 + r * 0.25 : 0.75 + r * 0.25) * 100) / 100, n: ((t && t.n) || 0) + 1 };
}
function endSession() {
  if (PL.ended) return; PL.ended = true; /* Enter чи повторний тап на екрані «Готово!» не завершує сесію вдруге */
  stopSpeech(); audFlush(); { const sg = segOf(PL.items, PL.items.length), br = PL.items[sg.a - 1]; tempoAdd((PL.act || 0) - ((br && br.act) || 0), PL.items.slice(sg.a, sg.b)); }
  dropSession(PL.resumeKey); const rb = $('#pl-report'); if (rb) rb.hidden = true; const sk = $('#pl-skip'); if (sk) sk.hidden = true;
  track('se', { k: PL.resumeKey, n: PL.total, ok: PL.stats.ok, bad: PL.stats.bad, al: PL.stats.almost, s: Math.round((Date.now() - PL.started) / 1000) }); flushAn();
  const mins = Math.max(1, Math.round((Date.now() - PL.started) / 60000));
  if (PL.onEnd) PL.onEnd();
  if (PL.stats.ok + PL.stats.bad + PL.stats.almost > 0 || PL.total > 0) S.sessions[today()] = true;
  if (PL.resumeKey === 'today') { S.daily = S.daily || {}; S.daily[today()] = true; }
  save();
  closeCheat(); $('#pl-cheatbtn').hidden = true;
  $('#pl-fill').style.width = '100%';
  const graded = PL.stats.ok + PL.stats.bad + PL.stats.almost;
  setTimeout(() => sfx('done'), 150);
  if (PL.rvn) { rvEnd(mins); return; }
  if (TRY) {
    $('#pl-body').replaceChildren(h('div', { class: 'pl-inner endscreen' }, h('div', { class: 'big' }, 'Готово!'), h('h2', null, PL.title), graded ? h('p', { class: 'b' }, 'Правильно ' + PL.stats.ok + ' з ' + graded + (PL.stats.almost ? ' · майже: ' + PL.stats.almost : '')) : null, h('p', { class: 'muted' }, 'Це була проба: прогрес, картки й «Помилки» не змінилися.')));
    setFoot({ label: 'До уроку', fn: () => { closePlayer(); } }); return;
  }
  $('#pl-body').replaceChildren(h('div', { class: 'pl-inner endscreen' },
    h('div', { class: 'big' }, 'Готово!'),
    h('h2', null, PL.title || 'Сесію завершено'),
    graded ? h('p', { class: 'b' }, 'Правильно ' + PL.stats.ok + ' з ' + graded + (PL.stats.almost ? ' · майже: ' + PL.stats.almost : '')) : null,
    h('p', { class: 'muted' }, 'Час: ~' + mins + ' хв'),
    mistakeCount() ? h('p', { class: 'muted small' }, 'У «Помилках» зараз ' + mistakeCount() + '. Вони повернуться в днях повторення.') : null,
    (() => { const m = PL.more && PL.more(); return m ? h('button', { class: 'btn ghost wide', style: 'margin-top:8px', onclick: m.fn }, m.label) : null; })()
  ));
  setFoot({ label: 'На головну', fn: () => { closePlayer(() => go('today')); } });
}

/* ---------- шпаргалка в сесії: тільки на запит ---------- */
function openCheat(L, cheat) {
  if (!cheat) return;
  if (PL.cur && !$('#player').hidden) PL.cur._cheat = 1; track('cheat', { id: (L ? L.id + ':' : '') + (cheat.id || ''), p: $('#player').hidden ? 0 : 1 });
  const p = $('#pl-cheat');
  p.replaceChildren(h('div', { class: 'hd' }, h('h3', null, 'Шпаргалка · ' + cheat.title), h('button', { class: 'btn ghost small', onclick: closeCheat }, 'Згорнути')), h('div', { class: 'bd' }, renderBlocks(cheat.blocks), (L.cheats || []).length > 1 ? h('div', { class: 'row wrap', style: 'margin-top:16px' }, L.cheats.filter(c => c !== cheat).map(c => h('button', { class: 'chip', onclick: () => openCheat(L, c) }, c.title))) : null));
  p.hidden = false; $('#pl-scrim').hidden = false; $('#pl-cheatbtn').setAttribute('aria-expanded', 'true');
}
function closeCheat() { $('#pl-cheat').hidden = true; $('#pl-scrim').hidden = true; const b = $('#pl-cheatbtn'); if (b) b.setAttribute('aria-expanded', 'false'); }

/* ---------- рендерери завдань ---------- */
/* ---------- аналітика використання (бачить лише адмін на сторінці «Аналітика») ----------
   Події збираються в чергу й пачкою пишуться в events/{uid}_{день} приблизно раз на 30 с.
   Текст відповіді пишеться лише для неправильних і «майже» — щоб знаходити, де перевірка надто сувора. */
const AN = { q: [], t: null, route: null, lastAct: 0 };
function track(e, o) {
  if (!CLOUD || !UID) return;
  if (e !== 'err' && testOn()) {
    /* тестовий режим: з усього пишемо лише витрачені токени */
    if (e !== 'ai' || !o || !(o.i || o.o)) return; e = 'ait'; o = { k: o.k, i: o.i, o: o.o, m: o.m, pv: o.pv };
  }
  if (TRY && e !== 'ai' && e !== 'ait' && e !== 'err') return; /* проба дня: у статистику йдуть лише токени */
  try {
    const ev = Object.assign({ e, t: Date.now() }, o || {});
    Object.keys(ev).forEach(k => { const v = ev[k]; if (v === undefined || v === null || v === '') delete ev[k]; else if (typeof v === 'string' && v.length > 160) ev[k] = v.slice(0, 160); });
    AN.q.push(ev);
    if (AN.q.length >= 60) flushAn(); else if (!AN.t) AN.t = setTimeout(flushAn, 30000);
  } catch (err) { }
}
function flushAn() {
  clearTimeout(AN.t); AN.t = null;
  if (!AN.q.length || !UID || !window.Cloud || !window.Cloud.logEvents) return;
  const batch = AN.q.splice(0, 400), days = {};
  batch.forEach(ev => { const d = dstr(new Date(ev.t)); (days[d] = days[d] || []).push(ev); });
  const sent = Promise.all(Object.entries(days).map(([d, evs]) => window.Cloud.logEvents(UID, d, NAMES[PROFILE] || PROFILE, APP_VERSION, evs).catch(() => { })));
  if (AN.q.length) AN.t = setTimeout(flushAn, 2000);
  return sent;
}
/* iPhone/iPad (iPadOS називає себе «Macintosh», але має сенсорний екран) і Mac */
const IS_IOS = /iPhone|iPad|iPod/i.test(navigator.userAgent || '') || (/Macintosh/.test(navigator.userAgent || '') && navigator.maxTouchPoints > 1);
const IS_MAC = !IS_IOS && /Macintosh|Mac OS X/.test(navigator.userAgent || '');
const IS_SAFARI = /Safari\//.test(navigator.userAgent || '') && !/Chrome|CriOS|Chromium|FxiOS|EdgiOS|OPiOS|Android|Edg\//.test(navigator.userAgent || '');
/** версія iOS: 1604 для 16.4, 0 — не iOS або невідомо; iosVerS() — «16.4» */
const iosM = () => IS_IOS ? (navigator.userAgent || '').match(/OS (\d+)[_.](\d+)/) : null;
const iosVer = () => { const m = iosM(); return m ? +m[1] * 100 + +m[2] : 0; };
const iosVerS = () => { const m = iosM(); return m ? m[1] + '.' + m[2] : '?'; };
/** коротка порада, як поставити застосунок саме на цьому пристрої */
function installHint() {
  if (IS_IOS) return 'У Safari: кнопка «Поширити» (на iOS 26 — спершу «•••») → «На Початковий екран» → перемикач «Відкрити як вебпрограму» увімкнений → «Додати». Потім відкрий платформу з іконки й увійди ще раз.';
  if (IS_MAC && IS_SAFARI) return 'У Safari: меню «Файл» → «Додати в Dock» (macOS Sonoma і новіші).';
  if (/Android/i.test(navigator.userAgent || '')) return 'У Chrome: меню ⋮ → «Додати на головний екран» або «Встановити застосунок».';
  return 'У Chrome чи Edge: значок встановлення праворуч в адресному рядку.';
}
/** чому тут немає сповіщень і що робити */
function pushHint() {
  if (IS_IOS && !isStandalone()) return 'На iPhone сповіщення працюють лише в застосунку з Початкового екрана (iOS 16.4 і новіші). Додай платформу туди, відкрий з іконки — і увімкни сповіщення там.';
  if (IS_IOS && iosVer() && iosVer() < 1604) return 'Для сповіщень на iPhone потрібна iOS 16.4 або новіша. Онови систему: Параметри → Загальні → Оновлення ПЗ.';
  return 'Цей браузер не підтримує сповіщення. У Chrome, Edge чи Safari вони працюють.';
}
function devInfo() {
  const ua = navigator.userAgent || '';
  const plat = /Android/i.test(ua) ? 'android' : IS_IOS ? 'ios' : /Macintosh|Mac OS X/i.test(ua) ? 'mac' : /Windows/i.test(ua) ? 'windows' : /Linux/i.test(ua) ? 'linux' : 'інше';
  const br = /Edg\/|EdgiOS/.test(ua) ? 'edge' : /OPR\/|OPiOS/.test(ua) ? 'opera' : /Firefox\/|FxiOS/.test(ua) ? 'firefox' : /Chrome\/|CriOS/.test(ua) ? 'chrome' : /Safari\//.test(ua) ? 'safari' : 'інше';
  const pwa = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  return { plat, br, pwa: pwa ? 1 : 0, w: window.innerWidth, v: APP_VERSION };
}
(function anListeners() {
  /* натискання кнопок і посилань: що натискають і де (без тексту відповідей і без варіантів у вправах) */
  document.addEventListener('click', ev => {
    const el = ev.target.closest && ev.target.closest('button, a, [role="button"]'); if (!el || !UID) return;
    if (el.closest('.opts, .tiles, .bank, .keys') || el.classList.contains('w') || el.classList.contains('opt')) return;
    const l = (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40); if (!l) return;
    track('click', { r: $('#player') && !$('#player').hidden ? 'сесія' : ROUTE.split('-')[0], l });
  }, true);
  ['pointerdown', 'keydown'].forEach(t => document.addEventListener(t, () => { AN.lastAct = Date.now(); }, { capture: true, passive: true }));
  /* «пульс» раз на хвилину, поки людина реально щось робить: для точного часу навчання */
  setInterval(() => { if (document.visibilityState === 'visible' && Date.now() - AN.lastAct < 90000) track('hb', { r: $('#player') && !$('#player').hidden ? 'сесія' : ROUTE.split('-')[0] }); }, 60000);
  document.addEventListener('visibilitychange', () => { track('vis', { s: document.visibilityState }); if (document.visibilityState === 'hidden') flushAn(); });
  window.addEventListener('pagehide', flushAn);
  /* помилки з розширень браузера (перекладач, Gemini, блокувальники) — не наші: їх не пишемо */
  const EXT = /(chrome|moz|safari-web)-extension:\/\//;
  const frame = st => { const m = String(st || '').match(/(https?:\/\/[^\s)]+?):(\d+):(\d+)/); return m ? m[1].split('/').pop() + ':' + m[2] : ''; };
  window.addEventListener('error', e => { if (EXT.test(String(e.filename || '')) || EXT.test(String(e.error && e.error.stack || ''))) return; track('err', { m: String(e.message || 'error'), s: String(e.filename || '').split('/').pop() + ':' + (e.lineno || 0) + ':' + (e.colno || 0), v: APP_VERSION }); });
  window.addEventListener('unhandledrejection', e => { const r = e.reason || {}; if (EXT.test(String(r.stack || ''))) return; track('err', { m: String(r.message || r.code || r).slice(0, 160), s: 'promise' + (frame(r.stack) ? ' @ ' + frame(r.stack) : ''), v: APP_VERSION }); });
})();

/* ---------- переклад слова по дотику в завданнях ----------
   Словник збирається з усіх уроків: словники текстів (форми в контексті), таблиці відмінків і дієвідмін,
   картки, LEX_EXTRA і службові слова. Перебудовується, коли додається урок. */
let WIDX = null;
let DIDX = null; /* індекс «Словника» */
const CASE_AB = ['N', 'G', 'D', 'A', 'L', 'I'];
const WORD_EXTRA = { streda: 'середа', neskôr: 'пізніше', skôr: 'раніше', niekde: 'десь', bolí: 'болить', bojí: 'боїться', letia: 'летять', pite: 'пийте', hovor: 'говори', nehovor: 'не говори', kúp: 'купи', prídi: 'прийди', vraví: 'каже', akých: 'яких', akou: 'якою', akom: 'якому', úloha: 'завдання', pravidlo: 'правило', pero: 'ручка', slovník: 'словник', farba: 'колір; фарба', list: 'лист; аркуш, листок', vrch: 'вершина, гора', hobby: 'хобі', kúpil: 'купив', kúpila: 'купила', prišiel: 'прийшов', prišla: 'прийшла', prišli: 'прийшли', išiel: 'пішов', išla: 'пішла', šiel: 'пішов', išli: 'пішли', pôjde: 'піде', pôjdem: 'піду', pôjdeme: 'підемо', nepôjde: 'не піде', stretneme: 'зустрінемо (stretneme sa — зустрінемося)', stretnem: 'зустріну', prídem: 'прийду', prídeš: 'прийдеш', príde: 'прийде', prídeme: 'прийдемо', prídete: 'прийдете', prídu: 'прийдуть', mirko: 'Мірко (ім\'я)', nataša: 'Наташа', petra: 'Петра; Петер (G)', pršalo: 'йшов дощ', prší: 'іде дощ', sneží: 'іде сніг', prvý: 'перший', druhý: 'другий', tretí: 'третій', štvrtý: 'четвертий', piaty: "п'ятий", šiesty: 'шостий', siedmy: 'сьомий', ôsmy: 'восьмий', deviaty: "дев'ятий", desiaty: 'десятий', fajčiť: 'курити', nefajčí: 'не курить', guma: 'гумка', dvere: 'двері', mačka: 'кішка', spí: 'спить', bežím: 'біжу', sadnime: 'сядьмо', vieš: 'знаєш, умієш', viem: 'знаю, умію', vie: 'знає, уміє', nevie: 'не знає, не вміє', smie: 'може (дозволено)', nesmie: 'не можна (йому, їй)', svetlá: 'світла; світло (мн.)', starosti: 'турботи', pohovorím: 'поговорю', úlohy: 'завдання (мн.)', pravdu: 'правду', farby: 'кольори', najlepšia: 'найкраща', menšia: 'менша', väčšia: 'більша', mladšia: 'молодша', staršia: 'старша', vyšší: 'вищий', nižší: 'нижчий' };
WORD_EXTRA['môžeš'] = 'можеш'; Object.assign(WORD_EXTRA, { šli: 'пішли', nešli: 'не пішли', šla: 'пішла', šlo: 'пішло', nešiel: 'не пішов', nešla: 'не пішла' });
const FUNC_UK = { a: 'і, а', aj: 'і, також', ale: 'але', alebo: 'або', že: 'що (сполучник)', ako: 'як', kde: 'де', kam: 'куди', kedy: 'коли', čo: 'що', kto: 'хто', prečo: 'чому', koľko: 'скільки', aký: 'який', aká: 'яка', aké: 'яке', v: 'в, у', vo: 'в, у', na: 'на', do: 'до, в', z: 'з', zo: 'з', s: 'з (+I)', so: 'з (+I)', k: 'до (+D)', ku: 'до (+D)', o: 'про (+L); о (час)', po: 'після; по', pri: 'біля (+L)', pre: 'для (+A)', bez: 'без (+G)', od: 'від (+G)', u: 'у, біля (+G)', za: 'за', pred: 'перед', nad: 'над', pod: 'під', medzi: 'між', cez: 'через', okolo: 'навколо, повз', vedľa: 'поруч із (+G)', je: 'є (він, вона, воно)', sú: 'є (вони)', som: 'я є', si: 'ти є; собі', sme: 'ми є', ste: 'ви є', sa: 'себе, -ся', nie: 'ні; не', áno: 'так', už: 'вже', ešte: 'ще', veľmi: 'дуже', tu: 'тут', tam: 'там', dnes: 'сьогодні', zajtra: 'завтра', včera: 'учора', teraz: 'зараз', potom: 'потім', vždy: 'завжди', často: 'часто', nikdy: 'ніколи', ja: 'я', ty: 'ти', on: 'він', ona: 'вона', ono: 'воно', my: 'ми', vy: 'ви', oni: 'вони', ony: 'вони (жін.)', ma: 'мене', ťa: 'тебе', mi: 'мені', ti: 'тобі', mu: 'йому', jej: 'їй; її', ho: 'його', ju: 'її', nás: 'нас', vás: 'вас', ich: 'їх', im: 'їм', môj: 'мій', moja: 'моя', moje: 'моє', tvoj: 'твій', tvoja: 'твоя', náš: 'наш', naša: 'наша', váš: 'ваш', vaša: 'ваша', jeho: 'його', to: 'це, то', ten: 'той, цей', tá: 'та, ця', tento: 'цей', táto: 'ця', toto: 'це', tie: 'ті', ktorý: 'який, котрий', ktorá: 'яка, котра', ktoré: 'яке, котре', veľa: 'багато', málo: 'мало', len: 'тільки', tiež: 'теж', iba: 'лише', prosím: 'будь ласка; прошу', ďakujem: 'дякую', ahoj: 'привіт', dobrý: 'добрий', deň: 'день', ráno: 'ранок, уранці', večer: 'вечір, увечері', mám: 'маю', máš: 'маєш', má: 'має', máme: 'маємо', máte: 'маєте', majú: 'мають', bol: 'був', bola: 'була', bolo: 'було', boli: 'були', bude: 'буде', budem: 'буду', budeš: 'будеш', budeme: 'будемо', budete: 'будете', budú: 'будуть', nemám: 'не маю', nemá: 'не має', ide: 'іде', idem: 'іду', ideme: 'ідемо', idú: 'ідуть', chcem: 'хочу', chce: 'хоче', môžem: 'можу', môže: 'може', musím: 'мушу', musí: 'мусить', rád: 'радий; mám rád = люблю', rada: 'рада; mám rada = люблю', radi: 'раді; máme radi = любимо', pani: 'пані', pán: 'пан', všetko: 'все', všetci: 'всі', niečo: 'щось', nič: 'нічого', niekto: 'хтось', nikto: 'ніхто', tak: 'так', preto: 'тому', lebo: 'бо', keď: 'коли (сполучник)', ak: 'якщо', aby: 'щоб', jeden: 'один', jedna: 'одна', jedno: 'одне', dva: 'два', dve: 'дві', tri: 'три', štyri: 'чотири', päť: "п'ять" };
function wordIndex() {
  if (WIDX) return WIDX;
  const M = new Map(), set = (k, v) => { k = String(k || '').toLowerCase().normalize('NFC').trim(); if (k && v && !M.has(k)) M.set(k, v); };
  const Ls = Object.values(C.lessons);
  Object.entries(WORD_EXTRA).forEach(([k, v]) => set(k, v));
  Ls.forEach(L => Object.entries((L.text && L.text.gloss) || {}).forEach(([k, v]) => set(k, v)));
  Ls.forEach(L => (L.forms || []).forEach(f => { set(f.lemma, f.uk); ['sg', 'pl'].forEach(num => (f[num] || []).forEach((w, ci) => String(w).split('/').forEach(x => set(x, f.uk + ' (' + CASE_AB[ci] + ' ' + num + ' від ' + f.lemma + ')')))); }));
  Ls.forEach(L => (L.verbs || []).forEach(v => { set(v.lemma, v.uk); (v.pres || []).forEach(w => set(w, v.uk + ' (' + v.lemma + ')')); (v.fut || []).forEach(w => { if (!/\s/.test(w)) set(w, v.uk + ' (' + v.lemma + ', майб.)'); }); (v.past || []).concat(v.pastf || []).forEach(w => String(w).split(' ')[0].split('/').forEach(x => set(x, v.uk + ' (' + v.lemma + ', мин.)'))); }));
  Ls.forEach(L => (L.cards || []).forEach(c => { const parts = String(c.sk).split(/\s*\/\s*/), ukp = String(c.uk).split(/\s*\/\s*/); parts.forEach((p, i) => { const w = p.replace(/\([^)]*\)/g, '').split(',')[0].trim(); if (w && !/\s/.test(w)) set(w, cleanUk(ukp.length === parts.length ? ukp[i] : c.uk) || c.uk); }); }));
  Object.entries(LEX_EXTRA).forEach(([k, v]) => set(k, v)); Object.entries(FUNC_UK).forEach(([k, v]) => set(k, v)); Object.entries(WORD_EXTRA).forEach(([k, v]) => set(k, v));
  /* словники для слів, яких немає в уроках: d01 (перевірений) і переклади від ШІ */
  Object.values(C.dict || {}).forEach(D => Object.entries(D.words || {}).forEach(([k, v]) => set(k, v)));
  Object.entries(AIDICT).forEach(([k, v]) => set(k, v));
  return (WIDX = M);
}
/* початкові форми (словникові): лише з карток, таблиць і службових слів — щоб здогадка спиралась на лему, а не на випадкову форму */
let LEMS = null;
function lemmaIndex() {
  if (LEMS && WIDX) return LEMS;
  const M = new Map(), set = (k, v) => { k = String(k || '').toLowerCase().normalize('NFC').trim(); if (k && v && !/\s/.test(k) && !M.has(k)) M.set(k, cleanUk(v) || v); };
  Object.values(C.lessons).forEach(L => { (L.forms || []).forEach(f => set(f.lemma, f.uk)); (L.verbs || []).forEach(v => set(v.lemma, v.uk)); (L.cards || []).forEach(c => { const parts = String(c.sk).split(/\s*\/\s*/), ukp = String(c.uk).split(/\s*\/\s*/); parts.forEach((p, i) => set(p.replace(/\([^)]*\)/g, '').split(',')[0].trim(), ukp.length === parts.length ? ukp[i] : c.uk)); }); });
  Object.entries(LEX_EXTRA).forEach(([k, v]) => set(k, v));
  return (LEMS = M);
}
/* здогадка за закінченням: дієслова (минулий, теперішній, заперечення), іменники й прикметники */
const VERB_RULES = [[/(.+)(li|la|lo|l)$/, ['ť', 'iť', 'ieť', 'ať', 'nuť']], [/(.+)uj(em|eš|e|eme|ete|ú)$/, ['ovať']], [/(.+)(ám|áš|á|áme|áte|ajú)$/, ['ať']], [/(.+)(ím|íš|í|íme|íte|ia|ja)$/, ['iť', 'ieť', 'ať', 'ť']], [/(.+)(em|eš|e|eme|ete|ú|ú)$/, ['ť', 'ať', 'iť', 'nuť', 'núť']]];
/** [закінчення форми, закінчення словникової форми]: відмінки іменників і прикметників */
const NOUN_PAIRS = [['ami', ''], ['ami', 'a'], ['ami', 'o'], ['ách', 'a'], ['ách', 'o'], ['ám', 'a'], ['och', ''], ['och', 'y'], ['ov', ''], ['ovi', ''], ['om', ''], ['om', 'o'], ['mi', ''], ['ou', 'a'], ['ou', 'ý'], ['ej', 'ý'], ['ej', 'a'], ['ého', 'ý'], ['ému', 'ý'], ['ým', 'ý'], ['ých', 'ý'], ['ými', 'ý'], ['ím', 'í'], ['ích', 'í'], ['ími', 'í'], ['ieho', 'í'], ['iemu', 'í'], ['ia', 'ie'], ['ia', 'í'], ['ie', 'ia'], ['iu', 'ia'], ['ii', 'ia'], ['í', 'ie'], ['í', 'ý'], ['é', 'ý'], ['á', 'ý'], ['u', ''], ['u', 'a'], ['u', 'o'], ['a', ''], ['a', 'o'], ['y', 'a'], ['y', ''], ['e', 'a'], ['e', ''], ['e', 'o'], ['i', ''], ['i', 'a'], ['i', 'ý']];
function guessLemma(w) {
  const LM = lemmaIndex();
  const tryV = x => { for (const [re, ends] of VERB_RULES) { const m = re.exec(x); if (!m) continue; const st = m[1]; if (st.length < 2) continue; for (const e of ends) for (const s2 of [st, st.replace(/e$/, 'ie'), st.replace(/ie$/, 'e'), st.replace(/ô/, 'o')]) { const k = s2 + e; if (LM.has(k)) return k; } } return null; };
  const tryN = x => { for (const [e, l] of NOUN_PAIRS) { if (!x.endsWith(e)) continue; const st = x.slice(0, -e.length); if (st.length < 2) continue; for (const s2 of [st, st.replace(/([^aeiouyáéíóúýrl])([cknl])$/, '$1e$2'), st.replace(/c$/, 'k'), st.replace(/o([^aeiouyáéíóúý])$/, 'ô$1')]) { const k = s2 + l; if (k !== x && LM.has(k)) return k; } } return null; };
  let k = tryV(w) || tryN(w); if (k) return { k };
  if (w.startsWith('ne') && w.length > 4) { const r = w.slice(2); k = LM.has(r) && /ť$/.test(r) ? r : tryV(r); if (k) return { k, neg: true }; }
  return null;
}
const GUESS = new Map();
function glossOf(w) {
  w = String(w || '').toLowerCase().normalize('NFC'); if (!w) return null;
  const fx = S && S.fixgloss && S.fixgloss[w]; if (fx && !fx.gone && fx.uk) return fx.uk;
  const g = wordIndex().get(w); if (g) return g;
  if (w.length < 3) return null;
  if (!GUESS.has(w) || !LEMS) { const r = guessLemma(w); GUESS.set(w, r ? (r.neg ? 'не ' : '') + lemmaIndex().get(r.k) + ' (форма від ' + (r.neg ? 'ne' : '') + r.k + ')' : null); }
  return GUESS.get(w);
}
/** словацький текст, де кожне слово зі словника — кнопка; переклад у плашці pop під текстом */
function tapText(text, pop, ctx) {
  const f = document.createDocumentFragment();
  String(text || '').split(/(\*\*[^*]+\*\*)/).forEach(seg => {
    const bold = seg.startsWith('**') && seg.endsWith('**') && seg.length > 4; const host = bold ? h('b') : f; if (bold) seg = seg.slice(2, -2);
    seg.split(/(\s+)/).forEach(tok => {
      const m = tok.match(/^([„“"(«–—-]*)(.*?)([.,!?;:)“"”»…→]*)$/); const word = m ? m[2] : tok, g = word && /[a-záäčďéíĺľňóôŕšťúýž]/i.test(word) ? glossOf(word) : null;
      if (!pop || (!g && !(word && aiOn() && word.length > 1 && /[a-záäčďéíĺľňóôŕšťúýž]/i.test(word)))) { host.append(tok); return; }
      /* розділові знаки «приклеюємо» до слова, щоб крапка не переносилась окремо на новий рядок */
      const out = (m[1] || m[3]) ? h('span', { class: 'nw' }) : host;
      if (m[1]) out.append(m[1]);
      const b = h('button', { class: 'w', type: 'button', onclick: e => { e.stopPropagation(); const was = b.classList.contains('on'); document.querySelectorAll('.w.on').forEach(x => x.classList.remove('on')); if (was) { pop.hidden = true; return; } b.classList.add('on'); wordPopFill(pop, word, glossOf(word) || g, ctx || text, () => b.classList.remove('on')); } }, word);
      out.append(b); if (m[3]) out.append(m[3]); if (out !== host) host.append(out);
    });
    if (bold) f.append(host);
  });
  return f;
}
const wpop = () => h('div', { class: 'pop wpop', hidden: true, role: 'status' });
/** початкова форма й переклад для картки з рядка перекладу: «фільм (L pl від film)» → film / фільм */
function cardFromGloss(word, g) {
  const m = /від\s+([a-záäčďéíĺľňóôŕšťúýž]+)\)?\s*$/i.exec(String(g)); const uk = String(g).replace(/\s*\([^)]*\)\s*$/, '').trim();
  return { sk: m ? m[1] : word.toLowerCase(), uk: uk || g };
}
/** речення з тексту, де трапилось слово (для прикладу на картці) */
function exampleFor(text, word) {
  const t = String(text || '').replace(/\*\*/g, ''); if (t.includes('___')) return '';
  const parts = (t.match(/[^.!?…]+(?:[.!?…]+|$)/g) || [t]).map(x => x.trim()).filter(Boolean); const hit = parts.find(x => x.toLowerCase().includes(word.toLowerCase())) || '';
  return hit.length <= 160 ? hit.replace(/^[–—-]\s*/, '') : '';
}
/** чи є слово вже в картках: { L, c, st } для уроку або { mine } для «Моїх слів» */
function cardOwner(word, g) {
  const base = cardFromGloss(word, g).sk, w = String(word).toLowerCase().normalize('NFC'), ks = [base, w];
  const mine = Object.entries(S.mycards || {}).find(([, c]) => !c.gone && ks.includes(String(c.sk).toLowerCase().normalize('NFC')));
  if (mine) return { mine: true, st: S.cards['my:' + mine[0]] };
  for (const L of Object.values(C.lessons).sort((a, b) => a.track.localeCompare(b.track) || a.num - b.num)) for (const c of L.cards || []) {
    const parts = String(c.sk).toLowerCase().normalize('NFC').split(/\s*\/\s*/).map(p => p.replace(/\([^)]*\)/g, '').split(',')[0].trim());
    if (ks.some(k => parts.includes(k))) return { L, c, st: S.cards[L.id + ':' + c.id] };
  }
  return null;
}
const stopKeys = el => { el.addEventListener('keydown', e => e.stopPropagation()); return el; };
/** вміст плашки над словом. ctx — речення, де слово трапилось; onClose — зняти підсвітку */
function wordPopFill(pop, word, g, ctx, onClose) {
  track('tap', { w: word, s: $('#player').hidden ? 'текст' : 'завдання', gs: /форма від/.test(g) ? 1 : 0 });
  const key = word.toLowerCase().normalize('NFC');
  const close = () => { pop.hidden = true; onClose && onClose(); };
  const x = () => h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Закрити', style: 'color:inherit', onclick: close }, icon('x'));
  const view = () => {
    if (!g) {
      const btn = h('button', { class: 'popbtn on', type: 'button', onclick: async () => {
        btn.disabled = true; btn.textContent = 'Перекладаю…';
        try { const j = await aiCall('gloss', { words: [key], ctx: { [key]: String(ctx || '').slice(0, 160) } }); const v = j.out && j.out[key];
          if (v && v !== '?') { AIDICT[key] = v; WIDX = null; GUESS.clear(); g = v; view(); } else { btn.replaceWith(h('span', { class: 'tiny' }, 'ШІ не впізнав це слово.')); } }
        catch (e) { btn.disabled = false; btn.textContent = 'Перекласти · ШІ'; toast(e.message); }
      } }, h('span', { class: 'row', style: 'gap:5px' }, icon('spark'), 'Перекласти · ШІ'));
      pop.replaceChildren(h('div', { class: 'col grow', style: 'gap:8px' }, h('span', null, h('b', { lang: 'sk' }, word), ' — перекладу ще немає'), h('div', { class: 'row wrap', style: 'gap:6px' }, speakBtn(word, true), btn),
        h('span', { class: 'tiny', style: 'opacity:.8' }, 'Переклад збережеться для всіх учасників.')), x());
      return;
    }
    const fx = S.fixgloss && S.fixgloss[key] && !S.fixgloss[key].gone, own = cardOwner(word, g);
    const lvl = own && own.st ? lvlLabel(own.st) : 'ще не вивчене';
    pop.replaceChildren(h('div', { class: 'col grow', style: 'gap:8px' },
      h('span', null, h('b', { lang: 'sk' }, word), ' — ', g, fx ? h('span', { class: 'tiny', style: 'opacity:.7' }, ' (твій переклад)') : null),
      h('div', { class: 'row wrap', style: 'gap:6px' }, speakBtn(word, true),
        own && own.mine ? h('button', { class: 'popbtn', type: 'button', disabled: true, style: 'opacity:.75' }, '✓ у «Моїх словах»') : h('button', { class: 'popbtn', type: 'button', onclick: add }, '+ в картки'),
        h('button', { class: 'popbtn', type: 'button', onclick: fix }, 'Виправити')),
      own ? h('span', { class: 'tiny', style: 'opacity:.8' }, own.mine ? 'Уже є в «Моїх словах» · ' + lvl : 'Уже є в картках: ' + (own.L.track === 'g' ? 'граматика' : 'лексика') + ', урок ' + own.L.num + ' («' + own.c.sk + '») · ' + lvl) : null), x());
  };
  const form = (title, fields, actions) => pop.replaceChildren(h('div', { class: 'col grow', style: 'gap:8px' }, h('b', null, title), ...fields, h('div', { class: 'row wrap', style: 'gap:6px' }, actions)), x());
  function add() {
    const base = cardFromGloss(word, g);
    const own = cardOwner(word, g), dup = own && !own.mine ? own.L : null;
    if (own && own.mine) { toast('«' + base.sk + '» уже є в «Моїх словах»'); return; }
    const sk = stopKeys(h('input', { class: 'txt popin', lang: 'sk', value: base.sk, 'aria-label': 'Слово словацькою' }));
    const uk = stopKeys(h('input', { class: 'txt popin', value: base.uk, 'aria-label': 'Переклад' }));
    const ok = () => {
      const a = sk.value.trim(), b = uk.value.trim(); if (!a || !b) { toast('Заповни слово й переклад'); return; }
      const id = 'w' + Date.now().toString(36); S.mycards = S.mycards || {};
      addMyCard(a, b, exampleFor(ctx, word)); save();
      track('myc', { w: a, uk: b }); toast('Додано в «Мої слова»: повтор сьогодні ввечері'); view();
    };
    [sk, uk].forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); }));
    form('Додати в картки', [dup ? h('span', { class: 'tiny', style: 'opacity:.8' }, 'Це слово вже є в картках уроку ' + dup.num + ', але можна додати й до своїх.') : null, sk, h('div', { class: 'popdia' }, diaBar(sk)), uk].filter(Boolean),
      [h('button', { class: 'popbtn on', type: 'button', onclick: ok }, 'Додати'), h('button', { class: 'popbtn', type: 'button', onclick: view }, 'Скасувати')]);
    setTimeout(() => uk.focus(), 30);
  }
  function fix() {
    const has = S.fixgloss && S.fixgloss[key] && !S.fixgloss[key].gone;
    const uk = stopKeys(h('input', { class: 'txt popin', value: g, 'aria-label': 'Правильний переклад' }));
    const ok = () => { const v = uk.value.trim(); if (!v) return; S.fixgloss = S.fixgloss || {}; S.fixgloss[key] = { uk: v, ts: Date.now() }; save(); track('fxg', { w: key, v }); g = v; toast('Переклад виправлено'); view(); };
    uk.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
    form('Правильний переклад «' + word + '»', [uk],
      [h('button', { class: 'popbtn on', type: 'button', onclick: ok }, 'Зберегти'),
       has ? h('button', { class: 'popbtn', type: 'button', onclick: () => { S.fixgloss[key] = { gone: true, ts: Date.now() }; save(); WIDX = null; GUESS.clear(); g = glossOf(word) || g; toast('Повернуто переклад платформи'); view(); } }, 'Повернути як було') : null,
       h('button', { class: 'popbtn', type: 'button', onclick: view }, 'Скасувати')].filter(Boolean));
    setTimeout(() => { uk.focus(); uk.select(); }, 30);
  }
  view(); pop.hidden = false;
}
/** речення завдання; tap=false — коли саме значення слів і є питанням (варіанти українською) */
function sentence(sk, blankText, tap = true) {
  const parts = String(sk).split('___'), pop = tap ? wpop() : null;
  const el = h('div', { class: 'sent', lang: 'sk' });
  parts.forEach((p, i) => { el.append(pop ? tapText(p, pop, sk) : rich(p)); if (i < parts.length - 1) el.append(h('span', { class: 'blank' }, blankText || ' ')); });
  return pop ? h('div', { class: 'col sentwrap', style: 'gap:8px' }, el, pop) : el;
}
/** рядок букв з діакритикою; вставляє в поле, де зараз курсор (якщо це текстове поле), інакше — у своє */
function diaBar(input) {
  return h('div', { class: 'dia', 'aria-label': 'Літери з діакритикою' }, DIA.map(ch => h('button', { type: 'button', tabindex: '-1', onmousedown: e => e.preventDefault(), onclick: () => {
    const ae = document.activeElement;
    if (ae && ae !== input && !ae.disabled && !ae.readOnly && (ae.tagName === 'TEXTAREA' || (ae.tagName === 'INPUT' && /^(text|search|)$/.test(ae.type || '')))) input = ae;
    const s = input.selectionStart ?? input.value.length, e2 = input.selectionEnd ?? s;
    /* у реченнях (textarea): на початку речення літера одразу велика — Ž, Č, Ď… */
    const c2 = input.tagName === 'TEXTAREA' && /(^|[.!?…]\s+)$/.test(input.value.slice(0, s).replace(/^\s+/, '')) ? ch.toUpperCase() : ch;
    input.value = input.value.slice(0, s) + c2 + input.value.slice(e2); input.focus(); input.setSelectionRange(s + 1, s + 1); input.dispatchEvent(new Event('input'));
  } }, ch)));
}
function checkText(val, answers) {
  const v = norm(val);
  for (const a of answers) if (norm(a) === v) return { status: 'ok', answer: a };
  for (const a of answers) if (strip(a) === strip(val)) return { status: 'almost', answer: a, user: val };
  return { status: 'bad', answer: answers[0] };
}
const RENDER = {};
/** екран між частинами «Сесії на сьогодні»: день уже зараховано, далі — за бажанням */
RENDER.pause = (it, root) => {
  const seg = segOf(PL.items, PL.i), its = PL.items.slice(seg.a, seg.b), g = its.filter(x => x._st), mins = Math.max(1, Math.round((PL.act || 0) / 60));
  if (!it.seen) {
    it.seen = true; S.sessions[today()] = true; S.daily = S.daily || {}; if (S.daily[today()] !== true) S.daily[today()] = 1;
    it.act = PL.act || 0; tempoAdd(it.act, its); save(); track('sp', { k: PL.resumeKey, p: seg.p, n: seg.total, ok: PL.stats.ok, bad: PL.stats.bad, al: PL.stats.almost, s: Math.round(PL.act || 0) }); setTimeout(() => sfx('done'), 150);
  }
  const ok = g.filter(x => x._st === 'ok' && !x.retry).length, all = g.filter(x => !x.retry).length;
  root.classList.add('endscreen', 'pausescreen');
  put(root, h('div', { class: 'big' }, 'Частину 1 пройдено'), h('p', { class: 'b' }, 'День зараховано, вогник горить: ' + streakOf(S) + ' ' + plural(streakOf(S), 'день', 'дні', 'днів')),
    h('p', { class: 'muted' }, (all ? 'Правильно ' + ok + ' з ' + all + ' · ' : '') + '~' + mins + ' хв'),
    h('div', { class: 'soft col', style: 'gap:2px;align-self:stretch' }, h('span', { class: 'tiny b muted' }, 'Частина 2 · ~' + it.nx.min + ' хв'), h('span', { class: 'b' }, it.nx.label), it.nx.sub ? h('span', { class: 'small muted' }, it.nx.sub) : null),
    h('button', { class: 'btn ghost wide', type: 'button', onclick: () => closePlayer(() => go('today')) }, 'Досить на зараз'),
    h('p', { class: 'tiny muted' }, 'Частина 2 чекатиме на головній до кінця дня.'));
  return { primary: { label: 'Далі: частина 2', fn: next } };
};
/** append без null/false: DOM-овий append перетворює null на текст «null» */
function put(el, ...kids) { kids.flat(Infinity).forEach(c => { if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c))); }); return el; }
/** підказка (слово словацькою + переклад) відкривається лише на запит */
function hintEl(t) {
  if (t.rh && !t.showHint) { /* тренажер числівників: підказка — правило, а не переклад */
    if (PL.exam) return null;
    const body = h('div', { class: 'hint', hidden: true }, 'Підказка: ', rich(t.rh));
    const btn = h('button', { class: 'link', style: 'align-self:flex-start', onclick: () => wrap.reveal(true) }, 'Підказка');
    const wrap = h('div', { class: 'col', style: 'gap:4px' }, btn, body);
    wrap.reveal = byUser => { body.hidden = false; if (btn.isConnected) btn.remove(); if (byUser === true && PL.cur && !PL.cur.answered) { PL.cur._hint = 1; track('hint', { k: PL.cur.mkey || '' }); } };
    return wrap;
  }
  if (!(t.hint || t.uk)) return null;
  if (PL.exam && !t.showHint) return null; /* контрольна «Повторення»: без підказок */
  const body = h('div', { class: 'hint', hidden: !t.showHint }, t.hint ? h('span', null, 'Підказка: ', h('b', { lang: 'sk' }, t.hint), t.uk ? ' · ' : '') : null, t.uk ? '«' + t.uk + '»' : null);
  if (t.showHint) return body;
  const btn = h('button', { class: 'link', style: 'align-self:flex-start', onclick: () => wrap.reveal(true) }, 'Підказка');
  const wrap = h('div', { class: 'col', style: 'gap:4px' }, btn, body);
  wrap.reveal = byUser => { body.hidden = false; if (btn.isConnected) btn.remove(); if (byUser === true && PL.cur && !PL.cur.answered) { PL.cur._hint = 1; track('hint', { k: PL.cur.mkey || '' }); } };
  return wrap;
}

RENDER.rule = (it, root) => {
  const t = it.task; const opt = t.opt || /^(Підготовка|Домашнє завдання)/.test(t.title || '');
  put(root, opt ? h('div', { class: 'kicker opt' }, h('span', { class: 'badge' }, 'Необов\'язково')) : null, h('h1', null, t.title || 'Правило'), renderBlocks(t.blocks));
  return { primary: { label: opt ? 'Пропустити / Далі' : 'Зрозуміло', fn: next } };
};

RENDER.learn = (it, root) => {
  const c = it.card; let shown = false;
  if (it.peek) { /* «Мінімум до заняття»: слово лише показуємо, у картки не додаємо */
    const first = PL.items.findIndex(x => x.peek) === PL.i;
    put(root, h('h2', null, 'Слово з уроку курсу'), h('div', { class: 'flash' }, h('div', { class: 'row' }, h('div', { class: 'fw', lang: 'sk' }, skWord(c.sk)), speakBtn(c.sk)), h('div', { class: 'tr' }, c.uk), c.ex ? h('div', { class: 'ex', lang: 'sk' }, c.ex) : null), first ? h('p', { class: 'tiny muted', style: 'text-align:center' }, 'У картки це слово не йде: туди воно потрапить, коли дійдеш до цього уроку.') : null);
    return { primary: { label: 'Далі', fn: next } };
  }
  const tr = h('div', { class: 'tr', hidden: true }, c.uk);
  const ex = c.ex ? h('div', { class: 'ex', lang: 'sk', hidden: true }, c.ex) : null;
  const reveal = h('button', { class: 'btn ghost small', onclick: () => show() }, 'Показати переклад');
  const knew = h('div', { class: 'row', hidden: true, style: 'width:100%' },
    h('button', { class: 'btn ghost grow', onclick: () => done(false) }, 'Ще вчу'),
    h('button', { class: 'btn grow', onclick: () => done(true) }, 'Вже знаю'));
  function show() { shown = true; tr.hidden = false; if (ex) ex.hidden = false; reveal.hidden = true; knew.hidden = false; }
  function done(k) { if (srsLearn(it.L, c, k) === 'new') it.newCard = it.L.id + ':' + c.id; save(); next(); }
  put(root, h('h2', null, 'Нове слово'), h('div', { class: 'flash' }, h('div', { class: 'row' }, h('div', { class: 'fw', lang: 'sk' }, skWord(c.sk)), speakBtn(c.sk)), tr, ex, reveal), knew);
  return { keys: e => { if (e.key === 'Enter' || e.key === ' ') { if (!shown) show(); else done(true); return true; } if (shown && e.key === '1') { done(false); return true; } if (shown && e.key === '2') { done(true); return true; } }, focus: reveal };
};

const SK_STRIP = x => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC');
const ansNorm = x => String(x || '').toLowerCase().normalize('NFC').replace(/[.!?…„“"«»]/g, '').replace(/\s+/g, ' ').trim();
/** варіанти відповіді для картки: «stôl (m)» → stôl; «kamarát / kamarátka» → обидва; «rozprávať sa» приймає й без «sa» */
function cardAnswers(sk) {
  const out = new Set();
  /* «tráviť (čas)»: приймаємо «tráviť», «tráviť čas» і «tráviť (čas)»; українські пояснення в дужках («мн.») не беремо */
  const fem = String(sk || '').replace(/(\S)\(([a-záäčďéíĺľňóôŕšťúýž]{1,3})\)/gi, '$1$2'); /* predstavil(a) → predstavila */
  if (fem !== String(sk || '')) out.add(ansNorm(fem.replace(/\([^)]*\)/g, ' ')));
  const open = String(sk || '').replace(/\(([^)]*)\)/g, (m, x) => /[а-яіїєґ]/i.test(x) || /^\s*[mfn]\s*$/.test(x) ? ' ' : ' ' + x + ' ');
  String(sk || '').replace(/\([^)]*\)/g, ' ').split(/[\/;,]/).concat(open.split(/[\/;,]/), [open]).map(ansNorm).filter(Boolean).concat(cardVariants(sk)).forEach(a => { out.add(a); out.add(a.replace(/^(sa|si) | (sa|si)$/g, '').trim()); });
  return [...out].filter(Boolean);
}
/** «Je mi malá / veľká» → «je mi malá», «je mi veľká»; «Aké oblečenie rád / rada nosíš?» → обидва повні речення; «kamarát / kamarátka» → обидва слова */
function cardVariants(sk) {
  const seg = String(sk || '').replace(/\([^)]*\)/g, ' ').split(/\s+\/\s+/).map(ansNorm).filter(Boolean);
  if (seg.length !== 2) return seg;
  const a = seg[0].split(' '), b = seg[1].split(' ');
  if (a.length === 1 && b.length === 1) return seg;
  return [ansNorm(seg[0] + ' ' + b.slice(1).join(' ')), ansNorm(a.slice(0, -1).join(' ') + ' ' + seg[1])];
}
/** пара форм (sk і uk мають однакову кількість частин через « / »): «alkoholický / nealkoholický» — «алкогольний / безалкогольний». Тоді треба написати обидві */
function cardPair(c) {
  if (!c || typeof c !== 'object') return false;
  const n = x => String(x || '').replace(/\([^)]*\)/g, ' ').split(/\s+\/\s+/).filter(t => t.trim()).length;
  return n(c.sk) >= 2 && n(c.sk) === n(c.uk);
}
const ansLoose = x => ansNorm(String(x || '').replace(/\([^)]*\)/g, ' ').replace(/\s*[\/,;]\s*/g, ' '));
/** перевірка картки в режимі «Написати»: ok / almost (риски й гачеки) / part (лише одна з двох форм) / bad */
function cardCheck(c, val) {
  const sk = typeof c === 'string' ? c : c.sk;
  const v = ansNorm(String(val || '').replace(/[()]/g, ' ')); if (!v) return 'bad';
  const a = cardAnswers(sk);
  if (cardPair(c)) {
    const vs = cardVariants(sk), L = ansLoose(val);
    const full = [vs.join(' '), vs.slice().reverse().join(' '), sk].map(ansLoose);
    if (full.includes(L)) return 'ok';
    if (full.some(x => SK_STRIP(x) === SK_STRIP(L))) return 'almost';
    return a.some(x => SK_STRIP(x) === SK_STRIP(v)) ? 'part' : 'bad';
  }
  if (a.includes(v) || a.includes(ansLoose(val)) || ansLoose(val) === ansLoose(sk)) return 'ok';
  if (a.some(x => SK_STRIP(x) === SK_STRIP(v))) return 'almost';
  return 'bad';
}
/** інше слово з тим самим значенням (záľuba — koníček: обидва «хобі»): відповідь теж правильна */
function cardSyn(c, val) {
  const mean = u => String(u || '').replace(/\([^)]*\)/g, ' ').toLowerCase().split(/[,;\/]/).map(x => x.replace(/[.!?…]/g, '').trim()).filter(x => x.length > 1);
  /* лише окремі слова (до двох слів, без ком): у фразах «zopakujte, prosím» спільне «будь ласка» — не синонім */
  const simple = sk => { const t = String(sk || '').replace(/\([^)]*\)/g, ' ').trim(); return !/[,?!.;]/.test(t) && t.split(/\s+\/\s+/).every(x => x.trim().split(/\s+/).length <= 2); };
  const my = new Set(mean(c.uk)); if (!my.size || !simple(c.sk)) return null;
  for (const L of Object.values(C.lessons)) for (const o of (L.cards || [])) {
    if (o === c || wordNorm(o.sk) === wordNorm(c.sk) || !simple(o.sk)) continue;
    const m = mean(o.uk).find(x => my.has(x));
    if (m && cardCheck(o.sk, val) === 'ok') return { o, m };
  }
  return null;
}
/** слово з підсвіченими літерами, де є риска чи гачек (або де відповідь відрізнялась) */
function diaMark(word, user) {
  const w = [...String(word || '')], u = [...String(user || '')], same = u.length === w.length;
  return h('span', { lang: 'sk', class: 'dmark' }, w.map((ch, i) => (same ? u[i] !== ch : SK_STRIP(ch) !== ch) ? h('u', null, ch) : ch));
}
/** асоціація для важкого слова: від ШІ (зберігається в картці) або своя */
function mnemoEl(it) {
  const c = S.cards[it.key]; if (!c || !hardCard(c)) return null;
  const box = h('div', { class: 'mnemo' });
  async function ask(fresh, btn) {
    btn.disabled = true; btn.textContent = 'Думаю…';
    try {
      const j = await aiCall('mnemo', { sk: (cardAnswers(it.card.sk)[0] || '').slice(0, 40), uk: String(it.card.uk || '').slice(0, 80), fresh: !!fresh });
      const t = String(j.out || '').replace(/^["«]|["»]$/g, '').trim().slice(0, 240); if (!t) throw new Error(AI_ERR.model);
      c.a = t; delete c.ao; save(); draw();
    } catch (e) { toast(e.message); btn.disabled = false; btn.textContent = fresh ? 'Інша' : 'Асоціація від ШІ'; }
  }
  function own() {
    const ta = h('textarea', { class: 'txt', rows: 3, maxLength: 240, placeholder: 'Наприклад: dovolenka — «дозволено» не працювати' }, c.ao ? c.a : '');
    dialog('Своя асоціація до «' + it.card.sk + '»', h('div', { class: 'col', style: 'gap:8px' }, h('p', { class: 'small muted' }, 'Співзвучне слово, образ чи смішна сценка — що завгодно, аби згадувалось.'), ta),
      [['Скасувати', () => { }, 'ghost'], ['Зберегти', () => { const v = ta.value.trim(); if (v) { c.a = v.slice(0, 240); c.ao = 1; } else if (c.ao) { delete c.a; delete c.ao; } save(); draw(); }]]);
  }
  function draw() {
    box.replaceChildren();
    if (c.a) {
      box.append(h('div', { class: 'tiny b muted' }, c.ao ? 'Твоя асоціація' : 'Асоціація від ШІ'), h('p', { class: 'small' }, rich(c.a)),
        h('div', { class: 'row', style: 'gap:14px' }, !c.ao && aiOn() ? h('button', { class: 'link small b', onclick: e => ask(true, e.currentTarget) }, 'Інша') : null, h('button', { class: 'link small b', onclick: own }, c.ao ? 'Змінити свою' : 'Своя')));
    } else {
      box.append(h('div', { class: 'tiny muted' }, 'Це слово ти вже кілька разів забував(-ла). Зачіпка допоможе.'),
        h('div', { class: 'row wrap', style: 'gap:8px' }, aiOn() ? h('button', { class: 'btn ghost small', onclick: e => ask(false, e.currentTarget) }, h('span', { class: 'row', style: 'gap:6px' }, icon('spark'), 'Асоціація від ШІ')) : null,
          h('button', { class: 'btn ghost small', onclick: own }, 'Своя асоціація')));
    }
  }
  draw(); return box;
}
RENDER.flash = (it, root) => {
  const c = it.card, write = it.dir === 'w', toSk = it.dir !== 'sk';
  const front = toSk ? c.uk : c.sk, back = toSk ? c.sk : c.uk;
  const st0 = S.cards[it.key], isNew = !it.again && cardLvl(st0) === 0 && !it.practice;
  let shown = false, res = null, graded = false;
  const bkText = h('div', { class: 'tr', lang: toSk ? 'sk' : 'uk' }, back);
  const bk = h('div', { class: 'row flback', hidden: true }, bkText, toSk && canSay() ? speakBtn(c.sk) : null);
  const ex = c.ex ? h('div', { class: 'ex', lang: 'sk', hidden: true }, c.ex) : null;
  const verdict = h('div', { class: 'flres', hidden: true });
  const mn = h('div', { hidden: true });
  const inp = write ? h('input', { class: 'answer', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', lang: 'sk', 'aria-label': 'Слово словацькою', placeholder: cardPair(c) ? 'Обидві форми через /' : 'Напиши словацькою' }) : null;
  const reveal = h('button', { class: 'btn ghost small', onclick: () => write ? check() : show() }, write ? 'Перевірити' : 'Показати');
  const gb = (label, g, main) => h('button', { class: 'btn' + (main ? '' : ' ghost'), onclick: () => done(g) }, label);
  const grade = h('div', { class: 'flgrade', hidden: true });
  const note = h('p', { class: 'tiny muted', style: 'text-align:center;margin:0', hidden: true }, '«Забув» — картка повернеться через кілька інших, поки не згадаєш.');
  function check() {
    if (!inp.value.trim()) { inp.focus(); return; }
    res = cardCheck(c, inp.value); const syn = res === 'bad' ? cardSyn(c, inp.value) : null; if (syn) res = 'ok'; inp.disabled = true; inp.parentNode.querySelectorAll('.dia button').forEach(b => { b.disabled = true; });
    inp.classList.add(res === 'ok' ? 'ok' : 'bad');
    verdict.replaceChildren(syn ? h('span', null, h('b', { class: 'okc' }, 'Теж правильно! '), h('span', { lang: 'sk' }, syn.o.sk.replace(/\s*\([^)]*\)/g, '')), ' теж означає «' + syn.m + '». Але тут малося на увазі інше слово:') : res === 'ok' ? h('b', { class: 'okc' }, 'Правильно!') : res === 'part' ? h('span', null, h('b', { class: 'alc' }, 'Майже. '), 'Тут потрібні обидві форми через /:') : res === 'almost' ? h('span', null, h('b', { class: 'alc' }, 'Майже. '), 'Перевір риски й гачеки: ', diaMark(cardAnswers(c.sk).find(x => SK_STRIP(x) === SK_STRIP(ansNorm(inp.value))) || c.sk, ansNorm(inp.value))) : h('span', null, h('b', { class: 'badc' }, 'Не зовсім. '), 'Правильно так:'));
    verdict.hidden = false; show();
  }
  function show() {
    shown = true; bk.hidden = false; if (ex) ex.hidden = false; reveal.hidden = true;
    const m = mnemoEl(it); if (m) { mn.replaceChildren(m); mn.hidden = false; }
    if (write && res === 'bad') grade.replaceChildren(gb('Далі', 0, true));
    else if (write && res === 'part') grade.replaceChildren(gb('Далі', 1, true)); /* одна форма з двох: як «Важко» */
    else if (write) grade.replaceChildren(gb('Важко', 1), gb('Легко', 2, true));
    else { grade.replaceChildren(gb('Забув(-ла)', 0), gb('Важко', 1), gb('Легко', 2, true)); note.hidden = !!(S.news && S.news.flnote >= 3); }
    grade.classList.toggle('two', write && !['bad', 'part'].includes(res)); grade.classList.toggle('one', write && ['bad', 'part'].includes(res));
    grade.hidden = false;
    if (toSk && S.settings && S.settings.tts !== false && canSay() && write) setTimeout(() => sayToggle(c.sk, 0.9), 150);
  }
  function requeue(patch) {
    const pos = Math.min(segOf(PL.items, PL.i).b, PL.i + 4);
    PL.items.splice(pos, 0, Object.assign({}, it, { answered: false, part: -1, again: (it.again || 0) + 1, learn: false }, patch || {})); PL.total++;
  }
  function done(g) {
    if (graded) return; graded = true;
    if (!note.hidden) { S.news = Object.assign({}, S.news, { flnote: ((S.news || {}).flnote || 0) + 1 }); }
    if (it.practice) { if (g === 0 && (it.again || 0) < 3) requeue(); }
    else if (!it.again) {
      if (g === 0) { srsReview(it.key, 0); requeue(); }
      else if (isNew) requeue({ learn: true }); /* нове слово: ще раз у цій же сесії, і лише тоді — на завтра */
      else srsReview(it.key, g);
    } else {
      if (g === 0) { if (it.learn) srsReview(it.key, 0); if (it.again < 3) requeue(); }
      else if (it.learn) srsReview(it.key, g);
    }
    save();
    if (!it.again && !it.practice) statAdd('c', g > 0);
    if (!it.again) { track('fl', { k: it.key, ok: g ? 1 : 0, g, d: it.dir, ms: PL.shownAt ? Date.now() - PL.shownAt : 0 }); if (g) PL.stats.ok++; else PL.stats.bad++; }
    next();
  }
  if (it.again) put(root, h('div', { class: 'tiny b', style: 'color:var(--blue-t)' }, it.learn ? 'Нове слово: ще раз, щоб закріпити' : 'Ще раз — щоб точно запам\'ятати'));
  put(root, h('h2', null, toSk ? 'Як це словацькою?' : 'Що це означає?'),
    h('div', { class: 'flash' }, h('div', { class: 'row' }, h('div', { class: 'fw', lang: toSk ? 'uk' : 'sk' }, toSk ? front : skWord(front)), !toSk ? speakBtn(c.sk) : null), write && cardPair(c) ? h('div', { class: 'tiny muted', style: 'text-align:center;margin-top:-6px' }, 'Напиши обидві форми через /') : null, inp, write ? diaBar(inp) : null, verdict, bk, ex, mn, reveal), grade, note);
  return {
    keys: e => {
      if (!shown) { if (e.key === 'Enter' || (!write && e.key === ' ')) { write ? check() : show(); return true; } return; }
      const btns = grade.querySelectorAll('button');
      if (e.key === 'Enter' || (!write && e.key === ' ')) { btns[btns.length - 1].click(); return true; }
      const n = parseInt(e.key, 10); if (n >= 1 && n <= btns.length) { btns[n - 1].click(); return true; }
    }, focus: write ? inp : reveal
  };
};

const DIA_VAR = { a: 'aáä', e: 'eé', i: 'ií', o: 'oóô', u: 'uú', y: 'yý', c: 'cč', d: 'dď', l: 'lĺľ', n: 'nň', r: 'rŕ', s: 'sš', t: 'tť', z: 'zž' };
const skWords = x => String(x || '').match(/\p{L}+/gu) || [];
/** слова, де помилка була лише в діакритиці (порівнюємо правильну відповідь із твоєю) */
function diaTargets(m) {
  const e = m.e || (m.task && Array.isArray(m.task.a) ? m.task.a[0] : '') || '';
  const ew = skWords(e), uw = skWords(m.u), out = [];
  ew.forEach(w => { const lw = w.toLowerCase(), hit = uw.find(x => SK_STRIP(x).toLowerCase() === SK_STRIP(lw) && x.toLowerCase() !== lw); if (hit && !out.includes(w)) out.push(w); });
  if (!out.length && !m.u) ew.filter(w => SK_STRIP(w) !== w).forEach(w => { if (!out.includes(w)) out.push(w); });
  return { e, t: out.slice(0, 3) };
}
function diaItems(list) {
  return list.map(([k, m]) => {
    const L = C.lessons[m.lid] || null, d = diaTargets(m);
    if (!d.t.length) return { type: m.task.t, L, task: m.task, mkey: k, fromMistakes: true };
    return { type: 'dia', L, task: m.task, mkey: k, fromMistakes: true, dia: { e: d.e, t: d.t, uk: m.task.uk || '' } };
  });
}
const DIA_LONG = 'áéíóúýô';
/** коротке правило до слова: ритмічне правило, ä, ô, дифтонги; інакше — порада вимовити вголос */
function diaRule(tg, built, ok) {
  for (let i = 0; i < tg.length; i++) {
    const w = [...tg[i].toLowerCase()], u = [...String(built[i] || '').toLowerCase()];
    if (u.length !== w.length) continue;
    const nuc = []; /* склади: позиція, довгий? */
    for (let j = 0; j < w.length; j++) {
      const ch = w[j], b = SK_STRIP(ch);
      if (!'aeiouy'.includes(b)) continue;
      if (ch === 'i' && 'aeu'.includes(w[j + 1] || '')) { nuc.push({ j, long: true, txt: w[j] + w[j + 1] }); j++; continue; }
      nuc.push({ j, long: DIA_LONG.includes(ch), txt: ch });
    }
    for (let k = 1; k < nuc.length; k++) {
      const n = nuc[k]; if (n.long || !nuc[k - 1].long) continue;
      if (DIA_LONG.includes(u[n.j]) && SK_STRIP(u[n.j]) === w[n.j]) return 'Ритмічне правило: два довгі склади поспіль не стоять. Перед цим уже довге **' + nuc[k - 1].txt + '**, тому далі коротке **' + w[n.j] + '**: **' + tg[i] + '**.';
    }
  }
  const all = tg.join(' ').toLowerCase();
  if (/ä/.test(all)) return '**ä** пишеться лише після **b, p, m, v**: **mäso, päť, deväť**.';
  if (/ô/.test(all)) return '**ô** читається як «уо» і буває в корені слова: **kôň, stôl, môj**.';
  if (/i[aeu]/.test(all) && /í[aeu]|i[áéú]/.test(built.join(' ').toLowerCase())) return '**ia, ie, iu** — дифтонги, вони вже довгі, тому риску над ними не ставлять.';
  if (ok) return '';
  return 'Риска означає довгий звук. Вимов **' + tg[0] + '** уголос, протягуючи довгий голосний, — так написання легше запам\'ятати.';
}
RENDER.dia = (it, root) => {
  const d = it.dia, tg = d.t;
  put(root, h('h2', null, 'Торкнись літер, де потрібна риска чи гачек'));
  if (d.uk) put(root, h('div', { class: 'sent' }, d.uk));
  if (skWords(d.e).length <= tg.length && it.task && it.task.sk && /_{2,}/.test(it.task.sk)) put(root, h('div', { class: 'small muted', lang: 'sk' }, String(it.task.sk).replace(/_{2,}/g, '_____')));
  else if (skWords(d.e).length > tg.length) {
    let ctx = d.e; tg.forEach(w => { ctx = ctx.replace(new RegExp('(^|[^\\p{L}])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=$|[^\\p{L}])', 'u'), '$1_____'); });
    put(root, h('div', { class: 'small muted', lang: 'sk' }, ctx));
  }
  const rows = tg.map(w => {
    const want = [...w], tiles = want.map(ch => {
      const base = SK_STRIP(ch), lo = base.toLowerCase(), up = base !== lo, vars = DIA_VAR[lo] ? [...DIA_VAR[lo]].map(x => up ? x.toUpperCase() : x) : null;
      const t = { want: ch, vars, i: 0, el: null };
      t.el = h('button', { class: 'dtile' + (vars ? ' v' : ''), type: 'button', disabled: !vars, 'aria-label': 'Літера ' + base, onclick: () => { if (PL.ctl.locked) return; t.i = (t.i + 1) % t.vars.length; t.el.textContent = t.vars[t.i]; t.el.classList.toggle('on', t.i > 0); } }, base);
      return t;
    });
    const row = h('div', { class: 'drow' }, h('div', { class: 'dtiles', lang: 'sk' }, tiles.map(t => t.el)), speakBtn(w));
    return { w, tiles, row, corr: h('div', { class: 'small', hidden: true }) };
  });
  rows.forEach(r => put(root, r.row, r.corr));
  put(root, h('p', { class: 'tiny muted' }, 'Торкнись літери ще раз, щоб змінити: a → á → ä, o → ó → ô, c → č, l → ĺ → ľ…'));
  function check() {
    if (PL.ctl.locked) return;
    const built = rows.map(r => r.tiles.map(t => t.vars ? t.vars[t.i] : t.el.textContent).join(''));
    const ok = rows.every((r, i) => built[i].toLowerCase() === r.w.toLowerCase());
    rows.forEach((r, i) => {
      r.tiles.forEach(t => { t.el.disabled = true; if (t.vars) t.el.classList.add((t.vars[t.i] === t.want) ? (t.i > 0 ? 'ok' : 'k') : 'bad'); });
      if (built[i].toLowerCase() !== r.w.toLowerCase()) { r.corr.replaceChildren('Правильно: ', diaMark(r.w, built[i])); r.corr.hidden = false; }
    });
    feedback(it, { status: ok ? 'ok' : 'almost', answer: ok ? null : tg.join(', '), user: built.join(' '), why: diaRule(tg, built, ok) || undefined });
  }
  return { primary: { label: 'Перевірити', fn: check, keys: 'Enter · перевірити' } };
};
RENDER.choice = (it, root) => {
  const t = it.task; let sel = -1;
  const order = shuffle(t.o.map((x, i) => i));
  const blank = h('span');
  put(root, h('h1', null, t.q || 'Обери відповідь'));
  if (t.ukq) put(root, h('div', { class: 'sent' }, t.ukq));
  if (t.aud) put(root, audBox(it, t)); else if (t.audio && canSay()) { put(root, h('button', { class: 'btn ghost', style: 'align-self:flex-start', onclick: () => say(t.audio, 0.9) }, h('span', { class: 'row', style: 'gap:8px' }, icon('speak'), 'Послухати ще раз'))); setTimeout(() => { if (PL.cur === it) say(t.audio, 0.9); }, 350); }
  let sentEl = null;
  if (t.sk) { sentEl = sentence(t.sk, null, !t.o.some(x => CYR.test(x))); put(root, sentEl); }
  const tp = textPeek(it); if (tp) put(root, tp);
  const hw = hintEl(t); if (hw) put(root, hw);
  const btns = order.map((oi, k) => h('button', { class: 'opt', onclick: () => pick(k) }, h('span', { class: 'k' }, k + 1), h('span', { lang: 'sk' }, t.o[oi])));
  put(root, h('div', { class: 'opts' + (t.o.every(x => x.length < 22) ? ' two' : '') }, btns));
  function pick(k) { if (PL.ctl.locked) return; sel = k; btns.forEach((b, j) => b.classList.toggle('sel', j === k)); enablePrimary(true); }
  function check() {
    if (sel < 0 || PL.ctl.locked) return;
    if (hw && hw.reveal) hw.reveal();
    const ok = order[sel] === t.a;
    btns.forEach((b, j) => { b.disabled = true; b.classList.remove('sel'); if (order[j] === t.a) b.classList.add('ok'); else if (j === sel) b.classList.add('bad'); });
    if (t.aud) { stopSpeech(); const tb = root.querySelector('.audtext'); if (tb) tb.hidden = false; }
    if (sentEl) { const bl = sentEl.querySelector('.blank'); if (bl) { bl.textContent = t.o[t.a]; bl.classList.add(ok ? 'ok' : 'bad'); } }
    feedback(it, { status: ok ? 'ok' : 'bad', answer: ok ? null : t.o[t.a], why: t.why });
  }
  return { primary: { label: 'Перевірити', fn: check, disabled: true, keys: 'Enter · перевірити · 1–' + t.o.length + ' · варіанти' }, keys: e => { const n = parseInt(e.key, 10); if (n >= 1 && n <= btns.length) { pick(n - 1); return true; } if (e.key === 'Enter') { if (!PL.ctl.locked) { check(); return true; } } } };
};

/** програвач абзацу для «Послухай і відповідай»; текст і переклад — лише після відповіді (або одразу, якщо немає голосу) */
function audBox(it, t) {
  const voice = canSay(), pop = wpop();
  const uk = h('div', { class: 'small muted', hidden: true }, t.auk || '');
  const text = h('div', { class: 'col audtext', style: 'gap:6px', hidden: voice }, h('div', { class: 'small', lang: 'sk', style: 'line-height:1.6' }, tapText(t.audio, pop)), pop,
    t.auk ? h('button', { class: 'link small', type: 'button', style: 'align-self:flex-start', onclick: e => { uk.hidden = false; e.currentTarget.remove(); } }, 'Переклад тексту') : null, uk);
  if (!voice) return text;
  const play = h('button', { class: 'lplay sm', type: 'button', 'aria-label': 'Слухати', onclick: e => { sayToggle(t.audio, LRATE(), e.currentTarget); track('lplay', {}); } }, icon('speak'));
  const slow = h('button', { class: 'chip', type: 'button', onclick: () => sayToggle(t.audio, 0.7, play) }, 'Повільніше');
  setTimeout(() => { if (PL.cur === it && !it.answered) sayToggle(t.audio, LRATE(), play); }, 400);
  return h('div', { class: 'col', style: 'gap:10px' }, h('div', { class: 'row audrow' }, play, h('div', { class: 'col', style: 'gap:6px;align-items:flex-start' }, h('span', { class: 'small muted' }, 'Слухай скільки треба. Текст з\'явиться після відповіді.'), slow)), text);
}
/** «Правда / неправда / не сказано»: твердження про текст уроку */
const TFN = [['t', 'Правда'], ['f', 'Неправда'], ['n', 'Не сказано']];
RENDER.tfn = (it, root) => {
  const t = it.task; let sel = null;
  put(root, h('h1', null, 'Правда, неправда чи не сказано?'));
  put(root, h('p', { class: 'small muted', style: 'margin:-4px 0 0' }, 'Про текст «' + ((it.L && it.L.text && it.L.text.title) || 'уроку') + '». «Не сказано» — коли в тексті про це нічого немає.'));
  put(root, sentence(t.s, null, true));
  const tp = textPeek(it); if (tp) put(root, tp);
  const hw = t.uk ? hintEl({ uk: t.uk }) : null; if (hw) put(root, hw);
  const btns = TFN.map(([k, l], j) => h('button', { class: 'opt', type: 'button', onclick: () => pickA(k) }, h('span', { class: 'k' }, j + 1), h('span', null, l)));
  put(root, h('div', { class: 'opts tfn' }, btns));
  function pickA(k) { if (PL.ctl.locked) return; sel = k; btns.forEach((b, j) => b.classList.toggle('sel', TFN[j][0] === k)); enablePrimary(true); }
  function check() {
    if (!sel || PL.ctl.locked) return;
    if (hw && hw.reveal) hw.reveal();
    const ok = sel === t.a; it._user = (TFN.find(x => x[0] === sel) || [])[1];
    btns.forEach((b, j) => { b.disabled = true; b.classList.remove('sel'); if (TFN[j][0] === t.a) b.classList.add('ok'); else if (TFN[j][0] === sel) b.classList.add('bad'); });
    feedback(it, { status: ok ? 'ok' : 'bad', answer: ok ? null : (TFN.find(x => x[0] === t.a) || [])[1], why: t.why });
  }
  return { primary: { label: 'Перевірити', fn: check, disabled: true, keys: 'Enter · перевірити · 1–3 · варіанти' }, keys: e => { const n = parseInt(e.key, 10); if (n >= 1 && n <= 3) { pickA(TFN[n - 1][0]); return true; } if (e.key === 'Enter') { check(); return true; } return false; } };
};
/** «Показати текст» під питанням до тексту: лише ті абзаци, про які питають */
function textPeek(it) {
  const tx = it.L && it.L.text; if (!tx || !Array.isArray(tx.paras) || !/^[gv]\d+:(q|tfn)\d+$/.test(it.mkey || '')) return null;
  const m = /:q(\d+)$/.exec(it.mkey), rd = m ? it.L.days.flatMap(d => d.tasks || []).find(t => t.t === 'read' && (t.qs || []).includes(+m[1])) : null, ps = rd ? rd.p : tx.paras.map((_, i) => i);
  const pop = wpop(), box = h('div', { class: 'ex-text', hidden: true }, ps.filter(i => tx.paras[i]).map(i => h('div', { lang: 'sk' }, splitLines(tx.paras[i].sk).map(l => h('p', null, tapText(l, pop))))), pop);
  const b = h('button', { class: 'link small', type: 'button', style: 'align-self:flex-start', onclick: () => { box.hidden = !box.hidden; b.textContent = box.hidden ? 'Показати текст' : 'Сховати текст'; } }, 'Показати текст');
  return h('div', { class: 'col', style: 'gap:8px' }, b, box);
}
/** «Перетвори речення»: інструкція + речення, пишеш змінене */
RENDER.tf = (it, root) => {
  const t = it.task;
  put(root, h('h1', null, t.q || 'Перетвори речення'), sentence(t.sk, null, true));
  const hw = t.uk ? hintEl({ uk: t.uk }) : null; if (hw) put(root, hw);
  const inp = sentInput(root, 'Твоє речення');
  const check = () => { if (hw && hw.reveal) hw.reveal(); sentCheck(it, inp, t.a, v => ownRight(it, v)); };
  return { primary: { label: 'Перевірити', fn: check, disabled: true, keys: 'Enter · перевірити' }, focus: inp, keys: enterKeys(check) };
};
RENDER.fix = (it, root) => {
  const t = it.task; let sel = -1;
  put(root, h('h1', null, t.q || 'Знайди помилку'));
  put(root, h('p', { class: 'small muted', style: 'margin:-4px 0 0' }, 'В одному місці речення помилка. Торкнись неправильного слова.'));
  const words = String(t.sk).split(/\s+/);
  const btns = words.map((w, i) => h('button', { class: 'ftok', lang: 'sk', type: 'button', onclick: () => pickW(i) }, w));
  put(root, h('div', { class: 'fixs' }, btns));
  const hw = t.uk ? hintEl({ uk: t.uk }) : null; if (hw) put(root, hw); /* переклад речення — за кнопкою «Підказка», як в інших завданнях */
  function pickW(i) { if (PL.ctl.locked) return; sel = i; btns.forEach((b, j) => b.classList.toggle('sel', j === i)); enablePrimary(true); }
  function check() {
    if (sel < 0 || PL.ctl.locked) return;
    if (hw && hw.reveal) hw.reveal();
    const ok = t.bad.includes(sel);
    btns.forEach((b, j) => { b.disabled = true; b.classList.remove('sel'); if (t.bad.includes(j)) b.classList.add('bad'); else if (j === sel) b.classList.add('miss'); });
    it._user = words[sel];
    /* правильне речення — слова можна торкнутися й побачити переклад */
    put(root, h('div', { class: 'col', style: 'gap:4px' }, h('span', { class: 'tiny b muted' }, 'Правильне речення (торкнись слова — переклад):'), sentence(t.right, null, true)));
    feedback(it, { status: ok ? 'ok' : 'bad', answer: ok ? null : t.right, why: (ok ? 'Правильно: **' + t.right + '**' + (t.why ? '\n\n' : '') : '**' + t.wrong + '** → **' + t.ok + '**' + (t.why ? '. ' : '')) + (t.why || '') });
  }
  return { primary: { label: 'Перевірити', fn: check, disabled: true, keys: 'Enter · перевірити' }, keys: e => { if (e.key === 'Enter') { check(); return true; } return false; } };
};

/* ---------- слово для пропуску: переклад видно одразу, словацьке слово й переклад речення — за «Підказкою» ----------
   Беремо з поля завдання (wuk / wsk), а якщо їх немає — з карток, форм, дієслів і словника текстів уроків. */
const CYR = /[а-яіїєґ]/i;
const PRON = ['ja', 'ty', 'on', 'ona', 'ono', 'my', 'vy', 'oni', 'ony'];
const PRON_UK = ['я', 'ти', 'він', 'вона', 'воно', 'ми', 'ви', 'вони'];
const ORD_UK = ['', 'перший', 'другий', 'третій', 'четвертий', "п'ятий", 'шостий', 'сьомий', 'восьмий', "дев'ятий", 'десятий'];
const NUM_UK = ['', 'один', 'два', 'три', 'чотири', "п'ять", 'шість', 'сім', 'вісім', "дев'ять", 'десять'];
/** слова, яких немає в картках і словниках уроків */
const LEX_EXTRA = { server: 'сервер', krakov: 'Краків', cudzí: 'іноземний, чужий', vták: 'птах', čakať: 'чекати', pozerať: 'дивитися', univerzita: 'університет', koruna: 'крона', budova: 'будівля', začať: 'почати', koza: 'коза', verdi: 'Верді', sedieť: 'сидіти', povedať: 'сказати', jesť: 'їсти', buďte: 'будьте', dvoje: 'двоє', pomalé: 'повільне', vybitý: 'розряджений', kiež: 'хоч би' };
const cleanUk = x => String(x || '').split(/[:;]/)[0].replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
function lexLookup(L, key) {
  const k = String(key || '').toLowerCase().normalize('NFC').trim(); if (!k || k === 'si' || k === 'sa') return null;
  const Ls = [L].concat(Object.values(C.lessons).filter(x => x !== L));
  for (const X of Ls) {
    if (!X) continue;
    for (const f of X.forms || []) if (f.lemma.toLowerCase() === k || (f.sg || []).concat(f.pl || []).some(w => String(w).toLowerCase() === k)) return { sk: f.lemma, uk: f.uk };
    for (const v of X.verbs || []) if (v.lemma.toLowerCase() === k || (v.pres || []).concat(v.fut || []).some(w => String(w).toLowerCase() === k)) return { sk: v.lemma, uk: v.uk };
    for (const c of X.cards || []) {
      const parts = String(c.sk).toLowerCase().normalize('NFC').split(/\s*\/\s*/).map(x => x.split(/\s*[,(]\s*/)[0].trim());
      const i = parts.indexOf(k); if (i < 0) continue;
      const ukp = String(c.uk).split(/\s*\/\s*/);
      return { sk: String(c.sk).split(/\s*\/\s*/)[i] || c.sk, uk: ukp.length === parts.length ? ukp[i] : c.uk };
    }
  }
  if (LEX_EXTRA[k]) return { sk: k, uk: LEX_EXTRA[k] };
  for (const X of Ls) { const g = X && X.text && X.text.gloss; if (g && g[k]) { const m = /від\s+([a-záäčďéíĺľňóôŕšťúýž]+)/i.exec(g[k]); return { sk: m ? m[1] : null, uk: g[k] }; } }
  return null;
}
/** однина / множина для пропуску-іменника: з підказки («мн.», «одн.») або з таблиць відмінків уроків; null — якщо невідомо */
function blankNum(t) {
  const hint = String(t.hint || '');
  if (/(^|[\s,(])(мн\.|множ)/i.test(hint)) return 'множина';
  if (/(^|[\s,(])(одн\.|однин)/i.test(hint)) return 'однина';
  const a = String((t.a || [])[0] || '').toLowerCase().normalize('NFC'), lemma = hint.replace(/\([^)]*\)/g, '').split(',')[0].trim().toLowerCase();
  if (!a) return null;
  const nums = new Set();
  Object.values(C.lessons).forEach(L => (L.forms || []).forEach(f => { if (lemma && f.lemma.toLowerCase() !== lemma) return; ['sg', 'pl'].forEach(n => { if ((f[n] || []).some(w => String(w).toLowerCase().split('/').includes(a))) nums.add(n); }); }));
  return nums.size === 1 ? (nums.has('pl') ? 'множина' : 'однина') : null;
}
/** { uk: переклад слова (видно одразу), sk: словацька основа, note: оригінальна підказка } */
function blankWord(L, t) {
  const hint = String(t.hint || '').trim(), first = hint.replace(/\([^)]*\)/g, '').split(',')[0].trim();
  const out = { uk: t.wuk || '', sk: t.wsk || '', note: hint };
  if (!out.uk) {
    if (first && CYR.test(first) && !PRON_UK.includes(first.toLowerCase())) {
      out.uk = cleanUk(first);
      const m = /\(([^)]*[a-záäčďéíĺľňóôŕšťúýž][^)]*)\)/i.exec(hint); if (m && !out.sk) out.sk = m[1].split(',')[0].trim();
    } else if (/^\d+[.:]?\d*$/.test(first)) {
      const n = parseInt(first, 10);
      out.uk = first.includes(':') ? '' : (/\.$/.test(first) ? ORD_UK[n] : NUM_UK[n]) || first;
    } else {
      const lemma = first && !PRON.includes(first.toLowerCase()) && !PRON_UK.includes(first.toLowerCase()) ? first : '';
      const r = lexLookup(L, lemma) || lexLookup(L, (t.a || [])[0]);
      if (r) { out.uk = cleanUk(r.uk); if (!out.sk) out.sk = lemma || r.sk || ''; }
      else if (lemma && !out.sk) out.sk = lemma;
    }
    if (!out.uk) { const r = lexLookup(L, (t.a || [])[0]); if (r) out.uk = cleanUk(r.uk); }
  }
  return out;
}

RENDER.input = (it, root) => {
  const t = it.task;
  put(root, h('h1', null, t.q || 'Напиши відповідь'));
  const sentEl = sentence(t.sk); put(root, sentEl);
  // тренажер форм (showHint): що саме потрібно — одразу на синій плашці, без кнопки «Підказка»
  if (t.showHint && (t.hint || t.uk)) put(root, h('div', { class: 'wordhint' }, t.hint ? h('b', { lang: 'sk' }, t.hint) : null, t.hint && t.uk ? ' · ' : null, t.uk ? '«' + t.uk + '»' : null));
  const bw = !t.showHint && String(t.sk || '').includes('___') ? blankWord(it.L, t) : null;
  const bn = bw ? blankNum(t) : null;
  if (bw && bw.uk) put(root, h('div', { class: 'wordhint' }, 'Слово: ', h('b', null, bw.uk), bn ? ' · ' + bn : ''));
  const hw = t.showHint ? null : hintEl(bw && bw.uk ? { hint: CYR.test(bw.note.replace(/\([^)]*\)/g, '').split(',')[0]) ? bw.sk : bw.note, uk: t.uk } : t); if (hw) put(root, hw);
  const inp = h('input', { class: 'answer', id: 'ans', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', lang: 'sk', 'aria-label': 'Твоя відповідь', oninput: () => enablePrimary(inp.value.trim().length > 0) });
  put(root, h('div', { class: 'col' }, h('label', { for: 'ans', class: 'small b muted' }, 'Твоя відповідь'), inp, diaBar(inp)));
  function check() {
    if (PL.ctl.locked || !inp.value.trim()) return;
    if (hw && hw.reveal) hw.reveal();
    const res = checkText(inp.value, t.a); res.why = t.why;
    inp.classList.add(res.status === 'ok' ? 'ok' : 'bad'); inp.readOnly = true;
    const bl = sentEl.querySelector('.blank'); if (bl) { bl.textContent = res.status === 'bad' ? t.a[0] : res.answer; bl.classList.add(res.status === 'ok' ? 'ok' : 'bad'); }
    feedback(it, res);
  }
  return { primary: { label: 'Перевірити', fn: check, disabled: true, keys: 'Enter · перевірити' }, focus: inp, keys: e => { if (e.key === 'Enter' && !PL.ctl.locked) { check(); return true; } } };
};

/* ---------- нові типи: переклад, складання, диктант, говоріння ---------- */
function say(text, rate) { if ((!SK_VOICE && !auHas(text)) || S.settings.tts === false) return false; try { sayCancel(); audStop(); spkDone(); sayRun(String(text).replace(/\(.*?\)/g, ''), rate, audStart, audStop); return true; } catch (e) { return false; } }
const canSay = () => !!SK_VOICE && S.settings.tts !== false;
/** речення порівнюються без розділових знаків і регістру */
function normS(s) { return String(s || '').normalize('NFC').toLowerCase().replace(/[’']/g, "'").replace(/[.,!?;:„“"”«»()…–—]/g, ' ').replace(/\s-\s/g, ' ').replace(/\s+/g, ' ').trim(); }
function stripS(s) { return normS(s).normalize('NFD').replace(/[̀-ͯ]/g, ''); }
function checkSent(val, answers) {
  const v = normS(val);
  for (const a of answers) if (normS(a) === v) return { status: 'ok', answer: a };
  for (const a of answers) if (stripS(a) === stripS(val)) return { status: 'almost', answer: a, user: val };
  return { status: 'bad', answer: answers[0] };
}
/* ---------- м'якша перевірка речень: без «ja / ty / my / vy», інший порядок слів, жіночі форми минулого часу ----------
   Порядок слів у словацькій вільний, але не довільний, тож приймаємо лише безпечне: одна група слів стала на інше місце,
   прийменник і прикметник лишились при своєму слові, а som / si / sa / by… — на другому місці. Решту вирішує ШІ. */
const SO_PRON = new Set(['ja', 'ty', 'my', 'vy']);
const SO_CLIT = new Set(['som', 'si', 'sme', 'ste', 'by', 'sa', 'mi', 'ti', 'mu', 'nám', 'vám', 'im', 'ma', 'ťa', 'ho', 'ju', 'nás', 'vás']);
const SO_COP = new Set(['som', 'si', 'sme', 'ste']);
const SO_PREP = new Set('v vo na do z zo s so k ku o od odo u po pri pre bez cez za pred nad pod medzi okrem počas podľa proti vedľa oproti okolo kvôli vďaka namiesto spod spred blízko'.split(' '));
const SO_CONJ = new Set('a aj i ale že keď keby ak aby pretože lebo či ktorý ktorá ktoré ktorí ktorého ktorej ktorému ktorým ktorých kým hoci preto alebo ani až pokiaľ kde kam odkiaľ ako než však'.split(' '));
const SO_GLUE = new Set('nie veľmi príliš tak viac menej najviac najmenej trochu málo veľa dosť celkom už ešte len iba jeden jedna jedno jedného jednu jednej dva dve dvaja dvoch tri traja troch štyri štyria päť šesť sedem osem deväť desať môj moja moje mojej mojou moju môjho mojom mojím moji tvoj tvoja tvoje tvojej tvoju tvojho tvojou tvojom tvojím tvoji náš naša naše našej našu nášho našom našou naši váš vaša vaše vašej vašu vášho vašom vašou vaši jeho jej ich svoj svoja svoje svojej svoju svojho svojou svojom svojím ten tá tú toho tej tom tou tých tieto tento táto túto tohto tejto každý každú každé celý celú celé všetky všetci aký aká aké akú koľko'.split(' '));
const SO_NOTPART = new Set('hotel futbal hokejbal basketbal volejbal mobil stôl bicykel kostol festival karneval materiál email mail orol detail profil signál artikel titul model panel kábel uhol vrchol alkohol cieľ diel podiel rozdiel'.split(' '));
const SO_ADJ = new Set('unavený chorý zdravý hladný smädný šťastný smutný spokojný hotový pripravený zvyknutý slobodný mladý starý nervózny zaneprázdnený prekvapený sklamaný nadšený prechladnutý nútený povinný schopný zamestnaný nešťastný nespokojný'.split(' '));
const SO_IRR = { išiel: 'išla', šiel: 'šla', prišiel: 'prišla', odišiel: 'odišla', našiel: 'našla', vošiel: 'vošla', vyšiel: 'vyšla', prešiel: 'prešla', zišiel: 'zišla', obišiel: 'obišla', neišiel: 'neišla', nešiel: 'nešla', neprišiel: 'neprišla', neodišiel: 'neodišla', nenašiel: 'nenašla', rád: 'rada', nerád: 'nerada', sám: 'sama' };
/** жіночі відповідники форми чоловічого роду (або [], якщо слово не має роду «я був / я була») */
function soFem(w) {
  if (SO_IRR[w]) return [SO_IRR[w]];
  if (SO_ADJ.has(w)) return [w.replace(/ý$/, 'á').replace(/y$/, 'a')];
  if (/[aeioyuíáé]l$/.test(w) && w.length > 2 && !SO_NOTPART.has(w)) return /[^aeiouyáéíóúý]ol$/.test(w) && !/^(ne)?(z|po|do|vy|pri|pre|od|na|u)?bol$/.test(w) && !/^(ne)?(za|po)?vol/.test(w) ? [w.slice(0, -2) + 'la', w + 'a'] : [w + 'a'];
  return [];
}
/** дієслово минулого часу: bol, bola, boli, išiel, robila… */
const soPart = w => !SO_ADJ.has(w) && !/^(ne)?rád|^sám/.test(w) && (soFem(w).length > 0 || Object.values(SO_IRR).includes(w) || /[aeioyuíáéšhdkts]l(a|o|i)$/.test(w));
/** замінює форми іншого роду в u на форми з ключа k, якщо речення від «я» (або «ти»); null — роди змішано */
function soGender(u, k, uk) {
  const me = u.includes('som') || k.includes('som') || ((u.includes('si') || k.includes('si')) && /(^|\s)ти(\s|$|,)/i.test(uk || '')) || (k.some(w => /^(ne)?rada?$|^rád$|^nerád$/.test(w)) && k.some(w => w.length > 3 && /[aáieí]m$/.test(w)));
  if (!me) return u;
  const have = new Set(k), need = k.filter(w => !u.includes(w)); let sw = 0, keep = 0;
  const out = u.map(w => {
    if (have.has(w)) { if (soFem(w).length || k.some(m => soFem(m).includes(w)) || Object.values(SO_IRR).includes(w)) keep++; return w; }
    const m = need.find(x => soFem(x).includes(w) || soFem(w).includes(x)); if (m) { sw++; return m; } return w;
  });
  return sw && keep ? null : out;
}
/** прикметник перед іменником (-á й -í мають і дієслова: volá, robí, тому дивимось ще й на закінчення наступного слова) */
const soAdjGlue = (w, nx) => w.length > 3 && (/(ý|é|ého|ému|ej|ých|ým|ými|ou)$/.test(w) || /^cudz/.test(w) || (/á$/.test(w) && /[aťňľšžčďc]$/.test(nx)) || (/í$/.test(w) && /(i|ia)$/.test(nx)));
/** групи слів, що ходять разом: [прийменник + …], [nie + …], [прикметник + іменник] */
function soBlocks(t) {
  const out = []; let cur = [];
  t.forEach((w, i) => { cur.push(w); const nx = t[i + 1]; const glue = nx && !SO_CLIT.has(nx) && (SO_PREP.has(w) || SO_GLUE.has(w) || soAdjGlue(w, nx)); if (!glue || (SO_CLIT.has(w) && !SO_PREP.has(w))) { out.push(cur.join(' ')); cur = []; } });
  if (cur.length) out.push(cur.join(' ')); return out;
}
const soNoPron = t => t.filter(w => !SO_PRON.has(w));
/** чи порядок слів u — безпечна перестановка k (обидва — масиви слів з тими самими словами) */
function soOrder(u, k, q) {
  if (u.join(' ') === k.join(' ')) return true;
  if ([...u].sort().join(' ') !== [...k].sort().join(' ')) return false;
  if (u.some(w => SO_CONJ.has(w))) { /* складне речення: сполучники на місці, переставляти можна лише всередині частин */
    const cut = t => { const a = [[]]; t.forEach(w => { if (SO_CONJ.has(w)) a.push([w], []); else a[a.length - 1].push(w); }); return a; };
    const A = cut(u), B = cut(k); return A.length === B.length && A.every((x, i) => i % 2 ? x[0] === B[i][0] : i === 0 ? soOrder(x, B[i], q) : x.join(' ') === B[i].join(' '));
  }
  const ub = soBlocks(u), kb = soBlocks(k);
  if ([...ub].sort().join('|') !== [...kb].sort().join('|')) return false;
  if (q && ub[0] !== kb[0]) return false; /* питання: перше слово лишається першим */
  if (['je', 'sú', 'nie je', 'nie sú'].includes(ub[0]) && ub[0] !== kb[0]) return false;
  const cl = b => b.filter(x => SO_CLIT.has(x)), nc = b => b.filter(x => !SO_CLIT.has(x));
  if (cl(ub).join(' ') !== cl(kb).join(' ')) return false;
  const a = nc(ub), b = nc(kb); /* рівно одна група переїхала або дві помінялися місцями */
  const df = a.map((x, i) => x !== b[i] ? i : -1).filter(i => i >= 0); if (df.length === 2) return true;
  return a.some((x, i) => { const r = a.slice(0, i).concat(a.slice(i + 1)); return b.some((y, j) => y === x && b.slice(0, j).concat(b.slice(j + 1)).join('|') === r.join('|')); });
}
/** som / si / sa / by… разом і на другому місці (повні речення, із займенником) */
function soClitOk(u, k) {
  const ub = soBlocks(u), kb = soBlocks(k), i = ub.findIndex(x => SO_CLIT.has(x)); if (i < 0) return true;
  let j = i; while (j < ub.length && SO_CLIT.has(ub[j])) j++; if (ub.slice(j).some(x => SO_CLIT.has(x)) && !u.some(w => SO_CONJ.has(w))) return false;
  const kk = kb.findIndex(x => SO_CLIT.has(x));
  if (i === 1) return true;
  if (i === 0) return kk === 0 || (SO_COP.has(ub[0]) && !u.some(soPart)); /* «Som študent» — так, «Som bol doma» — ні */
  return ub.slice(0, i).join(' ') === kb.slice(0, kk).join(' ');
}
/** {status, answer, soft} або null: чи відповідь — безпечний варіант одного з ключів */
function softSent(val, answers, uk) {
  const run = v => { for (const a of answers) {
    const k = normS(a).split(' '), u0 = v.split(' '); if (u0.length < 2 || Math.abs(u0.length - k.length) > 1) continue;
    const u = soGender(u0, k, uk); if (!u) continue;
    const un = soNoPron(u), kn = soNoPron(k), uP = u.filter(w => SO_PRON.has(w)), kP = k.filter(w => SO_PRON.has(w));
    if (uP.length && kP.length && uP.join() !== kP.join()) continue; /* ja ≠ ty */
    if (uP.length > 1 || (uP.length && !kP.length && !soPronFits(uP[0], kn))) continue;
    if (!un.length || !soClitOk(u, k) || !soOrder(un, kn, /\?\s*$/.test(a))) continue;
    return a;
  } return null; };
  const v = normS(val), hit = run(v); if (hit) return { status: 'ok', answer: hit, soft: hit };
  /* те саме, але з пропущеною рискою чи гачком: «Майже» */
  for (const a of answers) { const k = normS(a).split(' '), pool = k.concat(k.flatMap(soFem)); const fx = v.split(' ').map(w => pool.find(x => x !== w && stripS(x) === stripS(w) && !k.includes(w)) || w).join(' '); if (fx !== v && run(fx)) return { status: 'almost', answer: fx.charAt(0).toUpperCase() + fx.slice(1) + (/[.!?]\s*$/.test(a) ? a.trim().slice(-1) : ''), user: val, soft: a }; }
  return null;
}
/* ---------- «Не зовсім»: що саме не так, по словах ---------- */
function editDist(a, b) { const m = a.length, n = b.length; let p = Array.from({ length: n + 1 }, (_, j) => j); for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[n]; }
/** порівняння відповіді з ключем по словах: { ok: скільки слів правильні, n: слів у ключі, w: [[слово, 'ok' | 'dia' | 'near' | 'bad']], typo: лише описки } */
function wordDiff(val, key) {
  const raw = String(val).trim().split(/\s+/), u = raw.map(normS), k = normS(key).split(' '), m = u.length, n = k.length;
  const cost = (a, b) => a === b ? 0 : stripS(a) === stripS(b) ? 0.2 : editDist(a, b) / Math.max(a.length, b.length, 1) <= 0.4 ? 0.5 : 1.2;
  const D = Array.from({ length: m + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => i ? i : j));
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + cost(u[i - 1], k[j - 1]));
  const w = []; let i = m, j = n, ok = 0, miss = 0;
  while (i > 0 || j > 0) {
    if (i && j && Math.abs(D[i][j] - D[i - 1][j - 1] - cost(u[i - 1], k[j - 1])) < 1e-9) { const c = cost(u[i - 1], k[j - 1]); if (c === 0) ok++; w.unshift([raw[i - 1], c === 0 ? 'ok' : c === 0.2 ? 'dia' : c === 0.5 ? 'near' : 'bad']); i--; j--; }
    else if (i && Math.abs(D[i][j] - D[i - 1][j] - 1) < 1e-9) { if (u[i - 1]) w.unshift([raw[i - 1], 'bad']); i--; }
    else { w.unshift(['…', 'miss']); miss++; j--; }
  }
  return { ok, n, w, d: D[m][n], typo: !miss && w.every(x => x[1] !== 'bad') };
}
/** ключ, найближчий до відповіді: його й показуємо як правильну відповідь */
function nearKey(val, answers) { let best = null; answers.forEach(a => { const d = wordDiff(val, a); if (!best || d.d < best.d) best = Object.assign(d, { key: a }); }); return best; }
/** чи можна додати займенник: форма дієслова в ключі має йому відповідати (Bývam → ja, Bývaš → ty) */
function soPronFits(p, k) {
  if (p === 'ja') return k.some(w => w === 'som' || /[aáieí]m$/.test(w)); if (p === 'ty') return k.some(w => w === 'si' || /š$/.test(w));
  return k.some(w => w === (p === 'my' ? 'sme' : 'ste') || (p === 'my' ? /me$/ : /te$/).test(w));
}
/** кнопка «мій варіант теж правильний»: переклад має багато варіантів */
function ownRight(it, val) {
  /* з ШІ ручна кнопка не потрібна: «Перевірити мій варіант» сам зарахує правильний переклад */
  if (!aiOn() || !val || !val.trim() || !it.task || !it.task.a) return ownRightBtn(it, val);
  return aiJudgeBtn(it, val);
}
/** зарахувати власний варіант перекладу: рахунок, «Помилки», запам'ятати варіант */
function ownAccept(it, val) {
  PL.stats.bad = Math.max(0, PL.stats.bad - 1); PL.stats.ok++; if (it.task && it.task.sid) { S.sent = S.sent || {}; S.sent[it.task.sid] = today(); } if (it.mkey && val && val.trim()) { S.accepted = S.accepted || {}; S.accepted[it.mkey] = [...new Set((S.accepted[it.mkey] || []).concat(val.trim()))].slice(-8); } if (it.mkey) delete S.mistakes[it.mkey]; save(); track('own', { k: it.mkey || '', u: val || '' }); const ri = PL.items.findIndex((x, j) => j > PL.i && x.retry && x.mkey === it.mkey); if (ri > 0) { PL.items.splice(ri, 1); PL.total--; progressUI(); }
}
/** відповідь зараховано вже після «Не зовсім»: вигляд панелі теж стає «правильно» */
function fbFlip(it) {
  if (PL.cur !== it) return; const ft = $('#pl-foot'), fb = ft && ft.querySelector('.fb'); if (!fb) return;
  ft.className = 'pl-foot ok'; const t = fb.querySelector('.t'); if (t) t.textContent = 'Теж правильно!';
  fb.querySelectorAll('.fbnote, .wdiff').forEach(x => x.remove()); const a = fb.querySelector('.fbans > span'); if (a) a.textContent = 'У ключі: ';
  const p = $('#pl-primary'); if (p) { p.classList.remove('orange'); p.textContent = 'Далі'; } const inp = $('#ans'); if (inp) { inp.classList.remove('bad'); inp.classList.add('ok'); }
}
function ownRightBtn(it, val) {
  return h('button', { class: 'link small', type: 'button', onclick: e => { ownAccept(it, val); fbFlip(it); e.currentTarget.replaceWith(h('span', { class: 'tiny' }, 'Зараховано й запам\'ятано: наступного разу цей варіант прийметься одразу.' , canEdit() && keyRef(it) ? [' ', keyBtn(it, val)] : null)); } }, 'Мій варіант теж правильний');
}
function sentInput(root, label) {
  const inp = h('textarea', { class: 'answer', id: 'ans', rows: 2, autocomplete: 'off', autocapitalize: 'sentences', spellcheck: 'false', lang: 'sk', 'aria-label': label, oninput: () => enablePrimary(inp.value.trim().length > 0) });
  put(root, h('div', { class: 'col' }, h('label', { for: 'ans', class: 'small b muted' }, label), inp, diaBar(inp)));
  return inp;
}
function sentCheck(it, inp, answers, extra) {
  if (PL.ctl.locked || !inp.value.trim()) return;
  const acc = (it.mkey && S.accepted && S.accepted[it.mkey]) || [];
  let res = checkSent(inp.value, answers.concat(acc)); if (res.status === 'bad' && it.type !== 'dict') res = softSent(inp.value, answers.concat(acc), it.task.uk) || res; res.why = it.task.why;
  if (res.status === 'bad') { const nk = nearKey(inp.value, answers); if (nk && nk.ok + nk.w.filter(x => x[1] === 'dia' || x[1] === 'near').length >= Math.max(1, nk.n * 0.5)) { res.answer = nk.key; res.diff = nk; } }
  inp.classList.add(res.status === 'ok' ? 'ok' : 'bad'); inp.readOnly = true;
  feedback(it, res);
  if (res.status === 'bad' && extra && it.type === 'tr' && !(res.diff && res.diff.typo) && aiAutoOk(inp.value, answers)) { aiAutoJudge(it, inp.value); return; }
  if (res.status === 'bad' && extra) { const fb = $('#pl-foot .fb'); if (fb) { const x = extra(inp.value), act = fb.querySelector('.fbact'), rep = act && act.querySelector('.replink'); if (rep) act.insertBefore(x, rep); else if (act) act.append(x); else fb.append(x); } }
}
const enterKeys = check => e => { if (e.key === 'Enter' && !e.shiftKey && !PL.ctl.locked) { check(); return true; } };

RENDER.tr = (it, root) => {
  const t = it.task;
  put(root, h('h1', null, t.q || 'Переклади словацькою'), h('div', { class: 'sent' }, t.uk));
  const hw = t.hint ? hintEl({ hint: t.hint }) : null; if (hw) put(root, hw);
  const inp = sentInput(root, t.lab || 'Твій переклад');
  const check = () => { if (hw && hw.reveal) hw.reveal(); sentCheck(it, inp, t.a, v => ownRight(it, v)); };
  return { primary: { label: 'Перевірити', fn: check, disabled: true, keys: 'Enter · перевірити' }, focus: inp, keys: enterKeys(check) };
};

/** слова-плитки: речення розбивається на слова, розділові знаки лишаються при словах */
function tokens(s) { return String(s).trim().replace(/[.!?]+$/, '').split(/\s+/).filter(Boolean); }
RENDER.build = (it, root) => {
  const t = it.task; const words = tokens(t.sk); const pool = shuffle(words.concat(t.extra || []).map((w, i) => ({ w, i })));
  let line = [];
  put(root, h('h1', null, t.q || 'Склади речення'), h('div', { class: 'sent' }, t.uk));
  const lineEl = h('div', { class: 'tiles line-box', 'aria-label': 'Твоє речення' }), poolEl = h('div', { class: 'tiles' });
  put(root, lineEl, poolEl);
  function draw() {
    lineEl.replaceChildren(...(line.length ? line.map((x, k) => h('button', { class: 'wtile', lang: 'sk', onclick: () => { if (PL.ctl.locked) return; line.splice(k, 1); draw(); } }, x.w)) : [h('span', { class: 'muted small' }, 'Торкайся слів унизу по черзі')]));
    poolEl.replaceChildren(...pool.map(x => h('button', { class: 'wtile', lang: 'sk', disabled: line.includes(x), onclick: () => { if (PL.ctl.locked) return; line.push(x); draw(); } }, x.w)));
    enablePrimary(line.length > 0);
  }
  draw();
  function check() {
    if (PL.ctl.locked || !line.length) return;
    const val = line.map(x => x.w).join(' ');
    const keys = [t.sk].concat(t.alt || [], (it.mkey && S.accepted && S.accepted[it.mkey]) || []);
    let res = checkSent(val, keys); if (res.status === 'bad') res = softSent(val, keys, t.uk) || res; if (res.status === 'almost') res.status = 'ok'; res.why = t.why; res.user = res.user || val;
    lineEl.classList.add(res.status === 'ok' ? 'ok' : 'bad');
    feedback(it, res);
    /* усі слова на місці, інший лише порядок: ШІ дивиться, чи так теж можна */
    if (res.status === 'bad' && line.length === words.length && t.uk && aiOn()) aiAutoJudge(it, val);
  }
  return { primary: { label: 'Перевірити', fn: check, disabled: true, keys: 'Enter · перевірити' }, keys: e => { if (e.key === 'Enter' && !PL.ctl.locked) { check(); return true; } if (e.key === 'Backspace' && !PL.ctl.locked && line.length) { line.pop(); draw(); return true; } } };
};

RENDER.dict = (it, root) => {
  const t = it.task;
  if (!canSay()) {
    put(root, h('h1', null, 'Переклади словацькою'), h('p', { class: 'muted small' }, 'Тут був би диктант, але на цьому пристрої немає словацького голосу (див. «Налаштування»). Тому переклади речення.'), h('div', { class: 'sent' }, t.uk));
    const inp = sentInput(root, 'Твій переклад'); const check = () => sentCheck(it, inp, [t.sk].concat(t.alt || []), v => ownRight(it, v));
    return { primary: { label: 'Перевірити', fn: check, disabled: true, keys: 'Enter · перевірити' }, focus: inp, keys: enterKeys(check) };
  }
  put(root, h('h1', null, 'Диктант: запиши, що чуєш'),
    h('div', { class: 'row wrap' }, h('button', { class: 'btn small spk', onclick: e => sayToggle(t.sk, 0.9, e.currentTarget) }, icon('speak'), 'Слухати'), h('button', { class: 'btn ghost small spk', onclick: e => sayToggle(t.sk, 0.6, e.currentTarget) }, 'Повільніше')));
  const hw = t.uk ? hintEl({ uk: t.uk }) : null; if (hw) put(root, hw);
  const inp = sentInput(root, 'Що ти почув');
  setTimeout(() => { if (inp.isConnected) say(t.sk, 0.9); }, 350);
  const check = () => { if (hw && hw.reveal) hw.reveal(); sentCheck(it, inp, [t.sk]); };
  return { primary: { label: 'Перевірити', fn: check, disabled: true, keys: 'Enter · перевірити' }, focus: inp, keys: enterKeys(check) };
};

/** говоріння: самоперевірка, у помилки не йде */
/** запис власного голосу для «Прочитай уголос»: лише на цьому пристрої, нічого не завантажується; зникає, коли завдання закрито */
const canRec = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
function recorder(root, o) {
  o = o || {};
  if (!canRec()) return null;
  let mr = null, stream = null, chunks = [], url = null, t0 = 0, tick = null, n = 0, gone = false;
  let blob = null, actx = null;
  const lbl = h('span', null, 'Записати');
  /* відтворення: свіжий <audio> на кожне натискання (на Android повторний play() з webm-запису інколи мовчить); якщо не вийшло — Web Audio */
  async function playRec() {
    if (!url || !blob) return;
    stopSpeech();
    if (!blob.size) { toast('Запис порожній — спробуй записати ще раз'); track('err', { m: 'Запис голосу порожній (0 B, ' + blob.type + ')', s: 'recorder', v: APP_VERSION }); return; }
    try { const a = new Audio(url); a.setAttribute('playsinline', ''); await a.play(); track('recplay', {}); return; }
    catch (e) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext; actx = actx || new AC(); if (actx.state === 'suspended') await actx.resume();
        const buf = await actx.decodeAudioData(await blob.arrayBuffer()); const src = actx.createBufferSource(); src.buffer = buf; src.connect(actx.destination); src.start(0);
        track('recplay', { via: 'webaudio' });
      } catch (e2) { toast('Не вдалося відтворити запис (' + ((e2 && e2.name) || (e && e.name) || 'помилка') + ')'); track('err', { m: 'Запис голосу не відтворюється: ' + String((e && e.name) || '') + ' / ' + String((e2 && e2.name) || '') + ', ' + blob.type + ', ' + blob.size + ' B', s: 'recorder', v: APP_VERSION }); }
    }
  }
  const recBtn = h('button', { class: 'btn small recbtn', type: 'button', onclick: () => mr && mr.state === 'recording' ? halt() : start() }, h('span', { class: 'rdot', 'aria-hidden': 'true' }), lbl);
  const playBtn = h('button', { class: 'btn ghost small', type: 'button', hidden: true, onclick: playRec }, '▶ Мій запис');
  const note = h('p', { class: 'tiny muted', hidden: true }, (o.ext ? '' : 'Послухай свій запис і правильну вимову по черзі. ') + 'Запис лишається лише на цьому пристрої й зникає, коли переходиш далі.');
  const el = h('div', { class: 'col', style: 'gap:6px' }, h('div', { class: 'row wrap', style: o.ext ? 'justify-content:center' : null }, o.ext ? null : recBtn, playBtn), note);
  const fmt = ms => { const s2 = Math.floor(ms / 1000); return Math.floor(s2 / 60) + ':' + pad(s2 % 60); };
  /** рівень звуку 0…1 приблизно 10 разів на секунду: видно, що мікрофон чує */
  let lvCtx = null, lvT = null;
  function meter() {
    try { const AC = window.AudioContext || window.webkitAudioContext; lvCtx = new AC(); if (lvCtx.state === 'suspended') lvCtx.resume().catch(() => { });
      const an = lvCtx.createAnalyser(); an.fftSize = 4096; lvCtx.createMediaStreamSource(stream).connect(an); const buf = new Float32Array(an.fftSize);
      lvT = setInterval(() => { an.getFloatTimeDomainData(buf); let q = 0; for (let i = 0; i < buf.length; i++) q += buf[i] * buf[i]; o.onlevel(Math.sqrt(q / buf.length), lvCtx && lvCtx.state === 'running'); }, 100);
    } catch (e) { lvCtx = null; }
  }
  const release = () => { clearInterval(lvT); lvT = null; if (lvCtx) { lvCtx.close().catch(() => { }); lvCtx = null; } if (stream) { stream.getTracks().forEach(x => x.stop()); stream = null; } clearInterval(tick); tick = null; };
  async function start() {
    if (gone) return;
    stopSpeech();
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: o.raw ? { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true } : true }); }
    catch (e) { if (o.onfail) { o.onfail(e); return; } toast(e && e.name === 'NotAllowedError' ? 'Мікрофон заборонено. Дозволь його в налаштуваннях сайту в браузері.' : 'Не вдалося увімкнути мікрофон'); return; }
    if (gone || !root.isConnected) { release(); return; }
    chunks = [];
    const mt = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find(x => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(x));
    try { mr = new MediaRecorder(stream, Object.assign(mt ? { mimeType: mt } : {}, o.bits ? { audioBitsPerSecond: o.bits } : {})); } catch (e) { release(); toast('Запис не підтримується в цьому браузері'); return; }
    mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    mr.onstop = () => { release(); if (gone) return; if (url) URL.revokeObjectURL(url); blob = new Blob(chunks, { type: (mr.mimeType || mt || 'audio/webm').split(';')[0] }); url = URL.createObjectURL(blob); playBtn.hidden = false; note.hidden = false; recBtn.classList.remove('on'); lbl.textContent = 'Записати ще раз'; n++; track('rec', { s: Math.round((Date.now() - t0) / 1000), b: blob.size, t: blob.type }); if (o.onstop) o.onstop(blob); };
    if (o.onlevel) meter();
    mr.start(250); t0 = Date.now(); if (o.onstart) o.onstart(); recBtn.classList.add('on'); lbl.textContent = 'Зупинити · 0:00';
    tick = setInterval(() => { if (!root.isConnected) { stop(true); return; } lbl.textContent = 'Зупинити · ' + fmt(Date.now() - t0); if (Date.now() - t0 > (o.max || 30000)) halt(); }, 250);
  }
  function halt() { if (mr && mr.state === 'recording') mr.stop(); }
  function stop(final) { if (final) gone = true; halt(); release(); if (final) { if (url) URL.revokeObjectURL(url); url = null; blob = null; if (actx) { actx.close().catch(() => { }); actx = null; } } }
  return { el, stop, n: () => n, start, halt };
}
RENDER.speak = (it, root) => {
  const t = it.task; const voice = canSay(); const hide = t.mode === 'repeat' && voice; const t0 = Date.now(); let heard = hide ? 1 : 0;
  put(root, h('h1', null, hide ? 'Послухай і повтори вголос' : 'Прочитай уголос'));
  const spop = wpop(); const txt = h('div', { class: 'col', style: 'gap:8px', hidden: hide }, h('div', { class: 'sent', lang: 'sk' }, tapText(t.sk, spop)), spop);
  const uk = h('div', { class: 'muted small', hidden: true }, t.uk || '');
  put(root, txt);
  const row = h('div', { class: 'row wrap' });
  if (voice) row.append(h('button', { class: 'btn small spk' + (hide ? '' : ' ghost'), onclick: e => { heard++; sayToggle(t.sk, 0.85, e.currentTarget); } }, icon('speak'), hide ? 'Слухати' : 'Як звучить правильно'));
  if (hide) row.append(h('button', { class: 'btn ghost small', onclick: e => { txt.hidden = false; e.target.remove(); } }, 'Показати текст'));
  if (t.uk) row.append(h('button', { class: 'link', onclick: e => { uk.hidden = false; e.target.remove(); } }, 'Переклад'));
  const rec = recorder(root);
  if (rec) put(root, rec.el);
  put(root, row, uk, h('p', { class: 'muted small' }, voice ? (hide ? 'Повтори 2–3 рази, намагайся тримати темп і наголос на першому складі.' : 'Прочитай сам, потім послухай і порівняй. Наголос завжди на першому складі.') : 'Наголос завжди на першому складі; довгі голосні (á, é, í, ó, ú, ý) тягни довше.'));
  if (hide) setTimeout(() => { if (txt.isConnected) say(t.sk, 0.85); }, 350);
  return { primary: { label: 'Сказав(-ла)', fn: () => { track('spk', { s: Math.round((Date.now() - t0) / 1000), w: String(t.sk || '').split(/\s+/).length, ls: heard || undefined, m: t.mode, rc: rec ? rec.n() : undefined }); if (rec) rec.stop(true); next(); } } };
};

RENDER.match = (it, root) => {
  const t = it.task; let selL = -1, selR = -1, left = t.pairs.length, errors = 0;
  put(root, h('h1', null, t.q || 'З\'єднай пари'));
  const L = shuffle(t.pairs.map((p, i) => i)), R = shuffle(t.pairs.map((p, i) => i));
  const lb = L.map((pi, k) => h('button', { class: 'opt', lang: 'sk', onclick: () => tap('L', k) }, t.pairs[pi][0]));
  const rb = R.map((pi, k) => h('button', { class: 'opt', onclick: () => tap('R', k) }, t.pairs[pi][1]));
  const grid = h('div', { class: 'match' }); lb.forEach((b, k) => { grid.append(b, rb[k]); });
  put(root, grid);
  function tap(side, k) {
    if (side === 'L') { selL = k; lb.forEach((b, j) => b.classList.toggle('sel', j === k)); } else { selR = k; rb.forEach((b, j) => b.classList.toggle('sel', j === k)); }
    if (selL < 0 || selR < 0) return;
    const a = lb[selL], b = rb[selR];
    if (L[selL] === R[selR]) { [a, b].forEach(x => { x.classList.remove('sel'); x.classList.add('ok', 'gone'); x.disabled = true; }); left--; }
    else { errors++; [a, b].forEach(x => { x.classList.remove('sel'); x.classList.add('bad'); setTimeout(() => x.classList.remove('bad'), 600); }); }
    selL = selR = -1;
    if (left === 0) feedback(it, errors === 0 ? { status: 'ok' } : { status: 'bad', why: 'Було помилок: ' + errors + '. Пари повернуться в повторенні.' });
  }
  return {};
};

RENDER.readp = (it, root) => {
  const L = it.L, tx = L.text;
  put(root, h('h1', null, tx.title), h('p', { class: 'muted small' }, 'Торкнись слова, щоб побачити переклад. Переклад абзацу відкривається кнопкою.'));
  const pop = h('div', { class: 'pop', hidden: true, role: 'status' });
  it.paras.forEach(pi => put(root, paraEl(tx, pi, pop)));
  put(root, pop);
  return { primary: { label: 'Далі', fn: next } };
};
/** діалог: кожна репліка, що починається з тире, з нового рядка */
function splitLines(t) { return /^\s*[–—-]\s/.test(t) ? t.split(/\s(?=[–—]\s)/) : [t]; }
function paraEl(tx, pi, pop) {
  const p = tx.paras[pi];
  const uk = h('div', { class: 'uk', hidden: true }, splitLines(p.uk).map(l => h('div', { class: 'line' }, l)));
  const sk = h('div', { class: 'sk', lang: 'sk' });
  splitLines(p.sk).forEach(line => {
    const ln = h('div', { class: 'line' });
    line.split(/(\s+)/).forEach(tok => {
      if (/^\s+$/.test(tok)) { ln.append(tok); return; }
      const m = tok.match(/^([„“"(]*)(.*?)([.,!?;:)“"”…]*)$/);
      const word = m ? m[2] : tok; const key = word.toLowerCase();
      const fx = S.fixgloss && S.fixgloss[key] && !S.fixgloss[key].gone ? S.fixgloss[key].uk : null;
      if (!word || !tx.gloss || !(fx || tx.gloss[key])) { ln.append(tok); return; }
      const nw = h('span', { style: 'white-space:nowrap' }); if (m[1]) nw.append(m[1]);
      const b = h('button', { class: 'w', onclick: () => { document.querySelectorAll('.w.on').forEach(x => x.classList.remove('on')); b.classList.add('on'); const f2 = S.fixgloss && S.fixgloss[key] && !S.fixgloss[key].gone ? S.fixgloss[key].uk : null; wordPopFill(pop, word, f2 || tx.gloss[key], line, () => b.classList.remove('on')); } }, word);
      nw.append(b); if (m[3]) nw.append(m[3]); ln.append(nw);
    });
    sk.append(ln);
  });
  const tbtn = h('button', { class: 'link', onclick: () => { uk.hidden = !uk.hidden; tbtn.textContent = uk.hidden ? 'Переклад абзацу' : 'Сховати переклад'; } }, 'Переклад абзацу');
  const box = h('div', { class: 'para' }, sk, h('div', { class: 'row', style: 'gap:6px' }, tbtn, speakBtn(p.sk), sk.children.length > 1 ? roleBtn() : null), uk);
  /** читання діалогу вдвох: репліки A / B, можна сховати свої й згадувати */
  function roleBtn() {
    const lines = [...sk.children]; lines.forEach((l, i) => { l.classList.add(i % 2 ? 'rb' : 'ra'); l.addEventListener('click', () => l.classList.remove('hid')); });
    const set = mode => { box.classList.toggle('roles', mode > 0); lines.forEach((l, i) => l.classList.toggle('hid', (mode === 2 && i % 2 === 0) || (mode === 3 && i % 2 === 1))); bar.querySelectorAll('.chip').forEach((c, k) => c.classList.toggle('on', k + 1 === mode)); };
    const bar = h('div', { class: 'rolebar', hidden: true }, h('span', { class: 'small b muted' }, 'Ролі:'),
      h('button', { class: 'chip', onclick: () => set(1) }, 'Обидві'), h('button', { class: 'chip', onclick: () => set(2) }, 'Сховати A'), h('button', { class: 'chip', onclick: () => set(3) }, 'Сховати B'),
      h('button', { class: 'link', onclick: () => { set(0); bar.hidden = true; rb.hidden = false; } }, 'Вимкнути'));
    const rb = h('button', { class: 'link', onclick: () => { bar.hidden = false; rb.hidden = true; set(1); } }, 'За ролями');
    setTimeout(() => box.insertBefore(bar, uk), 0);
    return rb;
  }
  return box;
}

/* ---------- покроковий визначник ---------- */
const PAT = {
  chlap: { g: 'm', sg: ['—', '-a', '-ovi', '-a', '-ovi', '-om'], pl: ['-i / -ia / -ovia', '-ov', '-om', '-ov', '-och', '-mi'] },
  hrdina: { g: 'm', sg: ['-a', '-u', '-ovi', '-u', '-ovi', '-om'], pl: ['-ovia', '-ov', '-om', '-ov', '-och', '-ami'] },
  dub: { g: 'm', sg: ['—', '-a / -u', '-u', '— (= N)', '-e / -u / -i', '-om'], pl: ['-y', '-ov', '-om', '-y', '-och', '-mi / -ami'] },
  stroj: { g: 'm', sg: ['—', '-a', '-u', '— (= N)', '-i', '-om'], pl: ['-e', '-ov', '-om', '-e', '-och', '-mi'] },
  žena: { g: 'f', sg: ['-a', '-y', '-e', '-u', '-e', '-ou'], pl: ['-y', '— (žien)', '-ám', '-y', '-ách', '-ami'] },
  ulica: { g: 'f', sg: ['-a', '-e', '-i', '-u', '-i', '-ou'], pl: ['-e', '— (ulíc)', '-iam', '-e', '-iach', '-ami'] },
  dlaň: { g: 'f', sg: ['—', '-e', '-i', '—', '-i', '-ou'], pl: ['-e', '-í', '-iam', '-e', '-iach', '-ami'] },
  kosť: { g: 'f', sg: ['—', '-i', '-i', '—', '-i', '-ou'], pl: ['-i', '-í', '-iam', '-i', '-iach', '-ami'] },
  mesto: { g: 'n', sg: ['-o', '-a', '-u', '-o', '-e / -u', '-om'], pl: ['-á', '— (miest)', '-ám', '-á', '-ách', '-ami'] },
  srdce: { g: 'n', sg: ['-e', '-a', '-u', '-e', '-i', '-om'], pl: ['-ia', '— (sŕdc)', '-iam', '-ia', '-iach', '-ami'] },
  vysvedčenie: { g: 'n', sg: ['-ie', '-ia', '-iu', '-ie', '-í', '-ím'], pl: ['-ia', '-í', '-iam', '-ia', '-iach', '-iami'] },
  dievča: { g: 'n', sg: ['-a', '-aťa', '-aťu', '-a', '-ati', '-aťom'], pl: ['-atá', '-at', '-atám', '-atá', '-atách', '-atami'] }
};
const GN = { m: 'чоловічий', f: 'жіночий', n: 'середній' };
const CASES = [
  ['N', 'N · Kto? Čo?'], ['G', 'G · Koho? Čoho? · do, z, bez, od, u'], ['D', 'D · Komu? Čomu? · k / ku, proti, vďaka'],
  ['A', 'A · Koho? Čo? · cez, pre, na / za (куди?)'], ['L', 'L · o kom? o čom? · o, v, na (де?), po, pri'], ['I', 'I · s kým? s čím? · s, pred, za, pod, nad, medzi (де?)']
];
const CI = { N: 0, G: 1, D: 2, A: 3, L: 4, I: 5 };
const PREP_CASE = { do: 'G', z: 'G', zo: 'G', bez: 'G', od: 'G', u: 'G', okrem: 'G', počas: 'G', vedľa: 'G', blízko: 'G', k: 'D', ku: 'D', proti: 'D', oproti: 'D', vďaka: 'D', cez: 'A', pre: 'A', pri: 'L', s: 'I', so: 'I', v: ['L', 'A'], vo: ['L', 'A'], na: ['L', 'A'], o: ['L', 'A'], po: ['L', 'A'], za: ['A', 'I'], pred: ['I', 'A'], nad: ['I', 'A'], pod: ['I', 'A'], medzi: ['I', 'A'] };
const PREP_NOTE = { v: 'де? → L (v meste); дні тижня → A (v pondelok, v stredu)', vo: 'де? → L', na: 'де? → L, куди? → A', o: 'про що? / о котрій? → L (o škole, o piatej); на скільки / про що просити → A (o hodinu neskôr, prosiť o pomoc)', po: 'по чому / після → L, по що (піти по) → A', za: 'куди? → A, де? → I', pred: 'де? → I, куди? → A', nad: 'де? → I, куди? → A', pod: 'де? → I, куди? → A', medzi: 'де? → I, куди? → A' };
const CNAME = { N: 'називний (N)', G: 'родовий (G)', D: 'давальний (D)', A: 'знахідний (A)', L: 'місцевий (L)', I: 'орудний (I)' };
function endOptions(g, anim) {
  if (g === 'm' && anim) return [['chlap', 'на приголосний (chlap)'], ['hrdina', 'на -a (hrdina)']];
  if (g === 'm') return [['dub', 'на твердий або нейтральний приголосний (dub)'], ['stroj', 'на м\'який приголосний: c, č, dz, dž, ď, ť, ň, ľ, j, š, ž (stroj)']];
  if (g === 'f') return [['žena', 'на -a після твердого (žena)'], ['ulica', 'на -a після м\'якого: -ca, -ia, -ňa… (ulica)'], ['dlaň', 'на м\'який приголосний: -ň, -ľ, -c… (dlaň)'], ['kosť', 'на -sť (kosť)']];
  return [['mesto', 'на -o (mesto)'], ['srdce', 'на -e (srdce)'], ['vysvedčenie', 'на -ie (vysvedčenie)'], ['dievča', 'на -a / -ä, малі істоти (dievča)']];
}
RENDER.det = (it, root) => {
  const t = it.task; const st = { errors: 0 };
  const prepKey = t.prep ? norm(t.prep) : ''; const caseRight = t.case || PREP_CASE[prepKey];
  const isRight = (f, v) => f.right === undefined || (Array.isArray(f.right) ? f.right.includes(v) : f.right === v);
  put(root, h('h1', null, t.q || 'Визначник: крок за кроком'));
  let sentEl = null;
  if (t.sk) { sentEl = sentence(t.sk); put(root, sentEl); }
  put(root, h('div', { class: 'wordhint' }, 'Слово: ', h('b', { lang: 'sk' }, t.word), t.wuk ? ' (' + t.wuk + ')' : '', t.prep ? ' · прийменник: ' : '', t.prep ? h('b', { lang: 'sk' }, t.prep) : null, t.num ? ' · ' + (t.num === 'pl' ? 'множина' : 'однина') : ''));
  const steps = h('div', { class: 'steps' }); put(root, steps);
  const ans = {};
  const flow = [
    { k: 'g', q: 'Який рід?', opts: () => [['m', 'чоловічий'], ['f', 'жіночий'], ['n', 'середній']], right: t.g, why: () => '«' + t.word + '»: ' + GN[t.g] + ' рід.', label: v => 'Рід: ' + GN[v] },
    { k: 'anim', q: 'Це істота (людина, тварина)?', when: () => ans.g === 'm', opts: () => [['1', 'так, істота'], ['0', 'ні, неістота']], right: t.g ? (t.anim ? '1' : '0') : undefined, why: () => '«' + t.word + '»: ' + (t.anim ? 'істота' : 'неістота') + '.', label: v => v === '1' ? 'Істота' : 'Неістота' },
    { k: 'vzor', q: 'Як закінчується «' + t.word + '»? (від цього залежить взор)', opts: () => endOptions(ans.g, ans.anim === '1'), right: t.vzor, why: () => '«' + t.word + '» відмінюється за взором ' + t.vzor + '.', label: v => 'Взор: ' + v },
    { k: 'case', q: t.prep ? 'Який відмінок вимагає «' + t.prep + '»?' : 'Який відмінок потрібен у реченні?', opts: () => CASES.filter(c => c[0] !== 'N'), right: caseRight, why: () => (t.prep ? '«' + t.prep + '» вимагає ' : 'Тут потрібен ') + (Array.isArray(caseRight) ? caseRight.map(c => CNAME[c]).join(' або ') + (PREP_NOTE[prepKey] ? ' (' + PREP_NOTE[prepKey] + ')' : '') : CNAME[caseRight]) + '.', label: v => 'Відмінок: ' + CNAME[v] },
    { k: 'num', when: () => !t.num, q: 'Однина чи множина?', opts: () => [['sg', 'однина'], ['pl', 'множина']], right: t.num, why: () => 'Тут ' + (t.num === 'sg' ? 'однина' : 'множина') + '.', label: v => v === 'sg' ? 'Однина' : 'Множина' }
  ];
  let si = 0, curBtns = []; if (t.num) ans.num = t.num;
  const inp = h('input', { class: 'answer', id: 'detans', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', lang: 'sk', 'aria-label': 'Форма слова', oninput: () => enablePrimary(inp.value.trim().length > 0) });
  function step() {
    while (si < flow.length && flow[si].when && !flow[si].when()) si++;
    if (si >= flow.length) return finalStep();
    const f = flow[si];
    const note = h('div', { class: 'note', hidden: true });
    curBtns = f.opts().map(([v, l], k) => h('button', { class: 'opt', style: 'font-size:16px', onclick: () => choose(f, v, note) }, h('span', { class: 'k' }, k + 1), l));
    steps.append(h('div', { class: 'step', id: 'detstep' }, h('div', { class: 'q' }, f.q), h('div', { class: 'opts' }, curBtns), note));
  }
  function choose(f, v, note) {
    if (!isRight(f, v)) { st.errors++; note.hidden = false; note.textContent = 'Ще раз: ' + f.why(); return; }
    ans[f.k] = v; $('#detstep').replaceWith(h('div', { class: 'done-step' }, icon('check'), f.label(v))); si++; step();
  }
  function finalStep() {
    curBtns = [];
    const pat = PAT[ans.vzor]; const end = pat ? pat[ans.num][CI[ans.case]] : '?';
    steps.append(h('div', { class: 'endbox' }, 'Закінчення за взором ' + ans.vzor + ' (' + CNAME[ans.case] + ', ' + (ans.num === 'sg' ? 'однина' : 'множина') + '): ' + end));
    if (t.a || t.forms) {
      steps.append(h('div', { class: 'col' }, h('label', { for: 'detans', class: 'small b muted' }, 'Тепер напиши форму слова'), inp, diaBar(inp)));
      setTimeout(() => inp.focus(), 30);
    } else {
      steps.append(h('p', { class: 'muted' }, 'Додай закінчення до основи. Пам\'ятай про чергування (kôň → koňa, pes → psa) і перевір у словнику' + (aiOn() ? ' або спитай ШІ в «Шпаргалках».' : '.')));
      setFoot({ label: 'Готово', fn: next });
    }
  }
  function check() {
    if (PL.ctl.locked || !inp.value.trim()) return;
    const answers = t.a || String(t.forms[ans.num][CI[ans.case]]).split('/');
    const res = checkText(inp.value, answers);
    if (res.status === 'ok' && st.errors) { res.status = 'bad'; res.why = 'Форму написано правильно, але на кроках були помилки (' + st.errors + '). ' + (t.why || ''); res.answer = null; }
    else res.why = t.why || '';
    inp.classList.add(res.status === 'ok' ? 'ok' : 'bad'); inp.readOnly = true;
    if (sentEl) { const bl = sentEl.querySelector('.blank'); if (bl) { bl.textContent = answers[0]; bl.classList.add(res.status === 'ok' ? 'ok' : 'bad'); } }
    feedback(it, res);
  }
  step();
  return { primary: { label: 'Перевірити', fn: check, disabled: true, keys: 'Enter · перевірити · 1–6 · варіанти' }, keys: e => { const n = parseInt(e.key, 10); if (document.activeElement !== inp && n >= 1 && n <= curBtns.length) { curBtns[n - 1].click(); return true; } if (e.key === 'Enter' && document.activeElement === inp && !PL.ctl.locked) { check(); return true; } } };
};

/* ---------- клавіатура ---------- */
document.addEventListener('keydown', e => {
  if ($('#dlg')) { if (e.key === 'Escape') closeDialog(); return; }
  if ($('#player').hidden) return;
  if (e.key === 'Escape') { if (!$('#pl-cheat').hidden) closeCheat(); else askExit(); e.preventDefault(); return; }
  const typing = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
  if (PL.ctl && PL.ctl.locked) { if (e.key === 'Enter') { e.preventDefault(); next(); } return; }
  if (typing && e.key !== 'Enter') return;
  if (e.target && e.target.tagName === 'BUTTON' && e.key === 'Enter' && !(PL.ctl && PL.ctl.keys)) return;
  if (PL.ctl && PL.ctl.keys && PL.ctl.keys(e)) { e.preventDefault(); return; }
  if (e.key === 'Enter') { const b = $('#pl-primary'); if (b && !b.disabled) { e.preventDefault(); b.click(); } }
});

/* =====================================================================
   ЕКРАНИ
   ===================================================================== */
function streakOf(st, key) { if (st && st.pub) return st.pub.d >= addDays(today(), -1) ? st.pub.n : 0; const k = key === undefined ? keyOfState(st) : key; if (!st && !(k && DAYFIX[k])) return 0; let d = today(); if (!dayOn(st, d, k)) d = addDays(d, -1); let n = 0; while (dayOn(st, d, k) && n < 3000) { n++; d = addDays(d, -1); } return n; }
/* ---------- час завдань: середні з аналітики за 21.11–21.12.2026 (разом з читанням пояснень і повторами в кінці) ---------- */
const SEC = { rule: 25, learn: 6, flash: 9, det: 40, match: 25, choice: 11, tfn: 8, input: 21, build: 16, tr: 30, dict: 32, fix: 18, tf: 32, speak: 17, dia: 14, pause: 0 };
const isAud = it => !!(it.task && it.task.aud);
function itemSec(it) {
  if (it.type === 'readp') return 8 + it.paras.reduce((n, p) => n + ((it.L.text.paras[p] || {}).sk || '').length, 0) / 13;
  if (isAud(it)) return 14 + String(it.task.audio || '').length / 13;
  return SEC[it.type] === undefined ? 20 : SEC[it.type];
}
/** твій темп відносно середнього: діє після 3 сесій, у межах 0,7–1,6 */
const tempoR = () => { const t = S && S.tempo; return t && t.n >= 3 && Number.isFinite(t.r) ? Math.max(0.7, Math.min(1.6, t.r)) : 1; };
const estSec = items => items.reduce((n, it) => n + itemSec(it), 0) * tempoR();
function estMin(items) { return Math.max(1, Math.round(estSec(items) / 60)); }
/* ---------- «Сесія на сьогодні»: скільки маєш часу (10 / 15 / 20 хв) ---------- */
const MINS = [10, 15, 20], CARDN = { 10: 8, 15: 12, 20: 15 }, MISTN = { 10: 2, 15: 4, 20: 5 };
const dayMin = () => { const m = S && S.settings && S.settings.mins; return MINS.includes(m) ? m : 15; };
const lastDoneOf = tr => Object.entries(S.done || {}).reduce((m, [k, v]) => k[0] === tr && String(v) > m ? String(v) : m, '');
/** частини сесії; p.seg — 1 або 2: у другій частині — другий день уроку й помилки */
function todayParts() {
  const nb = nbOn(), m = nb ? 15 : dayMin(), B = m * 60, all = dueCards();
  const day = tr => { const x = nextDay(tr); return x ? { key: dayKey(x.L, x.d), label: TR_NAME[tr] + ' · урок ' + x.L.num + ', день ' + x.d.n, sub: x.d.title, ico: tr, items: dayItems(x.L, x.d) } : null; };
  const cards = n => { const due = pickCards(all, Math.min(n, all.length)); return due.length ? { label: 'Картки · ' + due.length + ' ' + plural(due.length, 'слово', 'слова', 'слів'), sub: '', ico: 'o', items: flashItems(due) } : null; };
  let c = cards(nb ? 15 : CARDN[m]);
  const g = day('g'), v = nb && g ? null : day('v');
  /* першою — доріжка, якої не було довше; так за 10 хв на день граматика й лексика чергуються */
  const days = [g, v].filter(Boolean); if (days.length === 2 && lastDoneOf('v') < lastDoneOf('g')) days.reverse();
  if (nb) return [c, days[0]].filter(Boolean).map(p => Object.assign(p, { seg: 1 })); /* новачку: лише картки й 1 день уроку */
  const mi = todayMistakes(5); let mp = mi.length ? { ico: 'm', sub: '', items: mi.slice(0, MISTN[m]) } : null;
  const wk = todayWeak(), wp = wk ? { weak: wk.k, label: 'Слабка тема · ' + wk.name, sub: wk.where + ' · ' + wk.p + '% у контрольній', ico: 'w', items: wk.items } : null;
  const t = p => p ? estSec(p.items) : 0;
  const base = t(c) + t(days[0]) + t(mp), two = days.length === 2 && (m === 20 || base + t(days[1]) <= B * 1.15);
  if (!two && c && base > B * 1.2 && c.items.length > 5) c = cards(5);
  /* лишився час — більше карток (до 15) і помилок (до 5) */
  const tot = () => t(c) + t(days[0]) + (two ? t(days[1]) : 0) + t(mp);
  if (c && c.items.length < 15 && all.length > c.items.length && tot() < B * 0.8) c = cards(Math.min(15, c.items.length + Math.floor((B * 0.95 - tot()) / (SEC.flash * tempoR()))));
  while (mp && mp.items.length < mi.length && tot() < B * 0.85) mp.items.push(mi[mp.items.length]);
  if (mp) mp.label = 'Помилки · ' + mp.items.length;
  const weak = wp && (m === 20 || base + (two ? t(days[1]) : 0) + t(wp) <= B * 1.15) ? wp : null;
  const s1 = two ? [c, days[0]] : [c, days[0], mp, weak], s2 = two ? [days[1], mp, weak] : [];
  return s1.filter(Boolean).map(p => Object.assign(p, { seg: 1 })).concat(s2.filter(Boolean).map(p => Object.assign(p, { seg: 2 })));
}
/** незавершена «Сесія на сьогодні». Учорашню, де пройдено рівно частину 1, не продовжуємо: сьогодні — нова */
function savedToday() {
  const sv = savedSession('today'); if (!sv) return null;
  const cur = sv.items[sv.i]; if (cur && cur.type === 'pause' && dstr(new Date(sv.at)) !== today()) { dropSession('today'); return null; }
  return sv;
}
function startToday() {
  const sv = savedToday(); if (sv && resumeSession(sv, true)) return;
  const parts = todayParts();
  const wp = parts.find(p => p.weak); if (wp) { S.news = Object.assign({}, S.news, { wkT: Object.assign({}, (S.news || {}).wkT, { [wp.weak]: today() }) }); save(); }
  const s1 = parts.filter(p => p.seg === 1), s2 = parts.filter(p => p.seg === 2);
  const brk = s1.length && s2.length ? [{ items: [{ type: 'pause', nx: { label: s2[0].label, sub: s2.slice(1).map(p => p.label).join(' · '), min: estMin(s2.flatMap(p => p.items)) } }] }] : [];
  track('td', { m: dayMin(), p: s2.length ? 2 : 1, e: estMin(parts.flatMap(p => p.items)) });
  startSession({ title: 'Сесію на сьогодні пройдено', label: 'Сесія на сьогодні', resumeKey: 'today', parts: s1.concat(brk, s2), more: nbOn() ? null : todayMore, onEnd: () => { if (S.nb) nbNotifAsk(); } });
}
/** після сесії на сьогодні: ще один день уроку, якщо є час і бажання */
function todayMore() {
  const tr = lastDoneOf('v') < lastDoneOf('g') ? 'v' : 'g', x = nextDay(tr) || nextDay(tr === 'g' ? 'v' : 'g'); if (!x) return null;
  return { label: 'Ще один день ' + (x.L.track === 'g' ? 'граматики' : 'лексики') + ' · ~' + estMin(dayItems(x.L, x.d)) + ' хв', fn: () => startDay(x.L, x.d) };
}
/** день уроку; на початку — до 10 карток, що вже чекають, щоб борг не ріс, навіть коли «Сьогодні» не запускають */
function startDay(L, d) {
  if (!TRY) { const sv = savedSession(dayKey(L, d)); if (sv && resumeSession(sv)) return; }
  const t = (L.track === 'g' ? 'Граматика' : 'Лексика') + ' · урок ' + L.num + ', день ' + d.n;
  const due = !TRY && C.lessons[L.id] === L && !nbOn() ? dueCards() : [], cards = due.length >= 3 ? flashItems(pickCards(due, Math.min(10, due.length))) : [];
  startSession({ title: t, label: t, resumeKey: dayKey(L, d), parts: [{ items: cards }, { key: dayKey(L, d), items: dayItems(L, d) }] });
}

function dayPath(L) {
  const nd = nextDay(L.track); const curKey = nd && nd.L.id === L.id ? dayKey(nd.L, nd.d) : null;
  return h('div', { class: 'path' }, L.days.map(d => {
    const done = isDone(L, d), cur = dayKey(L, d) === curKey, rev = d.kind === 'review';
    return h('button', { class: 'node ' + (L.track === 'v' ? 'v ' : '') + (done ? 'done ' : '') + (cur ? 'cur ' : '') + (rev ? 'rev' : ''), title: d.title, 'aria-label': 'День ' + d.n + ': ' + d.title + (done ? ' (пройдено)' : ''), onclick: () => startDay(L, d) },
      h('span', { class: 'dot' }, done ? icon('check') : rev ? icon('redo') : String(d.n)), h('span', { class: 'lbl' }, cur ? 'зараз' : rev ? 'повтор' : done ? '' : '\u00a0'));
  }));
}
function calendarRow(name, st) {
  const cells = []; for (let i = 13; i >= 0; i--) { const d = addDays(today(), -i); cells.push(h('i', { class: (dayOn(st, d) ? 'on' : '') + (i === 0 ? ' today' : ''), title: fmtDate(d) })); }
  return [h('span', { class: 'nm' }, name), ...cells, h('span', { class: 'n' }, st ? streakOf(st) : '—')];
}

/* ---------- розклад занять: вт 17:00 граматика, ср 17:00 лексика ----------
   Перенесення: S.moves['YYYY-MM-DD|g'] = { to:'YYYY-MM-DDTHH:MM' | off:true | reg:true, ts, by }.
   Ключ — день і трек звичайного заняття. Діма й Наташа бачать перенесення одне одного (діє найновіше).
   S.classLog — історія змін. */
const CLASSES = [[2, 'g'], [3, 'v']];
const CLASS_TIME = [17, 0];
const TR_NAME = { g: 'Граматика', v: 'Лексика' };
const hm = d => pad(d.getHours()) + ':' + pad(d.getMinutes());
const fmtWhen = d => UA_DAYS[d.getDay()] + ', ' + d.getDate() + ' ' + UA_MONTHS[d.getMonth()] + ' о ' + hm(d);
const fmtShort = d => UA_DAYS[d.getDay()] + ' ' + fmtDate(dstr(d)) + ' ' + hm(d);
function parseLocal(s) { const [a, b] = s.split('T'); const [y, m, d] = a.split('-').map(Number); const [H, M] = (b || '0:0').split(':').map(Number); return new Date(y, m - 1, d, H, M); }
function allMoves() {
  const out = {};
  editorStates().map(st => st.moves).forEach(m => Object.entries(m || {}).forEach(([k, v]) => { if (!out[k] || (v.ts || 0) > (out[k].ts || 0)) out[k] = v; }));
  return out;
}
function allClassLog() {
  const lg = {};
  editorStates().map(st => st.classLog).forEach(a => (a || []).forEach(e => { lg[e.ts + '|' + e.slot] = e; }));
  return Object.values(lg).sort((x, y) => y.ts - x.ts);
}
/** усі звичайні заняття між двома датами (YYYY-MM-DD) з урахуванням перенесень */
function classSlots(from, to) {
  const mv = allMoves(), out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const base = parseLocal(d + 'T' + pad(CLASS_TIME[0]) + ':' + pad(CLASS_TIME[1]));
    const c = CLASSES.find(x => x[0] === base.getDay()); if (!c) continue;
    const key = d + '|' + c[1], m = mv[key];
    const moved = m && m.to && !m.reg, off = !!(m && m.off && !m.reg);
    out.push({ key, tr: c[1], base, at: moved ? parseLocal(m.to) : base, moved, off, by: m && !m.reg ? m.by : null });
  }
  return out;
}
function nextClass() {
  const now = new Date();
  return classSlots(addDays(today(), -14), addDays(today(), 21)).filter(x => !x.off && x.at > now).sort((a, b) => a.at - b.at)[0] || null;
}
function classLesson(tr) {
  if (tr === 'g' && C.lessons[lid('g', courseNum())]) return C.lessons[lid('g', courseNum())];
  const all = lessonsOf(tr); return all[all.length - 1] || null; // крайній урок, а не той, де ти зараз на платформі
}
function warmupItems(L) {
  const mist = sample(mistakeItems(m => m.lid && m.lid[0] === L.track), 4);
  const speak = []; L.days.forEach(d => d.tasks.forEach(t => { if (t.t === 'speak') speak.push({ type: 'speak', L, task: t }); }));
  const flash = sample((L.cards || []).map(c => ({ type: 'flash', L, card: c, key: L.id + ':' + c.id, dir: 'uk' })), 3);
  /* вправи лише з днів, які вже пройдено: інакше трапляються слова, яких ще не вчили. Жодного дня — головні слова й правило уроку */
  const dn = new Set(L.days.filter(d => isDone(L, d)).map(d => d.n)); if (!dn.size) return minItems(L).concat(sample(mistakeItems(m => m.lid && m.lid[0] === L.track), 3));
  const ok = x => dn.has(x.type === 'tf' ? x.task.d : +String(x.mkey).split(':')[1]), sp = []; L.days.forEach(d => { if (dn.has(d.n)) d.tasks.forEach(t => { if (t.t === 'speak') sp.push({ type: 'speak', L, task: t }); }); });
  return sample(lessonPool(L).filter(x => x.type !== 'match' && ok(x)), 4).concat(mist, flash.filter(x => S.cards[x.key]), sample(sp, 2));
}
function whenLabel(at) {
  const t = today(), d = dstr(at);
  return d === t ? 'сьогодні о ' + hm(at) : d === addDays(t, 1) ? 'завтра о ' + hm(at) : fmtWhen(at);
}
/* ---------- «5 хвилин після заняття» (4.25): від кінця заняття до кінця наступного дня ---------- */
const AFT_KEY = 'misc:Після заняття';
function lastClass() { const now = Date.now(); return classSlots(addDays(today(), -21), today()).filter(x => !x.off && +x.at + 3600000 <= now && dstr(new Date()) <= addDays(dstr(x.at), 1)).sort((a, b) => b.at - a.at)[0] || null; }
/** 6 слів уроку, одне правило, кілька вправ і фраза вголос. Урок уже пройдено — згадуємо його слова й вправи */
function afterItems(L) {
  const speak = L.days.flatMap(d => (d.tasks || []).filter(t => t.t === 'speak')).slice(0, 1).map(t => ({ type: 'speak', L, task: t })), pool = lessonPool(L).filter(x => ['choice', 'input', 'build', 'tr'].includes(x.type)), out = [], words = minWords(L, 6);
  if (words.length >= 4) {
    words.forEach(c => out.push({ type: 'learn', L, card: c, peek: true })); out.push({ type: 'match', L, task: { t: 'match', q: 'З\'єднай слово з перекладом', pairs: words.slice(0, 5).map(c => [c.sk, c.uk]) }, min: true });
    const rd = L.days.filter(d => d.kind === 'new').flatMap(d => (d.tasks || []).filter(t => t.t === 'rule' && !t.opt && !/^(Підготовка|Домашнє завдання)/.test(t.title || '')).map(t => ({ t, d: d.n })))[0];
    if (rd) out.push({ type: 'rule', L, task: rd.t }); const near = pool.filter(x => rd && x.mkey.startsWith(L.id + ':' + rd.d + ':')), ord = ['choice', 'input', 'build', 'tr'];
    out.push(...ord.map(t => sample(near.filter(x => x.type === t), 1)[0] || sample(pool.filter(x => x.type === t), 1)[0]).filter(Boolean).map(x => Object.assign({}, x, { min: true })));
  } else {
    out.push(...sample((L.cards || []).filter(c => c.core !== false && S.cards[L.id + ':' + c.id]), 6).map(c => ({ type: 'flash', L, card: c, key: L.id + ':' + c.id, dir: 'uk' })), ...sample(pool, 5));
  }
  return out.concat(speak);
}
function afterCard() {
  if (!onCourse() || nbOn()) return null; const c = lastClass(); if (!c || (S.news && S.news.aft === c.key)) return null; const L = classLesson(c.tr); if (!L) return null;
  const sv = savedSession(AFT_KEY), its = afterItems(L), same = dstr(c.at) === today();
  const start = () => { if (sv && resumeSession(sv)) return; track('aft', { id: L.id }); startSession({ title: 'Нове закріплено', label: 'Після заняття', parts: [{ items: its }], onEnd: () => { S.news = Object.assign({}, S.news, { aft: c.key }); save(); } }); };
  return h('div', { class: 'card mincard' }, h('div', { class: 'spread', style: 'align-items:flex-start' }, h('div', { class: 'col', style: 'gap:2px' }, h('span', { class: 'kicker' + (c.tr === 'v' ? ' v' : '') }, (same ? 'Після заняття' : 'Після вчорашнього') + ' · ' + TR_NAME[c.tr].toLowerCase()), h('h3', null, '5 хвилин, поки не забулося')), h('button', { class: 'link small', type: 'button', onclick: () => { S.news = Object.assign({}, S.news, { aft: c.key }); save(); render(); } }, 'сховати')),
    h('p', { class: 'small muted' }, 'Слова, правило й кілька вправ з уроку ' + L.num + ' «', h('span', { lang: 'sk' }, L.title), '».'),
    h('button', { class: 'btn blue wide', type: 'button', onclick: start }, '~' + estMin(its) + ' хв · ' + (sv ? 'Продовжити' : 'Почати')),
    h('div', { class: 'row wrap', style: 'gap:14px' }, h('button', { class: 'link small', type: 'button', onclick: () => myCardDialog() }, '+ Слово із заняття'), c.tr === 'v' && canEdit() ? h('a', { class: 'small b', href: '#add' }, 'Додати новий урок лексики') : null));
}
const moveBtn = () => canEdit() ? h('button', { class: 'link small', onclick: () => moveDialog() }, 'перенести') : null;
function classCard() {
  const c = nextClass(); if (!c) return null;
  const movedNote = c.moved ? h('span', { class: 'tiny muted' }, 'перенесено з ' + fmtShort(c.base) + (c.by ? ' · ' + NAMES[c.by] : '')) : null;
  const hrs = (c.at - new Date()) / 36e5;
  if (hrs > 30) return h('div', { class: 'soft spread' }, h('div', { class: 'col', style: 'gap:0' }, h('span', null, h('span', { class: 'b' }, 'Наступне заняття: '), TR_NAME[c.tr].toLowerCase() + ', ' + fmtWhen(c.at)), movedNote), moveBtn());
  const L = classLesson(c.tr);
  if (L && !nbOn() && behindBy(c.tr) > BEHIND) return minCard(c, L, movedNote);
  return h('div', { class: 'card' }, h('div', { class: 'spread', style: 'align-items:flex-start' }, h('div', { class: 'col', style: 'gap:2px' }, h('span', { class: 'kicker' + (c.tr === 'v' ? ' v' : '') }, 'Заняття ' + whenLabel(c.at)), h('h3', null, TR_NAME[c.tr] + (L ? ' · урок ' + L.num + ': ' + L.title : '')), movedNote), moveBtn()),
    h('p', { class: 'small muted' }, 'Розминка перед заняттям: вправи цього уроку, твої помилки, кілька слів і фраза вголос. ~5 хв.'),
    L ? h('button', { class: 'btn ghost wide', onclick: () => startSession({ title: 'Розминку пройдено', parts: [{ items: shuffle(warmupItems(L)) }] }) }, 'Розминка') : null);
}
/* ---------- «Мінімум до заняття»: хто більше ніж на 3 уроки позаду, у день перед заняттям бачить головне з уроку курсу ----------
   Слова тут лише показуються: у картки вони підуть, коли людина дійде до цього уроку. Помилки в «Помилки» не йдуть. */
function minWords(L, n) {
  const tx = ((L.text && L.text.paras) || []).map(p => strip(p.sk)).join(' '), ord = [...new Set(L.days.flatMap(d => (d.tasks || []).filter(t => t.t === 'learn').flatMap(t => t.cards || [])))];
  const list = ord.map(id => cardById(L, id)).filter(c => c && c.core !== false && !(S.cards[L.id + ':' + c.id] && cardLvl(S.cards[L.id + ':' + c.id]) >= 3));
  /* головні — ті, що справді звучать у тексті уроку */
  const cnt = c => { const w = strip(String(c.sk).split(/[\/,(]/)[0]).split(' ').filter(x => x.length > 2 && x !== 'sa').map(x => x.slice(0, Math.max(3, x.length - 2)))[0]; return w ? tx.split(w).length - 1 : 0; };
  const seen = new Set();
  return list.map((c, i) => [c, cnt(c), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(x => x[0]).filter(c => { const u = String(c.uk).toLowerCase(); return seen.has(u) ? false : seen.add(u); }).slice(0, n);
}
function minItems(L) {
  const nw = L.days.filter(d => d.kind === 'new'), out = [];
  const rules = nw.flatMap(d => (d.tasks || []).map(t => ({ t, d: d.n }))).filter(x => x.t.t === 'rule' && !x.t.opt && !/^(Підготовка|Домашнє завдання)/.test(x.t.title || '')).slice(0, 2);
  const words = minWords(L, 12), half = words.length > 7 ? [words.slice(0, 6), words.slice(6)] : [words];
  half.forEach(w => { w.forEach(c => out.push({ type: 'learn', L, card: c, peek: true })); if (w.length > 2) out.push({ type: 'match', L, task: { t: 'match', q: 'З\'єднай слово з перекладом', pairs: w.map(c => [c.sk, c.uk]) }, min: true }); });
  const ease = { choice: 0, input: 1, build: 2, tr: 3 }, seen = new Set();
  const pool = n => lessonPool(L).filter(x => x.type in ease && !seen.has(x.mkey) && (!n || x.mkey.startsWith(L.id + ':' + n + ':'))).sort((a, b) => ease[a.type] - ease[b.type]);
  const add = (list, n) => list.slice(0, n).forEach(x => { seen.add(x.mkey); out.push(Object.assign({}, x, { min: true })); });
  rules.forEach(r => { out.push({ type: 'rule', L, task: r.t }); add(pool(r.d), 5); });
  if (canSay()) out.push(...audPool(L).slice(0, 1).map(audItem).map(x => Object.assign(x, { min: true })));
  /* ще кілька вправ, де треба писати чи складати; усього до 14, щоб лишався саме мінімум */
  const nEx = () => out.filter(x => x.type in ease && !isAud(x)).length, more = pool().sort((a, b) => (a.type === 'choice') - (b.type === 'choice')); while (more.length && nEx() < 14 && estSec(out) < 540) { const x = more.shift(); seen.add(x.mkey); out.splice(out.length - (canSay() ? 1 : 0), 0, Object.assign({}, x, { min: true })); }
  return out;
}
function minCard(c, L, movedNote) {
  const nd = nextDay(c.tr), its = minItems(L), nw = its.filter(x => x.type === 'learn').length, done = S.news && S.news.mind === c.key, sv = savedSession('misc:Мінімум до заняття');
  const start = () => { if (sv && resumeSession(sv)) return; track('min', { id: L.id }); startSession({ title: 'Мінімум до заняття пройдено', label: 'Мінімум до заняття', parts: [{ items: its }], onEnd: () => { S.news = Object.assign({}, S.news, { mind: c.key }); } }); };
  return h('div', { class: 'card mincard' }, h('div', { class: 'spread', style: 'align-items:flex-start' }, h('div', { class: 'col', style: 'gap:2px' }, h('span', { class: 'kicker' + (c.tr === 'v' ? ' v' : '') }, 'Заняття ' + whenLabel(c.at)), h('h3', null, 'Мінімум до заняття'), movedNote), moveBtn()),
    h('p', { class: 'small' }, (c.tr === 'g' ? 'Курс' : 'Лексика курсу') + ' на ' + L.num + '-му уроці, ти на ' + nd.L.num + '-му. ', h('span', { class: 'muted' }, 'Тут лише головне з уроку «', h('span', { lang: 'sk' }, L.title), '»: ' + nw + ' ' + plural(nw, 'слово', 'слова', 'слів') + ', правило й кілька вправ, щоб заняття було зрозумілим.')),
    h('button', { class: 'btn' + (done ? ' ghost' : ' blue') + ' wide', onclick: start }, done ? 'Пройдено ✓ · Повторити' : '~' + estMin(its) + ' хв · ' + (sv ? 'Продовжити' : 'Почати')));
}
function setMove(slot, val, what) {
  S.moves = S.moves || {}; S.classLog = S.classLog || [];
  const prev = slot.off ? 'не буде' : fmtShort(slot.at);
  S.moves[slot.key] = Object.assign({ ts: Date.now(), by: PROFILE }, val);
  S.classLog.push({ ts: Date.now(), by: PROFILE, slot: slot.key, tr: slot.tr, from: prev, to: what });
  S.classLog = S.classLog.slice(-300);
  save(); render(); toast(TR_NAME[slot.tr] + ': ' + what);
}
function moveDialog(pickKey) {
  if (!canEdit()) { toast('Переносити заняття може лише Діма'); return; }
  const now = new Date();
  const slots = classSlots(addDays(today(), -14), addDays(today(), 28)).filter(x => x.at > now || x.base > now || (x.off && x.base > addDaysDate(now, -1)));
  if (!slots.length) { toast('Немає найближчих занять'); return; }
  let cur = slots.find(x => x.key === pickKey) || slots.find(x => !x.off) || slots[0];
  const sel = h('select', { class: 'txt', 'aria-label': 'Яке заняття' }, slots.map(x => h('option', { value: x.key, selected: x === cur }, TR_NAME[x.tr] + ' · ' + fmtShort(x.base) + (x.off ? ' → не буде' : x.moved ? ' → ' + fmtShort(x.at) : ''))));
  const dIn = h('input', { type: 'date', class: 'txt', 'aria-label': 'Нова дата' });
  const tIn = h('input', { type: 'time', class: 'txt', step: 300, 'aria-label': 'Новий час' });
  const fill = () => { cur = slots.find(x => x.key === sel.value); dIn.value = dstr(cur.at); tIn.value = hm(cur.at); };
  sel.onchange = fill; fill();
  const body = h('div', { class: 'col', style: 'gap:10px' },
    h('label', { class: 'col small b', style: 'gap:4px' }, 'Яке заняття', sel),
    h('div', { class: 'row', style: 'gap:8px' }, h('label', { class: 'col small b grow', style: 'gap:4px' }, 'Нова дата', dIn), h('label', { class: 'col small b', style: 'gap:4px;width:120px' }, 'Час', tIn)),
    h('p', { class: 'tiny muted', style: 'margin:0' }, 'Перенесення побачите обоє. Звичайний час — вт і ср о ' + pad(CLASS_TIME[0]) + ':' + pad(CLASS_TIME[1]) + '.'),
    h('button', { class: 'link small', style: 'align-self:flex-start', onclick: () => { closeDialog(); historyDialog(); } }, 'Історія занять'));
  const btns = [['Скасувати', () => { }, 'ghost'], ['Заняття не буде', () => setMove(cur, { off: true }, 'не буде'), 'ghost']];
  btns.push(['Звичайний час', () => { if (!cur.moved && !cur.off) { toast('Це заняття й так у звичайний час'); return false; } setMove(cur, { reg: true }, fmtShort(cur.base) + ' (звичайний час)'); }, 'ghost']);
  btns.push(['Зберегти', () => {
    if (!dIn.value || !tIn.value) { toast('Вкажи дату й час'); return false; }
    const to = dIn.value + 'T' + tIn.value, at = parseLocal(to);
    if (at < new Date(Date.now() - 36e5)) { toast('Цей час уже минув'); return false; }
    if (to === dstr(cur.base) + 'T' + hm(cur.base)) return setMove(cur, { reg: true }, fmtShort(cur.base) + ' (звичайний час)');
    setMove(cur, { to }, fmtShort(at));
  }]);
  dialog('Перенести заняття', body, btns);
}
function addDaysDate(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function historyDialog() {
  const now = new Date();
  const seen = [S].concat(editorStates()).flatMap(st => Object.keys(st.sessions || {})).sort();
  const from = !seen.length ? today() : seen[0] > addDays(today(), -182) ? seen[0] : addDays(today(), -182);
  const past = classSlots(from, today()).filter(x => (x.off ? x.base : x.at) <= now).reverse();
  const log = allClassLog();
  const body = h('div', { class: 'col', style: 'gap:14px' },
    h('div', { class: 'col', style: 'gap:6px' }, h('h3', { style: 'margin:0' }, 'Проведені заняття'),
      past.length ? h('ul', { class: 'small', style: 'margin:0;padding-left:20px;line-height:1.6' }, past.map(x => h('li', null, h('span', { class: 'b' }, TR_NAME[x.tr]), ' · ', x.off ? fmtShort(x.base) + ' — не було' : fmtShort(x.at), x.moved ? h('span', { class: 'muted' }, ' (замість ' + fmtShort(x.base) + ')') : null))) : h('p', { class: 'small muted', style: 'margin:0' }, 'Поки немає.')),
    h('div', { class: 'col', style: 'gap:6px' }, h('h3', { style: 'margin:0' }, 'Зміни розкладу'),
      log.length ? h('ul', { class: 'small', style: 'margin:0;padding-left:20px;line-height:1.6' }, log.map(e => h('li', null, h('span', { class: 'muted' }, fmtDate(dstr(new Date(e.ts))) + ' · ' + (NAMES[e.by] || '') + ': '), TR_NAME[e.tr] + ': ' + e.from + ' → ' + e.to))) : h('p', { class: 'small muted', style: 'margin:0' }, 'Перенесень ще не було.')),
    h('p', { class: 'tiny muted', style: 'margin:0' }, 'Список рахується від першого дня на платформі: звичайні заняття за розкладом плюс усі перенесення й скасування. ' + 'До 23.11.2026 у платформі стояв час 17:30 — це було помилкою, насправді заняття о 17:00.'));
  dialog('Історія занять', body, (canEdit() ? [['Перенести заняття', () => { setTimeout(() => moveDialog(), 0); }, 'ghost']] : []).concat([['Закрити', () => { }]]));
}
/** скільки карток чекає понад те, що вже є в сесії на сьогодні */
function cardsLeftCard(doneToday, parts) {
  const all = dueCards(); const inSession = doneToday ? 0 : ((parts.find(p => p.ico === 'o') || {}).items || []).length;
  const left = all.length - inSession; if (left <= 0) return null;
  const n = Math.min(20, all.length);
  return moreRow('cardrow', 'Картки', left + ' ' + plural(left, 'чекає', 'чекають', 'чекають') + ' на повтор · ~' + Math.max(1, Math.round(n * 15 / 60)) + ' хв', 'Повторити ' + n, () => startSession({ title: 'Картки повторено', label: 'Картки', resumeKey: 'misc:Картки', parts: [{ items: flashItems(pickCards(dueCards(), 20)) }] }));
}
/** плитка вогника: ім'я (обрізається), кнопка сховати/показати для адміна, число днів */
function streakTile(id, st, act) {
  const n = st ? streakOf(st) : null;
  return h('div', { class: 'streak' + (id === PROFILE ? ' me' : '') },
    h('div', { class: 'top' }, h('span', { class: 'nm', title: NAMES[id] }, NAMES[id]), act ? h('button', { class: 'shide', type: 'button', title: act === 'hide' ? 'Сховати з головної' : 'Показати на головній', 'aria-label': (act === 'hide' ? 'Сховати вогник: ' : 'Показати вогник: ') + NAMES[id], onclick: () => hideStreak(id, act === 'hide') }, icon(act === 'hide' ? 'eyeoff' : 'eye')) : null),
    h('div', { class: 'val' }, icon('flame'), h('span', { class: 'n' }, n === null ? '—' : n + ' ' + plural(n, 'день', 'дні', 'днів'))));
}
function hideStreak(id, on) {
  S.settings.hide = ((S.settings.hide || []).filter(x => x !== id)).concat(on ? [id] : []); save(); render();
  toast(on ? NAMES[id] + ': вогник сховано. Показати знову — у «Ще» → «Сховані вогники».' : NAMES[id] + ': вогник знову на головній');
}
/** рядок плану сесії; «Послухай і відповідай» — окремим рядком */
function planRows(p) {
  const icn = { g: I.grammar, v: I.vocab, m: I.redo, w: I.check, o: I.cards, a: I.headphones }, cls = { m: 'o', w: 'g', a: 'g' };
  const row = (ico, label, sub, items) => h('div', { class: 'planrow' }, h('div', { class: 'ico ' + (cls[ico] || ico), html: icn[ico] || I.cards }), h('div', { class: 'col grow', style: 'gap:0;min-width:0' }, h('span', { class: 'b' }, label), sub ? h('span', { class: 'small muted' }, sub) : null), h('span', { class: 'small b muted nw' }, estMin(items) + ' хв'));
  const au = p.items.filter(isAud), rest = p.items.filter(x => !isAud(x));
  return [rest.length ? row(p.ico, p.label, p.sub, rest) : null, au.length ? row('a', 'Послухай і відповідай' + (au.length > 1 ? ' · ' + au.length + ' ' + plural(au.length, 'текст', 'тексти', 'текстів') : ''), '', au) : null];
}
/** «Скільки маєш часу?» — вибір запам'ятовується */
function minsPick() {
  const m = dayMin();
  return h('div', { class: 'mins' }, h('span', { class: 'small b muted', id: 'mins-l' }, 'Скільки маєш часу?'),
    h('div', { class: 'row', role: 'radiogroup', 'aria-labelledby': 'mins-l', style: 'gap:8px' }, MINS.map(x => h('button', { class: 'chip' + (x === m ? ' on' : ''), type: 'button', role: 'radio', 'aria-checked': x === m ? 'true' : 'false', onclick: () => { if (x === m) return; S.settings = Object.assign({}, S.settings, { mins: x }); save(); track('mins', { n: x }); const y = window.scrollY; render(); window.scrollTo(0, y); } }, x + ' хв'))));
}
/** згорнутий розділ головної: на комп'ютері відкритий, на телефоні закритий; вибір лишається на цьому пристрої */
function foldBox(id, title, sub, ...kids) {
  const k = 'fold.' + id, saved = Store.get(k, null), open = saved === null ? matchMedia('(min-width:1100px)').matches : !!saved;
  const d = h('details', { class: 'hsec fold', id: 'fold-' + id, open: open ? true : null }, h('summary', null, h('span', { class: 'col', style: 'gap:0;min-width:0' }, h('span', null, title), sub ? h('span', { class: 'tiny muted' }, sub) : null), icon('back')), h('div', { class: 'hbody' }, ...kids.flat().filter(Boolean)));
  d.addEventListener('toggle', () => { if (d.isConnected && d.open !== open) Store.set(k, d.open); });
  return d;
}
function sessionCard() {
  const flag = (S.daily || {})[today()], sv = savedToday(), doneToday = !!flag && !sv;
  const left = dueCards().length;
  if (sv) { /* незавершена: скільки лишилось і де зупинився */
    const its = sv.items.map(o => Object.assign({}, o, { L: o.L ? C.lessons[o.L] || null : null })).filter(o => !(o.type === 'readp' && !o.L));
    const sg = segOf(sv.items, sv.i), atPause = (sv.items[sv.i] || {}).type === 'pause', second = atPause || sg.p > 1;
    const rest = its.slice(atPause ? sv.i + 1 : sv.i).filter(x => !x.answered && !(sg.n > 1 && !second && x.type === 'pause')), nx = atPause ? sv.items[sv.i].nx : null;
    return h('div', { class: 'card raised sess' },
      h('div', { class: 'spread' }, h('h2', null, atPause ? 'Частину 1 пройдено' : 'Сесія на сьогодні'), h('span', { class: 'b muted small nw' }, 'ще ~' + estMin(rest) + ' хв')),
      h('p', { class: 'muted' }, atPause ? 'День зараховано. Частина 2: ' + nx.label.replace(/^[А-ЯІЇЄҐ]/, x => x.toLowerCase()) + (nx.sub ? ' · ' + nx.sub.toLowerCase() : '') + '.' : (sg.n > 1 ? 'Частина ' + sg.p + ': п' : 'П') + 'ройдено ' + sg.done + ' з ' + sg.total + ' завдань.'),
      h('button', { class: 'btn wide', onclick: startToday }, atPause ? 'Почати частину 2' : 'Продовжити · ' + sg.done + '/' + sg.total),
      h('button', { class: 'link small', type: 'button', style: 'align-self:center', onclick: () => dialog('Почати сесію заново?', h('p', null, 'Завершені дні уроків лишаться пройденими. Решта завдань складеться наново під вибраний час.'), [['Ні', () => { }, 'ghost'], ['Почати заново', () => { resetSession('today'); if (flag) { delete S.daily[today()]; save(); } render(); }, 'orange']]) }, 'Скласти заново'));
  }
  if (doneToday) {
    const m = nbOn() ? null : todayMore();
    return h('div', { class: 'card raised sess' }, h('div', { class: 'spread' }, h('h2', null, 'Сесію пройдено'), h('span', { class: 'okmark', 'aria-hidden': 'true' }, '✓')),
      h('p', { class: 'muted' }, 'На сьогодні все. Завтра платформа продовжить з наступного дня.'),
      m ? h('button', { class: 'btn ghost wide', onclick: m.fn }, m.label) : null);
  }
  const parts = todayParts(), two = parts.some(p => p.seg === 2), nDays = parts.filter(p => p.key).length;
  const nc = ((parts.find(p => p.ico === 'o') || {}).items || []).length;
  const seg = n => { const ps = parts.filter(p => p.seg === n); return ps.length ? [two ? h('div', { class: 'planh' }, h('span', null, 'Частина ' + n), h('span', null, '~' + estMin(ps.flatMap(p => p.items)) + ' хв')) : null, ...ps.flatMap(planRows)] : []; };
  return h('div', { class: 'card raised sess' },
    h('h2', null, 'Сесія на сьогодні'),
    parts.length && !nbOn() ? minsPick() : null,
    parts.length ? h('div', { class: 'plan' }, seg(1), seg(2)) : h('p', { class: 'muted' }, C.errors.length ? 'Не вдалося завантажити уроки.' : 'Усі доступні дні пройдено. Нові уроки з\'являться після додавання.'),
    parts.length ? h('p', { class: 'small muted', style: 'margin:0' }, '≈ ' + estMin(parts.flatMap(p => p.items)) + ' хв' + (left > nc && nc ? ' · ще ' + (left - nc) + ' ' + plural(left - nc, 'картка чекає', 'картки чекають', 'карток чекають') + ', по ' + nc + ' на день' : '')) : null,
    onCourse() && nDays === 1 && nextDay('g') && nextDay('v') && !nbOn() ? h('p', { class: 'tiny muted', style: 'margin:0' }, 'Тут один день уроку. Темп курсу — два: для нього обери 20 хв.') : null,
    parts.length ? h('button', { class: 'btn wide', onclick: startToday }, 'Почати') : null);
}
VIEWS.today = main => {
  const now = new Date(), nb = nbOn();
  const doneToday = !!(S.daily || {})[today()] && !savedToday();
  const g = nextDay('g'), rc = resumeCard(), far = ['g', 'v'].some(tr => behindBy(tr) > BEHIND);
  const paths = ['g', 'v'].map(tr => { const nd = nextDay(tr) || (lessonsOf(tr).length ? { L: lessonsOf(tr)[lessonsOf(tr).length - 1] } : null); if (!nd) return null; const L = nd.L; return h('div', { class: 'col', style: 'gap:8px' }, h('div', { class: 'col', style: 'gap:2px' }, h('h3', null, TR_NAME[tr] + ' · урок ' + L.num), h('a', { href: '#lesson-' + L.id, class: 'small b', lang: 'sk' }, L.title)), dayPath(L), PILOT ? h('p', { class: 'tiny muted' }, 'Пілот: будь-який день можна відкрити тапом.') : null); });
  const less = [
    ...paths,
    h('div', { class: 'soft col', style: 'gap:6px' },
      onCourse() ? h('div', { class: 'spread' }, h('span', { class: 'b' }, 'Курс зараз: ', h('span', null, 'урок ' + courseNum())), canEdit() || !CLOUD ? h('button', { class: 'link', onclick: chooseCourse }, 'змінити') : null) : null,
      h('div', { class: 'spread' }, h('span', { class: 'b' }, 'Я вчу: ', h('span', null, 'уроки з ' + focusNum() + '-го')), h('button', { class: 'link', onclick: chooseFocus }, 'змінити')),
      far ? skipRevRow() : null),
    onCourse() && g && g.L.num < courseNum() && focusNum() < courseNum() && !paceCard() ? h('div', { class: 'note spread' }, h('span', null, 'Курс уже на уроці ' + courseNum() + ', а «Сьогодні» дає урок ' + g.L.num + '.'), h('button', { class: 'btn small orange', onclick: goCourse }, 'Перейти на ' + courseNum())) : null
  ].filter(Boolean);
  const others = CLOUD && !isAdmin() ? [] : othersAll();
  /* усе, що поза сесією, — рядками з тихими кнопками: зелена кнопка на сторінці одна */
  const more = [].concat(rc || [], nb ? [] : hwRow(), nb || !doneToday ? [] : cardsLeftCard(true, []), nb ? [] : weekCard(), nb ? [] : rvTodayCard()).filter(Boolean);
  main.append(h('div', { class: 'stack' },
    h('div', { class: 'hello' }, h('div', { class: 'col', style: 'gap:2px' }, h('span', { class: 'muted b small' }, UA_WD[now.getDay()] + ', ' + now.getDate() + ' ' + UA_MONTHS[now.getMonth()]), h('h1', null, 'Привіт, ' + NAMES[PROFILE] + '!')), h('div', { class: 'row', style: 'gap:8px' }, h('button', { class: 'avatar themebtn', 'aria-label': isDark() ? 'Світла тема' : 'Темна тема', title: isDark() ? 'Світла тема' : 'Темна тема', onclick: () => setTheme(isDark() ? 'light' : 'dark'), html: isDark() ? I.sun : I.moon }), h('button', { class: 'avatar', 'aria-label': 'Змінити профіль', onclick: switchProfile }, NAMES[PROFILE][0]))),
    CLOUD && SYNC.state === 'err' ? h('div', { class: 'note' }, 'Прогрес не зберігається в базі: ' + SYNC.err + '. Зроби скриншот і надішли Дімі.') : null,
    h('div', { class: 'grid2 home' },
      h('div', { class: 'stack' },
        sessionCard(), paceCard(),
        nb ? h('p', { class: 'small muted nbhint' }, 'Це твій перший тиждень: тут лише головне. Решта розділів з\'явиться з 3-го дня занять. ', h('button', { class: 'link small', type: 'button', onclick: nbShowAll }, 'Показати все зараз')) : null,
        onCourse() ? afterCard() : null,
        onCourse() ? classCard() : null,
        more.length ? h('div', { class: 'card more' }, h('h3', null, doneToday ? 'Можна ще' : 'Окремо від сесії'), more) : null,
        less.length ? Object.assign(foldBox('less', 'Уроки', onCourse() ? 'курс на ' + courseNum() + '-му' + (g ? ', ти на ' + g.L.num + '-му' : '') : g ? 'урок ' + g.L.num : '', less)) : null
      ),
      h('div', { class: 'stack' },
        h('div', { class: 'streaks' }, [[PROFILE, S], ...othersAll().map(x => [x.id, x.st])].map(([id, st]) => streakTile(id, st, CLOUD && isAdmin() && id !== PROFILE ? 'hide' : null))),
        !Object.keys(C.lessons).length ? h('a', { class: 'card', href: '#add', style: 'text-decoration:none;color:inherit' }, h('h3', null, 'Уроків ще немає'), h('p', { class: 'small muted' }, 'Додай перший урок: розділ «Додати урок».')) : null,
        foldBox('prog', 'Прогрес', mistakeCount() ? mistakeCount() + ' ' + plural(mistakeCount(), 'помилка чекає', 'помилки чекають', 'помилок чекають') : 'слова, точність, активність',
          nb ? null : progCard(),
          h('div', { class: 'col', style: 'gap:10px' }, h('h3', null, 'Активність за 2 тижні'), h('div', { class: 'cal' }, calendarRow(NAMES[PROFILE], S), others.map(x => calendarRow(NAMES[x.id], x.st)))),
          mistakeCount() ? h('a', { class: 'card', href: '#mistakes', style: 'text-decoration:none;color:inherit' }, h('div', { class: 'spread' }, h('span', { class: 'b' }, 'Помилки до повторення'), h('span', { class: 'badge' }, mistakeCount()))) : null,
          Object.keys(C.banks).length && !nb ? h('a', { class: 'card', href: '#sent', style: 'text-decoration:none;color:inherit' }, h('div', { class: 'spread' }, h('div', { class: 'col', style: 'gap:2px' }, h('span', { class: 'b' }, 'Тренажер речень'), h('span', { class: 'small muted' }, 'Переклади українське речення словацькою · рівні 1–' + Object.keys(C.banks).length)), h('span', { class: 'ico s', html: I.sent }))) : null)
      )
    )
  ));
};
/** «Пропускати старі дні повторення» — для тих, хто далеко позаду курсу */
function skipRevRow() {
  const on = !!(S.settings && S.settings.skiprev), id = 'skiprev';
  return h('div', { class: 'spread', style: 'border-top:1px solid var(--line);padding-top:8px;gap:12px' }, h('div', { class: 'col', style: 'gap:0' }, h('label', { class: 'b', for: id }, 'Пропускати старі дні повторення'), h('span', { class: 'tiny muted' }, 'Так курс наздоганяється швидше: 5 днів на урок замість 7. Слова й помилки однаково повернуться в картках і «Помилках».')),
    h('button', { type: 'button', class: 'switch' + (on ? ' on' : ''), id, role: 'switch', 'aria-checked': on ? 'true' : 'false', onclick: () => { S.settings = Object.assign({}, S.settings, { skiprev: !on }); save(); track('skiprev', { on: on ? 0 : 1 }); const y = window.scrollY; render(); window.scrollTo(0, y); } }));
}

VIEWS.lessons = main => {
  const tile = (tr, n, topic) => {
    const L = C.lessons[lid(tr, n)];
    const p = L ? lessonProgress(L) : 0;
    return h('button', { class: 'tile ' + (L ? 'has' : 'empty') + (tr === 'g' && n === courseNum() ? ' now' : ''), onclick: () => go('lesson-' + lid(tr, n)) },
      h('span', { class: 'b' }, 'Урок ' + n), h('span', { class: 'small muted' }, L ? L.title : (topic || 'ще не додано')),
      L ? h('div', { class: 'bar' }, h('i', { style: 'width:' + Math.round(100 * p / 7) + '%' })) : h('span', { class: 'tiny' }, 'ще не додано'));
  };
  /* «Зараз»: урок, на якому ти, і урок курсу. Пройдені й далекі згорнуті, щоб не гортати */
  const mine = {}, now = [];
  ['g', 'v'].forEach(tr => { const nd = nextDay(tr), a = nd && nd.L, b = onCourse() ? classLesson(tr) : null; mine[tr] = new Set([a, b].filter(Boolean).map(L => L.num)); if (a) now.push([a, a === b ? 'ти тут, курс теж' : 'ти тут']); if (b && b !== a) now.push([b, a ? 'курс тут' : 'урок курсу']); });
  const nowRow = ([L, lab]) => h('button', { class: 'nowles' + (/^ти/.test(lab) ? '' : ' crs'), type: 'button', onclick: () => go('lesson-' + L.id) },
    h('span', { class: 'col grow', style: 'gap:2px;min-width:0' }, h('span', { class: 'kicker' + (L.track === 'v' ? ' v' : '') }, TR_NAME[L.track] + ' · урок ' + L.num), h('span', { class: 'b', lang: 'sk' }, L.title), h('span', { class: 'tiny muted' }, lab + ' · пройдено днів: ' + lessonProgress(L) + ' з ' + L.days.length)), icon('back'));
  const sect = (tr, nums, topics) => {
    const rest = nums.filter(n => !mine[tr].has(n)), L = n => C.lessons[lid(tr, n)], full = n => L(n) && lessonProgress(L(n)) >= L(n).days.length;
    const top = Math.max(0, ...mine[tr]), late = rest.filter(n => n > top && !full(n)), done = rest.filter(full), grid = a => h('div', { class: 'tiles les' }, a.map(n => tile(tr, n, topics[n])));
    /* видно пропущені уроки й два наступні, решта згорнута */
    const open = rest.filter(n => n < top && !full(n)).concat(late.slice(0, 2)), next = late.slice(2);
    return [h('h2', null, TR_NAME[tr]), open.length ? grid(open) : null,
      done.length ? foldBox('les-done-' + tr, 'Пройдені', done.length + ' ' + plural(done.length, 'урок', 'уроки', 'уроків'), grid(done)) : null,
      next.length ? foldBox('les-next-' + tr, 'Попереду', next.length + ' ' + plural(next.length, 'урок', 'уроки', 'уроків'), grid(next)) : null];
  };
  main.append(h('div', { class: 'stack' }, h('h1', null, 'Уроки'),
    now.length ? h('div', { class: 'nowlist' }, now.map(nowRow)) : null,
    h('p', { class: 'muted small' }, 'Можна відкрити будь-який урок і день, навіть якщо попередні не пройдені.'),
    ...sect('g', Array.from({ length: 35 }, (_, i) => i + 1), G_TOPICS),
    ...sect('v', [...new Set(V_NUMS.concat(Object.values(C.lessons).filter(L => L.track === 'v').map(L => L.num)))].sort((x, y) => x - y), V_TOPICS)));
};

VIEWS.lesson = (main, id) => {
  const L = C.lessons[id];
  const back = h('a', { href: '#lessons', class: 'small b' }, '← Усі уроки');
  if (!L) {
    main.append(h('div', { class: 'stack' }, back, h('h1', null, 'Урок ще не додано'), h('p', { class: 'muted' }, 'Урок додається через «Додати урок»: інструкція й шаблон для безкоштовного чату Claude там же.')));
    return;
  }
  main.append(h('div', { class: 'stack' }, back,
    h('div', { class: 'col', style: 'gap:4px' }, h('span', { class: 'kicker' + (L.track === 'v' ? ' v' : '') }, (L.track === 'g' ? 'Граматика' : 'Лексика') + ' · урок ' + L.num), h('h1', { lang: 'sk' }, L.title), h('p', { class: 'muted' }, L.topic), L.source ? h('p', { class: 'tiny muted' }, L.source) : null),
    h('div', { class: 'card' }, dayPath(L)),
    h('div', { class: 'card' }, h('h3', null, 'Дні уроку'), h('div', { class: 'list' }, L.days.map(d => h('div', { class: 'dayrow' },
      h('div', { class: 'col grow', style: 'gap:0' }, h('span', { class: 'b' }, 'День ' + d.n + ' · ' + d.title), h('span', { class: 'small muted' }, isDone(L, d) ? 'пройдено ' + fmtDate(S.done[dayKey(L, d)]) : d.kind === 'review' ? 'повторення: ' + Math.round((1 - oldShare()) * 100) + '% цей урок, ' + Math.round(oldShare() * 100) + '% минулі' : 'новий матеріал')),
      h('button', { class: 'btn small ' + (d === L.days.find(x => !isDone(L, x)) ? '' : 'ghost'), onclick: () => startDay(L, d) }, isDone(L, d) ? 'Ще раз' : 'Почати'))))),
    (L.cheats || []).length ? h('div', { class: 'card' }, h('h3', null, 'Шпаргалки'), h('div', { class: 'row wrap' }, L.cheats.map(c => h('a', { class: 'chip', href: '#cheat-' + L.id + '-' + c.id }, c.title)))) : null,
    L.text ? h('a', { class: 'card', href: '#read-' + L.id, style: 'text-decoration:none;color:inherit' }, h('div', { class: 'spread' }, h('span', { class: 'b' }, 'Текст: ', h('span', { lang: 'sk' }, L.text.title)), icon('book'))) : null,
    writeCard(L),
    eslovakCard(L),
    h('div', { class: 'row wrap' }, h('button', { class: 'btn ghost small', onclick: () => dialog('Скинути прогрес уроку?', h('p', null, 'Усі 7 днів уроку ' + L.num + ' знову стануть непройденими. Слова цього уроку зникнуть з карток, а його завдання — з «Помилок». «Мої слова» залишаться.'), [['Скасувати', () => { }, 'ghost'], ['Скинути', () => { resetLesson(L); save(); render(); toast('Урок ' + L.num + ' скинуто: дні, картки й помилки'); }, 'orange']]) }, 'Перезапустити урок'))
  ));
};

/** додати своє слово (з будь-якого місця). Повертає id */
function addMyCard(sk, uk, ex) {
  const id = 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4); S.mycards = S.mycards || {};
  S.mycards[id] = { sk, uk, ex: ex || '', ts: Date.now() };
  S.cards['my:' + id] = { b: 0, due: today(), lt: Date.now(), t: Date.now() };
  return id;
}
const normW = x => String(x || '').trim().toLowerCase().replace(/[.!?…,;:]+$/, '').replace(/\s+/g, ' ');
/** таке слово вже є в «Моїх словах» або в картках якогось уроку? */
function myCardDup(sk) {
  const w = normW(sk); if (!w) return null;
  const mine = Object.entries(S.mycards || {}).find(([, c]) => !c.gone && normW(c.sk) === w); if (mine) return { mine: true, id: mine[0] };
  for (const L of Object.values(C.lessons)) { const c = (L.cards || []).find(c => normW(c.sk) === w); if (c) return { L, c }; }
  return null;
}
/** форма «Додати своє слово» / «Виправити»: сторінка «Картки», «Фрази» */
function myCardDialog(init, editId) {
  const sk = h('input', { class: 'txt', lang: 'sk', value: (init && init.sk) || '', placeholder: 'Словацькою, наприклад: kocúr', 'aria-label': 'Слово чи фраза словацькою', autocomplete: 'off' });
  const uk = h('input', { class: 'txt', value: (init && init.uk) || '', placeholder: 'Переклад, наприклад: кіт', 'aria-label': 'Переклад', autocomplete: 'off' });
  const ex = h('input', { class: 'txt', lang: 'sk', value: (init && init.ex) || '', placeholder: 'Приклад (необов\'язково): Náš kocúr spí.', 'aria-label': 'Приклад речення', autocomplete: 'off' });
  const warn = h('p', { class: 'tiny muted', style: 'margin:0', hidden: true });
  const upd = () => { const d = myCardDup(sk.value); const other = d && !(d.mine && d.id === editId); warn.hidden = !other; if (other) warn.textContent = d.mine ? 'Таке слово вже є в «Моїх словах».' : 'Це слово вже є в картках уроку ' + d.L.num + ' («' + d.c.uk + '»). Можна додати й до своїх.'; };
  sk.addEventListener('input', upd); upd();
  const ok = () => {
    const a = sk.value.trim(), b = uk.value.trim(); if (!a || !b) { toast('Заповни слово й переклад'); (a ? uk : sk).focus(); return false; }
    const d = myCardDup(a); if (d && d.mine && d.id !== editId) { toast('«' + a + '» уже є в «Моїх словах»'); return false; }
    if (editId) { S.mycards[editId] = Object.assign({}, S.mycards[editId], { sk: a, uk: b, ex: ex.value.trim(), ts: Date.now() }); save(); render(); toast('Збережено'); return; }
    addMyCard(a, b, ex.value.trim()); save(); track('myc', { w: a, uk: b, src: init && init.src || 'cards' }); render(); toast('Додано в «Мої слова»: повтор сьогодні ввечері');
  };
  [sk, uk, ex].forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (ok() !== false) closeDialog(); } }));
  dialog(editId ? 'Виправити слово' : 'Додати своє слово', h('div', { class: 'col', style: 'gap:10px' }, sk, diaBar(sk), uk, ex, warn,
    editId ? null : h('p', { class: 'tiny muted', style: 'margin:0' }, 'Слово піде в «Мої слова» й повторюватиметься як інші картки: перший раз — завтра.')),
    [['Скасувати', () => { }, 'ghost'], [editId ? 'Зберегти' : 'Додати', ok]]);
}
/** одноразово (прохання Діми, 28.11.2026): у Діми й Наташі скинути все з уроків після 10-го. Уроки 1–10 не чіпаємо */
/** урок доповнили новими словами вже після того, як день пройдено: додаємо їх у картки як нові (до 15 за раз) */
function syncNewCards() {
  if (!S || !S.cards || !S.done) return 0;
  /* не більше 15 на день, щоб картки не завалило, якщо доповнених слів багато */
  const mark = S.news && S.news.snc && S.news.snc.d === today() ? S.news.snc.n || 0 : 0;
  const cap = 15 - mark; if (cap <= 0) return 0;
  let n = 0;
  for (const L of Object.values(C.lessons || {})) {
    for (const d of L.days || []) {
      if (n >= cap) break;
      if (!isDone(L, d)) continue;
      for (const t of d.tasks || []) {
        if (t.t !== 'learn') continue;
        for (const id of t.cards || []) {
          if (n >= cap) break;
          const k = L.id + ':' + id, c = (L.cards || []).find(x => x.id === id);
          if (S.cards[k] || !c || (c.core === false && !extraOn())) continue;
          S.cards[k] = { b: 0, due: today(), t: Date.now() }; n++;
        }
      }
    }
  }
  if (n) { S.news = Object.assign({}, S.news, { snc: { d: today(), n: mark + n } }); save(); toast('Нові слова з доповнених уроків: ' + n + '. Вони вже в картках.'); }
  return n;
}
function cut10() {
  if (!['dima', 'natasha'].includes(PROFILE) || (S.news && S.news.cut10)) return;
  let n = 0;
  const sv = savedSession('today'); if (sv && (sv.items || []).some(it => { const L = C.lessons[it.L]; return L && L.num > 10; })) resetSession('today');
  Object.values(C.lessons).filter(L => L.num > 10).forEach(L => {
    if (L.days.some(d => S.done[dayKey(L, d)]) || Object.keys(S.cards).some(k => k.split(':')[0] === L.id) || Object.values(S.mistakes).some(m => m && m.lid === L.id)) n++;
    resetLesson(L);
  });
  if ((S.focus || 1) > 10) S.focus = 10;
  S.news = Object.assign({}, S.news, { cut10: today() }); save(); track('cut10', { n });
  if (n) toast('Уроки після 10-го скинуто: ' + n);
}
/** перезапуск уроку: дні, картки (з позначкою для інших пристроїв), помилки й незавершені сесії цього уроку */
function resetLesson(L) {
  const now = Date.now();
  L.days.forEach(d => delete S.done[dayKey(L, d)]);
  S.reset = S.reset || {}; S.reset[L.id] = now;
  S.rcards = S.rcards || {}; S.rcards[L.id] = now;
  Object.keys(S.cards).forEach(k => { if (k.split(':')[0] === L.id) delete S.cards[k]; });
  Object.keys(S.mistakes).forEach(k => { const m = S.mistakes[k]; if (m && m.lid === L.id) delete S.mistakes[k]; });
  savedList().forEach(x => { if (x.resumeKey !== 'today' && (x.items || []).some(it => it.L === L.id)) dropSession(x.resumeKey); });
}
/** згорнутий список слів: самі рядки створюються лише коли його відкрили (на телефоні сторінка була на сотню екранів). Відкриті списки пам'ятаємо до закриття застосунку */
const WF_OPEN = new Set();
function wordFold(id, title, sub, body) {
  const box = h('div', { class: 'hbody' }), d = h('details', { class: 'hsec wfold', id: 'wf-' + id, open: WF_OPEN.has(id) ? true : null }, h('summary', null, h('span', { class: 'col', style: 'gap:0;min-width:0' }, h('span', null, title), h('span', { class: 'tiny muted' }, sub)), icon('back')), box);
  const fill = () => { if (d.open && !box.firstChild) box.append(body()); }; fill();
  d.addEventListener('toggle', () => { if (!d.isConnected) return; WF_OPEN[d.open ? 'add' : 'delete'](id); fill(); });
  return d;
}
VIEWS.cards = main => {
  const due = dueCards();
  const mine = Object.keys(S.cards).map(cardFromKey).filter(Boolean);
  const total = uniqWords(mine.filter(cardActive)).length, nExtra = uniqWords(mine.filter(x => x.L.id !== 'my' && isExtra(x.c))).length;
  main.append(h('div', { class: 'stack' }, h('div', { class: 'spread' }, h('h1', null, 'Картки'), h('a', { class: 'btn ghost small', href: '#dict' }, icon('search'), ' Словник')),
    (() => {
      const nNew = due.filter(x => cardLvl(S.cards[x.key]) === 0).length, nHard = due.filter(x => hardCard(S.cards[x.key])).length, nRep = due.length - nNew - nHard;
      const parts = [nRep ? nRep + ' на повтор' : '', nNew ? nNew + ' ' + plural(nNew, 'нове', 'нових', 'нових') : '', nHard ? nHard + ' ' + plural(nHard, 'важке', 'важких', 'важких') : ''].filter(Boolean);
      const mode = cardMode();
      const seg = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Режим карток' }, [['mix', 'Змішано'], ['rec', 'Впізнати'], ['w', 'Написати']].map(([k, t]) =>
        h('button', { type: 'button', role: 'radio', 'aria-checked': mode === k ? 'true' : 'false', class: mode === k ? 'on' : '', onclick: () => { S.settings = Object.assign({}, S.settings, { cmode: k }); save(); render(); } }, t)));
      const modeTip = { mix: 'Нові слова — впізнати, знайомі — часом написати самому.', rec: 'Бачиш слово — згадуєш переклад або навпаки.', w: 'Пишеш словацьке слово сам. Пропущена риска — «майже», без покарання.' }[mode];
      return h('div', { class: 'card raised', style: 'gap:12px' }, h('div', { class: 'spread' }, h('h2', null, 'На сьогодні'), h('span', { class: 'badge' }, due.length)),
        parts.length ? h('span', { class: 'small muted' }, parts.join(' · ')) : h('span', { class: 'small muted' }, 'Усе повторено. Нові слова з\'являться після днів уроків.'),
        seg, h('span', { class: 'tiny muted', style: 'margin-top:-4px' }, modeTip),
        h('button', { class: 'btn wide', disabled: !due.length, onclick: () => startSession({ title: 'Картки повторено', parts: [{ items: flashItems(pickCards(due, 20)) }] }) }, due.length ? 'Повторити' : 'Поки нічого'));
    })(),
    (() => {
      const hard = Object.keys(S.cards).filter(k => hardCard(S.cards[k])).map(cardFromKey).filter(Boolean).sort((x, y) => (S.cards[y.key].l || 0) - (S.cards[x.key].l || 0));
      if (!hard.length) return null;
      return h('div', { class: 'card hardw', style: 'gap:10px' }, h('div', { class: 'spread' }, h('h3', null, 'Важкі слова'), h('span', { class: 'badge' }, hard.length)),
        h('span', { class: 'small muted' }, 'Ті, які ти забував(-ла) 3+ рази. Окремо й коротко' + (aiOn() ? ', з асоціацією від ШІ.' : ', зі своєю асоціацією.')),
        h('div', { class: 'row wrap', style: 'gap:6px' }, hard.slice(0, 3).map(x => h('span', { class: 'chip', lang: 'sk' }, x.c.sk)), hard.length > 3 ? h('span', { class: 'chip' }, '+' + (hard.length - 3)) : null),
        h('button', { class: 'btn ghost', onclick: () => startSession({ title: 'Важкі слова повторено', label: 'Важкі слова', parts: [{ items: flashItems(shuffle(hard).slice(0, 20)).map(x => Object.assign(x, { practice: !cardIsDue(S.cards[x.key]) })) }] }) }, 'Тренувати'));
    })(),
    h('div', { class: 'card' }, h('div', { class: 'spread wrap', style: 'gap:10px' }, h('div', { class: 'col', style: 'gap:2px;min-width:0' }, h('h3', null, 'Своє слово'), h('span', { class: 'small muted' }, 'Почув на занятті чи в місті — додай одразу, без сесії.')), h('button', { class: 'btn ghost small nw', onclick: () => myCardDialog() }, h('span', { class: 'row', style: 'gap:6px' }, icon('plus'), 'Додати слово')))),
    foldBox('cards-opt', 'Як повторюються картки', 'шкала повторень, додаткові слова, нагадування',
    h('div', { class: 'col', style: 'gap:10px' }, h('span', { class: 'lbl' }, 'Коли слово повернеться'),
      h('div', { class: 'tline' }, ['сьогодні', 'завтра', '3 дні', 'тиждень', '2 тижні', 'місяць'].map(t => h('span', null, h('i'), t))),
      h('span', { class: 'tiny muted' }, 'Нове слово спершу двічі за сесію, потім завтра. «Легко» — далі за шкалою, «Важко» — повернеться скоро, «Забув» — назад на 2 кроки, а не з нуля.')),
    h('div', { class: 'row', style: 'gap:12px' },
      h('div', { class: 'col grow', style: 'gap:2px' }, h('b', null, 'Додаткові слова'), h('span', { class: 'tiny muted' }, 'Рідкісні й книжні слова з уроків' + (nExtra ? ' (у тебе ' + nExtra + ')' : '') + '. Вони є в завданнях, але в повтори йдуть, лише якщо ввімкнути. Однакові слова з різних уроків повторюються як одне.')),
      h('button', { class: 'switch' + (extraOn() ? ' on' : ''), role: 'switch', 'aria-checked': extraOn() ? 'true' : 'false', 'aria-label': 'Додаткові слова в повторах', onclick: () => { S.settings = Object.assign({}, S.settings, { extra: !extraOn() }); save(); if (typeof ntSync === 'function') ntSync(); track('xw', { on: extraOn() ? 1 : 0 }); render(); toast(extraOn() ? 'Додаткові слова повторюються разом з основними' : 'Додаткові слова більше не йдуть у повтори'); } })),
    CLOUD ? h('div', { class: 'row', style: 'gap:12px' },
      h('div', { class: 'col grow', style: 'gap:2px' }, h('b', null, 'Нагадати ввечері'), h('span', { class: 'tiny muted' }, !Object.keys(NT.devices || {}).length ? 'Спершу увімкни сповіщення: «Налаштування» → «Сповіщення».' : !NT.on ? 'Усі сповіщення зараз вимкнено в «Налаштуваннях».' : 'О ' + NT.cardsAt + ', якщо слова на сьогодні ще не повторені. Час — у «Налаштуваннях».')),
      h('button', { class: 'switch' + (NT.cards ? ' on' : ''), role: 'switch', 'aria-checked': NT.cards ? 'true' : 'false', 'aria-label': 'Нагадати ввечері про картки', onclick: () => { ntSet({ cards: !NT.cards }); render(); toast(NT.cards ? 'Нагадаю о ' + NT.cardsAt + ', якщо будуть слова' : 'Вечірнє нагадування про картки вимкнено'); } })) : null),
    h('p', { class: 'muted small' }, 'Вивчено слів: ' + total + '. Нові слова додаються в днях уроків, а свої — кнопкою вище, у «Фразах» або натисканням на слово в завданні чи тексті → «+ в картки».'),
    (() => { const ML = myLesson(); if (!ML.cards.length) return null;
      return wordFold('my', 'Мої слова', ML.cards.length + ' ' + plural(ML.cards.length, 'слово', 'слова', 'слів'), () => h('div', { class: 'col', style: 'gap:10px' }, h('div', null, h('button', { class: 'btn ghost small', onclick: () => startSession({ title: 'Мої слова повторено', label: 'Мої слова', parts: [{ items: flashItems(shuffle(ML.cards.map(c => ({ L: ML, c, key: 'my:' + c.id }))).sort((x, y) => ((S.cards[x.key] || {}).b || 0) - ((S.cards[y.key] || {}).b || 0)).slice(0, 25)) }] }) }, ML.cards.length > 25 ? 'Пройти 25 найслабших' : 'Пройти всі')),
        h('div', { class: 'list' }, ML.cards.slice().reverse().map(c => { const st = S.cards['my:' + c.id]; return h('div', { class: 'li' }, h('span', { class: 'b grow', lang: 'sk' }, c.sk), h('span', { class: 'muted small grow' }, c.uk), h('span', { class: 'tiny muted' }, st ? lvlLabel(st) : 'нове'),
          h('button', { class: 'iconbtn', 'aria-label': 'Виправити ' + c.sk, title: 'Виправити', onclick: () => myCardDialog(S.mycards[c.id], c.id) }, icon('pen')),
          h('button', { class: 'iconbtn', 'aria-label': 'Видалити ' + c.sk, onclick: () => dialog('Видалити «' + c.sk + '»?', h('p', null, 'Картка зникне з «Моїх слів» і повторень.'), [['Скасувати', () => { }, 'ghost'], ['Видалити', () => { S.mycards[c.id] = { gone: true, ts: Date.now() }; delete S.cards['my:' + c.id]; save(); render(); }, 'orange']]) }, icon('x'))); })))); })(),
    ['g', 'v'].map(tr => { const Ls = lessonsOf(tr), got = L => L.cards.some(c => S.cards[L.id + ':' + c.id]), A = Ls.filter(got).reverse(), B = Ls.filter(L => !got(L)); if (!Ls.length) return null;
      const row = L => { const n = L.cards.length, k = L.cards.filter(c => S.cards[L.id + ':' + c.id]).length;
        return wordFold(L.id, 'Урок ' + L.num + ' · ' + L.title, !k ? n + ' ' + plural(n, 'слово', 'слова', 'слів') + ', ще не вчились' : k < n ? 'у повторах ' + k + ' з ' + n : n + ' ' + plural(n, 'слово', 'слова', 'слів') + ' у повторах', () => h('div', { class: 'col', style: 'gap:10px' },
          h('div', null, h('button', { class: 'btn ghost small', onclick: () => startSession({ title: 'Картки уроку ' + L.num, parts: [{ items: flashItems(shuffle(L.cards.map(c => ({ L, c, key: L.id + ':' + c.id }))).sort((x, y) => ((S.cards[x.key] || {}).b || 0) - ((S.cards[y.key] || {}).b || 0)).slice(0, 25)) }] }) }, n > 25 ? 'Пройти 25 найслабших' : 'Пройти всі')),
          h('div', { class: 'list' }, L.cards.map(c => { const s = S.cards[L.id + ':' + c.id]; return h('div', { class: 'li' }, h('span', { class: 'b grow', lang: 'sk' }, c.sk), h('span', { class: 'muted small grow' }, c.uk), h('span', { class: 'tiny muted' }, (isExtra(c) ? 'додаткове · ' : '') + (s ? lvlLabel(s) : 'нове'))); })))); };
      return h('div', { class: 'col', style: 'gap:8px' }, h('h2', { style: 'margin-top:8px' }, 'Слова уроків: ' + TR_NAME[tr].toLowerCase()), A.map(row),
        B.length ? wordFold('next-' + tr, 'Ще не вчились', B.length + ' ' + plural(B.length, 'урок', 'уроки', 'уроків'), () => h('div', { class: 'col', style: 'gap:8px' }, B.map(row))) : null); })));
};

VIEWS.cheats = main => {
  main.append(h('div', { class: 'stack' }, h('h1', null, 'Шпаргалки'), aiOn() ? aiAskCard() : null, h('p', { class: 'muted' }, 'Правило уроку на одному екрані: таблиця, порівняння з українською, пастки.'),
    Object.values(C.lessons).sort((a, b) => a.track.localeCompare(b.track) || a.num - b.num).filter(L => (L.cheats || []).length).map(L => h('div', { class: 'card' }, h('h3', null, (L.track === 'g' ? 'Граматика' : 'Лексика') + ' · урок ' + L.num), h('div', { class: 'row wrap' }, L.cheats.map(c => h('a', { class: 'chip', href: '#cheat-' + L.id + '-' + c.id }, c.title)))))));
};
VIEWS.cheat = (main, rest) => {
  const [l, ...cid] = rest.split('-'); const L = C.lessons[l]; const c = findCheat(L, cid.join('-'));
  if (!c) { main.append(h('p', null, 'Шпаргалку не знайдено.')); return; }
  main.append(h('div', { class: 'stack', style: 'max-width:760px' }, h('a', { href: '#cheats', class: 'small b' }, '← Усі шпаргалки'), h('span', { class: 'kicker' }, 'Урок ' + L.num), h('h1', null, c.title), renderBlocks(c.blocks)));
};

/* ---------- тренажер речень: українське речення → словацькою ---------- */
const sentPref = () => Object.assign({ lvl: 1, n: 10 }, Store.get('sent.pref.' + PROFILE, {}));
function sentStats(B) { const sent = S.sent || {}; const solved = B.items.filter(x => sent[x.id]).length; return { solved, total: B.items.length }; }
/** n речень рівня: спершу ті, що ще не розв'язував, потім найдавніші */
function sentPick(B, n) {
  const sent = S.sent || {};
  const fresh = shuffle(B.items.filter(x => !sent[x.id]));
  const old = shuffle(B.items.filter(x => sent[x.id])).sort((a, b) => sent[a.id] < sent[b.id] ? -1 : sent[a.id] > sent[b.id] ? 1 : 0);
  return fresh.concat(old).slice(0, n);
}
function startSent(B, n) {
  const kick = 'Тренажер речень · рівень ' + B.num;
  const items = sentPick(B, n).map(x => ({ type: 'tr', L: null, mkey: 'sent:' + x.id, task: { t: 'tr', q: 'Переклади словацькою', uk: x.uk, a: x.sk, hint: x.hint || '', why: x.sk.length > 1 ? x.sk.slice(1).join(' · ') : '', whyLabel: 'Можна й так: ', kick, sid: x.id } }));
  startSession({ title: 'Тренування пройдено', label: kick, resumeKey: 'sent:' + B.id, parts: [{ items }] });
}
VIEWS.sent = main => {
  const banks = Object.values(C.banks).sort((a, b) => a.num - b.num), pref = sentPref();
  if (!banks.length) { main.append(h('div', { class: 'stack', style: 'max-width:760px' }, h('h1', null, 'Тренажер речень'), h('div', { class: 'note' }, 'Речень ще немає. Додай файли рівнів через «Додати урок».'))); return; }
  const lvl = banks.find(b => b.num === pref.lvl) || banks[0];
  const setP = p => { Store.set('sent.pref.' + PROFILE, Object.assign(sentPref(), p)); render(); };
  main.append(h('div', { class: 'stack', style: 'max-width:760px' },
    h('h1', null, 'Тренажер речень'),
    h('p', { class: 'muted' }, 'Платформа дає речення українською, ти пишеш його словацькою. Спершу йдуть речення, які ти ще не розв\'язував. Неправильні потрапляють у «Помилки».'),
    h('div', { class: 'list' }, banks.map(B => { const st = sentStats(B), on = B === lvl; return h('button', { class: 'card lvl' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', onclick: () => setP({ lvl: B.num }) },
      h('div', { class: 'spread' }, h('span', { class: 'b' }, B.title), h('span', { class: 'small muted b' }, st.solved + '/' + st.total)),
      B.desc ? h('span', { class: 'small muted', style: 'text-align:left' }, B.desc) : null,
      h('div', { class: 'bar' }, h('i', { style: 'width:' + Math.round(100 * st.solved / st.total) + '%' }))); })),
    h('div', { class: 'card' }, h('div', { class: 'spread wrap' }, h('span', { class: 'b' }, 'Скільки речень'), h('div', { class: 'row', style: 'gap:6px' }, [5, 10, 15, 20].map(n => h('button', { class: 'chip' + (pref.n === n ? ' on' : ''), 'aria-pressed': pref.n === n ? 'true' : 'false', onclick: () => setP({ n }) }, String(n))))),
      h('button', { class: 'btn wide', onclick: () => startSent(lvl, pref.n) }, 'Почати: ' + lvl.title.split(' · ')[0].toLowerCase() + ', ' + pref.n + ' речень'))));
};

/* тренажер форм */
const CASE_Q = { N: 'N · Kto? Čo?', G: 'G · do / bez … (Koho? Čoho?)', D: 'D · k / ku … (Komu? Čomu?)', A: 'A · vidím … (Koho? Čo?)', L: 'L · o / v … (o kom? o čom?)', I: 'I · s / pred … (s kým? s čím?)' };
const PERS = ['ja', 'ty', 'on / ona', 'my', 'vy', 'oni'];
const TR_DEF = { cases: ['G', 'D', 'A', 'L', 'I'], nums: ['sg', 'pl'], tenses: ['pres', 'past', 'fut'] };
const trPref = () => { const p = Object.assign({}, TR_DEF, Store.get('tr.pref.' + PROFILE, {})); ['cases', 'nums', 'tenses'].forEach(k => { if (!Array.isArray(p[k]) || !p[k].length) p[k] = TR_DEF[k]; }); return p; };
const pickOne = a => a[Math.floor(Math.random() * a.length)];
/** до якого уроку граматики вже дійшли: урок курсу (для тих, хто ходить на заняття) або найдальший початий на платформі */
function trainerMax() {
  let m = 0;
  Object.values(C.lessons).forEach(X => { if (X.track === 'g' && X.days.some(d => isDone(X, d))) m = Math.max(m, X.num); });
  if (onCourse()) m = Math.max(m, courseNum());
  if (!m) { const nd = nextDay('g'); m = nd ? nd.L.num : 1; }
  return m;
}
/** уроки для тренажера: граматика до trainerMax(), лексика — лише початі */
const trainerLessons = () => { if (testOn()) return Object.values(C.lessons).filter(X => X.track === 'g' || X.track === 'v'); const m = trainerMax(); return Object.values(C.lessons).filter(X => X.track === 'g' ? X.num <= m : X.days.some(d => isDone(X, d))); };
/** час відкривається з уроку, де його вчать: минулий — з 5-го, майбутній — з 20-го */
const TENSE_FROM = { pres: 1, past: 5, fut: 20 };
/** модулі тренажера форм. src: 'cases' | 'verb:pres' | 'verb:past' | 'drill' (L.drill[m]) */
const TR_MODS = [
  ['cases', 'Відмінки іменників', 'dom → bez domu', 'cases', 'n'],
  ['prep', 'Прийменник + відмінок', 'do školy · s kamarátom · v meste', 'drill', 'n'],
  ['adj', 'Прикметник + іменник', 'bez nového domu · s peknou izbou', 'drill', 'n'],
  ['pron', 'Займенники', 'vidím ťa · daj mi · o ňom', 'drill', 'n'],
  ['pres', 'Теперішній час', 'robím · robíš · robia', 'verb', 'v'],
  ['past', 'Минулий час', 'robil som · robila som', 'verb', 'v'],
  ['fut', 'Майбутній час', 'budem robiť · urobím', 'drill', 'v'],
  ['asp', 'Вид дієслова', 'písať / napísať', 'drill', 'v'],
  ['mot', 'Дієслова руху', 'idem / chodím / pôjdem', 'drill', 'v'],
  ['cond', 'Умовний спосіб', 'robil by som · keby som mal', 'drill', 'v'],
  ['imp', 'Наказовий спосіб', 'Choď! Poďme! Píšte!', 'drill', 'v'],
];
const TR_DESC = { cases: 'усі відмінки, однина й множина', prep: 'який відмінок після do, k, na, v, s…', adj: 'pekný, cudzí, krásny у всіх відмінках', pron: 'ma / mňa / mi, ho / jeho / mu, môj, ten, všetok', pres: 'дієслова з твоїх уроків', past: 'чоловічі й жіночі форми', fut: 'budem + інфінітив або доконаний вид', asp: 'процес чи результат', mot: 'ísť, chodiť, prísť, odísť, niesť, nosiť', cond: 'by, keby, ak', imp: 'наказ, прохання, nech' };
/** вправи модуля з уроків, які вже відкриті; all = з усіх уроків (щоб знати, з якого уроку відкриється) */
function trPool(mod, all) {
  const Ls = all ? Object.values(C.lessons) : trainerLessons();
  if (mod === 'cases') return Ls.flatMap(L => (L.forms || []).map(f => ({ L, f })));
  if (mod === 'pres' || mod === 'past') return Ls.flatMap(L => (L.verbs || []).filter(v => v[mod] && (mod !== 'past' || L.track !== 'g' || L.num >= TENSE_FROM.past)).map(v => ({ L, v })));
  return Ls.flatMap(L => (L.drill || []).map((x, i) => ({ L, x, i })).filter(o => o.x.m === mod));
}
/** з якого уроку відкривається модуль (найменший урок граматики з такими вправами) */
function trFrom(mod) {
  const g = trPool(mod, true).filter(o => o.L.track === 'g').map(o => o.L.num);
  if (mod === 'past') g.push(TENSE_FROM.past);
  return g.length ? Math.min(...g) : null;
}
function trItem(mod, o) {
  const pref = trPref();
  if (mod === 'cases') {
    const { L, f } = o, num = pickOne(pref.nums), cs = pickOne(pref.cases);
    const a = String(f[num][CI[cs]]).split('/');
    return { type: 'input', L, mkey: 'tr:' + f.lemma + ':' + num + cs, task: { t: 'input', showHint: true, q: 'Яка форма?', sk: f.lemma + ' → ___', hint: CASE_Q[cs] + ', ' + (num === 'sg' ? 'однина' : 'множина'), uk: f.uk, a, why: 'Взор **' + f.vzor + '**, ' + CNAME[cs] + ' ' + (num === 'sg' ? 'однини' : 'множини') + ': закінчення ' + PAT[f.vzor][num][CI[cs]] + '. Форма: **' + a.join(' / ') + '**.', cheat: f.vzor } };
  }
  if (mod === 'pres' || mod === 'past') {
    const { L, v } = o, tense = mod, p = Math.floor(Math.random() * 6);
    const fem = tense === 'past' && p < 3 && v.pastf && Math.random() < 0.5;
    const raw = (fem ? v.pastf : v[tense])[p];
    const a = tense === 'past' ? raw.split(' ')[0].split('/').map(x => x + (raw.includes(' ') ? ' ' + raw.split(' ').slice(1).join(' ') : '')) : [raw];
    const tn = { pres: 'теперішній', past: 'минулий' }[tense];
    return { type: 'input', L, mkey: 'tr:' + v.lemma + ':' + tense + p + (fem ? 'f' : ''), task: { t: 'input', showHint: true, q: 'Яка форма дієслова?', sk: PERS[p] + ' ___', hint: v.lemma + ' · ' + tn + ' час' + (tense === 'past' && p < 3 ? (fem ? ' (жін.)' : ' (чол.)') : ''), uk: v.uk, a, why: v.lemma + ', ' + tn + ': **' + a.join(' / ') + '**.', mod: tense } };
  }
  const { L, x, i } = o, task = Object.assign({}, x, { showHint: x.t === 'input', mod: x.m }); delete task.m;
  return { type: x.t, L, mkey: L.id + ':dr' + i, task };
}
const trOpen = mod => trPool(mod).length > 0;
function trainerItems(mode, n) {
  const mods = mode === 'mix' ? TR_MODS.map(m => m[0]).filter(trOpen) : [mode];
  const pools = {}; mods.forEach(m => { pools[m] = shuffle(trPool(m)); });
  const out = [], seen = new Set();
  for (let tries = 0; out.length < n && tries < n * 8; tries++) {
    const live = mods.filter(m => pools[m].length); if (!live.length) break;
    const m = pickOne(live), pool = pools[m];
    /* вправи з L.drill не повторюються в сесії; форми генеруються з випадковим відмінком/особою */
    const o = m === 'cases' || m === 'pres' || m === 'past' ? pickOne(pool) : pool.pop();
    const it = trItem(m, o); if (!it || seen.has(it.mkey)) continue;
    seen.add(it.mkey); out.push(it);
  }
  return out;
}
function trCasesDialog() {
  const pref = trPref();
  const chip = (k, v, l) => h('button', { class: 'chip' + (pref[k].includes(v) ? ' on' : ''), 'aria-pressed': pref[k].includes(v) ? 'true' : 'false', type: 'button', onclick: e => { const cur = pref[k]; const nx = cur.includes(v) ? cur.filter(x => x !== v) : cur.concat(v); if (!nx.length) { toast('Залиш хоча б один варіант'); return; } pref[k] = nx; e.currentTarget.classList.toggle('on'); e.currentTarget.setAttribute('aria-pressed', nx.includes(v) ? 'true' : 'false'); } }, l);
  dialog('Відмінки іменників', h('div', { class: 'col' }, h('span', { class: 'small b muted' }, 'Відмінки'), h('div', { class: 'row wrap', style: 'gap:6px' }, [['G', 'G · родовий'], ['D', 'D · давальний'], ['A', 'A · знахідний'], ['L', 'L · місцевий'], ['I', 'I · орудний']].map(([v, l]) => chip('cases', v, l))),
    h('span', { class: 'small b muted' }, 'Число'), h('div', { class: 'row wrap', style: 'gap:6px' }, [['sg', 'однина'], ['pl', 'множина']].map(([v, l]) => chip('nums', v, l)))),
    [['Скасувати', () => { }, 'ghost'], ['Зберегти', () => { Store.set('tr.pref.' + PROFILE, Object.assign(trPref(), { cases: pref.cases, nums: pref.nums })); render(); }]]);
}
function trRun(mode) {
  const title = mode === 'mix' ? 'Усе впереміш' : (TR_MODS.find(m => m[0] === mode) || [, ''])[1];
  const items = trainerItems(mode, 10);
  if (!items.length) { toast('Поки немає вправ для цієї теми'); return; }
  track('trmod', { m: mode });
  startSession({ title: 'Тренування завершено', label: 'Тренажер форм · ' + title.toLowerCase(), parts: [{ items }], more: () => ({ label: 'Ще 10', fn: () => trRun(mode) }) });
}
/** «Уся граматика впереміш»: форми з усіх відкритих тем + «Знайди помилку» + «Перетвори речення» */
function gramMixRun() {
  const fx = sample(fixPool(), 2), tf = sample(tfPool(), 2);
  const items = shuffle(trainerItems('mix', 10 - fx.length - tf.length).concat(fx, tf));
  if (!items.length) { toast('Поки немає вправ'); return; }
  track('trmod', { m: 'gram' });
  startSession({ title: 'Тренування завершено', label: 'Граматика · усе впереміш', parts: [{ items }], more: () => ({ label: 'Ще 10', fn: gramMixRun }) });
}
VIEWS.gram = main => {
  const m = trainerMax(), pref = trPref();
  const row = ([id, title, ex]) => {
    const open = trOpen(id), from = trFrom(id), n = trPool(id).length;
    const cnt = id === 'cases' ? n + ' ' + plural(n, 'слово', 'слова', 'слів') + ' · ' : id === 'pres' || id === 'past' ? n + ' ' + plural(n, 'дієслово', 'дієслова', 'дієслів') + ' · ' : '';
    return h('div', { class: 'mrow' + (open ? '' : ' lock') },
      h('div', { class: 'col grow', style: 'gap:1px;min-width:0' }, h('span', { class: 't' }, title),
        h('span', { class: 'ex', lang: 'sk' }, ex),
        h('span', { class: 'd' }, open ? cnt + TR_DESC[id] : from ? 'відкриється з уроку ' + from : 'поки немає вправ',
          open && id === 'cases' ? [' · ', h('button', { class: 'link', type: 'button', onclick: trCasesDialog }, 'відмінки: ' + pref.cases.join(' ') + (pref.nums.length < 2 ? ', ' + (pref.nums[0] === 'sg' ? 'однина' : 'множина') : ''))] : null)),
      open ? h('button', { class: 'go', type: 'button', onclick: () => trRun(id), 'aria-label': 'Почати: ' + title }, 'Почати') : h('span', { class: 'go', 'aria-hidden': 'true' }, from ? 'з ' + from : '—'));
  };
  const grp = (title, kind, extra) => h('div', { class: 'card trcard' }, h('h3', null, title), TR_MODS.filter(x => x[4] === kind).map(row), extra || null);
  const numRow = h('div', { class: 'mrow' }, h('div', { class: 'col grow', style: 'gap:1px;min-width:0' }, h('span', { class: 't' }, 'Числівники'), h('span', { class: 'ex', lang: 'sk' }, 'dve knihy · päť kníh · o pol ôsmej'), h('span', { class: 'd' }, 'числа словами й на слух, дати, години, ціни')), h('a', { class: 'go', href: '#num', 'aria-label': 'Відкрити: Числівники' }, 'Відкрити'));
  const fxN = fixPool().length, tfN = tfPool().length;
  const any = TR_MODS.some(x => trOpen(x[0])) || fxN || tfN;
  main.append(h('div', { class: 'stack', style: 'max-width:760px' }, h('a', { class: 'small b trback', href: '#train' }, '‹ Тренажери'), h('h1', null, 'Граматика'),
    h('div', { class: 'sech' }, 'Форми слів'),
    h('p', { class: 'small muted', style: 'margin-top:-6px' }, 'По 10 завдань на одну тему. Тема відкривається з уроку, де її вчать. Помилки потрапляють у «Помилки».'),
    grp('Іменники, прикметники, займенники', 'n', numRow), grp('Дієслова', 'v'),
    h('div', { class: 'sech' }, 'Цілі речення'),
    h('div', { class: 'thub' },
      h('a', { class: 'ttile', href: '#fixit' }, h('span', { class: 'ico g', html: I.det }), h('b', null, 'Знайди помилку'), h('span', { class: 'tiny muted' }, fxN ? fxN + ' ' + plural(fxN, 'речення', 'речення', 'речень') : 'після першого дня уроку')),
      h('a', { class: 'ttile', href: '#tfx' }, h('span', { class: 'ico g', html: I.redo }), h('b', null, 'Перетвори речення'), h('span', { class: 'tiny muted' }, tfN ? tfN + ' ' + plural(tfN, 'речення', 'речення', 'речень') : 'додаються поступово'))),
    h('div', { class: 'sech' }, 'Коли незрозуміло'),
    h('div', { class: 'card', style: 'flex-direction:row;align-items:center;gap:12px' }, h('div', { class: 'col grow', style: 'gap:2px' }, h('b', null, 'Розбір кроками'), h('span', { class: 'tiny muted' }, 'Рід → взор → відмінок → форма. Коли незрозуміло, чому закінчення саме таке.')), h('a', { class: 'btn ghost small', href: '#det' }, 'Відкрити')),
    any ? h('button', { class: 'btn wide', onclick: gramMixRun }, 'Уся граматика впереміш') : null,
    h('p', { class: 'tiny muted' }, 'Межа зараз: урок граматики ' + m + (onCourse() ? ' (урок курсу або найдальший, який ти почав).' : ' (найдальший, який ти почав).') + (trainerLessons().some(L => L.track === 'v') ? ' Плюс початі уроки лексики.' : ''))));
};
VIEWS.trainer = main => VIEWS.gram(main);
VIEWS.trans = main => {
  const banks = Object.values(C.banks), ff = ffList(), P = C.phrases;
  const sp = sentPref(), lvl = banks.find(b => b.num === sp.lvl) || banks.sort((a, b) => a.num - b.num)[0];
  main.append(h('div', { class: 'stack', style: 'max-width:760px' }, h('a', { class: 'small b trback', href: '#train' }, '‹ Тренажери'), h('h1', null, 'Переклад'),
    h('p', { class: 'muted', style: 'margin-top:-6px' }, 'Переклад з української на словацьку: речення, готові фрази й слова-пастки.'),
    h('div', { class: 'thub' },
      h('a', { class: 'ttile', href: '#sent' }, h('span', { class: 'ico g', html: I.sent }), h('b', null, 'Речення'), h('span', { class: 'tiny muted' }, banks.length ? banks.length + ' ' + plural(banks.length, 'рівень', 'рівні', 'рівнів') + (lvl ? ' · зараз: ' + lvl.title.split(' · ')[0].toLowerCase() : '') : 'ще не завантажено')),
      h('a', { class: 'ttile', href: '#phrases' }, h('span', { class: 'ico g', html: I.chat }), h('b', null, 'Фрази'), h('span', { class: 'tiny muted' }, P ? phraseCount(P) + ' фраз за темами' : 'ще не завантажено')),
      ff.length ? h('a', { class: 'ttile', href: '#dict', onclick: () => { DICT.tab = 'ff'; DICT.q = ''; } }, h('span', { class: 'ico o', html: I.search }), h('b', null, 'Хибні друзі'), h('span', { class: 'tiny muted' }, ff.length + ' слів, схожих на українські')) : null),
    h('div', { class: 'card', style: 'flex-direction:row;align-items:center;gap:12px' }, h('div', { class: 'col grow', style: 'gap:2px' }, h('b', null, 'Словник'), h('span', { class: 'tiny muted' }, 'Пошук по всіх словах з уроків.')), h('a', { class: 'btn ghost small', href: '#dict', onclick: () => { DICT.tab = 'all'; } }, 'Відкрити'))));
};
/** «Тексти»: один список текстів уроків, біля кожного «Читати» й «Слухати»; вкладка «Письмо» */
function txtTabs(cur) { return h('div', { class: 'seg', role: 'tablist' }, [['txt', 'Читання й аудіювання'], ['texts', 'Письмо']].map(([r, l]) => h('a', { class: cur === r ? 'on' : '', role: 'tab', 'aria-selected': cur === r ? 'true' : 'false', href: '#' + r }, l))); }
VIEWS.txt = main => {
  const rd = (S.news && S.news.rd) || {}, lst = (S.news && S.news.lst) || {};
  const all = Object.values(C.lessons).filter(L => L.text && (L.text.paras || []).length && ['g', 'v'].includes(L.track));
  const tabs = [['g', 'Граматика'], ['v', 'Лексика']].filter(([k]) => all.some(L => L.track === k));
  if (!TXT_TAB.v || !tabs.some(t => t[0] === TXT_TAB.v)) TXT_TAB.v = tabs.length ? tabs[0][0] : 'g';
  const cur = onCourse() ? courseNum() : 0, say = canSay();
  const list = all.filter(L => L.track === TXT_TAB.v).sort((a, b) => a.num - b.num);
  main.append(h('div', { class: 'stack', style: 'max-width:860px' }, h('a', { class: 'small b trback', href: '#train' }, '‹ Тренажери'), h('h1', null, 'Тексти'),
    txtTabs('txt'),
    h('p', { class: 'small muted' }, '«Читати» — текст абзацами, переклад за кнопкою, слово за дотиком. «Слухати» — спершу без тексту, потім питання й твердження.'),
    !say ? h('div', { class: 'note small' }, 'На цьому пристрої немає словацького голосу, тож «Слухати» не працює. Як його додати — «Довідка» → «Словацька озвучка».') : null,
    tabs.length > 1 ? h('div', { class: 'seg', role: 'tablist' }, tabs.map(([k, l]) => h('button', { class: TXT_TAB.v === k ? 'on' : '', role: 'tab', 'aria-selected': TXT_TAB.v === k ? 'true' : 'false', type: 'button', onclick: () => { TXT_TAB.v = k; render(); } }, l + ' · ' + all.filter(L => L.track === k).length))) : null,
    list.length ? h('div', { class: 'tgrid' }, list.map(L => {
      const q = (L.text.qs || []).length, now = L.num === cur, r = rd[L.id], l = lst[L.id];
      return h('div', { class: 'trow' + (now ? ' now' : '') }, h('span', { class: 'tnum ' + L.track }, L.num),
        h('span', { class: 'col grow', style: 'gap:2px;min-width:0' }, h('span', { class: 'b ttl', lang: 'sk' }, L.text.title),
          h('span', { class: 'tiny muted' }, L.text.paras.length + ' ' + plural(L.text.paras.length, 'абзац', 'абзаци', 'абзаців') + (q ? ' · ' + q + ' ' + plural(q, 'питання', 'питання', 'питань') : '') + (now ? ' · курс зараз тут' : ''))),
        h('span', { class: 'acts' },
          h('a', { class: 'a' + (r ? ' ok' : ''), href: '#read-' + L.id, title: r ? 'Прочитано ' + fmtDate(r) : 'Читати', 'aria-label': 'Читати: ' + L.text.title + (r ? ' (прочитано)' : '') }, 'Читати'),
          say ? h('button', { class: 'a' + (l ? ' ok' : ''), type: 'button', title: l ? 'Прослухано ' + fmtDate(l) : 'Слухати', 'aria-label': 'Слухати: ' + L.text.title + (l ? ' (прослухано)' : ''), onclick: () => startListen(L) }, 'Слухати') : null));
    })) : h('p', { class: 'muted' }, 'Текстів поки немає.')));
};
VIEWS.reading = main => VIEWS.txt(main);
VIEWS.listen = main => VIEWS.txt(main);

/* визначник окремо */
VIEWS.det = main => {
  const bank = Object.values(C.lessons).flatMap(L => (L.forms || []).map(f => ({ L, f })));
  const inp = h('input', { class: 'txt', id: 'detword', lang: 'sk', placeholder: 'наприклад: chlieb', autocomplete: 'off' });
  const prepInp = h('input', { class: 'txt', id: 'detprep', lang: 'sk', placeholder: 'наприклад: do, k, bez, v', autocomplete: 'off' });
  function run(word) {
    word = word.trim(); if (!word) { inp.focus(); return; }
    const hit = bank.find(x => norm(x.f.lemma) === norm(word));
    const prep = prepInp.value.trim() || undefined;
    const task = hit ? { t: 'det', word: hit.f.lemma, wuk: hit.f.uk, g: PAT[hit.f.vzor].g, anim: ['chlap', 'hrdina'].includes(hit.f.vzor), vzor: hit.f.vzor, forms: hit.f, prep } : { t: 'det', word, prep };
    startSession({ title: 'Визначник', parts: [{ items: [{ type: 'det', L: hit ? hit.L : null, task, mkey: null }] }] });
  }
  main.append(h('div', { class: 'stack', style: 'max-width:760px' }, h('h1', null, 'Покроковий визначник'),
    h('p', { class: 'muted' }, 'Для домашки: рід → істота? → закінчення в N sg → взор → відмінок → число → закінчення. Так ти вчишся робити це сам.'),
    h('div', { class: 'card' }, h('label', { for: 'detword', class: 'b' }, 'Слово (як у словнику)'), inp, diaBar(inp), h('label', { for: 'detprep', class: 'b' }, 'Прийменник з речення (якщо є)'), prepInp, h('button', { class: 'btn wide', onclick: () => run(inp.value) }, 'Визначити'),
      h('p', { class: 'tiny muted' }, 'Для слів з уроків платформа перевіряє кожен крок і форму. Для інших слів веде по кроках і показує закінчення.')),
    bank.length ? h('div', { class: 'col' }, h('span', { class: 'b small' }, 'Слова з уроків:'), h('div', { class: 'row wrap' }, bank.map(x => h('button', { class: 'chip', lang: 'sk', onclick: () => run(x.f.lemma) }, x.f.lemma)))) : null));
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') run(inp.value); });
  prepInp.addEventListener('keydown', e => { if (e.key === 'Enter') run(inp.value); });
};

const MS_OPEN = {};
/** сесія з помилок по 15, з кнопкою «Ще 15» у кінці, поки лишаються */
function mistakeRun(filter, title, dia) {
  const pool = () => shuffle(Object.entries(S.mistakes).filter(([k, m]) => m && m.task && mOpen(m) && (!filter || filter(m))));
  const first = pool(); if (!first.length) { toast('Тут поки нічого немає'); return; }
  const used = new Set();
  const run = list => {
    const pick = list.slice(0, 15); pick.forEach(([k]) => used.add(k));
    startSession({ title, label: title, parts: [{ items: dia ? diaItems(pick) : pick.map(([k, m]) => ({ type: m.task.t, L: C.lessons[m.lid] || null, task: m.task, mkey: k, fromMistakes: true, phr: /^phr:/.test(k) ? k.split(':').slice(1, 3).join(':') : undefined })) }],
      more: () => { const rest = pool().filter(([k]) => !used.has(k)); return rest.length ? { label: 'Ще ' + Math.min(15, rest.length) + ' (лишилось ' + rest.length + ')', fn: () => run(rest) } : null; } });
  };
  run(first);
}
/* ---------- «Розбір помилок» (4.23): ШІ шукає, що спільного в останніх помилках, пояснює й дає нові вправи на це ----------
   S.mrz = { at, n: скільки помилок узяли, c: [{ t, why, rule: [[укр, сл]…], ks: [ключі помилок], ex: [вправи], res: { ok, n, d } }] } */
const MRZ_MIN = 5, MRZ_NEW = 4, MRZ_DAYS = 45;
const mrzRight = m => { const t = m.task || {}; return String(m.e || (Array.isArray(t.a) ? t.a[0] : t.o && t.o[t.a]) || t.sk || ''); };
/** помилки, які варто розібрати: недавні, з відповіддю учня; пари не беремо */
function mrzPool() {
  const from = addDays(today(), -MRZ_DAYS);
  return Object.entries(S.mistakes).filter(([k, m]) => m && m.task && m.u && m.task.t !== 'match' && (m.last || '') >= from && mrzRight(m)).sort((a, b) => (b[1].last || '').localeCompare(a[1].last || '') || (b[1].n || 0) - (a[1].n || 0));
}
const mrzNew = () => { const z = S.mrz; const P = mrzPool(); return z ? P.filter(([k, m]) => m.last > dstr(new Date(z.at)) && !(z.seen || []).includes(k)).length : P.length; };
const SK_OK = /^[A-Za-z0-9ÁÄČĎÉÍĹĽŇÓÔŔŠŤÚÝŽáäčďéíĺľňóôŕšťúýž .,!?;:'"„“”()\/–—%€+…_-]+$/;
/** відповідь ШІ → лише те, що пройшло перевірку. Вправи з подвійним пропуском, кирилицею чи однаковими варіантами відкидаємо */
function mrzClean(out, P) {
  const S1 = (x, n) => typeof x === 'string' && x.trim() && x.length <= n ? x.trim() : '', sk = (x, n) => { x = S1(x, n); return x && SK_OK.test(x) ? x : ''; }, gap = x => (x.match(/_{2,}/g) || []).length === 1;
  const ex = e => {
    if (!e || typeof e !== 'object') return null; const why = S1(e.why, 300), uk = S1(e.uk, 200);
    if (e.k === 'choice') { const q = sk(e.sk, 200), o = (Array.isArray(e.o) ? e.o : []).map(x => sk(x, 60)); if (!q || !gap(q) || o.length < 3 || o.length > 4 || o.some(x => !x) || new Set(o.map(x => x.toLowerCase())).size !== o.length) return null; return { t: 'choice', q: 'Що пасує?', sk: q.replace(/_{2,}/, '___'), uk, o, a: 0, why }; }
    if (e.k === 'gap') { const q = sk(e.sk, 200), a = (Array.isArray(e.a) ? e.a : [e.a]).map(x => sk(x, 60)).filter(Boolean).slice(0, 6), hint = sk(e.hint, 60); if (!q || !gap(q) || !a.length) return null; return Object.assign({ t: 'input', q: 'Постав слово у правильну форму', sk: q.replace(/_{2,}/, '___'), a, uk, why }, hint ? { hint } : {}); }
    if (e.k === 'tr') { const a = (Array.isArray(e.a) ? e.a : [e.a]).map(x => sk(x, 200)).filter(x => x && !/_/.test(x)).slice(0, 8); if (!uk || !/[а-яіїє]/i.test(uk) || !a.length) return null; return { t: 'tr', uk, a, why }; }
    return null;
  };
  return ((out && Array.isArray(out.c)) ? out.c : []).slice(0, 3).map(c => {
    if (!c || typeof c !== 'object') return null;
    const t = S1(c.t, 90), why = S1(c.why, 700), rule = (Array.isArray(c.rule) ? c.rule : []).filter(x => Array.isArray(x) && S1(x[0], 160) && S1(x[1], 160)).slice(0, 6).map(x => [x[0].trim(), x[1].trim()]), E = (Array.isArray(c.ex) ? c.ex : []).map(ex).filter(Boolean).slice(0, 8);
    const ks = [...new Set((Array.isArray(c.n) ? c.n : []).map(n => P[+n - 1]).filter(Boolean).map(x => x[0]))]; if (!t || !why || E.length < 3 || !ks.length) return null;
    return { t, why, rule, ks, was: ks.slice(0, 4).map(k => { const m = P.find(x => x[0] === k)[1]; return [String(m.u).slice(0, 90), mrzRight(m).slice(0, 90)]; }), ex: E };
  }).filter(Boolean);
}
/** рівень для ШІ: за номером уроку, до якого людина дійшла */
const mrzLevel = () => { const n = Math.max(0, ...Object.keys(S.done).map(k => +(/^g(\d\d):/.exec(k) || [0, 0])[1])); return n > 24 ? 'B1' : n > 8 ? 'A2' : 'A1'; };
async function mrzMake() {
  const P = mrzPool().slice(0, 36), items = P.map(([k, m]) => { const t = m.task, L = C.lessons[m.lid]; return { k: (L ? (L.track === 'g' ? 'граматика ' : 'лексика ') + L.num + ', ' + L.title : t.kick || '') + (m.st === 'almost' ? ' (лише діакритика)' : ''), q: [t.t === 'tr' ? t.uk : t.sk || t.uk, t.hint ? '(' + t.hint + ')' : ''].filter(Boolean).join(' '), r: mrzRight(m), u: m.u }; });
  const j = await aiCall('mk-find', { lv: mrzLevel(), items }), c = mrzClean(j.out, P);
  if (!c.length) throw Object.assign(new Error('Цього разу ШІ не знайшов спільної причини. Спробуй ще раз, коли назбирається більше помилок.'), { code: 'none' });
  S.mrz = { at: Date.now(), n: P.length, seen: P.map(x => x[0]), c }; save(); track('mrz', { n: P.length, c: c.length });
}
/** вправи на одну причину: нові завдання, а наприкінці — ті самі старі помилки */
function mrzRun(i) {
  const z = S.mrz, c = z && z.c[i]; if (!c) return;
  const old = c.ks.map(k => [k, S.mistakes[k]]).filter(([k, m]) => m && m.task && mOpen(m)).slice(0, 4).map(([k, m]) => ({ type: m.task.t, L: C.lessons[m.lid] || null, task: m.task, mkey: k, fromMistakes: true }));
  const items = c.ex.map(t => ({ type: t.t, L: null, mkey: null, task: Object.assign({ kick: 'Розбір помилок' }, t, t.o ? { o: t.o.slice() } : {}) })).concat(old);
  startSession({ title: c.t, label: 'Розбір помилок', parts: [{ items }], onEnd: () => { const s = PL.stats, n = s.ok + s.bad + s.almost, zz = S.mrz; if (!zz || zz.at !== z.at || !zz.c[i] || !n) return; zz.c[i].res = { ok: s.ok + s.almost, n, d: today() }; save(); } });
}
const MRZ_OPEN = {}; let MRZ_BUSY = false;
function mrzCard() {
  if (!aiOn()) return null; const z = S.mrz, P = mrzPool(), fresh = mrzNew(); if (!z && P.length < MRZ_MIN) return null;
  const btn = (txt, cls) => h('button', { class: cls, type: 'button', disabled: MRZ_BUSY, onclick: async e => {
    const b = e.currentTarget, was = b.textContent; MRZ_BUSY = true; b.disabled = true; b.textContent = 'Шукаю спільне, до хвилини…';
    try { await mrzMake(); MRZ_BUSY = false; Object.keys(MRZ_OPEN).forEach(k => delete MRZ_OPEN[k]); MRZ_OPEN[0] = 1; if (ROUTE.split('-')[0] === 'mistakes' && $('#player').hidden) render(); else toast('Розбір помилок готовий: «Помилки»'); }
    catch (er) { MRZ_BUSY = false; b.disabled = false; b.textContent = was; toast(er.message || 'Не вдалося. Спробуй ще раз.'); } } }, MRZ_BUSY ? 'Шукаю спільне, до хвилини…' : txt);
  if (!z) return h('div', { class: 'card raised mrz' }, h('span', { class: 'kicker' }, 'Розбір помилок'), h('h3', null, 'Що спільного у твоїх помилках?'), h('p', { class: 'small muted' }, 'ШІ подивиться на останні ' + Math.min(36, P.length) + ', знайде, яке правило ти плутаєш, коротко пояснить і дасть вправи саме на нього.'), btn('Розібрати', 'btn'));
  const one = (c, i) => {
    const open = !!MRZ_OPEN[i], left = c.ks.filter(k => S.mistakes[k] && mOpen(S.mistakes[k])).length;
    return h('div', { class: 'mrz-c' + (open ? ' open' : '') }, h('button', { class: 'mrz-h', type: 'button', 'aria-expanded': open ? 'true' : 'false', onclick: () => { MRZ_OPEN[i] = open ? 0 : 1; render(); } }, h('span', { class: 'mrz-n' + (c.res && c.res.ok / c.res.n >= 0.8 ? ' ok' : '') }, c.res && c.res.ok / c.res.n >= 0.8 ? icon('check') : String(i + 1)), h('span', { class: 'col grow', style: 'gap:1px;min-width:0' }, h('b', null, c.t), h('span', { class: 'tiny muted' }, c.ks.length + ' ' + plural(c.ks.length, 'помилка', 'помилки', 'помилок') + (c.res ? ' · вправи: ' + c.res.ok + ' з ' + c.res.n : ''))), h('span', { class: 'chev' + (open ? ' up' : '') }, '›')),
      open ? h('div', { class: 'col', style: 'gap:12px' }, h('p', null, rich(c.why)), c.rule.length ? renderBlocks([{ t: 'table', rows: c.rule }]) : null,
        h('div', { class: 'col', style: 'gap:4px' }, h('span', { class: 'tiny muted b' }, 'Як було в тебе'), c.was.map(([u, x]) => h('p', { class: 'small', lang: 'sk' }, h('s', { class: 'muted' }, u), ' → ', h('b', null, x)))),
        h('button', { class: 'btn' + (c.res ? ' ghost' : ''), type: 'button', onclick: () => mrzRun(i) }, (c.res ? 'Ще раз' : 'Вправи') + ' · ' + (c.ex.length + Math.min(4, left)))) : null);
  };
  const again = fresh >= MRZ_NEW || (P.length >= MRZ_MIN && z.at < Date.now() - 7 * 86400000 && fresh > 0);
  return h('div', { class: 'card raised mrz' }, h('div', { class: 'spread', style: 'gap:10px' }, h('span', { class: 'kicker' }, 'Розбір помилок'), h('span', { class: 'tiny muted' }, fmtDate(dstr(new Date(z.at))))), z.c.map(one), again ? btn('Новий розбір · ' + fresh + ' ' + plural(fresh, 'нова помилка', 'нові помилки', 'нових помилок'), 'btn ghost small') : null);
}
function mistakeRow(k, m) {
  const t = m.task || {}, cat = mCat(m);
  const label = (cat === 'dia' && m.e) ? (() => { const d = diaTargets(m); return d.t.length ? h('span', { class: 'b', lang: 'sk' }, d.t.map((w, i) => [i ? ', ' : '', diaMark(w, (skWords(m.u).find(x => SK_STRIP(x).toLowerCase() === SK_STRIP(w).toLowerCase())) || '')])) : h('span', { class: 'b', lang: 'sk' }, m.e); })()
    : h('span', { class: 'b', lang: t.sk || t.word ? 'sk' : 'uk' }, String(t.sk || t.word || t.uk || t.q || m.e || 'Завдання').replace(/_{2,}/g, '___'));
  const sub = m.u ? 'ти: ' + m.u : (t.q || t.kick || '');
  return h('div', { class: 'mi' }, h('div', { class: 'col grow', style: 'gap:2px;min-width:0' }, label, sub ? h('span', { class: 'tiny muted', lang: m.u ? 'sk' : 'uk' }, sub) : null), m.n > 1 ? h('span', { class: 'tiny muted', title: 'Скільки разів помилявся(-лась)' }, '×' + m.n) : null);
}
VIEWS.mistakes = main => {
  const all = Object.entries(S.mistakes).filter(([k, m]) => m && m.task), open = all.filter(([k, m]) => mOpen(m)), pend = all.filter(([k, m]) => !mOpen(m));
  const by = {}; M_CATS.forEach(c => { by[c.k] = open.filter(([k, m]) => mCat(m) === c.k).sort((x, y) => (y[1].last || '').localeCompare(x[1].last || '')); });
  if (!Object.keys(MS_OPEN).length) { const f = M_CATS.find(c => by[c.k].length); if (f) MS_OPEN[f.k] = 1; }
  const sec = c => {
    const list = by[c.k], isOpen = !!MS_OPEN[c.k] && list.length, full = MS_OPEN[c.k] === 2;
    const head = h('button', { class: 'msec-h', type: 'button', disabled: !list.length, 'aria-expanded': isOpen ? 'true' : 'false', onclick: () => { MS_OPEN[c.k] = MS_OPEN[c.k] ? 0 : 1; render(); } },
      h('span', { class: 'msec-ic ' + c.cls, lang: 'sk' }, c.ic), h('span', { class: 'col grow', style: 'gap:1px;min-width:0;text-align:left' }, h('span', { class: 'b' }, c.t), h('span', { class: 'tiny muted' }, c.d)),
      h('span', { class: 'msec-n' }, list.length), list.length ? h('span', { class: 'chev' + (isOpen ? ' up' : '') }, '›') : null);
    if (!isOpen) return h('div', { class: 'msec' + (list.length ? '' : ' empty') }, head);
    const shown = full ? list : list.slice(0, 4);
    return h('div', { class: 'msec open' + (c.k === 'dia' ? ' mdia' : '') }, head,
      h('div', { class: 'mlist' }, shown.map(([k, m]) => mistakeRow(k, m))),
      list.length > shown.length ? h('button', { class: 'link small b', style: 'align-self:center', onclick: () => { MS_OPEN[c.k] = 2; render(); } }, 'Показати всі (' + list.length + ')') : null,
      h('button', { class: 'btn', onclick: () => mistakeRun(m => mCat(m) === c.k, c.k === 'dia' ? 'Діакритика' : c.t, c.k === 'dia') }, c.k === 'dia' ? 'Тренувати діакритику' : 'Пройти' + (list.length > 15 ? ' · 15 із ' + list.length : ' (' + list.length + ')')));
  };
  const due = pend.filter(([k, m]) => m.fx < today());
  main.append(h('div', { class: 'stack', style: 'max-width:760px' }, h('h1', null, 'Помилки'),
    h('p', { class: 'muted' }, open.length ? 'Завдання зникає, коли відповіси правильно двічі в різні дні: тут, у днях повторення чи будь-де ще.' : 'Невиправлених помилок немає.'),
    mrzCard(),
    open.length ? h('button', { class: 'btn wide', onclick: () => mistakeRun(null, 'Помилки пройдено') }, 'Пройти все · ' + (open.length > 15 ? '15 із ' + open.length : open.length)) : null,
    open.length > 15 ? h('p', { class: 'tiny muted', style: 'margin-top:-8px;text-align:center' }, 'Після цих 15 запропоную наступні') : null,
    M_CATS.map(sec),
    pend.length ? h('div', { class: 'card', style: 'gap:8px' }, h('div', { class: 'spread wrap', style: 'gap:8px' }, h('div', { class: 'col', style: 'gap:2px' }, h('b', null, 'Ще перевірю: ' + pend.length), h('span', { class: 'small muted' }, 'Ти вже відповів(-ла) правильно один раз. Ці завдання самі повернуться в розминках і днях повторення через 2 дні.')),
      due.length ? h('button', { class: 'btn ghost small', onclick: () => startSession({ title: 'Перевірку пройдено', parts: [{ items: shuffle(due).slice(0, 15).map(([k, m]) => ({ type: m.task.t, L: C.lessons[m.lid] || null, task: m.task, mkey: k, fromMistakes: true })) }] }) }, 'Перевірити зараз (' + due.length + ')') : null)) : null));
};

VIEWS.read = (main, id) => {
  const L = C.lessons[id]; if (!L || !L.text) { main.append(h('p', null, 'Текст не знайдено.')); return; }
  const markRd = () => { S.news = Object.assign({}, S.news, { rd: Object.assign({}, (S.news || {}).rd, { [L.id]: today() }) }); save(); };
  if (!(L.text.qs || []).length && !((S.news || {}).rd || {})[L.id]) markRd(); /* без питань — прочитано, щойно відкрив */
  const tx = L.text; const pop = h('div', { class: 'pop', hidden: true, role: 'status' });
  main.append(h('div', { class: 'stack', style: 'max-width:760px' }, h('a', { href: '#txt', class: 'small b' }, '← Тексти'), h('h1', { lang: 'sk' }, tx.title), h('p', { class: 'muted small' }, 'Торкнись слова, щоб побачити переклад.'),
    h('div', null, tx.paras.map((p, i) => paraEl(tx, i, pop))), pop,
    canSay() ? h('button', { class: 'btn ghost wide', onclick: () => startListen(L) }, h('span', { class: 'row', style: 'gap:8px;justify-content:center' }, icon('headphones'), 'Слухати без тексту')) : null,
    (tx.qs || []).length ? h('button', { class: 'btn wide', onclick: () => startSession({ title: 'Питання до тексту', onEnd: () => { if (textQsDone()) markRd(); }, parts: [{ items: tx.qs.map((q, qi) => ({ type: 'choice', L, mkey: L.id + ':q' + qi, task: { t: 'choice', q: 'Питання до тексту', sk: q.q, uk: q.uk, o: q.o, a: q.a, why: q.why } })).concat(tfnItems(L)) }] }) }, 'Питання на розуміння') : null));
};

/** тема для письма з уроку: «Напиши 3–5 речень на тему…» */
let WR_PROMPT = null;
function writePrompt(L) { return 'Напиши 3–5 речень словацькою на тему «' + L.title + '»' + (L.track === 'v' && L.topic ? ' (' + String(L.topic).split(/[,;]/).slice(0, 3).join(',').trim() + ')' : '') + '. Використай слова й граматику цього уроку.'; }
function startWriting(L) { WR_PROMPT = L.id; track('wrt', { id: L.id }); go('text-new'); }
/** картка «Письмо до уроку» на сторінці уроку: після 5-го дня */
function writeCard(L) {
  if (!['g', 'v'].includes(L.track) || !L.days[4] || !isDone(L, L.days[4])) return null;
  return h('div', { class: 'card', style: 'flex-direction:row;align-items:center;gap:12px' }, h('span', { class: 'ico g', html: I.pen }),
    h('div', { class: 'col grow', style: 'gap:2px;min-width:0' }, h('b', null, 'Письмо до уроку'), h('span', { class: 'tiny muted' }, '3–5 речень на тему уроку' + (aiOn() ? ', ШІ перевірить і пояснить помилки.' : '.'))),
    h('button', { class: 'btn ghost small', onclick: () => startWriting(L) }, 'Написати'));
}
function writeTopics() {
  const L = Object.values(C.lessons).filter(X => ['g', 'v'].includes(X.track) && X.days[4] && isDone(X, X.days[4])).sort((a, b) => (dayDoneAt(b) || '').localeCompare(dayDoneAt(a) || '')).slice(0, 4);
  if (!L.length) return null;
  return h('div', { class: 'col', style: 'gap:10px' }, h('h3', { style: 'margin:4px 0 0' }, 'Теми з твоїх уроків'), h('div', { class: 'tgrid' }, L.map(X => h('button', { class: 'ttx', type: 'button', onclick: () => startWriting(X) },
    h('span', { class: 'tnum ' + X.track }, X.num), h('span', { class: 'col grow', style: 'gap:2px;min-width:0' }, h('span', { class: 'b ttl', lang: 'sk' }, X.title), h('span', { class: 'tiny muted' }, (X.track === 'v' ? 'Лексика' : 'Граматика') + ' · 3–5 речень')),
    h('span', { class: 'tgo', html: I.pen })))));
}
function dayDoneAt(L) { return (L.days || []).map(d => S.done[dayKey(L, d)] || '').sort().pop(); }
VIEWS.texts = main => {
  txAdopt(); if (CLOUD && UID && !txT) txPush(0);
  main.append(h('div', { class: 'stack', style: 'max-width:760px' }, h('a', { class: 'small b trback', href: '#train' }, '‹ Тренажери'), h('h1', null, 'Тексти'), txtTabs('texts'),
    h('p', { class: 'muted' }, aiOn() ? 'Пиши короткі тексти словацькою: ШІ перевірить, виправить і пояснить помилки. Перечитуй свої тексти перед заняттям.' : 'Пиши короткі тексти словацькою й перечитуй їх перед заняттям.'),
    h('button', { class: 'btn wide', onclick: () => { WR_PROMPT = null; go('text-new'); } }, 'Новий текст'),
    writeTopics(),
    h('p', { class: 'tiny muted', style: 'margin:0' }, '🔒 Твої тексти бачиш лише ти. Вони синхронізуються між твоїми пристроями.'),
    TX_SYNC.state === 'err' ? h('p', { class: 'small', style: 'margin:0;color:var(--orange-t)' }, 'Не вдалося синхронізувати тексти (' + TX_SYNC.err + '). Вони збережені на цьому пристрої — спробую ще раз.') : null,
    txList().length ? h('div', { class: 'card' }, h('div', { class: 'list' }, txList().reverse().map(t => h('a', { class: 'li', href: '#text-' + t.id, style: 'text-decoration:none;color:inherit' }, h('div', { class: 'col grow', style: 'gap:0' }, h('span', { class: 'b' }, t.title || 'Без назви'), h('span', { class: 'tiny muted' }, fmtDate(t.date))), icon('pen'))))) : h('p', { class: 'muted small' }, 'Поки порожньо.')));
};
VIEWS.text = (main, id) => {
  txAdopt();
  const found = txGet().items[id];
  const PL0 = id === 'new' && WR_PROMPT ? C.lessons[WR_PROMPT] : null; WR_PROMPT = null;
  const t = id === 'new' ? { id: 'new', title: PL0 ? PL0.title : '', body: '', date: today() } : found ? Object.assign({}, found) : null;
  if (!t) { main.append(h('p', null, 'Текст не знайдено.')); return; }
  let editing = id === 'new';
  const draw = () => {
    main.replaceChildren();
    if (!editing) {
      main.append(h('div', { class: 'stack', style: 'max-width:760px' }, h('a', { href: '#texts', class: 'small b' }, '← Письмо'), h('h1', null, t.title || 'Без назви'),
        h('div', { lang: 'sk', style: 'font-size:21px;line-height:1.8;white-space:pre-wrap' }, t.body),
        h('div', { class: 'row wrap' }, h('button', { class: 'btn ghost small', onclick: () => { editing = true; draw(); } }, 'Редагувати'),
          h('button', { class: 'btn ghost small', onclick: () => dialog('Видалити текст?', h('p', null, '«' + (t.title || 'Без назви') + '» буде видалено на всіх твоїх пристроях.'), [['Скасувати', () => { }, 'ghost'], ['Видалити', () => { txDel(t.id); go('texts'); }, 'orange']]) }, 'Видалити'))));
      return;
    }
    const ti = h('input', { class: 'txt', id: 'ttitle', value: t.title, placeholder: 'Наприклад: Môj pracovný deň' });
    const ta = h('textarea', { class: 'txt', id: 'tbody', lang: 'sk', spellcheck: 'false' }); ta.value = t.body;
    main.append(h('div', { class: 'stack', style: 'max-width:760px' }, h('a', { href: '#texts', class: 'small b' }, '← Письмо'), h('h1', null, id === 'new' ? 'Новий текст' : 'Редагування'),
      PL0 ? h('div', { class: 'note small' }, h('b', null, 'Завдання. '), writePrompt(PL0)) : null,
      h('label', { for: 'ttitle', class: 'b' }, 'Назва'), ti, h('label', { for: 'tbody', class: 'b' }, 'Текст словацькою'), ta, diaBar(ta), aiOn() ? aiTextTools(ta, ti) : null,
      h('button', { class: 'btn wide', onclick: () => {
        if (!ta.value.trim()) { toast('Текст порожній'); return; }
        if (t.id === 'new') t.id = 't' + Date.now();
        t.title = ti.value.trim(); t.body = ta.value; t.date = today(); txPut(t); editing = false; if (location.hash.slice(1) === 'text-' + t.id) draw(); else location.hash = 'text-' + t.id;
      } }, 'Зберегти')));
  };
  draw();
};

/* ---------- «Фрази»: документ lessons/p01 у базі {schema:1, id:'p01', track:'p', num:1, title, groups:[{id, t, items:[{sk, uk, n?}]}]} ---------- */
function validatePhrases(L) {
  const E = [];
  if (L.schema !== 1) E.push('schema має бути 1');
  if (L.id !== 'p' + pad(L.num) || !Number.isInteger(L.num) || L.num < 1 || L.num > 9) E.push('id має бути "p01" (num 1)');
  if (typeof L.title !== 'string' || !L.title) E.push('немає title');
  if (!Array.isArray(L.groups) || !L.groups.length) E.push('немає груп фраз (groups)');
  const ids = new Set();
  (L.groups || []).forEach((g, i) => {
    if (!g || typeof g.id !== 'string' || !g.id || typeof g.t !== 'string' || !g.t || !Array.isArray(g.items) || !g.items.length) { E.push('група ' + (i + 1) + ': потрібні id, t і items'); return; }
    if (ids.has(g.id)) E.push('група ' + (i + 1) + ': повторюється id ' + g.id); ids.add(g.id);
    g.items.forEach((x, j) => { if (!x || typeof x.sk !== 'string' || !x.sk || typeof x.uk !== 'string' || !x.uk || (x.n != null && typeof x.n !== 'string')) E.push(g.t + ', фраза ' + (j + 1) + ': потрібні sk і uk'); });
  });
  return E;
}
/** словник: {schema:1, id:'d01', track:'d', num, title, words:{слово: переклад}} */
function validateDict(L) {
  const E = [];
  if (L.schema !== 1) E.push('schema має бути 1');
  if (L.id !== 'd' + pad(L.num) || !Number.isInteger(L.num) || L.num < 1 || L.num > 9) E.push('id має бути "d01"…"d09"');
  if (typeof L.title !== 'string' || !L.title) E.push('немає title');
  if (!L.words || typeof L.words !== 'object' || Array.isArray(L.words) || !Object.keys(L.words).length) E.push('немає слів (words)');
  else Object.entries(L.words).forEach(([k, v]) => { if (typeof v !== 'string' || !v || v.length > 200 || !k || k.length > 60) E.push('слово «' + k + '»: потрібен рядок перекладу'); });
  if (L.ff !== undefined) { if (!Array.isArray(L.ff)) E.push('ff (хибні друзі) має бути списком'); else L.ff.forEach((x, i) => { if (!x || typeof x.sk !== 'string' || !x.sk || typeof x.uk !== 'string' || !x.uk || typeof x.trap !== 'string') E.push('ff ' + (i + 1) + ': потрібні sk, uk і trap'); }); }
  return E.slice(0, 20);
}
const phraseCount = L => (L.groups || []).reduce((n, g) => n + g.items.length, 0);
/* ---------- «Тренажер числівників»: документ lessons/n01 {schema:1, id:'n01', track:'n', num:1, title, w:{…слова й закінчення…}, nouns, pt, gaps, qgaps, traps, rules} ----------
   Тут лише алгоритм: усі слова (числа, закінчення, іменники, речення, правила) — у документі n01 в базі. */
function validateNum(L) {
  const E = [], W = L && L.w;
  if (!L || L.schema !== 1) E.push('schema має бути 1');
  if (!L || L.id !== 'n01' || L.num !== 1) E.push('id має бути "n01" (num 1)');
  if (!L || typeof L.title !== 'string' || !L.title) E.push('немає title');
  if (!W || !W.card || !W.ord || !W.end || !W.decl || !W.obl) E.push('немає таблиць слів (w.card, w.ord, w.end, w.decl, w.obl)');
  else { [0, 1, 2, 5, 10, 14, 20, 90, 100, 900, 1000].forEach(n => { if (typeof W.card[n] !== 'string') E.push('w.card: немає числа ' + n); }); ['h', 'l', 's'].forEach(k => { if (!W.end[k] || !W.end[k].m || !W.end[k].f || !W.end[k].n) E.push('w.end.' + k + ': потрібні m, f, n'); }); }
  if (!Array.isArray(L && L.nouns) || L.nouns.length < 10 || L.nouns.some(x => !x || !x.sk || !x.pl || !x.gpl || !['m', 'f', 'n'].includes(x.g))) E.push('nouns: потрібні sk, pl, gpl, g (m/f/n)');
  if (!Array.isArray(L && L.gaps) || L.gaps.some(x => !x || !String(x.sk).includes('___') || !Array.isArray(x.a) || !x.a.length)) E.push('gaps: потрібні sk з ___ і a');
  if (!Array.isArray(L && L.rules)) E.push('немає rules');
  return E;
}
const NUM_MODS = [
  ['cisla', 'Числа словами', '47 → štyridsaťsedem, на слух, правопис'],
  ['pocet', 'Число + іменник', 'dve knihy, päť kníh, traja študenti'],
  ['pady', 'Відмінки числівників', 's dvoma, v troch, od piatich, jednou'],
  ['rad', 'Порядкові й дати', 'na treťom poschodí, štrnásteho marca'],
  ['cas', 'Годинник', 'Sú dve hodiny, o piatej, pol ôsmej'],
  ['ceny', 'Ціни й вік', 'tri eurá päťdesiat centov, dvadsaťjeden rokov'],
  ['ine', 'Збірні, дробові, кратні', 'dvoje nohavíc, tri štvrtiny, trikrát, veľa študentov']];
const NUM_RANGES = [[1, '0–20', 0, 20], [2, '21–100', 21, 100], [3, '100–1000', 100, 1000], [4, '1000+', 1000, 99999]];
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const NW = () => C.num.w;
const fmtNum = n => n >= 10000 ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : String(n);
/** складові числа (для «разом» і варіанта з пробілами) */
function numParts(n, g) {
  const W = NW(), c = k => W.card[k];
  if (n === 0) return [c(0)];
  const out = [];
  if (n >= 1000) { const t = Math.floor(n / 1000); if (t === 1) out.push(c(1000)); else out.push(...(t === 2 ? [W.two.f] : numParts(t, 'm')), c(1000)); n %= 1000; if (!n) return out; }
  if (n >= 100) { out.push(c(Math.floor(n / 100) * 100)); n %= 100; if (!n) return out; }
  if (n <= 20 || n % 10 === 0) out.push(n === 1 ? (out.length ? c(1) : W.one[g || 'm']) : n === 2 && !out.length ? W.two[g || 'm'] : c(n));
  else out.push(c(n - n % 10), c(n % 10));
  return out;
}
const numWord = (n, g) => numParts(n, g).join('');
/** прийнятні варіанти запису числа: разом (головний) і з пробілами; для 1 і 2 — усі роди */
function numAlts(n) {
  const W = NW(), set = new Set(), add = p => { set.add(p.join('')); set.add(p.join(' ')); };
  add(numParts(n, 'm'));
  if (n === 1) { add([W.one.f]); add([W.one.n]); }
  if (n === 2) add([W.two.f]);
  if (n % 10 === 2 && n % 100 !== 12 && n > 20) { const p = numParts(n, 'm'); if (p[p.length - 1] === W.card[2]) { p[p.length - 1] = W.two.f; add(p); } }
  return [...set];
}
/** порядковий: ordForm(5,'f','L') → piatej; 21 → dvadsiaty prvý */
function ordForm(n, g, c) {
  const W = NW();
  if (!W.ord[n] && n > 20 && n < 100 && n % 10) return ordForm(n - n % 10, g, c) + ' ' + ordForm(n % 10, g, c);
  const [stem, ty] = W.ord[n], e = W.end[ty][g][c];
  return ((W.soft || {})[stem] && /^o/.test(e) ? W.soft[stem] : stem) + e;
}
/** форма основного числівника у відмінку: c = N, G, D, A, L, I; an — чоловіки-особи */
function cardCase(n, c, an, g) {
  const W = NW();
  if (n === 1) { const d = W.decl['1' + (g || 'm')]; return (c === 'A' && an && d.Aan ? d.Aan : d[c]).split(' / '); }
  if (n <= 4) { const d = W.decl[String(n)]; const k = an && (c === 'N' || c === 'A') ? c + 'an' : c; let v = d[k].split(' / '); if (n === 2 && !an && (c === 'N' || c === 'A')) v = [g === 'm' ? W.two.m : W.two.f]; return v; }
  const st = W.obl[n]; if (!st) return [numWord(n)];
  return [{ N: an ? st + 'i' : W.card[n], G: st + 'ich', D: st + 'im', A: an ? st + 'ich' : W.card[n], L: st + 'ich', I: st + 'imi' }[c]];
}
/** число + іменник: правильні варіанти (перший — головний) */
function nounPhrase(n, x) {
  const W = NW(), v = !!x.v;
  if (n === 1) return [W.one[x.g] + ' ' + x.sk];
  if (n <= 4) return [(v ? W.vir[n] : n === 2 ? W.two[x.g] : W.card[n]) + ' ' + x.pl];
  if (W.obl[n] && v) return [W.card[n] + ' ' + x.gpl, W.obl[n] + 'i ' + x.pl];
  return [numWord(n) + ' ' + x.gpl];
}
function nounWrong(n, x) {
  const W = NW(), nums = n === 1 ? Object.values(W.one) : n === 2 ? [W.two.m, W.two.f, W.vir[2]] : n <= 4 ? [W.card[n], W.vir[n]] : [numWord(n)].concat(W.obl[n] ? [W.obl[n] + 'i'] : []);
  const ok = nounPhrase(n, x).map(norm), out = [];
  nums.forEach(a => [x.sk, x.pl, x.gpl].forEach(b => { const s = a + ' ' + b; if (!ok.includes(norm(s)) && !out.includes(s)) out.push(s); }));
  return shuffle(out);
}
/** час: 1–12 у формі «о котрій» (o jednej, o druhej, o piatej…) */
const hourL = h => h === 1 ? cardCase(1, 'G', false, 'f')[0] : ordForm(h, 'f', 'L');
const hourA = h => h === 1 ? cardCase(1, 'A', false, 'f')[0] : h === 2 ? NW().two.f : NW().card[h];
function fullHour(h) {
  const W = NW(), w = h === 1 ? W.one.f : h === 2 ? W.two.f : W.card[h], noun = h === 1 ? 'hodina' : h <= 4 ? 'hodiny' : 'hodín', verb = h >= 2 && h <= 4 ? 'Sú' : 'Je';
  return [verb + ' ' + w + ' ' + noun + '.', verb + ' ' + w + '.', w + ' ' + noun, w];
}
/** ціна й вік */
function eurPhrase(e) { const W = NW(); return e === 1 ? W.one.n + ' euro' : e <= 4 ? (e === 2 ? W.two.n : W.card[e]) + ' eurá' : numWord(e) + ' eur'; }
function centPhrase(c) { const W = NW(); return c === 1 ? W.one.m + ' cent' : c <= 4 ? W.card[c] + ' centy' : numWord(c) + ' centov'; }
function agePhrase(y) { const W = NW(); return y === 1 ? W.one.m + ' rok' : y <= 4 ? W.card[y] + ' roky' : numWord(y) + ' rokov'; }
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
/** схожі на слух числа для вправи «Що ти почув?» */
function numNear(n) {
  const s = new Set([n]), cand = [];
  if (n >= 13 && n <= 19) cand.push((n - 10) * 10); if (n >= 30 && n <= 90 && n % 10 === 0) cand.push(n / 10 + 10);
  const d = String(n); if (d.length === 2 && d[0] !== d[1] && d[1] !== '0') cand.push(+(d[1] + d[0]));
  cand.push(n + 1, n - 1, n + 10, n - 10, n + 100, n - 100, n + 2);
  const out = []; for (const c of cand) { if (c >= 0 && !s.has(c)) { s.add(c); out.push(c); } if (out.length >= 3) break; }
  while (out.length < 3) { const c = n + rnd(3, 30); if (!s.has(c)) { s.add(c); out.push(c); } }
  return out;
}
function numPref() {
  const p = Object.assign({ mods: NUM_MODS.map(m => m[0]), n: 20, ranges: [1, 2, 3] }, (S.settings && S.settings.num) || {});
  p.mods = p.mods.filter(m => NUM_MODS.some(x => x[0] === m)); if (!p.mods.length) p.mods = ['cisla'];
  p.ranges = p.ranges.filter(r => NUM_RANGES.some(x => x[0] === r)); if (!p.ranges.length) p.ranges = [1];
  return p;
}
const numSetPref = o => { S.settings = S.settings || {}; S.settings.num = Object.assign(numPref(), o); save(); };
/** статистика модуля: останні 30 відповідей рядком «1»/«0» */
function numMark(mod, ok) { S.numSt = S.numSt || {}; const r = ((S.numSt[mod] || '') + (ok ? '1' : '0')).slice(-30); S.numSt[mod] = r; }
const numStat = mod => { const r = (S.numSt || {})[mod] || ''; return r.length >= 5 ? { n: r.length, pct: Math.round(100 * r.split('').filter(x => x === '1').length / r.length) } : null; };
/** одне завдання модуля */
function numItem(mod, pref) {
  const N = C.num, W = N.w, name = (NUM_MODS.find(m => m[0] === mod) || [])[1], kick = 'Тренажер числівників · ' + name;
  const base = (kind, key) => ({ L: null, nm: mod, mkey: 'num:' + mod + ':' + kind + ':' + key });
  /* без перекладу слова: його й так видно, якщо натиснути на слово; підказка — правило (rh) */
  const ch = (q, right, wrong, extra) => { const opts = [right].concat(wrong.filter(w => norm(w) !== norm(right)).slice(0, 3)); const o = shuffle(opts); const t = Object.assign({ t: 'choice', kick, q, o, a: o.indexOf(right) }, extra); delete t.uk; return t; };
  const inp = (q, sk, a, extra) => { const t = Object.assign({ t: 'input', kick, q, sk, a, showHint: true }, extra); delete t.uk; return t; };
  const CASE = { N: 'називний (хто? що?)', G: 'родовий (кого? чого?)', D: 'давальний (кому? чому?)', A: 'знахідний (кого? що?)', L: 'місцевий (о кому? о чому?)', I: 'орудний (з ким? з чим?)' };
  const RH_POCET = '1 → однина · 2, 3, 4 → називний множини · 5 і більше, а також 21, 25… → **родовий множини**. **dva** — чол. рід, **dve** — жін. і сер. Чоловіки-особи: **dvaja, traja, štyria**, від 5 — piati або päť + род. мн.';
  const tr = (q, uk, a, extra) => Object.assign({ t: 'tr', kick, q, uk, a, lab: 'Твоя відповідь словацькою' }, extra);
  if (mod === 'cisla') {
    const rid = pick(pref.ranges), r = NUM_RANGES.find(x => x[0] === rid) || NUM_RANGES[0], n = rnd(r[2], r[3]);
    const kind = pick(['w', 'w', 'd', 'l', 't']);
    if (kind === 'l' && canSay() && n <= 9999) { const near = numNear(n); return Object.assign(base('l', n), { type: 'choice', task: ch('Що ти почув?', String(n), near.map(String), { audio: numWord(n), why: '**' + fmtNum(n) + '** = ' + numWord(n) }) }); }
    if (kind === 't') { const t = pick(N.traps || []); if (t) return Object.assign(base('t', t.n), { type: 'choice', task: ch('Як правильно написати?', t.o[0], t.o.slice(1), { sk: fmtNum(t.n), why: '**' + fmtNum(t.n) + '** = ' + t.o[0] + '.' }) }); }
    if (kind === 'd') return Object.assign(base('d', n), { type: 'input', task: inp('Напиши цифрами', numWord(n), [String(n), fmtNum(n)].filter((v, i, a) => a.indexOf(v) === i), { why: numWord(n) + ' = **' + fmtNum(n) + '**' }) });
    const alts = numAlts(n);
    return Object.assign(base('w', n), { type: 'input', task: inp('Напиши словами', fmtNum(n), alts, { why: (alts.length > 1 && n > 20 ? 'Складені числа пишемо **разом**: ' : '') + fmtNum(n) + ' = **' + alts[0] + '**' + (n === 1 ? ' (jedna, jedno — для жін. і сер. роду)' : n === 2 ? ' (dve — для жін. і сер. роду)' : '') }) });
  }
  if (mod === 'pocet') {
    const x = pick(N.nouns), ns = [1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 7, 8, 10, 12, 15, 20, 21, 23, 25, 30, 100].filter(k => !(k > 20 && k % 10 === 2));
    const n = pick(ns), right = nounPhrase(n, x), why = n === 1 ? '1 + однина: **' + right[0] + '**' : n <= 4 ? (x.v ? 'Чоловіки-особи: **' + right[0] + '**' : '2–4 + називний множини: **' + right[0] + '**' + (n === 2 ? (x.g === 'm' ? ' (чол. рід → dva)' : ' (жін. і сер. рід → dve)') : '')) : '5 і більше + родовий множини: **' + right[0] + '**' + (right[1] ? ' (або ' + right[1] + ')' : '');
    if (Math.random() < 0.55) return Object.assign(base('c', n + ':' + x.sk), { type: 'choice', task: ch('Як правильно?', right[0], nounWrong(n, x), { sk: n + ' + ' + x.sk, rh: RH_POCET, why }) });
    return Object.assign(base('i', n + ':' + x.sk), { type: 'input', task: inp('Напиши число й іменник', n + ' + ' + x.sk, right, { hint: n + ' ' + x.sk, why }) });
  }
  if (mod === 'pady') {
    const gpi = Math.floor(Math.random() * N.gaps.length), gp = N.gaps[gpi], why = 'Відмінок: **' + gp.c + '**. Правильно: **' + gp.a.join(' / ') + '**.';
    if (Math.random() < 0.5) {
      const pool = []; ['N', 'G', 'D', 'A', 'L', 'I'].forEach(c => [false, true].forEach(a => cardCase(gp.n, c, a, gp.g || 'm').forEach(v => { if (!gp.a.includes(v) && !pool.includes(v)) pool.push(v); })));
      if (pool.length >= 3) return Object.assign(base('c', gpi), { type: 'choice', task: ch('Як правильно?', gp.a[0], shuffle(pool), { sk: gp.sk.replace('___', '___ (' + gp.n + ')'), rh: 'Відмінок: **' + CASE[gp.c] + '**' + (gp.an ? ', ще й чоловіки-особи' : '') + '.', why }) });
    }
    return Object.assign(base('i', gpi), { type: 'input', task: inp('Впиши числівник у потрібній формі', gp.sk, gp.a, { hint: gp.n + ' · ' + CASE[gp.c] + (gp.an ? ' · чоловіки-особи' : ''), why }) });
  }
  if (mod === 'rad') {
    const kind = pick(['floor', 'hour', 'date', 'date', 'n21', 'row']);
    if (kind === 'floor') { const n = rnd(1, 12), a = ordForm(n, 'n', 'L'); return Object.assign(base('f', n), { type: 'input', task: inp('Впиши порядковий числівник', 'Bývam na ___ poschodí.', [a], { hint: n + '. · ' + CASE.L, why: 'na + місцевий: **' + a + '** poschodí (poschodie — сер. рід).' }) }); }
    if (kind === 'hour') { const n = rnd(1, 8), a = ordForm(n, 'f', 'A'); return Object.assign(base('h', n), { type: 'input', task: inp('Впиши порядковий числівник', 'Teraz mám ___ hodinu.', [a], { hint: n + '. · ' + CASE.A, why: 'hodinu — знахідний жін. роду: **' + a + '** hodinu.' }) }); }
    if (kind === 'row') { const n = rnd(1, 10), a = ordForm(n, 'm', 'L'); return Object.assign(base('r', n), { type: 'input', task: inp('Впиши порядковий числівник', 'Sedíme v ___ rade.', [a], { hint: n + '. · ' + CASE.L, why: 'v + місцевий: **' + a + '** rade (rad — чол. рід).' }) }); }
    if (kind === 'n21') { const n = pick([21, 22, 23, 24, 25, 31, 32, 45, 51, 99]), right = ordForm(n, 'm', 'N'), t = ordForm(n - n % 10, 'm', 'N'), u = ordForm(n % 10, 'm', 'N');
      return Object.assign(base('n', n), { type: 'choice', task: ch('Як прочитати порядковий числівник?', right, [numWord(n), t.replace(/y$|ý$/, '') + 'ý ' + numWord(n % 10), numWord(n - n % 10) + u], { sk: n + '.', rh: 'Складений порядковий: пишемо окремо, і **кожна** частина — порядкова.', why: 'Обидві частини порядкові: **' + right + '**.' }) }); }
    const d = rnd(1, 31), m = rnd(0, 11), mo = W.months[m], a = ordForm(d, 'm', 'G') + ' ' + mo[1];
    return Object.assign(base('d', d + '.' + (m + 1)), { type: 'input', task: inp('Напиши дату словами', 'Narodil som sa ___ .', [a], { hint: d + '. ' + (m + 1) + '. · дата — ' + CASE.G, why: 'Дата — у **родовому**: ' + a + '.' }) });
  }
  if (mod === 'cas') {
    const kind = pick(['full', 'at', 'q', 'q']);
    if (kind === 'full') { const h = rnd(1, 12), a = fullHour(h); return Object.assign(base('f', h), { type: 'tr', task: tr('Koľko je hodín?', h + ':00', a, { why: '1 — je jedna hodina, 2–4 — **sú** … hodiny, 5+ — je … **hodín**. Тут: **' + a[0] + '**' }) }); }
    if (kind === 'at') { const h24 = rnd(7, 22), h = h24 > 12 ? h24 - 12 : h24, a = [hourL(h)].concat(h24 > 12 ? [ordForm(h24, 'f', 'L')] : []); return Object.assign(base('a', h24), { type: 'input', task: inp('Впиши годину', 'Lekcia začína o ___ .', a, { hint: h24 + ':00', why: '«О котрій?» — o + порядковий жін. роду: **o ' + a[0] + '**' + (a[1] ? ' (офіційно: o ' + a[1] + ')' : '') + '.' }) }); }
    const h = rnd(1, 12), next = h % 12 + 1, m = pick([15, 30, 45]);
    const a = m === 15 ? 'štvrť na ' + hourA(next) : m === 30 ? 'pol ' + hourL(next) : 'tri štvrte na ' + hourA(next);
    const wrong = m === 30 ? ['pol ' + hourL(h), 'pol na ' + hourA(next), 'pol ' + hourA(next)] : m === 15 ? ['štvrť na ' + hourA(h), 'štvrť po ' + hourA(h), 'štvrť na ' + hourL(next)] : ['tri štvrte na ' + hourA(h), 'tri štvrte po ' + hourA(h), 'štvrť na ' + hourA(next)];
    const why = 'Рахуємо до **наступної** години: ' + h + ':' + m + ' = **' + a + '**.';
    if (Math.random() < 0.5) return Object.assign(base('q', h + ':' + m), { type: 'choice', task: ch('Koľko je hodín?', a, wrong, { sk: h + ':' + m, rh: ':15 — štvrť na…, :30 — pol…, :45 — tri štvrte na… Рахуємо до **наступної** години.', why }) });
    return Object.assign(base('qi', h + ':' + m), { type: 'tr', task: tr('Koľko je hodín?', h + ':' + m, [a, 'Je ' + a + '.'].concat(m === 45 ? [a.replace('tri štvrte', 'trištvrte'), 'Je ' + a.replace('tri štvrte', 'trištvrte') + '.'] : []), { why }) });
  }
  if (mod === 'ceny') {
    if (Math.random() < 0.5) { const y = rnd(1, 99), a = agePhrase(y); return Object.assign(base('y', y), { type: 'tr', task: tr('Koľko máš rokov?', 'Скажи, що тобі ' + y + ' ' + (y % 10 === 1 && y !== 11 ? 'рік' : [2, 3, 4].includes(y % 10) && ![12, 13, 14].includes(y) ? 'роки' : 'років'), ['Mám ' + a + '.', a], { why: '1 rok, 2–4 roky, 5+ і 21… — **rokov**. Тут: **Mám ' + a + '.**' }) }); }
    const e = pick([1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 21, 25, 30, 50]), c = pick([0, 0, 10, 20, 30, 50, 60, 90, 99]);
    const a = eurPhrase(e) + (c ? ' ' + centPhrase(c) : ''), lab = e + (c ? ',' + String(c).padStart(2, '0') : '') + ' €';
    return Object.assign(base('p', e + ':' + c), { type: 'tr', task: tr('Koľko to stojí?', lab, [cap(a) + '.', 'Stojí to ' + a + '.'].concat(c ? [eurPhrase(e) + ' a ' + centPhrase(c), numWord(e, 'n') + ' ' + numWord(c)] : []), { why: 'jedno euro, dve–štyri **eurá**, päť **eur**; cent: dva centy, päť **centov**. Тут: **' + cap(a) + '**' }) });
  }
  if (mod === 'ine') {
    const kind = pick(['coll', 'frac', 'mult', 'q', 'q', 'raz']);
    if (kind === 'coll') { const x = pick(N.pt), n = rnd(2, 6), cl = W.coll[n][0], right = cl + ' ' + x.gpl, alt = n <= 3 ? [cl + ' ' + x.sk] : [];
      const wrong = [(n === 2 ? W.two.f : W.card[n]) + ' ' + x.sk, (n === 2 ? W.two.m : W.card[n]) + ' ' + x.gpl].concat(n >= 4 ? [cl + ' ' + x.sk] : [W.coll[n + 2][0] + ' ' + x.gpl]);
      return Object.assign(base('c', n + ':' + x.sk), { type: 'choice', task: ch('Як правильно?', right, wrong.filter(w => !alt.includes(w)), { sk: n + ' + ' + x.sk + ' (лише множина)', rh: 'Іменник лише в множині → **збірний** числівник (dvoje, troje, štvoro, pätoro…) + родовий множини.', why: 'Іменники лише в множині рахуємо збірними: **' + right + '**' + (alt.length ? ' (зрідка: ' + alt[0] + ')' : '') + '.' }) }); }
    if (kind === 'frac') { const d = pick([2, 3, 4, 5, 8, 10]), u = rnd(1, Math.min(d - 1, 7)), f = W.frac[d], num = u === 1 ? W.one.f : u === 2 ? W.two.f : W.card[u], right = num + ' ' + (u === 1 ? f[0] : u <= 4 ? f[1] : f[2]);
      return Object.assign(base('d', u + '/' + d), { type: 'input', task: inp('Напиши дріб словами', u + '/' + d, [right].concat(u === 1 && d === 2 ? ['polovica', 'pol'] : []), { why: 'Як іменник жін. роду: 1 — ' + f[0] + ', 2–4 — ' + f[1] + ', 5+ — ' + f[2] + '. Тут: **' + right + '**.' }) }); }
    if (kind === 'mult') { const n = rnd(2, 10), a = W.mult[n]; return Object.assign(base('m', n), { type: 'input', task: inp('Скільки разів? Напиши словом', 'Bol som tam ___ .', a, { hint: n + '×', why: '**' + a[0] + '** (або ' + a[1] + ').' }) }); }
    if (kind === 'raz') return Object.assign(base('r', 1), { type: 'choice', task: ch('Як сказати «ще раз»?', 'ešte raz', ['ešte krát', 'ešte razy', 'ešte jedenkrát raz'], { why: '«Ще раз» = **ešte raz**. «Ešte krát» — типова помилка українців.' }) });
    const qi = Math.floor(Math.random() * N.qgaps.length), q = N.qgaps[qi];
    return Object.assign(base('q', qi), { type: 'input', task: inp('Впиши слово в потрібній формі', q.sk, q.a, { hint: q.w + ' · ' + q.why, why: q.why + ': **' + q.a[0] + '**.' }) });
  }
  return null;
}
function numItems(pref) {
  const out = [], seen = new Set(); let guard = 0;
  while (out.length < pref.n && guard++ < pref.n * 12) {
    const mod = pref.mods[(out.length + guard) % pref.mods.length];
    let it = null; try { it = numItem(mod, pref); } catch (e) { it = null; }
    if (it && !seen.has(it.mkey)) { seen.add(it.mkey); out.push(it); }
  }
  return shuffle(out);
}
function startNum(pref, onlyMist) {
  const items = onlyMist ? shuffle(mistakeItems(m => m.task && /^Тренажер числівників/.test(m.task.kick || ''))).slice(0, 30) : numItems(pref);
  if (!items.length) { toast(onlyMist ? 'Помилок у числівниках немає' : 'Не вдалося скласти вправи'); return; }
  track('num', { n: items.length, m: pref.mods.join(',') });
  startSession({ title: 'Числівники потреновано', label: 'Тренажер числівників', resumeKey: onlyMist ? null : 'misc:Тренажер числівників', parts: [{ items }] });
}
/** «Перевір число»: цифри → слова, порядковий, збірний, кратний */
function numConverter() {
  const out = h('div', { class: 'col', style: 'gap:6px' }), W = NW();
  const inp = h('input', { class: 'txt', type: 'text', inputmode: 'numeric', placeholder: 'Наприклад, 2026', maxLength: 7, 'aria-label': 'Число цифрами', style: 'max-width:200px' });
  const row = (lab, v) => v ? h('div', { class: 'li', style: 'gap:10px' }, h('span', { class: 'tiny muted', style: 'min-width:92px' }, lab), h('b', { class: 'grow', lang: 'sk', style: 'overflow-wrap:anywhere' }, v), canSay() ? speakBtn(v) : null) : null;
  const upd = () => {
    const n = parseInt(String(inp.value).replace(/\D/g, ''), 10);
    if (isNaN(n) || n > 999999) { out.replaceChildren(inp.value ? h('p', { class: 'tiny muted' }, 'Від 0 до 999 999') : ''); return; }
    out.replaceChildren(row('кількісний', numAlts(n).filter(x => !/ /.test(x) || n < 21).slice(0, n <= 2 ? 3 : 1).join(' / ')),
      n >= 1 && (W.ord[n] || (n < 100)) ? row('порядковий', ordForm(n, 'm', 'N') + ' · ' + ordForm(n, 'f', 'N') + ' · ' + ordForm(n, 'n', 'N')) : null,
      W.coll[n] ? row('збірний', W.coll[n].join(' / ')) : null, W.mult[n] ? row('скільки разів', W.mult[n].join(' / ')) : null,
      n >= 1 && n <= 99 ? row('вік', 'Mám ' + agePhrase(n) + '.') : null);
  };
  inp.addEventListener('input', upd);
  return h('div', { class: 'card', style: 'gap:10px' }, h('h3', null, 'Перевір число'), h('p', { class: 'tiny muted', style: 'margin:0' }, 'Введи число — побачиш, як воно пишеться й читається. Зручно для домашніх завдань.'), inp, out);
}
VIEWS.num = main => {
  const N = C.num;
  if (!N) {
    main.append(h('div', { class: 'stack', style: 'max-width:760px' }, h('h1', null, 'Тренажер числівників'),
      h('div', { class: 'card' }, h('p', { class: 'muted', style: 'margin:0' }, canEdit() || !CLOUD ? 'Тренажер ще не завантажений у базу: «Додати урок» → вибери файл n01.json → «Зберегти».' : 'Тренажер скоро з\'явиться: Діма ще не завантажив вправи.'))));
    return;
  }
  const pref = numPref();
  const modBtn = ([id, t, d]) => { const on = pref.mods.includes(id), s = numStat(id);
    return h('label', { class: 'li', style: 'cursor:pointer;gap:10px' }, h('input', { type: 'checkbox', checked: on, style: 'width:20px;height:20px;accent-color:var(--green);flex:none', onchange: e => { const m = e.target.checked ? pref.mods.concat(id) : pref.mods.filter(x => x !== id); if (!m.length) { toast('Залиш хоча б одну тему'); e.target.checked = true; return; } numSetPref({ mods: m }); render(); } }),
      h('div', { class: 'col grow', style: 'gap:0;min-width:0' }, h('span', { class: 'b' }, t), h('span', { class: 'tiny muted', lang: 'sk' }, d)),
      s ? h('span', { class: 'tiny b', style: 'color:' + (s.pct >= 80 ? 'var(--green-t)' : s.pct >= 60 ? 'var(--muted)' : 'var(--orange-t)'), title: 'Правильно з останніх ' + s.n }, s.pct + '%') : null); };
  const rBtn = ([id, t]) => { const on = pref.ranges.includes(id); return h('button', { class: 'chip' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', onclick: () => { const r = on ? pref.ranges.filter(x => x !== id) : pref.ranges.concat(id); if (!r.length) { toast('Залиш хоча б один діапазон'); return; } numSetPref({ ranges: r }); render(); } }, t); };
  const nBtn = n => h('button', { class: 'chip' + (pref.n === n ? ' on' : ''), 'aria-pressed': pref.n === n ? 'true' : 'false', onclick: () => { numSetPref({ n }); render(); } }, n + ' завдань');
  const mist = Object.entries(S.mistakes).filter(([k, m]) => /^num:/.test(k) && m && m.task && (mOpen(m) || mRecheck(m))).length;
  const start = h('div', { class: 'card raised', style: 'gap:12px' },
    h('h2', null, 'Потренуватися'),
    h('div', { class: 'list' }, NUM_MODS.map(modBtn)),
    pref.mods.includes('cisla') ? h('div', { class: 'col', style: 'gap:6px' }, h('span', { class: 'tiny b muted' }, 'Числа словами — діапазон'), h('div', { class: 'row wrap', style: 'gap:6px' }, NUM_RANGES.map(rBtn))) : null,
    h('div', { class: 'row wrap', style: 'gap:6px' }, [10, 20, 30].map(nBtn)),
    h('button', { class: 'btn wide', onclick: () => startNum(numPref()) }, 'Почати'),
    mist ? h('button', { class: 'btn ghost wide', onclick: () => startNum(numPref(), true) }, 'Повторити помилки в числівниках (' + mist + ')') : null,
    h('p', { class: 'tiny muted', style: 'margin:0' }, 'Завдання щоразу нові: числа, дати й ціни складаються випадково. Відсоток біля теми — правильні з останніх 30 відповідей.'));
  const rules = h('div', { class: 'col', style: 'gap:8px' }, h('h2', null, 'Правила'), (N.rules || []).map(r => h('details', { class: 'hsec' }, h('summary', null, h('span', { class: 'grow' }, r.t)), h('div', { class: 'hbody' }, renderBlocks(r.blocks)))));
  main.append(h('div', { class: 'stack', style: 'max-width:820px' }, h('h1', null, 'Тренажер числівників'),
    h('p', { class: 'muted' }, 'Усе про числа: як їх писати й чути, з якими формами іменників вони стоять, як змінюються за відмінками, годинник, дати, ціни, вік.'),
    start, numConverter(), rules));
};

/* ---------- «Тренажер фраз» ----------
   S.phr[id] = { k: правильних поспіль, ok, bad, last: дата, ts } — «знаю», коли k ≥ 2.
   Налаштування: S.settings.phr = { topics: [id груп], types: [типи вправ], n }. */
const PHR_TYPES = [
  ['mean', 'Що це означає?', 'словацька фраза → вибери переклад'],
  ['say', 'Як сказати?', 'український текст → вибери словацьку фразу'],
  ['listen', 'Послухай', 'фраза звучить → вибери, що вона означає'],
  ['build', 'Склади фразу', 'розстав слова в правильному порядку'],
  ['gap', 'Пропущене слово', 'впиши слово, якого бракує'],
  ['write', 'Переклади сам', 'напиши фразу словацькою повністю'],
  ['match', 'З\'єднай пари', '5 фраз і їхні переклади']
];
const phrHash = t => { let x = 0; for (const ch of String(t)) x = (x * 31 + ch.codePointAt(0)) >>> 0; return x.toString(36); };
const phrId = (g, x) => g.id + ':' + phrHash(x.sk);
const phrKnown = id => ((S.phr || {})[id] || {}).k >= 2;
function phrMark(id, ok) {
  S.phr = S.phr || {}; const r = S.phr[id] || { k: 0, ok: 0, bad: 0 };
  if (ok) { r.ok++; r.k = (r.k || 0) + 1; } else { r.bad++; r.k = 0; }
  r.last = today(); r.ts = Date.now(); S.phr[id] = r;
}
function phrPref() {
  const P = C.phrases, all = P ? P.groups.map(g => g.id) : [];
  const p = Object.assign({ topics: all, types: ['mean', 'say', 'listen', 'build', 'gap', 'write', 'match'], n: 20 }, (S.settings && S.settings.phr) || {});
  p.topics = p.topics.filter(t => all.includes(t)); if (!p.topics.length) p.topics = all.slice();
  p.types = p.types.filter(t => PHR_TYPES.some(x => x[0] === t)); if (!p.types.length) p.types = ['mean', 'say'];
  return p;
}
const phrSetPref = o => { S.settings = S.settings || {}; S.settings.phr = Object.assign(phrPref(), o); save(); };
/** чи підходить фраза для вправи, де її треба розібрати на слова */
const phrPlain = sk => !/[…\/()–]/.test(sk) && !/\.\.\./.test(sk);
const phrWords = sk => sk.replace(/[.!?,;:]+/g, ' ').split(/\s+/).filter(Boolean);
/** завдання з фрази певного типу або null, якщо фраза для нього не підходить */
function phrTask(type, g, x, pool) {
  const id = phrId(g, x), kick = 'Тренажер фраз · ' + g.t;
  const others = (key, n) => {
    const seen = new Set([x[key]]), out = [];
    const near = shuffle(g.items.filter(y => y !== x)), far = shuffle(pool.filter(y => y.x !== x && y.g !== g).map(y => y.x));
    for (const y of near.concat(far)) { if (out.length >= n) break; if (!seen.has(y[key])) { seen.add(y[key]); out.push(y[key]); } }
    return out;
  };
  const choice = (q, opts, extra) => { const o = shuffle(opts); return Object.assign({ t: 'choice', kick, q, o, a: o.indexOf(opts[0]) }, extra); };
  const base = { L: null, phr: id, mkey: 'phr:' + id + ':' + type };
  if (type === 'mean') return Object.assign(base, { type: 'choice', task: choice('Що це означає?', [x.uk].concat(others('uk', 3)), { sk: x.sk }) });
  if (type === 'say') return Object.assign(base, { type: 'choice', task: choice('Як сказати словацькою?', [x.sk].concat(others('sk', 3)), { ukq: x.uk }) });
  if (type === 'listen') { if (!canSay() || /[()\/]/.test(x.sk)) return null; return Object.assign(base, { type: 'choice', task: choice('Що ти почув?', [x.uk].concat(others('uk', 3)), { audio: x.sk }) }); }
  const w = phrWords(x.sk);
  if (type === 'build') { if (!phrPlain(x.sk) || w.length < 3 || w.length > 10) return null; return Object.assign(base, { type: 'build', task: { t: 'build', kick, q: 'Склади фразу', sk: x.sk, uk: x.uk } }); }
  if (type === 'gap') {
    if (!phrPlain(x.sk) || w.length < 3) return null;
    const cand = w.map((v, i) => [v, i]).filter(([v]) => v.length >= 3 && /^[\p{L}]+$/u.test(v)); if (!cand.length) return null;
    const [word] = cand[Math.floor(Math.random() * cand.length)];
    const re = new RegExp('(^|[^\\p{L}])' + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}])', 'u');
    const sk = x.sk.replace(re, (m, pre) => pre + '___'); if (!sk.includes('___')) return null;
    return Object.assign(base, { type: 'input', task: { t: 'input', kick, q: 'Впиши пропущене слово', sk, showHint: true, uk: x.uk, a: [word] } });
  }
  if (type === 'write') { if (!phrPlain(x.sk) || x.sk.includes(',') || w.length > 6) return null; return Object.assign(base, { type: 'tr', task: { t: 'tr', kick, q: 'Переклади словацькою', uk: x.uk, a: [x.sk.replace(/[.!?]+$/, '')] } }); }
  return null;
}
/** вибір фраз: спершу ті, що не вдалися, далі нові, далі ті, що вчиш; знайомі — зрідка */
function phrItems(pref) {
  const P = C.phrases; if (!P) return [];
  const pool = P.groups.filter(g => pref.topics.includes(g.id)).flatMap(g => g.items.map(x => ({ g, x, id: phrId(g, x) })));
  if (!pool.length) return [];
  const st = S.phr || {}, t0 = today();
  const weight = o => { const r = st[o.id]; if (!r) return 2; if (r.k === 0) return 3; if (r.k === 1) return 1.6; return r.last && r.last < addDays(t0, -7) ? 0.8 : 0.25; };
  const n = Math.min(pref.n, pool.length + 5);
  const bag = pool.map(o => ({ o, w: weight(o) * (0.6 + Math.random()) })).sort((a, b) => b.w - a.w).map(v => v.o);
  const types = pref.types.filter(t => t !== 'match');
  /* рівень фрази визначає, які вправи підходять; серед них — випадково, щоб не було одноманітно */
  const order = r => shuffle(!r ? ['mean', 'mean', 'listen', 'say'] : r.k === 0 ? ['say', 'mean', 'build', 'gap', 'listen'] : r.k === 1 ? ['build', 'gap', 'say', 'listen', 'match'] : ['write', 'gap', 'build', 'say']).filter((t, i, a) => a.indexOf(t) === i);
  const out = [];
  for (const o of bag) {
    if (out.length >= n) break;
    const want = order(st[o.id]).filter(t => types.includes(t)).concat(shuffle(types));
    for (const t of want) { const it = phrTask(t, o.g, o.x, pool); if (it) { out.push(it); break; } }
  }
  /* «З'єднай пари» — 1 на кожні 8 завдань */
  if (pref.types.includes('match')) {
    const short = shuffle(pool.filter(o => o.x.sk.length <= 28 && o.x.uk.length <= 32));
    const uniq = []; const seen = new Set(); short.forEach(o => { if (!seen.has(o.x.sk) && !seen.has(o.x.uk)) { seen.add(o.x.sk); seen.add(o.x.uk); uniq.push(o); } });
    const m = types.length ? Math.floor(n / 8) : Math.max(1, Math.round(n / 5));
    for (let i = 0; i < m && uniq.length >= 5 * (i + 1); i++) {
      const five = uniq.slice(i * 5, i * 5 + 5);
      out.splice(Math.min(out.length, (i + 1) * 7), 0, { type: 'match', L: null, task: { t: 'match', q: 'З\'єднай фрази з перекладом', pairs: five.map(o => [o.x.sk, o.x.uk]) } });
      if (out.length > n) out.pop();
    }
  }
  return out;
}
function startPhr(pref, onlyMist) {
  const items = onlyMist ? shuffle(mistakeItems(m => m.task && /^Тренажер фраз/.test(m.task.kick || ''))).slice(0, 30) : phrItems(pref);
  if (!items.length) { toast('Немає фраз для вправ: вибери теми'); return; }
  track('phr', { n: items.length, tp: pref.topics.length, ty: pref.types.join(',') });
  startSession({ title: 'Фрази потреновано', label: 'Тренажер фраз', resumeKey: 'misc:Тренажер фраз', parts: [{ items }] });
}
VIEWS.phrases = (main, sub) => {
  const P = C.phrases;
  if (!P) {
    main.append(h('div', { class: 'stack', style: 'max-width:760px' }, h('h1', null, 'Тренажер фраз'),
      h('div', { class: 'card' }, h('p', { class: 'muted', style: 'margin:0' }, canEdit() || !CLOUD ? 'Фрази ще не завантажені в базу: «Додати урок» → вибери файл frazy-p01.json → «Зберегти фрази».' : 'Фрази скоро з\'являться.'))));
    return;
  }
  const pref = phrPref(), st = S.phr || {};
  const total = phraseCount(P), known = P.groups.reduce((n, g) => n + g.items.filter(x => phrKnown(phrId(g, x))).length, 0);
  const gStat = g => { const k = g.items.filter(x => phrKnown(phrId(g, x))).length; return k; };
  /* теми */
  const topicBtn = g => { const on = pref.topics.includes(g.id), k = gStat(g);
    return h('button', { class: 'chip topic' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', onclick: () => { const t = on ? pref.topics.filter(x => x !== g.id) : pref.topics.concat(g.id); if (!t.length) { toast('Залиш хоча б одну тему'); return; } phrSetPref({ topics: t }); render(); } },
      h('span', null, g.t), h('span', { class: 'tn' }, k + '/' + g.items.length)); };
  const allOn = pref.topics.length === P.groups.length;
  const topics = h('div', { class: 'card' },
    h('div', { class: 'spread wrap', style: 'gap:8px' }, h('h3', null, 'Теми'), h('div', { class: 'row', style: 'gap:10px' },
      h('button', { class: 'link small b', onclick: () => { phrSetPref({ topics: P.groups.map(g => g.id) }); render(); }, disabled: allOn }, 'Усі'),
      h('button', { class: 'link small b', onclick: () => { phrSetPref({ topics: [P.groups[0].id] }); render(); } }, 'Лише одна'))),
    h('div', { class: 'row wrap', style: 'gap:6px' }, P.groups.map(topicBtn)),
    h('p', { class: 'tiny muted', style: 'margin:0' }, 'Число біля теми — скільки фраз уже знаєш (2 правильні відповіді поспіль).'));
  /* вправи */
  const typeRow = ([id, t, d]) => { const on = pref.types.includes(id), dis = id === 'listen' && !canSay();
    return h('label', { class: 'li', style: 'cursor:pointer;gap:10px' + (dis ? ';opacity:.55' : '') }, h('input', { type: 'checkbox', checked: on && !dis, disabled: dis, style: 'width:20px;height:20px;accent-color:var(--green);flex:none', onchange: e => { const ty = e.target.checked ? pref.types.concat(id) : pref.types.filter(x => x !== id); if (!ty.length) { e.target.checked = true; toast('Залиш хоча б одну вправу'); return; } phrSetPref({ types: ty }); } }),
      h('div', { class: 'col', style: 'gap:0' }, h('span', { class: 'b' }, t), h('span', { class: 'tiny muted' }, dis ? 'потрібна словацька озвучка на пристрої' : d))); };
  const nBtn = n => h('button', { class: 'chip' + (pref.n === n ? ' on' : ''), 'aria-pressed': pref.n === n ? 'true' : 'false', onclick: () => { phrSetPref({ n }); render(); } }, n + ' завдань');
  const inTopics = P.groups.filter(g => pref.topics.includes(g.id)).reduce((n, g) => n + g.items.length, 0);
  const mist = Object.keys(S.mistakes).filter(k => /^phr:/.test(k) && mOpen(S.mistakes[k])).length;
  const start = h('div', { class: 'card raised' },
    h('div', { class: 'spread wrap', style: 'gap:8px' }, h('h2', null, 'Потренуватися'), h('span', { class: 'small muted' }, 'Фраз у вибраних темах: ' + inTopics)),
    h('div', { class: 'row wrap', style: 'gap:6px' }, [10, 20, 30].map(nBtn)),
    h('button', { class: 'btn wide', onclick: () => startPhr(phrPref()) }, 'Почати'),
    mist ? h('button', { class: 'btn ghost wide', onclick: () => startPhr(phrPref(), true) }, 'Повторити помилки у фразах (' + mist + ')') : null,
    h('p', { class: 'tiny muted', style: 'margin:0' }, 'Спершу — фрази, які не вдалися, і нові; знайомі повертаються рідше. Неправильні відповіді йдуть у «Помилки».'));
  const types = h('details', { class: 'hsec' }, h('summary', null, h('span', { class: 'grow' }, 'Вправи'), h('span', { class: 'tiny muted' }, pref.types.length + ' з ' + PHR_TYPES.length)), h('div', { class: 'hbody' }, h('div', { class: 'list' }, PHR_TYPES.map(typeRow))));
  /* усі фрази: пошук, озвучка, копіювати, + в картки */
  const copyBtn = sk => h('button', { class: 'iconbtn', 'aria-label': 'Скопіювати: ' + sk, title: 'Скопіювати', onclick: () => copyText(sk, 'Скопійовано') }, icon('copy'));
  const addBtn = x => { const d = myCardDup(x.sk), mine = d && d.mine;
    return h('button', { class: 'iconbtn' + (mine ? ' on' : ''), 'aria-label': mine ? 'Уже в «Моїх словах»' : 'Додати в картки: ' + x.sk, title: mine ? 'Уже в «Моїх словах»' : '+ в картки', disabled: mine, onclick: e => { addMyCard(x.sk, x.uk, ''); save(); track('myc', { w: x.sk, uk: x.uk, src: 'phrases' }); toast('Додано в «Мої слова»: повтор сьогодні ввечері'); const b = e.currentTarget; b.disabled = true; b.classList.add('on'); b.replaceChildren(icon('check')); } }, icon(mine ? 'check' : 'plus')); };
  const row = (x, g) => h('div', { class: 'li phr' }, h('div', { class: 'col grow', style: 'gap:1px;min-width:0' }, h('span', { class: 'b', lang: 'sk' }, x.sk, g && phrKnown(phrId(g, x)) ? h('span', { class: 'kn', title: 'Знаєш' }, ' ✓') : null), h('span', { class: 'small muted' }, x.uk), x.n ? h('span', { class: 'tiny muted' }, x.n) : null), h('div', { class: 'row', style: 'gap:2px;flex:none' }, speakBtn(x.sk), copyBtn(x.sk), addBtn(x)));
  const box = h('div', { class: 'stack' });
  const q = h('input', { class: 'txt', type: 'search', placeholder: 'Пошук: квиток, лікар, перепрошую, platiť…', 'aria-label': 'Пошук фраз', autocomplete: 'off' });
  const fold = v => String(v).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const draw = () => {
    const t = fold(q.value.trim());
    if (!t) { box.replaceChildren(...P.groups.map(g => h('details', { class: 'hsec' }, h('summary', null, h('span', { class: 'grow' }, g.t), h('span', { class: 'tiny muted' }, gStat(g) + '/' + g.items.length)), h('div', { class: 'hbody' }, h('div', { class: 'list' }, g.items.map(x => row(x, g))))))); return; }
    const hits = [];
    P.groups.forEach(g => g.items.forEach(x => { if (fold(x.sk + ' ' + x.uk + ' ' + (x.n || '')).includes(t)) hits.push([g, x]); }));
    box.replaceChildren(hits.length ? h('div', { class: 'card' }, h('p', { class: 'small muted', style: 'margin:0 0 6px' }, 'Знайдено: ' + hits.length), h('div', { class: 'list' }, hits.slice(0, 80).map(([g, x]) => row(Object.assign({}, x, { n: g.t + (x.n ? ' · ' + x.n : '') }), g)))) : h('p', { class: 'muted' }, 'Нічого не знайдено. Спробуй інше слово.'));
  };
  let qt = null; q.addEventListener('input', () => { clearTimeout(qt); qt = setTimeout(() => { draw(); if (q.value.trim().length > 2) track('fsearch', { q: q.value.trim().slice(0, 40) }); }, 250); });
  draw();
  main.append(h('div', { class: 'stack', style: 'max-width:860px' }, h('h1', null, 'Тренажер фраз'),
    h('p', { class: 'muted', style: 'margin-top:-6px' }, 'Готові фрази для занять, міста й побуту. Знаєш ' + known + ' з ' + total + '.'),
    start, topics, types,
    h('h2', { style: 'margin:10px 0 0' }, 'Усі фрази'), q, box));
};

/** колишній розділ «e-slovak»: посилання тепер на сторінці уроку */
VIEWS.eslovak = () => { location.replace('#lessons'); };
/** картка «e-slovak» на сторінці уроку: блоки, які задала викладачка; адмін може додати посилання */
function eslovakCard(L) {
  const links = (Array.isArray(L.eslovak) ? L.eslovak : []).concat((S.links && S.links[L.id]) || []).filter(x => x && typeof x.url === 'string' && /^https:\/\//.test(x.url));
  if (!links.length && !isAdmin()) return null;
  const t = h('input', { class: 'txt', placeholder: 'Назва блоку, напр. Blok 4 – E2, E3', 'aria-label': 'Назва блоку' });
  const u = h('input', { class: 'txt', placeholder: 'https://…', 'aria-label': 'Посилання' });
  return h('div', { class: links.length ? 'card' : '' }, links.length ? h('h3', null, 'e-slovak') : null,
    links.length ? h('div', { class: 'list' }, links.map(x => h('div', { class: 'li' }, h('a', { href: x.url, target: '_blank', rel: 'noopener', class: 'grow b' }, x.title || x.url)))) : null,
    isAdmin() ? h('details', null, h('summary', { class: 'b small', style: 'cursor:pointer;padding:8px 0' }, links.length ? 'Додати посилання' : 'Додати посилання на e-slovak'), h('div', { class: 'col' }, t, u, h('button', { class: 'btn small', onclick: () => {
      const url = u.value.trim(); if (!/^https:\/\//.test(url)) { toast('Посилання має починатися з https://'); return; }
      S.links = S.links || {}; (S.links[L.id] = S.links[L.id] || []).push({ title: t.value.trim() || url, url }); save(); render();
    } }, 'Додати'))) : null);
}

/** рядок «Озвучка»: стан, вмикач і, якщо голосу немає, посилання на гайд у довідці */
function ttsRow() {
  const miss = ttsMissing(), dot = ttsDot();
  const state = SK_VOICE ? (S.settings.tts === false ? 'вимкнено' : 'увімкнено (' + SK_VOICE.name + ')') : !VOICE_READY ? 'перевіряю…' : 'немає словацького голосу на цьому пристрої';
  const row = h('div', { class: 'spread tts-row' },
    h('div', { class: 'col', style: 'gap:2px;min-width:0' },
      h('span', null, 'Озвучка', h('a', { class: 'qlink', href: '#help-voice', 'aria-label': 'Довідка про озвучку', title: 'Довідка про озвучку' }, icon('help')), dot ? h('span', { class: 'ndot inline' }) : null, ': ', h('b', null, state)),
      miss ? h('a', { class: 'small b', href: '#help-voice' }, 'Гайд, як встановити словацьку озвучку для слів →') : null),
    SK_VOICE ? h('button', { class: 'btn ghost small', onclick: () => { S.settings.tts = S.settings.tts === false; save(); render(); } }, S.settings.tts === false ? 'Увімкнути' : 'Вимкнути') : null);
  if (dot) {
    /* крапка в меню гасне, коли рядок справді з'явився на екрані */
    if ('IntersectionObserver' in window) { const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); setTimeout(ttsSeen, 600); } }, { threshold: 0.6 }); setTimeout(() => io.observe(row), 0); }
    else setTimeout(ttsSeen, 600);
  }
  return row;
}
/* ---------- вибір тексту: граматика й лексика окремо, номер уроку, позначка «пройдено» ---------- */
const TXT_TAB = { v: null };
function textPicker(mark, open, icn) {
  const all = Object.values(C.lessons).filter(L => L.text && (L.text.paras || []).length && ['g', 'v'].includes(L.track));
  const tabs = [['g', 'Граматика'], ['v', 'Лексика']].filter(([k]) => all.some(L => L.track === k));
  if (!TXT_TAB.v || !tabs.some(t => t[0] === TXT_TAB.v)) TXT_TAB.v = tabs.length ? tabs[0][0] : 'g';
  const cur = onCourse() ? courseNum() : 0;
  const list = all.filter(L => L.track === TXT_TAB.v).sort((a, b) => a.num - b.num);
  const seg = h('div', { class: 'seg', role: 'tablist' }, tabs.map(([k, l]) => h('button', { class: TXT_TAB.v === k ? 'on' : '', role: 'tab', 'aria-selected': TXT_TAB.v === k ? 'true' : 'false', type: 'button', onclick: () => { TXT_TAB.v = k; render(); } }, l + ' · ' + all.filter(L => L.track === k).length)));
  return h('div', { class: 'col', style: 'gap:14px' }, tabs.length > 1 ? seg : null,
    h('div', { class: 'tgrid' }, list.map(L => {
      const m = mark(L), q = (L.text.qs || []).length, now = L.num === cur;
      return h(typeof open(L) === 'string' ? 'a' : 'button', Object.assign({ class: 'ttx' + (m ? ' done' : '') + (now ? ' now' : ''), type: typeof open(L) === 'string' ? null : 'button' }, typeof open(L) === 'string' ? { href: open(L) } : { onclick: open(L) }),
        h('span', { class: 'tnum ' + L.track }, L.num),
        h('span', { class: 'col grow', style: 'gap:2px;min-width:0' }, h('span', { class: 'b ttl', lang: 'sk' }, L.text.title),
          h('span', { class: 'tiny muted' }, L.text.paras.length + ' ' + plural(L.text.paras.length, 'абзац', 'абзаци', 'абзаців') + (q ? ' · ' + q + ' ' + plural(q, 'питання', 'питання', 'питань') : '') + (now ? ' · курс зараз тут' : ''))),
        m ? h('span', { class: 'tok', title: m }, '✓') : h('span', { class: 'tgo', html: I[icn] }));
    })));
}
/** текст зараховано (прочитано / прослухано), лише якщо всі питання до нього в сесії отримали відповідь */
function textQsDone() { const qs = (PL.items || []).filter(x => x.type === 'choice' || x.type === 'tfn'); return qs.length > 0 && qs.every(x => x.answered && x._st); }
/* ---------- аудіювання: текст уроку на слух, потім питання ---------- */
const LRATE = () => (S.settings && S.settings.lrate) || 0.95;
function startListen(L) {
  const tx = L.text; if (!tx) return;
  const items = tx.paras.map((p, pi) => ({ type: 'listen', L, pi, n: tx.paras.length }))
    .concat((tx.qs || []).map((q, qi) => ({ type: 'choice', L, mkey: L.id + ':lq' + qi, task: { t: 'choice', q: 'Що ти почув(-ла)?', sk: q.q, uk: q.uk, o: q.o, a: q.a, why: q.why } })), tfnItems(L));
  track('listen', { id: L.id });
  startSession({ title: 'Аудіювання пройдено', label: 'Аудіювання · урок ' + L.num, parts: [{ items }], onEnd: () => { if (!textQsDone()) return; S.news = Object.assign({}, S.news, { lst: Object.assign({}, (S.news || {}).lst, { [L.id]: today() }) }); save(); } });
}
RENDER.listen = (it, root) => {
  const L = it.L, tx = L.text, p = tx.paras[it.pi];
  put(root, h('h1', null, it.pi === 0 ? 'Послухай текст' : 'Слухай далі'), h('p', { class: 'small muted', style: 'margin:-4px 0 0' }, 'Абзац ' + (it.pi + 1) + ' з ' + it.n + '. Спершу без тексту. Можна переслухати скільки треба' + ((tx.qs || []).length ? ', потім будуть питання.' : '.')));
  if (!canSay()) { put(root, h('div', { class: 'note small' }, 'На цьому пристрої немає словацького голосу, тож послухати не вийде. Як його додати — «Довідка» → «Словацька озвучка». Поки можна прочитати текст.'), paraEl(tx, it.pi, h('div', { class: 'pop', hidden: true }))); return { primary: { label: 'Далі', fn: next } }; }
  const play = h('button', { class: 'lplay', type: 'button', 'aria-label': 'Слухати абзац', onclick: e => { sayToggle(p.sk, LRATE(), e.currentTarget); track('lplay', {}); } }, icon('speak'));
  const rates = [[0.75, 'Повільно'], [0.95, 'Звичайно']];
  const chips = h('div', { class: 'row', style: 'gap:6px;justify-content:center' }, rates.map(([r, l]) => h('button', { class: 'chip' + (Math.abs(LRATE() - r) < 0.01 ? ' on' : ''), type: 'button', onclick: e => { S.settings = Object.assign({}, S.settings, { lrate: r }); save(); chips.querySelectorAll('.chip').forEach(c => c.classList.remove('on')); e.currentTarget.classList.add('on'); sayToggle(p.sk, r, play); } }, l)));
  const pop = h('div', { class: 'pop', hidden: true, role: 'status' });
  const textBox = h('div', { hidden: true }, paraEl(tx, it.pi, pop), pop);
  const showT = h('button', { class: 'link small b', type: 'button', onclick: () => { textBox.hidden = !textBox.hidden; showT.textContent = textBox.hidden ? 'Показати текст' : 'Сховати текст'; } }, 'Показати текст');
  put(root, h('div', { class: 'lbox' }, play, chips, showT), textBox);
  setTimeout(() => { if (PL.cur === it) sayToggle(p.sk, LRATE(), play); }, 400);
  return { primary: { label: 'Далі', fn: () => { stopSpeech(); next(); } } };
};
/** «Знайди помилку»: 10 речень з уроків, які ти вже почав (або до уроку курсу) */
function fixPool() {
  const started = Object.values(C.lessons).filter(L => ['g', 'v'].includes(L.track) && L.days.some(d => isDone(L, d)));
  const src = started.length ? started : Object.values(C.lessons).filter(L => ['g', 'v'].includes(L.track) && (!onCourse() || L.num <= courseNum()));
  return src.flatMap(L => lessonPool(L).map(fixItem).filter(Boolean));
}
VIEWS.fixit = main => {
  const pool = fixPool();
  main.append(h('div', { class: 'stack', style: 'max-width:760px' }, h('h1', null, 'Знайди помилку'),
    h('p', { class: 'muted', style: 'margin-top:-6px' }, 'У кожному реченні одне неправильне слово: не той відмінок, рід, закінчення чи прийменник. Торкнись його. Якщо незрозуміло, що мало бути, — «Підказка» покаже переклад.'),
    h('div', { class: 'card', style: 'gap:10px' }, h('div', { class: 'fixs', style: 'pointer-events:none' }, ['Sedím', 'vo', 'vlak.'].map((w, i) => h('span', { class: 'ftok' + (i === 2 ? ' bad' : '') }, w))), h('span', { class: 'tiny muted' }, 'Приклад: «Sedím vo vlak» → правильно «Sedím vo vlaku».')),
    pool.length ? h('button', { class: 'btn wide', onclick: () => fixRun() }, 'Почати · 10 речень') : h('p', { class: 'muted' }, 'Пройди хоча б один день уроку — і тут з\'являться речення.'),
    h('p', { class: 'tiny muted', style: 'margin:0' }, 'Речень зараз: ' + pool.length + '. Ще по два такі завдання є в днях повторення кожного уроку (6-й і 7-й день).')));
};
/** «Перетвори речення»: 10 з уроків, які ти почав (або до уроку курсу) */
function tfPool() {
  const ls = Object.values(C.lessons).filter(L => (L.tf || []).length);
  const started = ls.filter(L => L.days.some(d => isDone(L, d)));
  return (started.length ? started : ls.filter(L => !onCourse() || L.num <= courseNum())).flatMap(L => tfItems(L));
}
function tfRun() { startSession({ title: 'Речення перетворено', label: 'Перетвори речення', parts: [{ items: sample(tfPool(), 10) }], more: () => ({ label: 'Ще 10 речень', fn: tfRun }) }); }
VIEWS.tfx = main => {
  const pool = tfPool();
  main.append(h('div', { class: 'stack', style: 'max-width:760px' }, h('h1', null, 'Перетвори речення'),
    h('p', { class: 'muted', style: 'margin-top:-6px' }, 'Дано речення й що з ним зробити: поставити в минулий час, у множину, зробити заперечення чи питання. Напиши, яким воно стане. «Підказка» покаже переклад потрібного речення.'),
    h('div', { class: 'card', style: 'gap:6px' }, h('span', { class: 'tiny b muted' }, 'Приклад · Постав у минулий час'), h('span', { lang: 'sk', class: 'b' }, 'Pracujem doma. → Pracoval som doma.')),
    pool.length ? h('button', { class: 'btn wide', onclick: tfRun }, 'Почати · 10 речень') : h('p', { class: 'muted' }, 'Таких завдань у твоїх уроках ще немає — вони додаються поступово.'),
    pool.length ? h('p', { class: 'tiny muted', style: 'margin:0' }, 'Речень зараз: ' + pool.length + '. Ще по одному такому завданню є в днях 2–5 уроків.') : null));
};
function fixRun() { startSession({ title: 'Помилки знайдено', label: 'Знайди помилку', parts: [{ items: sample(fixPool(), 10) }], more: () => ({ label: 'Ще 10 речень', fn: fixRun }) }); }
/** хаб «Тренажери»: усі тренажери й повторення на одній сторінці */
VIEWS.train = main => {
  const sub = r => r === 'mistakes' ? (mistakeCount() ? mistakeCount() + ' ' + plural(mistakeCount(), 'чекає', 'чекають', 'чекають') : 'усе виправлено') : (rvOpenN() ? rvOpenN() + ' ' + plural(rvOpenN(), 'відкрита', 'відкриті', 'відкритих') : 'нових немає');
  const hot = r => (r === 'mistakes' && mistakeCount()) || (r === 'review' && rvOpenN());
  main.append(h('div', { class: 'stack', style: 'max-width:860px' }, h('h1', null, 'Тренажери'),
    h('p', { class: 'muted', style: 'margin-top:-6px' }, 'Усе, що понад «Сесію на сьогодні».'),
    h('div', { class: 'thub' }, TRAIN.filter(t => ['mistakes', 'review'].includes(t[0])).map(([r, label, ic]) => h('a', { class: 'ttile' + (hot(r) ? ' hot' : ''), href: '#' + r },
      h('span', { class: 'ico ' + (hot(r) ? 'o' : 'g'), html: I[ic] }), h('b', null, label), h('span', { class: 'tiny muted' }, sub(r))))),
    CLOUD && aiOn() ? h('a', { class: 'gbig', href: '#hw' }, h('div', { class: 'hd' }, h('span', { class: 'ico g', html: I.pen }), h('b', null, 'Домашка'), h('span', { class: 'arr', 'aria-hidden': 'true' }, '›')), h('div', { class: 'inc' }, ['Скрін вправи', 'Підказки по кроках', 'Історія'].map(x => h('span', null, x)))) : null,
    trainGroups().map(([r, label, ic, inc]) => h('a', { class: 'gbig', href: '#' + r },
      h('div', { class: 'hd' }, h('span', { class: 'ico g', html: I[ic] }), h('b', null, label), h('span', { class: 'arr', 'aria-hidden': 'true' }, '›')),
      h('div', { class: 'inc' }, inc.map(x => h('span', null, x)))))));
};

/* ---------- «Домашка» (4.24): скрін вправи → підказки крок за кроком. Переписки зберігає сервер, кожен бачить лише свої ---------- */
const HWS = { list: null, d: null, busy: false, err: '', t: '', ph: [], pic: new Map() };
const HW_ERR = { off: 'ШІ-помічник зараз вимкнений.', limit: 'На сьогодні вистачить: денну межу повідомлень вичерпано. Продовжимо завтра.', rate: 'ШІ перевантажений. Спробуй за хвилину.', 'no-provider': 'Читати фото вміє лише Claude, а його ключа на сервері немає.', long: 'Ця розмова вже дуже довга. Почни нову.', gone: 'Цієї розмови вже немає.', 'too-big': 'Фото завелике. Обріж його до самої вправи.', 'no-kv': 'Для домашки потрібне сховище NOTIFY_CACHE у воркері.', parse: 'ШІ відповів незрозуміло. Спробуй ще раз.', model: 'ШІ не відповів. Спробуй ще раз.', old: 'Онови worker.js: ця версія ще не вміє допомагати з домашкою.', net: 'Немає зв\'язку з сервером. Перевір інтернет.' };
async function hwCall(body, raw) {
  const t0 = Date.now(), go2 = async re => fetch(AI.url.replace(/\/$/, '') + '/hw', { method: 'POST', headers: { authorization: 'Bearer ' + await window.Cloud.idToken(re), 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const er = (c, j) => Object.assign(new Error(HW_ERR[c] || HW_ERR.model), { code: c, detail: j && j.detail }); let x, j;
  try { x = await go2(false); if (x.status === 401) x = await go2(true); if (raw && x.ok) return await x.text(); } catch (e) { throw er('net'); }
  try { j = await x.json(); } catch (e) { throw er(x.ok ? 'old' : 'model'); }
  if (body.a === 'new' || body.a === 'say') track('ai', Object.assign({ k: 'hw', ok: j.ok ? 1 : 0, ms: Date.now() - t0 }, j.ok ? {} : { er: j.error }, aiUse(j)));
  if (!j.ok) throw er(j.error || 'model', j); return j;
}
const hwWhen = t => { const d = dstr(new Date(t)); return d === today() ? 'сьогодні' : d === addDays(today(), -1) ? 'учора' : fmtDate(d); };
/** фото з розмови: тягнемо раз, далі з пам'яті */
function hwPic(id, n) { const k = id + ':' + n; if (!HWS.pic.has(k)) { const p = hwCall({ a: 'photo', id, n }, true).then(b => 'data:image/jpeg;base64,' + b); HWS.pic.set(k, p); p.catch(() => HWS.pic.delete(k)); } return HWS.pic.get(k); }
function hwThumb(src) {
  const im = h('img', { alt: 'Фото вправи' }), b = h('button', { class: 'hwth', type: 'button', 'aria-label': 'Відкрити фото', onclick: () => { if (im.src) dialog('Фото', h('img', { src: im.src, alt: 'Фото вправи', class: 'hwbig' }), [['Закрити', () => { }]]); } }, im);
  if (typeof src === 'string') im.src = src; else src.then(x => { im.src = x; }).catch(() => b.remove()); return b;
}
/** поле з кнопкою фото: вставити з буфера (Ctrl+V), перетягнути або вибрати файл; до двох фото за раз */
function hwInput(o) {
  const ta = h('textarea', { class: 'txt cinp', rows: o.rows || 2, spellcheck: 'false', placeholder: o.ph, 'aria-label': o.ph }), row = h('div', { class: 'hwpics' }), file = h('input', { type: 'file', accept: 'image/*', multiple: true, style: 'display:none', 'aria-label': 'Вибрати фото' });
  ta.value = HWS.t; ta.addEventListener('input', () => { HWS.t = ta.value; st(); });
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(min-width:900px)').matches) { e.preventDefault(); if (!sb.disabled) o.send(); } });
  const add = async fs => {
    for (const f of [...fs].filter(x => /^image\//.test(x.type))) { if (HWS.ph.length >= 2) { toast('За один раз — до двох фото'); break; } try { const b = await imgSmall(f); if (b.length > 1400000) { toast(HW_ERR['too-big']); continue; } HWS.ph.push(b); } catch (e) { toast('Це фото не відкрилося. Збережи його як JPG або PNG.'); } } draw(); };
  const pasteH = e => { if (!ta.isConnected) { document.removeEventListener('paste', pasteH); return; } const fs = [...((e.clipboardData && e.clipboardData.files) || [])].filter(x => /^image\//.test(x.type)); if (fs.length) { e.preventDefault(); add(fs); } };
  document.addEventListener('paste', pasteH); file.onchange = () => { add(file.files); file.value = ''; };
  const pb = h('button', { class: 'btn ghost cmic', type: 'button', 'aria-label': 'Додати фото', onclick: () => file.click(), html: I.camera }), sb = h('button', { class: 'btn csend', type: 'button', 'aria-label': 'Надіслати', onclick: () => o.send() }, '↑');
  const st = () => { sb.disabled = HWS.busy || (!HWS.t.trim() && !HWS.ph.length); if (o.onst) o.onst(sb.disabled); };
  const draw = () => { row.replaceChildren(...HWS.ph.map((b, i) => h('span', { class: 'hwp' }, hwThumb('data:image/jpeg;base64,' + b), h('button', { class: 'hwx', type: 'button', 'aria-label': 'Прибрати фото', onclick: () => { HWS.ph.splice(i, 1); draw(); } }, '×')))); row.hidden = !HWS.ph.length; if (o.onpics) o.onpics(HWS.ph.length); st(); };
  const box = h('div', { class: 'cin', ondragover: e => { e.preventDefault(); }, ondrop: e => { e.preventDefault(); add(e.dataTransfer.files); } }, o.big ? null : pb, ta, o.big ? null : sb); draw(); ta.disabled = HWS.busy; pb.disabled = HWS.busy;
  return { box, row, file, ta, pick: () => file.click(), add };
}
async function hwSend(body) {
  if (HWS.busy) return; const t = HWS.t.trim(), ph = HWS.ph.slice(); HWS.busy = true; HWS.err = ''; const d0 = HWS.d;
  if (body.a === 'say') HWS.d = Object.assign({}, d0, { m: d0.m.concat({ r: 'me', t, at: Date.now(), tmp: ph }) }); HWS.t = ''; HWS.ph = []; render();
  try {
    const j = await hwCall(Object.assign({ text: t, ph, lv: mrzLevel() }, body)); track('hw', { a: body.a, ph: ph.length }); HWS.busy = false; HWS.list = null;
    ph.forEach((b, i) => HWS.pic.set(j.d.id + ':' + (j.d.ph - ph.length + i), Promise.resolve('data:image/jpeg;base64,' + b)));
    const here = ROUTE === 'hw' || (d0 && ROUTE === 'hw-' + d0.id) || !d0; HWS.d = j.d; if (body.a === 'new') { if (ROUTE === 'hw') go('hw-' + j.d.id); else toast('Домашка готова: «Домашка»'); } else if (here) render();
  } catch (e) { HWS.busy = false; HWS.d = d0; HWS.t = t; HWS.ph = ph; HWS.err = e.message; if (/^hw/.test(ROUTE)) render(); else toast(e.message); }
}
VIEWS.hw = (main, sub) => {
  if (!CLOUD) { main.append(h('p', null, 'Домашка працює лише з входом через Google.')); return; }
  if (sub) { hwChat(main, sub); return; }
  const list = h('div', { class: 'col', style: 'gap:8px' }), start = h('button', { class: 'btn wide', type: 'button', disabled: true, onclick: () => hwSend({ a: 'new' }) }, 'Почати');
  const drop = h('button', { class: 'hwdrop', type: 'button', onclick: () => inp.pick(), ondragover: e => e.preventDefault(), ondrop: e => { e.preventDefault(); inp.add(e.dataTransfer.files); } }, h('span', { class: 'ico g', html: I.camera }), h('b', null, 'Додати скрін вправи'), h('span', { class: 'small muted' }, window.matchMedia('(min-width:900px)').matches ? 'Вибери файл, перетягни сюди або встав: Ctrl+V' : 'Сфотографуй сторінку або вибери з галереї'));
  const inp = hwInput({ big: true, rows: 3, ph: 'Твоя спроба або що незрозуміло. Можна лишити порожнім', send: () => hwSend({ a: 'new' }), onst: x => { start.disabled = x; }, onpics: n => { drop.hidden = n >= 2; } });
  drop.hidden = HWS.ph.length >= 2;
  const row = x => h('a', { class: 'hwrow', href: '#hw-' + x.id }, h('span', { class: 'mrz-n' + (x.done ? ' ok' : '') }, x.done ? icon('check') : icon('pen')), h('span', { class: 'col grow', style: 'gap:1px;min-width:0' }, h('b', null, x.t), h('span', { class: 'tiny muted' }, hwWhen(x.up) + ' · ' + x.n + ' ' + plural(x.n, 'повідомлення', 'повідомлення', 'повідомлень'))), h('span', { class: 'chev' }, '›'));
  const draw = () => list.replaceChildren(...(HWS.list ? (HWS.list.length ? [h('h2', null, 'Історія')].concat(HWS.list.map(row)) : []) : [h('p', { class: 'small muted' }, 'Завантажую історію…')]));
  draw(); if (!HWS.list) hwCall({ a: 'list' }).then(j => { HWS.list = j.list; draw(); }).catch(e => { list.replaceChildren(h('p', { class: 'small muted' }, e.message)); });
  main.append(h('div', { class: 'stack', style: 'max-width:760px' }, h('h1', null, 'Домашка'), h('p', { class: 'muted', style: 'margin-top:-6px' }, 'ШІ не дасть готових відповідей, а підкаже, де помилка і яке правило згадати. Наприкінці матимеш свої перевірені відповіді для зошита.'),
    aiOn() ? h('div', { class: 'card raised' }, HWS.busy ? h('div', { class: 'col', style: 'align-items:center;gap:10px;padding:18px 0' }, h('div', { class: 'bub ai typing', 'aria-label': 'ШІ читає вправу' }, h('i'), h('i'), h('i')), h('p', { class: 'small muted' }, 'Читаю вправу. Це може тривати до хвилини.')) : [drop, inp.row, inp.box, HWS.err ? h('p', { class: 'small', style: 'color:var(--orange-t)' }, HWS.err) : null, start, inp.file]) : h('div', { class: 'note' }, HW_ERR.off), list));
};
function hwChat(main, id) {
  const back = h('a', { class: 'small b', href: '#hw' }, '← Домашка');
  if (!HWS.d || HWS.d.id !== id) {
    main.append(h('div', { class: 'stack', style: 'max-width:760px' }, back, h('p', { class: 'muted' }, 'Відкриваю розмову…')));
    if (!HWS.busy) hwCall({ a: 'get', id }).then(j => { HWS.d = j.d; HWS.t = ''; HWS.ph = []; HWS.err = ''; if (ROUTE === 'hw-' + id) render(); }).catch(e => { if (ROUTE === 'hw-' + id) main.replaceChildren(h('div', { class: 'stack', style: 'max-width:760px' }, back, h('p', null, e.message))); }); return;
  }
  const D = HWS.d, last = D.m.length - 1;
  const bub = (m, i) => { const pics = (m.ph || []).map(n => hwThumb(hwPic(D.id, n))).concat((m.tmp || []).map(b => hwThumb('data:image/jpeg;base64,' + b)));
    return [pics.length ? h('div', { class: 'hwpics me' }, pics) : null, m.t ? h('div', { class: 'bub ' + (m.r === 'ai' ? 'ai' : 'me'), style: 'white-space:pre-wrap' }, m.r === 'ai' ? rich(m.t) : m.t) : null]; };
  const inp = hwInput({ ph: 'Напиши свою відповідь…', send: () => hwSend({ a: 'say', id }) }), quick = [['Підкажи', 'Підкажи, з чого почати наступний пункт.'], ['Поясни правило', 'Поясни правило простіше, на іншому прикладі.'], ['Схоже речення', 'Дай мені одне схоже речення для практики, не з цієї вправи.']];
  const menu = h('button', { class: 'link small', type: 'button', onclick: () => { const n = h('input', { class: 'txt', value: D.t, maxlength: 60, 'aria-label': 'Назва' });
    dialog('Розмова', h('div', { class: 'col', style: 'gap:8px' }, h('label', { class: 'small b' }, 'Назва'), n), [['Видалити', () => setTimeout(() => dialog('Видалити розмову?', h('p', null, 'Разом із фото, назавжди.'), [['Скасувати', () => { }, 'ghost'], ['Видалити', async () => { try { const j = await hwCall({ a: 'del', id }); HWS.list = j.list; HWS.d = null; go('hw'); } catch (e) { toast(e.message); } }, 'orange']]), 0), 'ghost'], ['Зберегти', async () => { const t = n.value.trim(); if (!t || t === D.t) return; try { const j = await hwCall({ a: 'ren', id, t }); HWS.list = j.list; if (HWS.d && HWS.d.id === id) HWS.d.t = t; if (ROUTE === 'hw-' + id) render(); } catch (e) { toast(e.message); } }]]); } }, 'Змінити');
  const list = h('div', { class: 'chat', 'aria-live': 'polite' }, D.m.flatMap(bub), HWS.busy ? h('div', { class: 'bub ai typing', 'aria-label': 'ШІ пише' }, h('i'), h('i'), h('i')) : null);
  main.append(h('div', { class: 'stack hwc', style: 'max-width:760px' }, back, h('div', { class: 'spread', style: 'gap:10px;align-items:flex-start' }, h('h1', { style: 'font-size:24px' }, D.t), menu),
    D.task ? h('details', { class: 'hsec fold' }, h('summary', null, 'Текст вправи'), h('div', { class: 'hbody' }, h('p', { lang: 'sk', style: 'white-space:pre-wrap;line-height:1.6' }, D.task))) : null, list,
    D.done && !HWS.busy ? h('div', { class: 'note small', style: 'background:var(--green-l);color:var(--green-ink)' }, 'Вправу зроблено ✓ Можеш питати далі або почати нову.') : null,
    aiOn() ? h('div', { class: 'col hwfoot', style: 'gap:8px' }, HWS.err ? h('p', { class: 'small', style: 'color:var(--orange-t)' }, HWS.err) : null, inp.row, inp.box, h('div', { class: 'row wrap', style: 'gap:6px' }, quick.map(([l, t]) => h('button', { class: 'chip', type: 'button', disabled: HWS.busy, onclick: () => { const keep = HWS.t; HWS.t = t; hwSend({ a: 'say', id }).then(() => { if (keep.trim() && !HWS.t) { HWS.t = keep; if (ROUTE === 'hw-' + id) render(); } }); } }, l))), diaBar(inp.ta), inp.file) : h('div', { class: 'note' }, HW_ERR.off)));
  if (last > 1 || HWS.busy) setTimeout(() => { const x = list.lastElementChild; if (x && x.isConnected) x.scrollIntoView({ block: 'center' }); }, 40);
}

/* ---------- «Розмова з ШІ»: рольові сценки з уроків (L.role). Людина — до 10 реплік, разом із ШІ — до 20 ---------- */
const TALK_MAX = 10;
/** підказки в розмові: 'now' — під кожною реплікою, 'end' — лише в підсумку (кожен обирає сам, на пристрої) */
const talkMode = () => Store.get('talk.mode.' + PROFILE, 'now') === 'end' ? 'end' : 'now';
let TALK = null;
function talkList() { return Object.values(C.lessons).filter(L => Array.isArray(L.role)).flatMap(L => L.role.map(sc => ({ L, sc, key: L.id + '-' + sc.id }))).sort((a, b) => (a.L.track === b.L.track ? a.L.num - b.L.num : a.L.track === 'v' ? -1 : 1)); }
const talkExam = x => x.sc.id === 'b1';
function talkOpen(x) { return trainerLessons().includes(x.L) || (talkExam(x) && prepOn()); }
function talkStart(x) { TALK = { key: x.key, x, hist: [{ r: 'ai', t: x.sc.start }], goals: [], fix: {}, done: false, busy: false, sum: null, draft: '' }; track('talk', { a: 'start', k: x.key }); }
VIEWS.talk = (main, sub) => {
  if (!aiOn()) { main.append(h('div', { class: 'stack', style: 'max-width:760px' }, trBack('talk'), h('h1', null, 'Розмова з ШІ'), h('div', { class: 'note' }, 'ШІ-помічник зараз вимкнений.'))); return; }
  const all = talkList(), done = (S.news && S.news.talk) || {}, exam = prepOn() ? all.filter(talkExam) : [];
  if (sub) { const x = all.find(y => y.key === sub); if (!x || !talkOpen(x)) { go('talk'); return; } if (!TALK || TALK.key !== sub) talkStart(x); talkView(main); return; }
  const row = x => { const open = talkOpen(x), d = done[x.key];
    return h(open ? 'a' : 'div', Object.assign({ class: 'scn' + (open ? '' : ' lock') }, open ? { href: '#talk-' + x.key, onclick: () => { if (TALK && TALK.key === x.key && (TALK.done || TALK.sum)) TALK = null; } } : {}),
      talkExam(x) && prepOn() ? h('span', { class: 'em', html: I.mic }) : h('span', { class: 'em ' + x.L.track }, x.L.num),
      h('div', { class: 'col grow', style: 'gap:1px;min-width:0' }, h('b', { lang: 'sk' }, x.sc.t), h('span', { class: 'small muted' }, x.sc.uk + ' · ' + x.sc.task)),
      open ? h('span', { class: 'go' + (d ? ' ok' : '') }, d ? '✓ Ще раз' : 'Почати') : h('span', { class: 'small b muted', style: 'flex:none' }, 'з уроку ' + x.L.num)); };
  main.append(h('div', { class: 'stack', style: 'max-width:760px' }, h('a', { class: 'small b trback', href: '#train' }, '‹ Тренажери'), h('h1', null, 'Розмова з ШІ'),
    h('p', { class: 'muted', style: 'margin-top:-6px' }, 'Сценка за темою уроку: ШІ грає продавця, лікаря чи касира, ти відповідаєш словацькою. Під твоїми репліками — підказки, наприкінці — розбір помилок.'),
    exam.length ? h('div', { class: 'col' }, h('h2', null, 'Усний іспит'), h('p', { class: 'small muted', style: 'margin-top:-4px' }, 'ШІ — екзаменатор: ставить питання по одному, а ти відповідаєш голосом або текстом.'), exam.map(row)) : null,
    exam.length ? h('h2', null, 'Сценки за темами уроків') : null,
    h('div', { class: 'col' }, all.filter(x => !exam.includes(x)).map(row)),
    h('p', { class: 'tiny muted' }, 'У розмові до ' + TALK_MAX + ' твоїх реплік. Сценка відкривається з уроку, де вчать її тему. ШІ іноді помиляється — важливе перепитуй у викладачки.')));
};
/** «Шпаргалка» в розмові: слова уроку сценки з пошуком (і без діакритики) */
function talkCheat(L) {
  const cards = (L.cards || []).filter(c => c.sk && c.uk);
  const q = h('input', { class: 'txt', type: 'search', lang: 'sk', placeholder: 'Пошук словацькою чи українською', 'aria-label': 'Пошук слова' });
  const list = h('div', { class: 'cheatw' });
  const draw = () => { const v = strip(q.value.trim()); const hit = cards.filter(c => !v || strip(c.sk + ' ' + c.uk).includes(v));
    list.replaceChildren(...(hit.length ? hit.map(c => h('div', { class: 'cw' }, h('b', { lang: 'sk' }, c.sk), h('span', { class: 'small muted' }, c.uk))) : [h('p', { class: 'small muted' }, 'Нічого не знайдено.')])); };
  q.addEventListener('input', draw); draw();
  track('talkcheat', { l: L.id });
  dialog('Слова уроку · ' + (L.track === 'g' ? 'граматика ' : 'лексика ') + L.num, h('div', { class: 'col', style: 'gap:8px' }, q, list), [['Закрити', () => { }]]);
}
/** мікрофон біля поля відповіді: говориш → текст з'являється в полі, його можна виправити й надіслати */
function talkMic(inp, ctx, onText) {
  const btn = h('button', { class: 'btn ghost cmic', type: 'button', hidden: true, 'aria-label': 'Відповісти голосом', html: I.mic }), ph0 = inp.placeholder; let st = 'idle', n = 0, chk = null;
  const set = (x, ph) => { st = x; btn.classList.toggle('on', x === 'rec'); btn.disabled = x === 'busy' || x === 'wait'; btn.innerHTML = x === 'rec' ? EX_STOP : x === 'busy' ? '<span class="orspin"></span>' : I.mic; btn.setAttribute('aria-label', x === 'rec' ? 'Зупинити запис' : 'Відповісти голосом'); inp.placeholder = ph || ph0; };
  const stop = () => { if (st === 'rec' || st === 'wait') { if (OR_STOP === stop) OR_STOP = null; set('busy', 'Розпізнаю…'); rc.halt(); } };
  const rc = canRec() ? recorder(btn, { max: 60000, ext: true, raw: true, bits: 48000, onstart: () => { set('rec', 'Слухаю… натисни ще раз, коли закінчиш'); clearInterval(chk); chk = setInterval(() => { if (btn.isConnected && st === 'rec') return; clearInterval(chk); if (!btn.isConnected) { n++; if (OR_STOP === stop) OR_STOP = null; rc.stop(true); st = 'idle'; } }, 300); },
    onfail: e => { set('idle'); if (OR_STOP === stop) OR_STOP = null; toast(e && e.name === 'NotAllowedError' ? 'Мікрофон заборонено. Дозволь його в налаштуваннях сайту в браузері.' : 'Мікрофон не знайдено або його зайняла інша програма'); },
    onstop: async b => { if (OR_STOP === stop) OR_STOP = null; set('busy', 'Розпізнаю…'); const my = ++n; if (!btn.isConnected) return; let t = ''; if (b.size) try { t = (await sttSend(b, ctx())).text; } catch (e) { toast(e.message); set('idle'); return; } if (my !== n) return; set('idle'); if (!t) { toast('Слів не розпізнано. Спробуй ще раз, ближче до мікрофона'); return; } inp.value = (inp.value.trim() + ' ' + t).trim(); onText(); if (inp.isConnected && !inp.disabled) inp.focus(); } }) : null;
  const go2 = () => { orStop(); stopSpeech(); OR_STOP = stop; set('wait', 'Вмикаю мікрофон…'); rc.start(); };
  btn.addEventListener('click', () => { if (st === 'rec') { stop(); return; } if (st !== 'idle') return; if (Store.get('or.note2', false)) { go2(); return; }
    dialog('Перед першим записом', h('p', null, 'Щоб перетворити мовлення на текст, запис надсилається на сервер, розпізнається й не зберігається. Текст з\'явиться в полі, і його можна виправити перед надсиланням.'), [['Скасувати', () => { }, 'ghost'], ['Зрозуміло, почати', () => { Store.set('or.note2', true); go2(); }]]); });
  if (rc) sttOn().then(ok => { btn.hidden = !ok; });
  return btn;
}
function talkView(main) {
  const T = TALK, sc = T.x.sc, L = T.x.L, pop = wpop();
  const meN = () => T.hist.filter(m => m.r === 'me').length;
  const goalsEl = h('div', { class: 'goals' }), list = h('div', { class: 'chat', 'aria-live': 'polite' }), foot = h('div', { class: 'col', style: 'gap:8px' });
  const inp = h('textarea', { class: 'txt cinp', rows: 2, lang: 'sk', spellcheck: 'false', placeholder: 'Напиши відповідь словацькою…', 'aria-label': 'Твоя репліка' });
  inp.value = T.draft || ''; inp.addEventListener('input', () => { T.draft = inp.value; });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
  const micB = talkMic(inp, () => sttCtx(sc.task + ' Питання: ' + ((T.hist.filter(m => m.r === 'ai').pop() || {}).t || ''), []), () => { T.draft = inp.value; });
  const sendBtn = h('button', { class: 'btn csend', type: 'button', 'aria-label': 'Надіслати', onclick: () => send() }, '↑');
  const draw = () => {
    goalsEl.replaceChildren(...sc.goals.map((g, i) => h('span', { class: T.goals.includes(i) ? 'ok' : '' }, (T.goals.includes(i) ? '✓ ' : '') + g)));
    const fixEl = f => typeof f === 'string' ? h('div', { class: 'fixn' }, rich(f)) : h('div', { class: 'fixn' }, f.from ? [h('s', { lang: 'sk' }, f.from), ' → '] : null, h('b', { lang: 'sk' }, f.to), f.why ? h('span', { class: 'why' }, f.why) : null);
    list.replaceChildren(...T.hist.flatMap((m, i) => [m.r === 'ai' ? h('div', { class: 'bub ai', lang: 'sk' }, tapText(m.t, pop), canSay() ? speakBtn(m.t) : null) : h('div', { class: 'bub me', lang: 'sk' }, m.t), T.fix[i] && talkMode() === 'now' ? fixEl(T.fix[i]) : null]), T.busy ? h('div', { class: 'bub ai typing', 'aria-label': 'ШІ пише' }, h('i'), h('i'), h('i')) : null);
    if (T.sum) foot.replaceChildren(sumCard());
    else if (T.done) foot.replaceChildren(h('div', { class: 'note small' }, 'Розмову завершено. Готую розбір…'));
    else foot.replaceChildren(h('div', { class: 'cin' }, inp, micB, sendBtn), diaBar(inp), h('div', { class: 'spread' }, h('span', { class: 'tiny muted' }, 'Реплік: ' + meN() + ' з ' + TALK_MAX + ' · торкнись слова — переклад'), h('button', { class: 'link small', type: 'button', onclick: finish, disabled: meN() === 0 }, 'Завершити')));
    sendBtn.disabled = T.busy; inp.disabled = T.busy;
  };
  const modeEl = h('div', { class: 'tmode' }, h('span', { class: 'tiny muted b' }, 'Помилки:'), h('div', { class: 'seg sm', role: 'tablist' }, [['now', 'показувати одразу'], ['end', 'лише в підсумку']].map(([k, l]) => h('button', { type: 'button', role: 'tab', class: talkMode() === k ? 'on' : '', 'aria-selected': talkMode() === k ? 'true' : 'false', onclick: e => { Store.set('talk.mode.' + PROFILE, k); track('talkmode', { m: k }); modeEl.querySelectorAll('button').forEach(b => { const on = b === e.currentTarget; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); }); draw(); } }, l))));
  const scroll = () => setTimeout(() => { const last = list.lastElementChild; if (last) last.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 30);
  const scBody = () => ({ title: sc.t, ai: sc.ai, task: sc.task, goals: sc.goals });
  async function send() {
    orStop(); let txt = inp.value.trim(); if (!txt || T.busy || T.done) return;
    txt = txt.replace(/(^|[.!?…]\s+)(\p{Ll})/gu, (m0, a, b) => a + b.toUpperCase()); /* велика літера на початку речень */
    if (txt.length > 300) { toast('Коротше, до 300 знаків'); return; }
    T.hist.push({ r: 'me', t: txt }); T.busy = true; T.draft = ''; inp.value = ''; draw(); scroll();
    try {
      const j = await aiCall('chat', { sc: scBody(), hist: T.hist, nofix: talkMode() === 'end' });
      const o = j.out && typeof j.out === 'object' ? j.out : {};
      const fx = o.fix;
      if (fx && typeof fx === 'object' && fx.to && String(fx.to).trim() && norm(fx.to) !== norm(fx.from)) T.fix[T.hist.length - 1] = { from: String(fx.from || '').slice(0, 120), to: String(fx.to).slice(0, 160), why: String(fx.why || '').slice(0, 160) };
      else if (typeof fx === 'string' && fx.trim()) T.fix[T.hist.length - 1] = fx.trim().slice(0, 300);
      if (Array.isArray(o.goals)) T.goals = [...new Set(T.goals.concat(o.goals.filter(n => Number.isInteger(n) && n >= 0 && n < sc.goals.length)))];
      if (typeof o.reply === 'string' && o.reply.trim()) T.hist.push({ r: 'ai', t: o.reply.trim().slice(0, 400) });
      T.busy = false;
      if (o.done === true || meN() >= TALK_MAX) { draw(); scroll(); finish(); return; }
    } catch (e) {
      T.hist.pop(); T.busy = false; T.draft = txt; inp.value = txt; toast(e.message || 'Не вдалося');
    }
    draw(); scroll(); if (!T.busy) inp.focus();
  }
  async function finish() {
    if (T.sum || T.busy) return;
    T.done = true; T.busy = true; draw(); scroll();
    S.news = Object.assign({}, S.news, { talk: Object.assign({}, (S.news || {}).talk, { [T.key]: today() }) }); save();
    track('talk', { a: 'end', k: T.key, n: meN(), g: T.goals.length + '/' + sc.goals.length });
    try { const j = await aiCall('chat-sum', { sc: scBody(), hist: T.hist }); T.sum = j.out && typeof j.out === 'object' ? j.out : { good: '', mistakes: [], tip: '' }; }
    catch (e) { T.sum = { err: e.message || 'Не вдалося отримати розбір' }; }
    T.busy = false; draw(); scroll();
  }
  function sumCard() {
    /* «помилка», де виправлене не відрізняється від написаного (крім великих літер і розділових знаків), — не помилка */
    const same = (a, b) => norm(String(a || '')).replace(/[.,!?;:…«»"'()\-–—\s]+/g, ' ').trim() === norm(String(b || '')).replace(/[.,!?;:…«»"'()\-–—\s]+/g, ' ').trim();
    const m = Array.isArray(T.sum.mistakes) ? T.sum.mistakes.filter(x => x && x.to && !same(x.from, x.to) && !/помилки нема|без помилок|правильн(о|а|ий)\b.*нема/i.test(String(x.why || ''))).slice(0, 6) : [];
    return h('div', { class: 'card sumcard' }, h('h3', null, 'Розбір розмови'),
      h('p', { class: 'small' }, 'Завдання: ' + T.goals.length + ' з ' + sc.goals.length + ' пунктів.'),
      T.sum.err ? h('p', { class: 'small muted' }, T.sum.err) : null,
      T.sum.good ? h('p', null, rich(String(T.sum.good))) : null,
      m.length ? h('div', { class: 'col', style: 'gap:8px' }, m.map(x => h('div', { class: 'mfix' }, h('span', { lang: 'sk' }, h('s', null, String(x.from || '')), ' → ', h('b', null, String(x.to))), x.why ? h('span', { class: 'tiny muted' }, String(x.why)) : null))) : (T.sum.err ? null : h('p', { class: 'small muted' }, 'Помилок не знайдено.')),
      T.sum.tip ? h('p', { class: 'small' }, h('b', null, 'Порада: '), rich(String(T.sum.tip))) : null,
      h('div', { class: 'row wrap', style: 'gap:8px' }, h('button', { class: 'btn', type: 'button', onclick: () => { talkStart(T.x); render(); } }, 'Ще раз'), h('a', { class: 'btn ghost', href: '#talk', onclick: () => { TALK = null; } }, 'Інші сценки')));
  }
  main.append(h('div', { class: 'stack talk', style: 'max-width:680px' },
    h('div', { class: 'spread' }, h('a', { class: 'small b trback', href: '#talk' }, '‹ Сценки'), h('button', { class: 'btn ghost small', type: 'button', onclick: () => talkCheat(L) }, 'Шпаргалка')),
    h('div', { class: 'col', style: 'gap:2px' }, h('h1', { lang: 'sk' }, sc.t), h('span', { class: 'small muted' }, (L.track === 'g' ? 'Граматика ' : 'Лексика ') + L.num + ' · ' + sc.task)),
    goalsEl, modeEl, list, pop, foot));
  draw(); scroll();
}
/* ---------- «Словник»: усі слова з карток уроків + хибні друзі (d01.ff) ---------- */
const DICT = { q: '', tab: 'all', open: null, n: 60 };
function dictIndex() {
  if (DIDX) return DIDX;
  const m = new Map();
  Object.values(C.lessons).filter(L => ['g', 'v'].includes(L.track)).sort((a, b) => (a.track === b.track ? a.num - b.num : a.track === 'g' ? -1 : 1)).forEach(L => (L.cards || []).forEach(c => {
    const w = wordNorm(c.sk); if (!w) return;
    const e = m.get(w) || { w, sk: c.sk, uk: c.uk, ex: c.ex || '', src: [] }; e.src.push({ L, c, key: L.id + ':' + c.id }); if (!e.ex && c.ex) e.ex = c.ex; m.set(w, e);
  }));
  DIDX = [...m.values()].map(e => Object.assign(e, { f: strip(e.sk) + ' | ' + strip(e.uk) })).sort((a, b) => a.w.localeCompare(b.w, 'sk'));
  return DIDX;
}
const ffList = () => Object.values(C.dict || {}).flatMap(d => Array.isArray(d.ff) ? d.ff : []);
function dictState(e) { const lv = e.src.map(x => S.cards[x.key]).filter(Boolean); if (!lv.length) return 'none'; return lv.some(c => cardLvl(c) >= 3) ? 'learned' : 'work'; }
function dictAdd(e) { const x = e.src[0]; if (!x) return; S.cards[x.key] = { b: 0, due: today(), lt: Date.now(), t: Date.now() }; save(); track('dictadd', { k: x.key }); toast('«' + e.sk + '» у картках: повториш сьогодні'); render(); }
function ffRun() {
  const all = ffList(); if (all.length < 3) return;
  const items = sample(all, Math.min(10, all.length)).map(f => {
    const other = pickOne(all.filter(x => x !== f && x.uk !== f.uk)).uk.split(',')[0];
    const o = [f.uk.split(';')[0], f.trap, other];
    return { type: 'choice', L: null, mkey: 'ff:' + f.sk, task: { t: 'choice', q: 'Що означає це слово?', sk: f.sk, o, a: 0, why: '**' + f.sk + '** — ' + f.uk + ', не «' + f.trap + '». ' + (f.note || ''), kick: 'Хибні друзі' } };
  });
  track('ff', {});
  startSession({ title: 'Хибних друзів потреновано', label: 'Хибні друзі', parts: [{ items }], more: () => ({ label: 'Ще 10', fn: ffRun }) });
}
VIEWS.dict = main => {
  const idx = dictIndex(), ff = ffList();
  const mine = idx.filter(e => dictState(e) !== 'none');
  const inp = h('input', { class: 'txt dsrch', type: 'search', id: 'dictq', lang: 'sk', placeholder: 'Шукай словацькою чи українською', autocomplete: 'off', spellcheck: 'false', value: DICT.q, 'aria-label': 'Пошук у словнику' });
  const list = h('div', { class: 'col', style: 'gap:10px' });
  const tabs = [['all', 'Усі', idx.length], ['mine', 'Вивчаю', mine.length], ['ff', 'Хибні друзі', ff.length]].filter(t => t[0] !== 'ff' || ff.length);
  const draw = () => {
    const q = strip(DICT.q.trim());
    if (DICT.tab === 'ff') {
      const fl = ff.filter(f => !q || strip(f.sk + ' ' + f.uk + ' ' + f.trap).includes(q));
      list.replaceChildren(h('p', { class: 'small muted' }, 'Слова, схожі на українські, але зі зовсім іншим значенням.'),
        h('button', { class: 'btn wide', onclick: ffRun }, 'Тренувати · 10 слів'),
        ...fl.map(f => h('div', { class: 'ff' }, h('div', { class: 'spread' }, h('span', { class: 'sk', lang: 'sk' }, f.sk), h('span', { class: 'b', style: 'text-align:right' }, f.uk)), h('span', { class: 'no' }, 'не «' + f.trap + '».' + (f.note ? ' ' + f.note : '')))));
      return;
    }
    const base = DICT.tab === 'mine' ? mine : idx;
    const hits = q ? base.filter(e => e.f.includes(q)).sort((a, b) => (strip(a.sk).startsWith(q) ? 0 : 1) - (strip(b.sk).startsWith(q) ? 0 : 1)) : base;
    const shown = hits.slice(0, DICT.n);
    const mark = (txt) => { if (!q) return txt; const st = strip(txt), i = st.indexOf(q); return i < 0 ? txt : [txt.slice(0, i), h('mark', null, txt.slice(i, i + q.length)), txt.slice(i + q.length)]; };
    list.replaceChildren(
      h('p', { class: 'tiny muted b' }, q ? 'Знайдено ' + hits.length + ' · пошук і без діакритики' : (DICT.tab === 'mine' ? 'Слова у твоїх картках: ' : 'Усі слова з уроків: ') + hits.length),
      shown.length ? h('div', { class: 'card dlist' }, shown.map(e => {
        const st = dictState(e), open = DICT.open === e.w;
        return h('div', { class: 'wrow' + (open ? ' open' : '') },
          h('button', { class: 'wmain', type: 'button', 'aria-expanded': open ? 'true' : 'false', onclick: () => { DICT.open = open ? null : e.w; draw(); } },
            h('span', { class: 'sk', lang: 'sk' }, mark(e.sk)), h('span', { class: 'uk' }, mark(e.uk)),
            h('span', { class: 'src' }, e.src.map(x => (x.L.track === 'g' ? 'Граматика ' : 'Лексика ') + x.L.num).filter((v, i, a) => a.indexOf(v) === i).join(' · '))),
          st === 'none' ? h('button', { class: 'st ad', type: 'button', onclick: () => dictAdd(e) }, '+ у картки') : h('span', { class: 'st ' + (st === 'learned' ? 'lv' : 'nw') }, st === 'learned' ? 'вивчено' : 'у роботі'),
          open ? h('div', { class: 'wmore' }, canSay() ? speakBtn(e.sk) : null, e.ex ? h('p', { class: 'small', lang: 'sk' }, e.ex) : null,
            h('div', { class: 'row wrap', style: 'gap:6px' }, e.src.map(x => h('a', { class: 'chip', href: '#lesson-' + x.L.id }, (x.L.track === 'g' ? 'Граматика ' : 'Лексика ') + x.L.num + ' · ' + x.L.title)))) : null);
      })) : h('p', { class: 'muted' }, q ? 'Нічого не знайдено. Спробуй іншу частину слова.' : 'Поки порожньо.'),
      hits.length > shown.length ? h('button', { class: 'btn ghost wide', onclick: () => { DICT.n += 100; draw(); } }, 'Показати ще ' + Math.min(100, hits.length - shown.length)) : null);
  };
  let tq = null;
  inp.addEventListener('input', () => { clearTimeout(tq); tq = setTimeout(() => { DICT.q = inp.value; DICT.n = 60; draw(); }, 120); });
  const seg = h('div', { class: 'row wrap', style: 'gap:6px' }, tabs.map(([k, l, n]) => h('button', { class: 'chip' + (DICT.tab === k ? ' on' : ''), 'aria-pressed': DICT.tab === k ? 'true' : 'false', type: 'button', onclick: () => { DICT.tab = k; DICT.n = 60; render(); } }, l + ' · ' + n)));
  main.append(h('div', { class: 'stack', style: 'max-width:760px' }, h('h1', null, 'Словник'), h('div', { class: 'dsbox' }, h('span', { class: 'ico0', html: I.search }), inp), seg, list));
  draw();
  if (DICT.tab !== 'ff' && !DICT.q && window.innerWidth > 700) setTimeout(() => inp.focus(), 50);
};
/* ---------- «Мій прогрес»: бачить лише сам учень ---------- */
/** «Сьогодні»: коротко про прогрес, веде на сторінку */
function progCard() {
  const w = progWords(), sum = statSum(addDays(today(), -6), today()), all = [sum.g[0] + sum.v[0] + sum.c[0], sum.g[1] + sum.v[1] + sum.c[1]], p = all[1] >= 10 ? pctOf(all) : null;
  return h('a', { class: 'card progcard', href: '#progress' }, h('span', { class: 'ico g', html: I.trend }),
    h('div', { class: 'col grow', style: 'gap:0;min-width:0' }, h('b', null, 'Мій прогрес'), h('span', { class: 'small muted' }, w.learned + ' ' + plural(w.learned, 'слово вивчено', 'слова вивчено', 'слів вивчено') + (p != null ? ' · точність за тиждень ' + p + '%' : ''))),
    h('span', { class: 'chev', 'aria-hidden': 'true' }, '›'));
}
const UA_MON1 = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'];
const PROG = { m: null };
function progWords() {
  const all = uniqWords(Object.keys(S.cards).map(cardFromKey).filter(Boolean));
  let learned = 0, work = 0; all.forEach(x => { if (cardLvl(S.cards[x.key]) >= 3) learned++; else work++; });
  return { learned, work };
}
const pctOf = a => a[1] ? Math.round(100 * a[0] / a[1]) : null;
const weekStart = () => { const t = today(); return addDays(t, -((new Date(t + 'T12:00:00').getDay() + 6) % 7)); };
function progWeek() {
  const from = weekStart(), t = today(), sum = statSum(from, t);
  let days = 0; for (let d = from; d <= t; d = addDays(d, 1)) if (dayOn(S, d, PROFILE)) days++;
  const lessonDays = Object.values(S.done).filter(v => typeof v === 'string' && v >= from && v <= t).length;
  const all = [sum.g[0] + sum.v[0] + sum.c[0], sum.g[1] + sum.v[1] + sum.c[1]];
  const weak = rvWeakList()[0];
  return { days, cards: sum.c[1], lessonDays, pct: pctOf(all), n: all[1], weak: weak ? (weak[1].name || rvWhere(weak[0])) : null };
}
function progWeekText(w) {
  return w.days + ' ' + plural(w.days, 'день', 'дні', 'днів') + ' · ' + w.cards + ' ' + plural(w.cards, 'картка', 'картки', 'карток') + ' · ' + w.lessonDays + ' ' + plural(w.lessonDays, 'день', 'дні', 'днів') + ' уроків' + (w.pct != null && w.n >= 10 ? ' · точність ' + w.pct + '%' : '');
}
function weakRun(k) {
  const [id, dn] = String(k).split(':'); const L = C.lessons[id]; if (!L) return;
  const pool = lessonPool(L).filter(x => !dn || x.mkey.startsWith(id + ':' + dn + ':'));
  if (pool.length < 3) { toast('Для цієї теми замало завдань'); return; }
  track('progweak', { k });
  startSession({ title: 'Тему потреновано', label: 'Слабка тема · ' + rvWhere(k), parts: [{ items: sample(pool, 8) }] });
}
VIEWS.progress = main => {
  const w = progWords(), t = today();
  const ym = PROG.m || t.slice(0, 7), [Y, M] = ym.split('-').map(Number);
  const first = ym + '-01', dim = new Date(Y, M, 0).getDate();
  let mdays = 0; for (let i = 1; i <= dim; i++) { const d = ym + '-' + pad(i); if (d <= t && dayOn(S, d, PROFILE)) mdays++; }
  const sum7 = statSum(addDays(t, -6), t);
  const accRow = (label, a) => { const p = pctOf(a); return h('div', { class: 'acc' }, h('span', null, label), h('div', { class: 'bar' }, h('i', { style: 'width:' + (p || 0) + '%' })), h('span', { class: 'p' }, p == null ? '—' : p + '%')); };
  const n7 = sum7.g[1] + sum7.v[1] + sum7.c[1];
  const weak = rvWeakList().slice(0, 3);
  const off = (new Date(first + 'T12:00:00').getDay() + 6) % 7;
  const cells = []; for (let i = 0; i < off; i++) cells.push(h('i', { class: 'x' }));
  for (let i = 1; i <= dim; i++) {
    const d = ym + '-' + pad(i), n = statN(d), on = dayOn(S, d, PROFILE);
    const lvl = d > t ? 'f' : n >= 70 ? 'l3' : n >= 25 ? 'l2' : n > 0 || on ? 'l1' : '';
    cells.push(h('i', { class: lvl + (d === t ? ' t' : ''), title: fmtDate(d) + (n ? ' · ' + n + ' ' + plural(n, 'відповідь', 'відповіді', 'відповідей') : on ? ' · займався(-лась)' : '') }));
  }
  const prevM = () => { const d = new Date(Y, M - 2, 1); PROG.m = d.getFullYear() + '-' + pad(d.getMonth() + 1); render(); };
  const nextM = () => { const d = new Date(Y, M, 1); PROG.m = d.getFullYear() + '-' + pad(d.getMonth() + 1); render(); };
  const wk = progWeek();
  main.append(h('div', { class: 'stack', style: 'max-width:760px' }, h('h1', null, 'Мій прогрес'), h('p', { class: 'muted', style: 'margin-top:-6px' }, 'Це бачиш лише ти.'),
    h('div', { class: 'kpis' }, h('div', { class: 'kpi' }, h('b', null, w.learned), h('span', null, plural(w.learned, 'слово вивчено', 'слова вивчено', 'слів вивчено'))), h('div', { class: 'kpi' }, h('b', null, w.work), h('span', null, plural(w.work, 'слово', 'слова', 'слів') + ' у роботі')), h('div', { class: 'kpi' }, h('b', null, mdays), h('span', null, plural(mdays, 'день', 'дні', 'днів') + ' занять ' + (ym === t.slice(0, 7) ? 'цього місяця' : 'у цьому місяці')))),
    h('p', { class: 'tiny muted', style: 'margin-top:-4px' }, 'Вивчене слово — те, яке ти згадав кілька разів поспіль і яке повернеться не раніше ніж за тиждень.'),
    exProgCard(),
    h('div', { class: 'card' }, h('div', { class: 'spread' }, h('h3', null, 'Точність за 7 днів'), n7 ? h('span', { class: 'tiny muted b' }, n7 + ' ' + plural(n7, 'відповідь', 'відповіді', 'відповідей')) : null),
      accRow('Граматика', sum7.g), accRow('Лексика', sum7.v), accRow('Картки', sum7.c),
      h('p', { class: 'tiny muted' }, n7 < 20 ? 'Точність почала рахуватися з грудня 2026. Повна картина з\'явиться за кілька днів занять.' : 'Граматика — дні уроків граматики й тренажери. Картки — скільки слів ти згадав, без «Забув».')),
    h('div', { class: 'card' }, h('h3', null, 'Найслабші теми'),
      weak.length ? weak.map(([k, tp]) => h('div', { class: 'weak' }, h('span', { class: 'pp' }, tp.p + '%'), h('div', { class: 'col', style: 'gap:0;min-width:0' }, h('span', { class: 'b' }, tp.name || rvWhere(k)), h('span', { class: 'tiny muted' }, rvWhere(k))), h('button', { class: 'go', type: 'button', onclick: () => weakRun(k) }, 'Потренувати')))
        : h('p', { class: 'small muted' }, 'Слабких тем немає. Тема з\'являється тут, коли в контрольній по ній менше ' + RV_WEAK + '%.'),
      weak.length ? h('p', { class: 'tiny muted' }, 'За контрольними. Тема зникне звідси, коли пройдеш її день знову або напишеш контрольну краще.') : null),
    h('div', { class: 'card' }, h('div', { class: 'spread' }, h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Попередній місяць', onclick: prevM }, '‹'), h('h3', null, UA_MON1[M - 1] + (Y !== +t.slice(0, 4) ? ' ' + Y : '')), ym < t.slice(0, 7) ? h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Наступний місяць', onclick: nextM }, '›') : h('span', { style: 'width:44px' })),
      h('div', { class: 'calg' }, ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'].map(x => h('span', null, x)), cells),
      h('div', { class: 'lgd' }, 'менше ', h('i'), h('i', { class: 'l1' }), h('i', { class: 'l2' }), h('i', { class: 'l3' }), ' більше'),
      h('p', { class: 'tiny muted' }, 'Колір — скільки завдань і карток за день.')),
    h('div', { class: 'card' }, h('h3', null, 'Цей тиждень'), h('p', { class: 'b' }, progWeekText(wk)), wk.weak ? h('p', { class: 'small' }, 'Найслабше: ', h('b', null, wk.weak)) : null,
      h('p', { class: 'small muted' }, 'У неділю ввечері підсумок тижня приходить сповіщенням, якщо сповіщення увімкнені. Вимкнути можна в «Налаштуваннях».'))));
};
VIEWS.more = main => {
  main.append(h('div', { class: 'stack', style: 'max-width:760px' }, h('h1', { class: 'morenav' }, 'Ще'),
    h('div', { class: 'card morenav' }, h('div', { class: 'list' }, navItems().filter(n => !n[3] && n[0] !== 'more').map(([r, label, ic]) => h('a', { class: 'li', href: '#' + r, style: 'text-decoration:none;color:inherit' }, h('span', { class: 'ico g', html: I[ic] }), h('span', { class: 'b grow' }, label), navMark(r))))),
    h('h2', { class: 'settings-h' }, 'Налаштування'),
    h('div', { class: 'card settings' },
      h('div', { class: 'spread' }, h('div', { class: 'col', style: 'gap:2px;min-width:0' }, h('span', null, 'Профіль: ', h('b', null, NAMES[PROFILE]), roleOf(PROFILE) ? ' · ' + ROLE_UA[roleOf(PROFILE)] : ''), CLOUD && window.Cloud && window.Cloud.email ? h('span', { class: 'tiny muted', style: 'overflow-wrap:anywhere' }, window.Cloud.email) : null), h('button', { class: 'btn ghost small', onclick: switchProfile }, CLOUD ? 'Вийти' : 'Змінити')),
      CLOUD ? h('div', { class: 'spread' }, h('span', null, 'Синхронізація: ', h('b', null, { ok: 'збережено', saving: 'зберігаю…', err: 'помилка (' + SYNC.err + ')', local: 'очікує' }[SYNC.state] || SYNC.state)), h('button', { class: 'btn ghost small', onclick: () => { pushCloud(); toast('Зберігаю…'); } }, 'Зберегти зараз')) : null,
      h('div', { class: 'spread' }, h('span', null, 'Я вчу: ', h('b', null, 'уроки з ' + focusNum() + '-го')), h('button', { class: 'btn ghost small', onclick: chooseFocus }, 'Змінити')),
      !onCourse() ? null : h('div', { class: 'spread' }, h('span', null, 'Курс зараз на уроці: ', h('b', null, courseNum())), canEdit() || !CLOUD ? h('button', { class: 'btn ghost small', onclick: chooseCourse }, 'Змінити') : null),
      ttsRow(),
      !INSTALL_EVT && !isStandalone() && (IS_IOS || (IS_MAC && IS_SAFARI)) ? h('div', { class: 'spread' }, h('div', { class: 'col', style: 'gap:2px;min-width:0' }, h('span', null, 'Застосунок: ', h('b', null, 'не додано')), h('span', { class: 'tiny muted' }, IS_IOS ? 'На Початковому екрані — на весь екран і зі сповіщеннями.' : 'У Dock — окремим вікном.')), h('a', { class: 'btn ghost small', href: '#help-apple' }, 'Як додати')) : null,
      INSTALL_EVT && !isStandalone() ? h('div', { class: 'spread' }, h('div', { class: 'col', style: 'gap:2px;min-width:0' }, h('span', null, 'Застосунок: ', h('b', null, 'не встановлено')), h('span', { class: 'tiny muted' }, 'Окрема іконка, весь екран, надійніші сповіщення.')), h('button', { class: 'btn ghost small', onclick: () => installApp(() => render()) }, 'Встановити')) : null,
      h('div', { class: 'spread' }, h('span', null, 'Звуки відповідей: ', h('b', null, S.settings.sound === false ? 'вимкнено' : 'увімкнено')), h('button', { class: 'btn ghost small', onclick: () => { S.settings.sound = S.settings.sound === false; save(); render(); if (S.settings.sound !== false) sfx('ok'); } }, S.settings.sound === false ? 'Увімкнути' : 'Вимкнути')),
      h('div', { class: 'spread' }, h('div', { class: 'col', style: 'gap:2px' }, h('span', null, 'Повтор помилок у кінці сесії: ', h('b', null, retryOn() ? 'увімкнено' : 'вимкнено')), h('span', { class: 'tiny muted' }, retryOn() ? 'Неправильну відповідь повториш у кінці сесії; правильно — і вона не піде в «Помилки».' : 'Неправильні відповіді одразу йдуть у розділ «Помилки».')),
        h('button', { class: 'btn ghost small', onclick: () => { S.settings.retry = !retryOn(); S.news = Object.assign({}, S.news, { retry: S.news && S.news.retry || today() }); save(); render(); } }, retryOn() ? 'Вимкнути' : 'Увімкнути')),
      h('div', { class: 'spread wrap' }, h('span', null, 'Тема'), h('div', { class: 'row wrap', style: 'gap:6px' }, [['light', 'Світла'], ['dark', 'Темна'], ['auto', 'Як у системі']].map(([v, l]) => h('button', { class: 'chip' + (themePref() === v ? ' on' : ''), 'aria-pressed': themePref() === v ? 'true' : 'false', onclick: () => setTheme(v) }, l))))),
    isAdmin() ? h('div', { class: 'card' + (testOn() ? ' testcard' : '') }, h('div', { class: 'spread' }, h('div', { class: 'col', style: 'gap:2px;min-width:0' }, h('h3', null, 'Тестовий режим'),
      h('span', { class: 'small muted' }, 'Для швидкого перегляду оновлених уроків. Видно лише адміну, діє лише на цьому пристрої.')),
      h('button', { class: 'btn small' + (testOn() ? '' : ' ghost'), type: 'button', onclick: () => testOn() ? setTest(false) : dialog('Увімкнути тестовий режим?', h('ul', { class: 'small', style: 'margin:0;padding-left:20px;display:flex;flex-direction:column;gap:4px' },
        h('li', null, 'Пройдені дні, картки, помилки, вогник і «Мій прогрес» не змінюються.'),
        h('li', null, 'В аналітику йдуть лише витрачені токени ШІ. У сесіях є кнопка «Пропустити».'),
        h('li', null, 'Усі тренажери, сценки й контрольні відкриті.'),
        h('li', null, 'Зміни налаштувань у цьому режимі теж не збережуться.'),
        h('li', null, 'Після вимкнення сторінка перезавантажиться, і все повернеться як було.')),
        [['Скасувати', () => { }, 'ghost'], ['Увімкнути', () => setTest(true)]]) }, testOn() ? 'Вимкнути' : 'Увімкнути'))) : null,
    notifyCard(),
    aiSettingsCard(),
    CLOUD && isAdmin() && othersAll(true).length ? h('div', { class: 'card' }, h('h3', null, 'Сховані вогники'), h('p', { class: 'small muted' }, 'Видно лише тобі. На головній їх немає.'),
      h('div', { class: 'streaks' }, othersAll(true).map(x => streakTile(x.id, x.st, 'show'))),
      h('div', { class: 'cal' }, othersAll(true).map(x => calendarRow(NAMES[x.id], x.st)))) : null,
    h('div', { class: 'card' }, h('h3', null, 'Резервна копія прогресу'), h('p', { class: 'small muted' }, CLOUD ? 'Прогрес зберігається в базі. Про всяк випадок його можна скопіювати як текст і потім відновити.' : 'Поки немає Firebase, прогрес лежить лише в цьому браузері. Копію можна зберегти як текст.'),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn ghost small', onclick: () => { const txt = JSON.stringify({ profile: PROFILE, state: S, texts: txGet() }); try { navigator.clipboard.writeText(txt).then(() => toast('Копію скопійовано'), () => showExport(txt)); } catch (e) { showExport(txt); } } }, 'Скопіювати копію'),
        h('button', { class: 'btn ghost small', onclick: importDialog }, 'Відновити з копії'),
        h('button', { class: 'btn ghost small', onclick: () => dialog('Скинути весь прогрес?', h('p', null, 'Буде видалено пройдені дні, картки, помилки й тексти профілю «' + NAMES[PROFILE] + '»' + (CLOUD ? ' на всіх пристроях.' : ' у цьому браузері.')), [['Скасувати', () => { }, 'ghost'], ['Скинути', () => { S = newState(); S.wipe = Date.now(); save(); txWipe(); render(); toast('Прогрес скинуто'); }, 'orange']]) }, 'Скинути все'))),
    CLOUD && isAdmin() ? voicesCard() : null,
    bakCard(),
    h('div', { class: 'card' }, h('h3', null, 'Діагностика'), h('div', { class: 'small', style: 'line-height:1.7' },
      h('div', null, 'Адреса: ', h('b', null, location.host || 'локально')),
      h('div', null, 'Режим: ', h('b', null, CLOUD ? 'база Firebase' : 'лише цей браузер (пілот)')),
      CLOUD && window.Cloud && typeof window.Cloud.lessonReads === 'number' ? h('div', null, 'Уроків прочитано з бази при запуску: ', h('b', null, window.Cloud.lessonReads), window.Cloud.lessonReads < 5 ? ' (решта — з копії на пристрої)' : '') : null,
      CLOUD ? h('div', null, 'Акаунт: ', h('b', null, (window.Cloud && window.Cloud.email) || '—')) : null,
      CLOUD ? h('div', null, 'Остання синхронізація: ', h('b', null, (SYNC.at || '—') + ' · ' + ({ ok: 'успішно', err: 'ПОМИЛКА ' + SYNC.err, saving: 'триває', local: 'ще не було' }[SYNC.state] || SYNC.state))) : null,
      h('div', null, 'Пройдено днів: ', h('b', null, Object.keys(S.done).length), ' · карток: ', h('b', null, Object.keys(S.cards).length), ' · серія: ', h('b', null, streakOf(S))),
      h('div', null, 'Дні: ', h('b', null, doneSummary() || '—')))),
    h('div', { class: 'row wrap', style: 'gap:10px;align-items:center' }, h('p', { class: 'tiny muted', style: 'margin:0' }, (CLOUD ? 'Версія: ' + APP_VERSION : 'Версія: пілот 0.5') + ' · уроків завантажено: ' + Object.keys(C.lessons).length + (C.errors.length ? ' · помилка завантаження: ' + C.errors.join(', ') : '')),
      SCRIPT_V ? h('button', { class: 'link tiny b', onclick: async e => { const b = e.currentTarget; b.disabled = true; b.textContent = 'Перевіряю…'; const yes = UPD.ready || await checkUpdate(true); b.disabled = false; b.textContent = 'Перевірити оновлення'; if (!yes) toast('У тебе найновіша версія'); else { UPD.off = 0; showUpdate(); } } }, 'Перевірити оновлення') : null)));
};
function showExport(txt) { const ta = h('textarea', { class: 'txt', readonly: true, 'aria-label': 'Копія прогресу' }); ta.value = txt; dialog('Копія прогресу', h('div', { class: 'col' }, h('p', { class: 'small' }, 'Виділи весь текст і скопіюй.'), ta), [['Готово', () => { }]]); }
function importDialog() {
  const ta = h('textarea', { class: 'txt', 'aria-label': 'Встав копію', 'data-big': '1' });
  dialog('Відновити з копії', h('div', { class: 'col' }, h('p', { class: 'small' }, 'Встав текст копії. Поточний прогрес профілю буде замінено.'), ta), [['Скасувати', () => { }, 'ghost'], ['Відновити', () => {
    try { const o = JSON.parse(ta.value); if (!o.state || typeof o.state.done !== 'object') throw 0; S = Object.assign(newState(), o.state); S.wipe = Date.now(); save(); if (o.texts) { TX = txMerge(txGet(), txNorm(o.texts)); Store.set('tx.' + PROFILE, TX); txPush(0); } txAdopt(); render(); toast('Прогрес відновлено'); }
    catch (e) { toast('Це не схоже на копію прогресу'); return false; }
  }]]);
}


/* ---------- сповіщення (web push) ----------
   Налаштування й підписки пристроїв лежать у notify/{uid} (читає лише власник і воркер Cloudflare).
   Воркер щохвилини читає ці документи й шле нагадування. Тут лише налаштування й підписка. */
const VAPID_PUBLIC = 'BIbo5zh4DcK8Mnsqxdyt2cBd3T84U-p5OL5uzRgLofKcVeir7KkXMTCB0N-ZI9fT4IxMa3mhLR9w71iuT5C3z3g';
const NT_DEF = { on: true, daily: '20:00', dailyOn: true, cls: 60, aft: 105, cards: true, cardsAt: '20:30', week: true, devices: {}, test: 0 };
let NT = clone(NT_DEF), NT_LAST = '', ntT = null;
const DEV = (() => { let d = Store.get('dev', null); if (!d) { d = Math.random().toString(36).slice(2, 10); Store.set('dev', d); } return d; })();
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
function devLabel() {
  const u = navigator.userAgent;
  const os = /Android/.test(u) ? 'Android' : /iPhone|iPad/.test(u) ? 'iPhone' : /Windows/.test(u) ? 'Windows' : /Mac OS/.test(u) ? 'Mac' : /Linux/.test(u) ? 'Linux' : 'пристрій';
  const br = /Edg\//.test(u) ? 'Edge' : /OPR\//.test(u) ? 'Opera' : /SamsungBrowser/.test(u) ? 'Samsung' : /Firefox\//.test(u) ? 'Firefox' : /Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : '';
  return os + (br ? ' · ' + br : '');
}
/** тижневий підсумок для воркера (неділя, WEEK_AT): з понеділка до вчора, у неділю — і сьогодні (щоб документ не переписувався після кожної відповіді) */
const WEEK_AT = '19:30';
function weekDoc() {
  try {
    const t = today(), sun = new Date(t + 'T12:00:00').getDay() === 0, from = weekStart(), to = sun ? t : addDays(t, -1);
    if (to < from) return { at: from, d: 0 };
    const sum = statSum(from, to); let d = 0; for (let x = from; x <= to; x = addDays(x, 1)) if (dayOn(S, x, PROFILE)) d++;
    const all = [sum.g[0] + sum.v[0] + sum.c[0], sum.g[1] + sum.v[1] + sum.c[1]], p = all[1] >= 10 ? pctOf(all) : null, weak = rvWeakList()[0];
    const parts = [d + ' ' + plural(d, 'день', 'дні', 'днів'), sum.c[1] + ' ' + plural(sum.c[1], 'картка', 'картки', 'карток')]; if (p != null) parts.push('точність ' + p + '%');
    return { at: from, d, t: parts.join(', ') + '.' + (weak ? ' Найслабше: ' + (weak[1].name || rvWhere(weak[0])) + '.' : '') };
  } catch (e) { return null; }
}
function ntDoc() {
  const next = ['g', 'v'].map(tr => { const nd = nextDay(tr); return nd ? TR_NAME[tr].toLowerCase() + ', урок ' + nd.L.num + ', день ' + nd.d.n : null; }).filter(Boolean).join(' · ');
  const lessons = {}; ['g', 'v'].forEach(tr => { const L = classLesson(tr); if (L) lessons[tr] = TR_NAME[tr] + ' · урок ' + L.num + ': ' + L.title; });
  const sess = Object.keys(S.daily || {}).sort(), cut = addDays(today(), -60), moves = {};
  Object.entries(allMoves()).forEach(([k, v]) => { if (k >= cut) moves[k] = v; });
  let tz = 'Europe/Kyiv'; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || tz; } catch (e) { }
  return { v: 1, name: PROFILE, tz, on: !!NT.on, daily: NT.dailyOn ? NT.daily : '', cls: onCourse() ? NT.cls || 0 : 0, aft: onCourse() ? NT.aft || 0 : 0, devices: NT.devices, done: sess[sess.length - 1] || '', next, lessons, sched: { days: CLASSES, h: CLASS_TIME[0], m: CLASS_TIME[1] }, moves, test: NT.test || 0, sts: NT.sts || 0, cards: NT.cards ? NT.cardsAt : '', cdue: cardDueMap(), wk: NT.week !== false ? WEEK_AT : '', wkd: weekDoc() };
}
/** скільки карток чекатиме на кожен з найближчих 14 днів (якщо нічого не повторювати) — для вечірнього нагадування */
function cardDueMap() {
  const out = {}, ds = uniqWords(Object.keys(S.cards).map(cardFromKey).filter(cardActive)).map(x => (S.cards[x.key] || {}).due || '').filter(Boolean);
  for (let i = 0; i < 14; i++) { const d = addDays(today(), i), n = ds.filter(x => x <= d).length; if (n) out[d] = n; }
  return out;
}
/* Документ сповіщень спільний для всіх твоїх пристроїв. Щоб застосунок, який довго висів у фоні,
   не затер свіжі налаштування чи підписки інших пристроїв, перед записом читаємо документ із бази й зливаємо:
   налаштування — новіші за часом (sts), пристрої — чужі з бази, свій — із цього пристрою. */
const NT_KEYS = ['on', 'daily', 'dailyOn', 'cls', 'aft', 'cards', 'cardsAt', 'week'];
function ntAdopt(r) {
  if (!r) return;
  if ((r.sts || 0) > (NT.sts || 0)) Object.assign(NT, { on: r.on !== false, dailyOn: !!r.daily, daily: r.daily || NT.daily, cls: r.cls || 0, aft: 'aft' in r ? +r.aft || 0 : NT.aft, cards: 'cards' in r ? !!r.cards : NT.cards, cardsAt: r.cards || NT.cardsAt, week: 'wk' in r ? !!r.wk : NT.week, sts: r.sts || 0 });
  const dev = Object.assign({}, r.devices || {});
  if (NT.devices[DEV]) dev[DEV] = NT.devices[DEV]; else delete dev[DEV];
  NT.devices = dev; NT.test = Math.max(NT.test || 0, r.test || 0);
}
let ntBusy = false;
function ntSync(now) {
  if (!(CLOUD && UID && window.Cloud && window.Cloud.saveNotify && NT.loaded) || noSave()) return;
  clearTimeout(ntT); ntT = setTimeout(async () => {
    if (TRY) return;
    if (ntBusy) { ntSync(); return; }
    /* нічого не змінилось — не читаємо й не пишемо (раніше кожна відповідь у сесії давала зайве читання) */
    if (!now && JSON.stringify(ntDoc()) === NT_LAST) return;
    ntBusy = true;
    try {
      try { const d = await window.Cloud.loadNotify(UID); if (d && d.json && d.json !== NT_LAST) { ntAdopt(JSON.parse(d.json)); Store.set('nt.' + PROFILE, NT); } } catch (e) { /* офлайн — пишемо як є */ }
      const json = TRY ? NT_LAST : JSON.stringify(ntDoc());
      if (json !== NT_LAST) { await window.Cloud.saveNotify(UID, json); NT_LAST = json; }
    } catch (e) { toast('Налаштування сповіщень не збереглися: ' + (e.code || e.message)); }
    ntBusy = false;
  }, now ? 0 : ($('#player') && !$('#player').hidden ? 20000 : 2500)); /* під час сесії не пишемо після кожної картки */
}
function ntSet(patch, now) { Object.assign(NT, patch); if (NT_KEYS.some(k => k in patch)) NT.sts = Date.now(); Store.set('nt.' + PROFILE, NT); ntSync(now); }
async function ntLoad() {
  NT = Object.assign(clone(NT_DEF), Store.get('nt.' + PROFILE, {}));
  try { const d = await window.Cloud.loadNotify(UID); if (d && d.json) { const r = JSON.parse(d.json); NT_LAST = d.json; if (!NT.sts && !r.sts) NT.sts = -1; ntAdopt(r); } } catch (e) { /* офлайн — беремо локальну копію */ }
  NT.loaded = true; Store.set('nt.' + PROFILE, NT);
  if (NT.devices[DEV]) { try { await ntRefreshSub(); } catch (e) { } }
  ntSync();
}
/* застосунок повернувся з фону — підтягнути свіжі налаштування сповіщень */
let ntPullAt = 0;
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !NT.loaded || !(CLOUD && UID && window.Cloud) || Date.now() - ntPullAt < 30000) return;
  ntPullAt = Date.now();
  try { const d = await window.Cloud.loadNotify(UID); if (d && d.json && d.json !== NT_LAST) { ntAdopt(JSON.parse(d.json)); NT_LAST = d.json; Store.set('nt.' + PROFILE, NT); if (ROUTE === 'more' && $('#player').hidden) render(); } } catch (e) { }
});
const vapidBytes = () => { const s = VAPID_PUBLIC.replace(/-/g, '+').replace(/_/g, '/'); const b = atob(s + '='.repeat((4 - s.length % 4) % 4)); return Uint8Array.from(b, c => c.charCodeAt(0)); };
async function ntSubscribe() {
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (sub) { const k = sub.options && sub.options.applicationServerKey; if (k && btoa(String.fromCharCode(...new Uint8Array(k))) !== btoa(String.fromCharCode(...vapidBytes()))) { await sub.unsubscribe(); sub = null; } }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vapidBytes() });
  return sub;
}
/** підписка цього пристрою жива й та сама, що в базі */
async function ntRefreshSub() {
  if (!pushSupported() || Notification.permission !== 'granted') { if (NT.devices[DEV]) { const d = Object.assign({}, NT.devices); delete d[DEV]; ntSet({ devices: d }); } return; }
  const sub = await ntSubscribe(), j = sub.toJSON(), cur = NT.devices[DEV];
  if (!cur || cur.sub.endpoint !== j.endpoint) ntSet({ devices: Object.assign({}, NT.devices, { [DEV]: { sub: { endpoint: j.endpoint, keys: j.keys }, ua: devLabel(), ts: Date.now() } }) });
}
async function ntEnableHere() {
  if (!pushSupported()) { toast(pushHint()); return; }
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast(perm === 'denied' ? 'Сповіщення заблоковані в браузері' : 'Дозвіл не надано'); render(); return; }
    const sub = await ntSubscribe(), j = sub.toJSON();
    ntSet({ on: true, devices: Object.assign({}, NT.devices, { [DEV]: { sub: { endpoint: j.endpoint, keys: j.keys }, ua: devLabel(), ts: Date.now() } }) }, true);
    (await navigator.serviceWorker.ready).showNotification('Сповіщення увімкнено', { body: 'На цьому пристрої тепер будуть нагадування.', icon: 'icon-192.png', tag: 'enabled', lang: 'uk', silent: false, vibrate: [200, 100, 200] });
    toast('Сповіщення увімкнено');
  } catch (e) { toast('Не вдалося увімкнути: ' + (e.message || e)); }
  render();
}
async function ntDisableHere() {
  try { const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (e) { }
  const d = Object.assign({}, NT.devices); delete d[DEV]; ntSet({ devices: d }, true); toast('На цьому пристрої сповіщення вимкнено'); render();
}
function notifyCard() {
  if (!CLOUD) return null;
  const sup = pushSupported(), here = !!NT.devices[DEV], nDev = Object.keys(NT.devices).length;
  const denied = sup && Notification.permission === 'denied';
  const chk = (on, fn, label) => h('label', { class: 'row', style: 'gap:10px;align-items:center;cursor:pointer' }, h('input', { type: 'checkbox', checked: !!on, style: 'width:22px;height:22px;accent-color:var(--green)', onchange: e => fn(e.target.checked) }), h('span', null, label));
  const tIn = h('input', { type: 'time', class: 'txt', step: 300, value: NT.daily, 'aria-label': 'Час щоденного нагадування', style: 'width:130px;padding:8px 10px', disabled: !NT.dailyOn || !NT.on, onchange: e => { if (e.target.value) ntSet({ daily: e.target.value }); toast('Щоденне нагадування о ' + e.target.value); } });
  const cSel = h('select', { class: 'txt', 'aria-label': 'За скільки хвилин', style: 'width:130px;padding:8px 10px', disabled: !NT.cls || !NT.on, onchange: e => { ntSet({ cls: +e.target.value }); toast('Нагадування за ' + e.target.value + ' хв до заняття'); } }, [15, 30, 60, 90, 120].map(m => h('option', { value: m, selected: m === (NT.cls || 60) }, m < 60 ? m + ' хв' : m === 60 ? '1 год' : m === 90 ? '1,5 год' : '2 год')));
  return h('div', { class: 'card settings' }, h('div', { class: 'spread wrap' }, h('h3', null, 'Сповіщення'), h('a', { class: 'small b', href: '#help-notif' }, 'Як налаштувати')),
    !sup ? h('div', { class: 'col', style: 'gap:6px' }, h('p', { class: 'small muted', style: 'margin:0' }, pushHint()), IS_IOS && !isStandalone() ? h('a', { class: 'small b', href: '#help-apple' }, 'Як додати на Початковий екран →') : null) :
      h('div', { class: 'spread' }, h('span', null, 'Цей пристрій (' + devLabel() + '): ', h('b', null, here ? 'увімкнено' : 'вимкнено')), h('button', { class: 'btn small ' + (here ? 'ghost' : ''), onclick: here ? ntDisableHere : ntEnableHere }, here ? 'Вимкнути тут' : 'Увімкнути тут')),
    denied ? h('div', { class: 'note small' }, 'Браузер заблокував сповіщення для цього сайту. Дозволь їх у налаштуваннях сайту (значок біля адреси → Сповіщення → Дозволити), потім натисни «Увімкнути тут».') : null,
    h('div', { class: 'col', style: 'gap:12px;opacity:' + (NT.on ? 1 : .55) },
      h('div', { class: 'spread wrap', style: 'gap:8px' }, chk(NT.dailyOn, v => { ntSet({ dailyOn: v }); render(); }, 'Щоденне нагадування о'), tIn),
      h('p', { class: 'tiny muted', style: 'margin:-6px 0 0' }, 'Не прийде, якщо день на сьогодні вже пройдено. Якщо кілька днів не займаєшся — приходить рідше: через день, потім раз на тиждень.'),
      h('div', { class: 'spread wrap', style: 'gap:8px' }, chk(NT.cards, v => { ntSet({ cards: v }); render(); }, 'Картки ввечері о'), h('input', { type: 'time', class: 'txt', step: 300, value: NT.cardsAt, 'aria-label': 'Час нагадування про картки', style: 'width:130px;padding:8px 10px', disabled: !NT.cards || !NT.on, onchange: e => { if (e.target.value) ntSet({ cardsAt: e.target.value }); toast('Про картки нагадаю о ' + e.target.value); } })),
      h('p', { class: 'tiny muted', style: 'margin:-6px 0 0' }, 'Лише якщо є слова на сьогодні, які ще не повторені.'),
      h('div', { class: 'spread wrap', style: 'gap:8px' }, chk(NT.week !== false, v => { ntSet({ week: v }); render(); }, 'Підсумок тижня: неділя, ' + WEEK_AT)),
      h('p', { class: 'tiny muted', style: 'margin:-6px 0 0' }, 'Скільки днів займався(-лась), скільки карток і яка тема найслабша. Лише якщо цього тижня були заняття.'),
      onCourse() ? h('div', { class: 'spread wrap', style: 'gap:8px' }, chk(NT.cls > 0, v => { ntSet({ cls: v ? 60 : 0 }); render(); }, 'Про заняття за'), cSel) : null,
      onCourse() ? h('p', { class: 'tiny muted', style: 'margin:-6px 0 0' }, 'Враховує перенесення й скасування.') : null,
      onCourse() ? h('div', { class: 'spread wrap', style: 'gap:8px' }, chk(NT.aft > 0, v => { ntSet({ aft: v ? 105 : 0 }); render(); }, 'Після заняття, через'), h('select', { class: 'txt', 'aria-label': 'Коли нагадати після заняття', style: 'width:auto;padding:8px 10px', disabled: !NT.aft || !NT.on, onchange: e => ntSet({ aft: +e.target.value }) }, [[60, '1 год'], [75, '1 год 15 хв'], [90, '1 год 30 хв'], [105, '1 год 45 хв'], [120, '2 год'], [150, '2 год 30 хв']].map(([m, t]) => h('option', { value: m, selected: NT.aft === m }, t)))) : null,
      onCourse() ? h('p', { class: 'tiny muted', style: 'margin:-6px 0 0' }, 'Коротка сесія на слова й правило уроку, поки не забулося. Час рахується від початку заняття.') : null),
    chk(!NT.on, v => { ntSet({ on: !v }, true); render(); toast(v ? 'Усі сповіщення вимкнено' : 'Сповіщення знову увімкнено'); }, 'Вимкнути всі сповіщення'),
    h('div', { class: 'spread' }, h('span', { class: 'small muted' }, nDev ? 'Пристроїв зі сповіщеннями: ' + nDev + ' (' + Object.values(NT.devices).map(d => d.ua).join(', ') + ')' : 'Сповіщення ще не увімкнено на жодному пристрої.'),
      h('div', { class: 'row wrap', style: 'gap:8px' },
        h('button', { class: 'btn ghost small', disabled: !nDev || !NT.on, onclick: () => { ntSet({ test: Date.now() }, true); toast('Тестове сповіщення прийде протягом хвилини-двох'); } }, 'Перевірити'),
        h('button', { class: 'btn ghost small', disabled: !nDev || !NT.on, title: 'Як справжнє нагадування: прийде, коли телефон уже заблокований', onclick: () => { ntSet({ test: Date.now() + 3 * 60000 }, true); toast('Через 3 хв прийде тест. Заблокуй телефон і не відкривай платформу'); } }, 'Через 3 хв'))));
}




/* =====================================================================
   ШІ-ПОМІЧНИК. Запити йдуть у воркер (/ai) з токеном входу; ключі моделі — лише у воркері.
   Вмикає адмін у «Налаштуваннях» (config/ai.on). Вимкнено — кнопок ШІ немає, усе інше працює як було.
   ===================================================================== */
let AI = { on: false, url: '', limit: 40, used: null, loaded: false };
let AIDICT = {};
const aiOn = () => CLOUD && AI.on && /^https:\/\/[a-z0-9.-]+\.workers\.dev\/?$/i.test(AI.url || '');
const AI_ERR = { off: 'ШІ-помічника вимкнено.', limit: 'На сьогодні запити до ШІ закінчились. Завтра — знову.', auth: 'Не вдалося підтвердити вхід. Онови сторінку.', access: 'Немає доступу до ШІ.', 'no-provider': 'ШІ ще не налаштовано у воркері (немає ключа Claude чи Workers AI).', model: 'ШІ зараз не відповідає. Спробуй трохи пізніше.', parse: 'ШІ відповів незрозуміло. Спробуй ще раз.', net: 'Немає зв\'язку з ШІ. Перевір інтернет.', admin: 'Лише для адміна.', 'too-many': 'Забагато слів за раз.', config: 'Воркер не прочитав налаштування з бази.', rate: 'ШІ зараз отримує забагато запитів. Зачекай хвилинку й спробуй ще раз.', origin: 'Запит не з сайту платформи.' };
/** що пишемо в аналітику про токени: вхідні, вихідні, модель (s — Sonnet, o — Opus, інакше Haiku) */
const aiUse = j => { const u = (j && j.usage) || {}, m = String((j && j.model) || ''); return { i: u.in || 0, o: u.out || 0, pv: j && j.provider, m: /sonnet/i.test(m) ? 's' : /opus/i.test(m) ? 'o' : '' }; };
async function aiCall(kind, body, again) {
  const t0 = Date.now();
  if (!aiOn()) throw Object.assign(new Error(AI_ERR.off), { code: 'off' });
  let tok; try { tok = await window.Cloud.idToken(!!again); } catch (e) { if (!again) return aiCall(kind, body, true); throw Object.assign(new Error(AI_ERR.auth), { code: 'auth' }); }
  let j;
  try { const r = await fetch(AI.url.replace(/\/$/, '') + '/ai', { method: 'POST', headers: { authorization: 'Bearer ' + tok, 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({ kind }, body)) }); j = await r.json(); }
  catch (e) { track('ai', { k: kind, ok: 0, er: 'net' }); throw Object.assign(new Error(AI_ERR.net), { code: 'net' }); }
  if (j && j.used != null) AI.used = j.used;
  if (j && j.error === 'auth' && !again) return aiCall(kind, body, true);
  if (!j || !j.ok) { const code = (j && j.error) || 'model'; track('ai', Object.assign({ k: kind, ok: 0, er: code }, aiUse(j))); throw Object.assign(new Error(AI_ERR[code] || AI_ERR.model), { code, detail: j && j.detail }); }
  if (kind !== 'ping') track('ai', Object.assign({ k: kind, ok: 1, ms: Date.now() - t0 }, aiUse(j)));
  return j;
}
/** запит ШІ для пакетних інструментів: повтор при паузі чи збої; fatal — далі немає сенсу */
const AI_FATAL = ['off', 'access', 'limit', 'no-provider', 'admin', 'config'];
async function aiTry(kind, body, show) {
  let last = null;
  for (let tr = 0; !(AIJOB && AIJOB.stop); tr++) {
    try { return { j: await aiCall(kind, body) }; }
    catch (e) {
      last = e; if (AI_FATAL.includes(e.code) || (e.code === 'auth' && tr >= 1)) return { err: e, fatal: true };
      if (tr >= (e.code === 'rate' ? 4 : 1)) break;
      show(e.code === 'rate' ? 'ШІ просить паузу — чекаю 20 с…' : 'ШІ відповів з помилкою — пробую ще раз…');
      await new Promise(r => setTimeout(r, e.code === 'rate' ? 20000 : 4000));
    }
  }
  return { err: last };
}
/** кнопка ШІ: показує «Думаю…» на час запиту */
function aiButton(label, run, cls) {
  const b = h('button', { class: cls || 'btn ghost small aib', type: 'button', onclick: async () => { if (b.disabled) return; b.disabled = true; const old = [...b.childNodes]; b.replaceChildren(h('span', { class: 'row', style: 'gap:6px' }, icon('spark'), 'Думаю…')); try { await run(b); } catch (e) { toast(e.message || AI_ERR.model); } finally { if (b.isConnected) { b.disabled = false; b.replaceChildren(...old); } } } },
    h('span', { class: 'row', style: 'gap:6px' }, icon('spark'), label));
  return b;
}
const aiBox = (...kids) => h('div', { class: 'aibox' }, h('div', { class: 'aihead' }, icon('spark'), 'ШІ-помічник'), ...kids);
/** речення про крапки й розділові знаки прибираємо: платформа їх не перевіряє */
function noPunct(x) { const t = String(x || '').trim(), o = t.replace(/([.!?…][»"”*]*)(?=\s+[«„"*]*\p{Lu})/gu, '$1\u0001').split('\u0001').filter(q => !/крапк|розділов|пунктуац/i.test(q)).join('').trim(); return o.length > 20 ? o : t; }
/** «Чому так?» після неправильної відповіді — пояснення внизу завдання */
function aiExplainBtn(it, res) {
  const t = it.task || {};
  const bld = it.type === 'build', bare = x => bld ? String(x).replace(/[.!?…]+\s*$/, '') : String(x), ans = bare(res.answer || (Array.isArray(t.a) ? t.a[0] : t.o && t.o[t.a]) || '');
  return aiButton('Пояснити · ШІ', async b => {
    const j = await aiCall('explain', { bld: bld ? 1 : 0, q: t.q || (bld ? 'Склади речення з готових слів у правильному порядку' : ''), sk: bare(t.sk || ''), uk: t.uk || t.ukq || '', ans: String(ans), user: String(it._user || '') });
    const host = $('#pl-body'); if (!host || PL.cur !== it) return;
    const box = aiBox(h('div', { class: 'small', style: 'white-space:pre-wrap' }, rich(noPunct(j.out))));
    (host.querySelector('.pl-inner') || host).append(box); box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); b.remove(); it._expl = 1;
  }, 'link small aib aiexp');
}
/** чи схожа відповідь на переклад (а не випадковий набір): тоді ШІ перевіряє її сам, без натискання */
function aiAutoOk(val, answers) {
  if (!aiOn()) return false; const u = stripS(val).split(' ').filter(Boolean); if (u.length < 2) return false;
  return answers.some(a => { const k = new Set(stripS(a).split(' ').map(w => w.slice(0, 4))); return u.filter(w => k.has(w.slice(0, 4))).length >= Math.max(1, Math.ceil(k.size * 0.4)); });
}
/** «Не зовсім» у перекладі: ШІ одразу дивиться, чи твій варіант теж правильний. Так — зараховує; до ключа додає лише редактор */
async function aiAutoJudge(it, val) {
  const fb = $('#pl-foot .fb'); if (!fb) return;
  /* ШІ сам пояснить, чому варіант не підходить, тож «Пояснити» ховаємо; повернемо, якщо він не відповість */
  const exb = fb.querySelector('.aiexp'); if (exb) exb.hidden = true;
  const box = h('div', { class: 'small aiauto', role: 'status' }, icon('spark'), h('span', null, 'ШІ дивиться, чи твій варіант теж правильний…')); { const act = fb.querySelector('.fbact'); if (act) fb.insertBefore(box, act); else fb.append(box); }
  let j = null; try { j = await aiCall('judge', { uk: it.task.uk || '', exp: it.task.a || [it.task.sk].concat(it.task.alt || []).filter(Boolean), user: val }); } catch (e) { if (exb) exb.hidden = false; if (box.isConnected) box.replaceWith(ownRightBtn(it, val)); return; }
  const ok = !!(j.out && j.out.ok), why = noPunct((j.out && j.out.why) || ''); if (exb) { if (ok || why) exb.remove(); else exb.hidden = false; }
  if (ok && !it._own) { it._own = true; ownAccept(it, val); if (!box.isConnected) { toast('Твій переклад теж правильний, зараховано: «' + val.trim().slice(0, 60) + '»'); return; } }
  if (!box.isConnected) return;
  if (ok) fbFlip(it);
  box.classList.add(ok ? 'ok' : 'no');
  box.replaceChildren(icon('spark'), h('span', null, h('b', null, ok ? 'ШІ: схоже на правильне, зараховано. ' : 'ШІ: так не можна. '), why ? h('span', { class: 'why' }, rich(why)) : null, ok && canEdit() ? h('span', null, ' ', keyBtn(it, val)) : null));
}
/* ---------- «Додати до ключа»: редактор додає правильний варіант у сам урок, і далі його приймають у всіх ---------- */
/** де лежить ключ завдання: функція (урок) → масив варіантів */
function keyRef(it) {
  const t = it.task || {}, k = String(it.mkey || '');
  if (t.sid || k.startsWith('sent:')) { const id = t.sid || k.slice(5), B = Object.values(C.banks || {}).find(b => (b.items || []).some(x => x.id === id)); return B ? { id: B.id, get: L => ((L.items || []).find(x => x.id === id) || {}).sk } : null; }
  let m = /^([gv]\d\d):(\d+):(\d+)$/.exec(k);
  if (m && C.lessons[m[1]]) return { id: m[1], get: L => { const d = L.days.find(x => x.n === +m[2]), x = d && d.tasks[+m[3]]; if (!x || (t.uk && x.uk !== t.uk)) return null; if (Array.isArray(x.a)) return x.a; if (x.t === 'build' || x.t === 'dict') return x.alt = x.alt || []; return null; } };
  m = /^([gv]\d\d):tf(\d+)$/.exec(k); if (m && C.lessons[m[1]]) return { id: m[1], get: L => ((L.tf || [])[+m[2]] || {}).a };
  return null;
}
/** змінити урок у базі: беремо свіжу версію, застосовуємо fn, перевіряємо формат, зберігаємо. Повертає те, що повернула fn */
async function lessonEdit(id, fn) {
  let L = null; if (CLOUD && window.Cloud.loadLesson) { const d = await window.Cloud.loadLesson(id); if (d && d.json) L = JSON.parse(d.json); }
  if (!L) { const X = C.lessons[id] || (C.banks || {})[id] || (C.exams || {})[id] || (C.dict || {})[id] || (C.phrases && C.phrases.id === id ? C.phrases : null) || (C.num && C.num.id === id ? C.num : null); if (!X) throw new Error('немає уроку ' + id); L = clone(X); }
  const r = fn(L); if (!r) return r; const E = validateAny(L); if (E.length) throw new Error(E[0]);
  await saveLessonEverywhere(L); return r;
}
const keyTidy = (val, like) => { let v = String(val).replace(/\s+/g, ' ').trim(); v = v.charAt(0).toUpperCase() + v.slice(1); const e = /[.!?]\s*$/.exec(String(like || '')); return /[.!?]$/.test(v) || !e ? v : v + e[0].trim(); };
async function keyAdd(it, val) {
  const ref = keyRef(it); if (!ref) throw new Error('у цього завдання немає ключа, який можна доповнити');
  const n = await lessonEdit(ref.id, L => { const a = ref.get(L); if (!Array.isArray(a)) return 0; if (a.some(x => normS(x) === normS(val))) return 1; a.push(keyTidy(val, a[0] || (it.task && it.task.sk))); return 2; });
  if (!n) throw new Error('завдання в уроці змінилося, онови сторінку');
  if (it.task && Array.isArray(it.task.a) && !it.task.a.some(x => normS(x) === normS(val))) it.task.a = it.task.a.concat(keyTidy(val, it.task.a[0]));
  track('key', { k: it.mkey || '', u: val }); return n;
}
function keyBtn(it, val, after) {
  const b = h('button', { class: 'link small b', type: 'button', onclick: async () => { b.disabled = true; b.textContent = 'Додаю…'; try { await keyAdd(it, val); b.replaceWith(h('span', { class: 'small b', style: 'color:var(--green-t)' }, 'Додано до ключа ✓')); if (after) after(); } catch (e) { b.disabled = false; b.textContent = 'Додати до ключа'; toast('Не вдалося додати: ' + (e.code || e.message)); } } }, 'Додати до ключа');
  return b;
}
/** зараховані раніше варіанти, яких ще немає в ключах: редактор бачить свої, адмін — усіх */
function keyQueue() {
  const hid = (S.settings && S.settings.khide) || {}, out = [], seen = new Set();
  const who = isAdmin() ? Object.keys(NAMES).map(k => [k, stateOf(k)]) : [[PROFILE, S]];
  who.forEach(([p, st]) => Object.entries((st && st.accepted) || {}).forEach(([k, vs]) => (Array.isArray(vs) ? vs : []).forEach(v => {
    const id = k + '|' + normS(v); if (hid[id] || seen.has(id)) return; const it = keyTask(k); if (!it) return; const ref = keyRef(it), L = ref && (C.lessons[ref.id] || C.banks[ref.id]), a = L && ref.get(L); if (!Array.isArray(a)) return;
    const full = (it.task.sk && (it.task.t === 'build' || it.task.t === 'dict') ? [it.task.sk] : []).concat(a); if (!full.length || checkSent(v, full).status !== 'bad' || softSent(v, full, it.task.uk)) return;
    seen.add(id); out.push({ id, it, v, p, key: full[0] });
  })));
  return out;
}
/** завдання за ключем «урок:день:номер», «урок:tfN» чи «sent:id» */
function keyTask(k) {
  if (k.startsWith('sent:')) { const id = k.slice(5); for (const B of Object.values(C.banks || {})) { const x = (B.items || []).find(i => i.id === id); if (x) return { type: 'tr', L: null, mkey: k, task: { t: 'tr', uk: x.uk, a: x.sk, sid: id } }; } return null; }
  let m = /^([gv]\d\d):(\d+):(\d+)$/.exec(k); const L = C.lessons[k.split(':')[0]]; if (!L) return null;
  if (m) { const d = L.days.find(x => x.n === +m[2]), t = d && d.tasks[+m[3]]; return t ? { type: t.t, L, mkey: k, task: t } : null; }
  m = /^[gv]\d\d:tf(\d+)$/.exec(k); const x = m && (L.tf || [])[+m[1]]; return x ? { type: 'tf', L, mkey: k, task: Object.assign({ t: 'tf' }, x) } : null;
}
function keyQueueCard() {
  const q = keyQueue(); if (!q.length) return null;
  const hide = x => { S.settings = Object.assign({}, S.settings, { khide: Object.fromEntries(Object.entries(Object.assign({}, (S.settings || {}).khide, { [x.id]: 1 })).slice(-300)) }); save(); };
  return h('div', { class: 'card', id: 'keyq' }, h('div', { class: 'spread' }, h('h3', null, 'Варіанти перекладу'), h('span', { class: 'badge' }, q.length)),
    h('p', { class: 'small muted', style: 'margin:0' }, 'Їх уже зарахували під час вправ, але в ключах уроків їх ще немає. Додай правильні: тоді їх прийматимуть у всіх.'),
    h('div', { class: 'list' }, q.slice(0, 30).map(x => { const row = h('div', { class: 'li keyrow' }, h('div', { class: 'col grow', style: 'gap:2px;min-width:0' }, h('span', { class: 'small muted' }, (x.it.L ? TR_NAME[x.it.L.track] + ' ' + x.it.L.num : 'Тренажер речень') + ' · ' + (x.it.task.uk || x.it.task.sk || '') + (isAdmin() ? ' · ' + (NAMES[x.p] || x.p) : '')), h('span', { class: 'b', lang: 'sk' }, x.v), h('span', { class: 'tiny muted', lang: 'sk' }, 'у ключі: ' + x.key)),
      h('div', { class: 'row wrap', style: 'gap:6px 14px' }, keyBtn(x.it, x.v), h('button', { class: 'link small', type: 'button', onclick: () => { hide(x); row.remove(); } }, 'Сховати'))); return row; })),
    q.length > 30 ? h('p', { class: 'tiny muted' }, 'Показано 30 з ' + q.length + '.') : null);
}
/* ---------- файл правок: точкові зміни в наявних уроках одним файлом (kind: slovencina-pravky) ----------
   ops: { l: 'g05' | '*', f, t } — замінити рядок (sub: 1 — частину рядка); { l, uk, add: [...] } — додати варіанти до ключа перекладу;
        { l, at: {поле: значення}, set: {поле: значення} } — змінити поля завдання чи картки, де збіглися всі at. */
const PATCH_KIND = 'slovencina-pravky';
function patchLesson(L, op) {
  let hit = 0, done = 0; const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const walk = o => {
    if (Array.isArray(o)) { o.forEach((v, i) => { if (typeof v === 'string') { const r = str(v); if (r !== v) o[i] = r; } else if (v && typeof v === 'object') walk(v); }); return; }
    if (op.uk && op.add && o.uk === op.uk && (!o.t || ['tr', 'build', 'dict'].includes(o.t))) { const a = Array.isArray(o.a) ? o.a : Array.isArray(o.sk) ? o.sk : typeof o.sk === 'string' && (o.t === 'build' || o.t === 'dict') ? (o.alt = o.alt || []) : null; if (a && a.every(x => typeof x === 'string')) op.add.forEach(v => { if (a.concat(typeof o.sk === 'string' ? [o.sk] : []).some(x => normS(x) === normS(v))) done++; else { a.push(v); hit++; } }); }
    if (op.at && op.set && Object.keys(op.at).every(k => eq(o[k], op.at[k]))) { if (Object.keys(op.set).every(k => eq(o[k], op.set[k]))) done++; else { Object.assign(o, clone(op.set)); hit++; } return; }
    if (op.at && op.set && Object.keys(op.set).every(k => eq(o[k], op.set[k])) && Object.keys(op.at).every(k => k in op.set || eq(o[k], op.at[k]))) { done++; return; }
    Object.keys(o).forEach(k => { const v = o[k]; if (typeof v === 'string') { const r = str(v); if (r !== v) o[k] = r; } else if (v && typeof v === 'object') walk(v); });
  };
  const str = v => { if (op.f === undefined) return v; if (op.sub ? v.includes(op.f) : v === op.f) { hit++; return op.sub ? v.split(op.f).join(op.t) : op.t; } if (op.sub ? v.includes(op.t) : v === op.t) done++; return v; };
  walk(L); return { hit, done };
}
const patchAll = () => Object.assign({}, C.lessons, C.banks, C.phrases ? { [C.phrases.id]: C.phrases } : {});
/** пробний прогін: що зміниться в кожному уроці */
function patchPlan(P) {
  const all = patchAll(), by = {}, miss = []; let done = 0;
  (P.ops || []).forEach(op => { let n = 0, dn = 0; (op.l === '*' ? Object.keys(all) : [op.l]).forEach(id => { if (!all[id]) return; const r = patchLesson(by[id] ? by[id].L : (by[id] = { L: clone(all[id]), ops: [], n: 0 }).L, op); if (r.hit) { by[id].ops.push(op); by[id].n += r.hit; n += r.hit; } dn += r.done; }); if (!n) { if (dn) done++; else miss.push(op); } });
  Object.keys(by).forEach(id => { if (!by[id].n) delete by[id]; else by[id].E = validateAny(by[id].L); });
  return { by, miss, done };
}
function patchCard(P, out) {
  const pl = patchPlan(P), ids = Object.keys(pl.by).sort(), total = ids.reduce((n, id) => n + pl.by[id].n, 0), bad = ids.filter(id => pl.by[id].E.length);
  const name = id => { const L = patchAll()[id]; return L.track === 'p' ? 'Тренажер фраз' : L.track === 's' ? 'Тренажер речень ' + L.num : TR_NAME[L.track] + ' ' + L.num; };
  const opTxt = op => op.f !== undefined ? '«' + op.f + '» → «' + op.t + '»' : op.add ? '«' + op.uk + '»' : JSON.stringify(op.at);
  out.replaceChildren(h('div', { class: 'card raised' }, h('span', { class: 'kicker' }, 'Файл правок · попередній перегляд'), h('h2', null, P.title || 'Правки уроків'), P.desc ? h('p', { class: 'small muted' }, P.desc) : null,
    h('p', { class: 'small' }, 'Змін: ' + total + ' · уроків: ' + ids.length + (pl.done ? ' · уже зроблено раніше: ' + pl.done : '') + (pl.miss.length ? ' · не знайдено: ' + pl.miss.length : '')),
    ids.length ? h('details', null, h('summary', { class: 'small b' }, 'Які уроки'), h('ul', { class: 'small', style: 'margin:6px 0 0;padding-left:20px;line-height:1.6' }, ids.map(id => h('li', null, name(id) + ': ' + pl.by[id].n + (pl.by[id].E.length ? ' — помилка: ' + pl.by[id].E[0] : ''))))) : null,
    pl.miss.length ? h('details', null, h('summary', { class: 'small b' }, 'Чого не знайшлося (' + pl.miss.length + ')'), h('ul', { class: 'small', style: 'margin:6px 0 0;padding-left:20px;line-height:1.6' }, pl.miss.map(op => h('li', null, op.l + ': ' + opTxt(op))))) : null,
    bad.length ? h('div', { class: 'note' }, 'Ці уроки не зміняться, бо правка порушила б формат: ' + bad.map(name).join(', ')) : null,
    total ? h('button', { class: 'btn wide', onclick: async e => {
      const b = e.currentTarget; b.disabled = true; let n = 0, fail = 0;
      for (const id of ids) { if (pl.by[id].E.length) continue; try { await lessonEdit(id, L => { let k = 0; pl.by[id].ops.forEach(op => { k += patchLesson(L, op).hit; }); return k; }); n++; b.textContent = 'Збережено ' + n + ' з ' + ids.length; } catch (err) { fail++; toast(name(id) + ': ' + (err.code || err.message)); } }
      toast(fail ? 'Збережено уроків: ' + n + ', не вдалося: ' + fail : 'Правки застосовано, уроків: ' + n); patchCard(P, out);
    } }, 'Застосувати правки') : h('p', { class: 'b', style: 'color:var(--green-t)' }, 'Усе вже застосовано ✓')));
}
/** «Перевірити мій варіант» у перекладі: ШІ вирішує, чи переклад правильний; так — зараховуємо, як «Мій варіант теж правильний» */
function aiJudgeBtn(it, val) {
  return aiButton('Перевірити мій варіант · ШІ', async b => {
    const j = await aiCall('judge', { uk: it.task.uk || '', exp: it.task.a || [it.task.sk].concat(it.task.alt || []).filter(Boolean), user: val });
    const ok = !!(j.out && j.out.ok), why = !(j.out && j.out.ok) && it._expl ? '' : noPunct((j.out && j.out.why) || ''); /* пояснення вже є на екрані — друге не потрібне */
    if (ok || why) document.querySelectorAll('#pl-foot .aiexp').forEach(x => x.remove());
    if (ok && PL.cur === it && !it._own) { it._own = true; ownAccept(it, val); fbFlip(it); }
    const host = $('#pl-body'); if (!host || PL.cur !== it) return;
    const box = aiBox(h('div', { class: 'small b', style: 'color:' + (ok ? 'var(--green-t)' : 'var(--orange-ink)') }, ok ? '✓ Твій варіант правильний — зараховано.' : '✗ Так не можна.'), why ? h('div', { class: 'small' }, rich(why)) : null, ok && canEdit() ? keyBtn(it, val) : null);
    (host.querySelector('.pl-inner') || host).append(box); box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); b.remove();
  }, 'link small aib');
}
/** «Мої тексти»: перевірка й допомога з текстом */
function aiTextTools(ta, ti) {
  const out = h('div', { class: 'col', style: 'gap:10px' });
  const check = aiButton('Перевірити текст · ШІ', async () => {
    if (ta.value.trim().length < 10) { toast('Спершу напиши хоча б одне речення'); return; }
    const j = await aiCall('text-check', { text: ta.value, title: ti.value });
    const r = j.out || {}, notes = Array.isArray(r.notes) ? r.notes : [];
    out.replaceChildren(aiBox(
      notes.length ? h('div', { class: 'small b' }, 'Знайдено: ' + notes.length) : h('div', { class: 'small b', style: 'color:var(--green-t)' }, '✓ Помилок не знайдено'),
      notes.length ? h('ul', { class: 'small ainotes' }, notes.slice(0, 30).map(n => h('li', null, h('s', { lang: 'sk' }, String(n.from || '')), ' → ', h('b', { lang: 'sk' }, String(n.to || '')), n.why ? h('span', { class: 'muted' }, ' — ' + n.why) : null))) : null,
      r.comment ? h('div', { class: 'small' }, rich(String(r.comment))) : null,
      r.fixed && notes.length ? h('details', null, h('summary', { class: 'small b' }, 'Виправлений текст'), h('div', { lang: 'sk', class: 'small', style: 'white-space:pre-wrap;margin-top:6px' }, String(r.fixed))) : null,
      r.fixed && notes.length ? h('button', { class: 'btn small', style: 'align-self:flex-start', onclick: () => { ta.value = String(r.fixed); toast('Виправлення застосовано — перевір і збережи'); } }, 'Застосувати виправлення') : null));
  });
  const help = aiButton('Допоможи написати · ШІ', () => new Promise(res => {
    const topic = h('input', { class: 'txt', placeholder: 'Про що текст? Наприклад: мій вихідний день', 'aria-label': 'Тема' });
    dialog('Допомога з текстом', h('div', { class: 'col', style: 'gap:8px' }, h('p', { class: 'small muted', style: 'margin:0' }, 'ШІ напише простий зразок рівня A2. Візьми його за основу й зміни під себе — так запам\'ятовується краще.'), topic),
      [['Скасувати', () => { res(); }, 'ghost'], ['Написати', () => { const tp = topic.value.trim() || ti.value.trim(); if (!tp) { toast('Напиши тему'); return false; }
        aiCall('text-help', { topic: tp }).then(j => { const r = j.out || {};
          out.replaceChildren(aiBox(h('div', { lang: 'sk', style: 'white-space:pre-wrap;font-size:17px;line-height:1.7' }, String(r.sk || '')), r.uk ? h('details', null, h('summary', { class: 'small b' }, 'Переклад'), h('div', { class: 'small', style: 'white-space:pre-wrap;margin-top:6px' }, String(r.uk))) : null,
            h('button', { class: 'btn small', style: 'align-self:flex-start', onclick: () => { ta.value = (ta.value.trim() ? ta.value.trim() + '\n\n' : '') + String(r.sk || ''); if (!ti.value.trim()) ti.value = tp; toast('Вставлено в текст'); } }, 'Вставити в текст'))); res(); })
          .catch(e => { toast(e.message); res(); }); }]]);
    setTimeout(() => topic.focus(), 50);
  }));
  return h('div', { class: 'col', style: 'gap:10px' }, h('div', { class: 'row wrap', style: 'gap:8px' }, check, help), out);
}
/** «Шпаргалки»: питання про граматику */
function aiAskCard() {
  const ta = h('textarea', { class: 'txt', rows: 2, maxlength: 600, style: 'min-height:0', placeholder: 'Наприклад: коли «v», а коли «vo»? Чому «v obchode», але «na trhu»?', 'aria-label': 'Питання про словацьку' });
  const out = h('div');
  const go = aiButton('Запитати · ШІ', async () => { const q = ta.value.trim(); if (q.length < 5) { toast('Напиши питання'); return; } const j = await aiCall('ask', { q }); out.replaceChildren(aiBox(h('div', { class: 'small', style: 'white-space:pre-wrap' }, rich(String(j.out || ''))))); }, 'btn small aib');
  return h('div', { class: 'card' }, h('div', { class: 'row', style: 'gap:8px;align-items:center' }, h('span', { class: 'ico g', html: I.spark }), h('h3', null, 'Запитай ШІ про граматику')), ta, h('div', { class: 'row' }, go), out,
    h('p', { class: 'tiny muted', style: 'margin:0' }, 'ШІ може помилятися. Важливе перепитай у викладачки.'));
}

/* ---------- ШІ: інструменти адміна — словник і перевірка уроків ---------- */
/** словацькі тексти уроку, які можна натиснути: речення завдань, відповіді, пари, текст для читання, приклади карток */
function lessonSkTexts(L) {
  const out = [], CYRL = /[а-яіїєґ]/i, add = x => { if (typeof x === 'string' && x && !CYRL.test(x)) out.push(x.replace(/\*\*/g, '').replace(/___/g, ' ')); };
  L.days.forEach(d => d.tasks.forEach(t => { if (['learn', 'rule', 'read'].includes(t.t)) return; add(t.sk); (Array.isArray(t.a) ? t.a : []).forEach(add); if (t.t === 'choice' && Array.isArray(t.o)) add(t.o[t.a]); (t.pairs || []).forEach(p => add(p[0])); }));
  if (L.text) { add(L.text.title); (L.text.paras || []).forEach(p => add(p.sk)); (L.text.qs || []).forEach(q => { add(q.q); (q.o || []).forEach(add); }); }
  (L.cards || []).forEach(c => add(c.ex));
  return out;
}
function missingWords() {
  const seen = new Map();
  Object.values(C.lessons).forEach(L => lessonSkTexts(L).forEach(tx => tx.split(/[^\p{L}]+/u).forEach(w => {
    if (!w || w.length < 2 || /^[A-ZÁÄČĎÉÍĹĽŇÓÔŔŠŤÚÝŽ]{1,3}$/.test(w) || !/[a-záäčďéíĺľňóôŕšťúýž]/i.test(w)) return;
    const k = w.toLowerCase().normalize('NFC'); if (!seen.has(k) && !glossOf(k)) seen.set(k, tx.slice(0, 140));
  })));
  return seen;
}
/** пари «словацька — переклад» з уроку для перевірки */
function lessonPairs(L) {
  const out = [];
  L.days.forEach(d => d.tasks.forEach((t, i) => {
    const id = L.id + ':' + d.n + ':' + i;
    const ans = Array.isArray(t.a) ? String(t.a[0]).split('/')[0] : t.o && t.o[t.a] != null ? String(t.o[t.a]) : '…';
    const fill = x => String(x || '').replace(/___/g, ans).replace(/\*\*/g, '')
      .replace(/[A-Za-zÀ-žÁÄČĎÉÍĹĽŇÓÔŔŠŤÚÝŽáäčďéíĺľňóôŕšťúýž]*_[A-Za-zÀ-žÁÄČĎÉÍĹĽŇÓÔŔŠŤÚÝŽáäčďéíĺľňóôŕšťúýž]*/g, w => { try { return new RegExp('^' + w.replace(/_/g, '.{1,3}') + '$', 'i').test(ans) ? ans : w; } catch (e) { return w; } })
      .replace(/\s+([.?!,:;])/g, '$1');
    if (t.t === 'tr' && Array.isArray(t.a)) out.push({ id, sk: t.a[0], uk: t.uk || '' });
    else if (['build', 'dict', 'speak'].includes(t.t) && t.sk) out.push({ id, sk: t.sk, uk: t.uk || '' });
    else if ((t.t === 'input' || t.t === 'det') && t.sk && Array.isArray(t.a) && /[a-záäčďéíĺľňóôŕšťúýž]/i.test(String(t.sk).replace(/___/g, '')) && !/[а-яіїєґ]/i.test(t.sk)) out.push({ id, sk: fill(t.sk), uk: t.uk || '' });
    else if (t.t === 'choice' && t.sk && t.uk && !/[а-яіїєґ]/i.test(String(t.o && t.o[t.a]))) out.push({ id, sk: fill(t.sk), uk: t.uk });
  }));
  if (L.text) (L.text.paras || []).forEach((p, i) => { if (p.sk) out.push({ id: L.id + ':text:' + i, sk: p.sk, uk: p.uk || '' }); });
  return out;
}
let AIJOB = null;
let AI_WATCH = false;
function aiWatch() {
  if (AI_WATCH || !CLOUD || !window.Cloud || !window.Cloud.watchAi) return; AI_WATCH = true;
  window.Cloud.watchAi(d => {
    setTimeout(() => auLoad(), 1200); const was = aiOn(); AI = Object.assign(AI, { on: !!(d && d.on), url: (d && d.url) || '', limit: d && Number.isInteger(d.limit) ? d.limit : 40, loaded: true });
    if (was !== aiOn() && ONB) ONB.draw();
    if (was !== aiOn() || ROUTE.split('-')[0] === 'more') { if ($('#player').hidden && !$('#dlg') && !ONB) render(); }
  });
  window.Cloud.watchDict(w => { AIDICT = w || {}; WIDX = null; GUESS.clear(); });
}
VIEWS.aitools = main => {
  if (!isAdmin()) { main.append(h('p', null, 'Лише для адміна.')); return; }
  const wrap = h('div', { class: 'stack', style: 'max-width:900px' }, h('a', { href: '#more', class: 'small b' }, '← Налаштування'), h('h1', null, 'ШІ: словник і перевірка уроків'));
  if (!aiOn()) wrap.append(h('div', { class: 'note' }, 'ШІ-помічника вимкнено або не задано адресу воркера: «Налаштування» → «ШІ-помічник».'));
  /* словник */
  const miss = missingWords();
  const dStat = h('p', { class: 'small muted', style: 'margin:0' });
  const bar = h('div', { class: 'bar', hidden: true }, h('i', { style: 'width:0' }));
  const upd = () => { dStat.textContent = 'Слів без перекладу в уроках: ' + missingWords().size + ' · уже перекладено ШІ: ' + Object.keys(AIDICT).length + ' · у перевіреному словнику: ' + Object.values(C.dict || {}).reduce((n, D) => n + Object.keys(D.words || {}).length, 0); };
  upd();
  const stop = h('button', { class: 'btn ghost small', hidden: true, onclick: () => { if (AIJOB) AIJOB.stop = true; } }, 'Зупинити');
  const runD = h('button', { class: 'btn', disabled: !aiOn() || !miss.size, onclick: async () => {
    const list = [...missingWords().entries()]; if (!list.length) { toast('Усі слова вже мають переклад'); return; }
    AIJOB = { stop: false }; runD.disabled = true; stop.hidden = false; bar.hidden = false; let done = 0, got = 0, skipped = 0, fatal = '';
    for (let i = 0; i < list.length && !AIJOB.stop; i += 60) {
      const part = list.slice(i, i + 60);
      const res = await aiTry('gloss', { words: part.map(x => x[0]), ctx: Object.fromEntries(part) }, t => { dStat.textContent = t; });
      if (res.fatal) { fatal = res.err.message; break; }
      const j = res.j; if (!j) { if (AIJOB.stop) break; skipped += part.length; done += part.length; continue; }
      Object.entries(j.out || {}).forEach(([k, v]) => { if (v && v !== '?') { AIDICT[k] = v; got++; } }); WIDX = null; GUESS.clear();
      done += part.length; bar.firstChild.style.width = Math.round(100 * done / list.length) + '%'; dStat.textContent = 'Опрацьовано ' + done + ' з ' + list.length + ' · перекладено ' + got;
    }
    const stopped = AIJOB.stop; AIJOB = null; runD.disabled = false; stop.hidden = true; upd();
    dStat.textContent = (fatal ? 'Зупинилося: ' + fatal + ' ' : stopped ? 'Зупинено. ' : 'Готово. ') + 'Перекладено ' + got + ' слів' + (skipped ? ' · не вдалося: ' + skipped + ' (натисни ще раз — ШІ спробує лише їх)' : '') + '.';
  } }, 'Перекласти слова без перекладу');
  wrap.append(h('div', { class: 'card' }, h('h3', null, 'Словник для «натисни на слово»'),
    h('p', { class: 'small', style: 'margin:0' }, 'Платформа знаходить у всіх уроках слова, яких немає в картках, таблицях і словнику, і просить ШІ перекласти їх пачками по 60. Переклади зберігаються для всіх. Виправити невдалий переклад можна як завжди: натисни на слово → «Виправити».'),
    dStat, bar, h('div', { class: 'row wrap', style: 'gap:8px' }, runD, stop)));
  /* перевірка уроків */
  const lessons = Object.values(C.lessons).sort((a, b) => a.track.localeCompare(b.track) || a.num - b.num);
  let rep; try { rep = JSON.parse(localStorage.getItem('sk.aiReport') || 'null'); } catch (e) { rep = null; }
  const sel = new Set(lessons.filter(L => L.num <= courseNum() + 1).map(L => L.id));
  const pick = h('div', { class: 'row wrap', style: 'gap:6px' }, lessons.map(L => { const b = h('button', { class: 'chip' + (sel.has(L.id) ? ' on' : ''), onclick: () => { sel.has(L.id) ? sel.delete(L.id) : sel.add(L.id); b.classList.toggle('on', sel.has(L.id)); } }, (L.track === 'g' ? 'Г' : 'Л') + L.num); return b; }));
  const repBox = h('div', { class: 'col', style: 'gap:8px' });
  const drawRep = () => {
    if (!rep) { repBox.replaceChildren(); return; }
    const txt = rep.items.map(x => x.id + '\n  було: ' + x.sk + (x.uk ? ' — ' + x.uk : '') + '\n  проблема: ' + x.problem + '\n  виправлення: ' + x.fix).join('\n\n');
    repBox.replaceChildren(h('div', { class: 'spread wrap' }, h('b', null, 'Звіт від ' + fmtDate(dstr(new Date(rep.at))) + ': ' + rep.items.length + ' можливих помилок у ' + rep.lessons.length + ' уроках (' + rep.checked + (rep.total && rep.total !== rep.checked ? ' з ' + rep.total : '') + ' речень)'),
      rep.items.length ? h('button', { class: 'btn ghost small', onclick: () => copyText('Перевірка уроків ШІ (' + fmtDate(dstr(new Date(rep.at))) + ')\n\n' + txt, 'Звіт скопійовано') }, 'Скопіювати звіт') : null),
      rep.items.length ? h('div', { class: 'list' }, rep.items.slice(0, 300).map(x => h('div', { class: 'li', style: 'flex-direction:column;align-items:flex-start;gap:3px' },
        h('span', { class: 'tiny muted' }, x.id), h('span', { lang: 'sk' }, h('s', null, x.sk)), x.uk ? h('span', { class: 'small muted' }, x.uk) : null, h('span', { class: 'small' }, '⚠ ' + x.problem), x.fix ? h('span', { class: 'small b', lang: 'sk' }, '→ ' + x.fix) : null))) : h('p', { class: 'small', style: 'color:var(--green-t)' }, '✓ Помилок не знайдено.'),
      rep.skip && rep.skip.length ? h('div', { class: 'row wrap', style: 'gap:8px;align-items:center' }, h('span', { class: 'small' }, '⚠ Ще не перевірено ' + rep.skip.reduce((n, x) => n + x.items.length, 0) + ' речень.'),
        h('button', { class: 'btn ghost small', onclick: () => { const jobs = rep.skip; rep.skip = []; runJobs(jobs, rep); } }, 'Перевірити решту')) :'',
      h('p', { class: 'tiny muted', style: 'margin:0' }, 'ШІ теж помиляється: це підказки, що перевірити. Виправлення роби як завжди — новим JSON уроку через «Додати урок».'));
  };
  drawRep();
  const bar2 = h('div', { class: 'bar', hidden: true }, h('i', { style: 'width:0' })), st2 = h('p', { class: 'small muted', style: 'margin:0' });
  const stop2 = h('button', { class: 'btn ghost small', hidden: true, onclick: () => { if (AIJOB) AIJOB.stop = true; } }, 'Зупинити');
  const runJobs = async (jobs, base) => {
    AIJOB = { stop: false }; runL.disabled = true; stop2.hidden = false; bar2.hidden = false; repBox.querySelectorAll('button').forEach(b => { b.disabled = true; });
    const r = base || { at: Date.now(), lessons: [...new Set(jobs.map(x => x.lid))], checked: 0, total: jobs.reduce((n, x) => n + x.items.length, 0), items: [], skip: [] };
    r.skip = r.skip || []; let fatal = '', done = 0;
    for (let k = 0; k < jobs.length && !AIJOB.stop; k++) {
      const jb = jobs[k];
      const res = await aiTry('lesson-check', { items: jb.items.map(x => x.uk ? x : Object.assign({}, x, { uk: '(перекладу в цьому завданні немає — так задумано, не зауважуй)' })) }, t => { st2.textContent = t; });
      if (res.fatal) { fatal = res.err.message; r.skip.push(...jobs.slice(k)); break; }
      if (!res.j) { if (AIJOB.stop) { r.skip.push(...jobs.slice(k)); break; } r.skip.push({ lid: jb.lid, items: jb.items, why: (res.err && res.err.code) || '' }); }
      else {
        (Array.isArray(res.j.out) ? res.j.out : []).forEach(x => { const src = jb.items.find(y => y.id === x.id); if (src && x.problem && !r.items.some(y => y.id === x.id)) r.items.push({ id: x.id, sk: src.sk, uk: src.uk, problem: String(x.problem), fix: String(x.fix || '') }); });
        r.checked += jb.items.length;
      }
      done = k + 1; bar2.firstChild.style.width = Math.round(100 * done / jobs.length) + '%';
      st2.textContent = 'Перевірено ' + r.checked + ' з ' + r.total + ' речень · можливих помилок: ' + r.items.length + (r.skip.length ? ' · не вдалося: ' + r.skip.reduce((n, x) => n + x.items.length, 0) : '');
    }
    const stopped = AIJOB.stop; if (stopped && done < jobs.length && !r.skip.includes(jobs[jobs.length - 1])) r.skip.push(...jobs.slice(done).filter(x => !r.skip.includes(x)));
    r.items.sort((x, y) => x.id.localeCompare(y.id, 'en', { numeric: true }));
    rep = r; try { localStorage.setItem('sk.aiReport', JSON.stringify(r)); } catch (e) { } drawRep();
    st2.textContent = (fatal ? '⚠ Зупинилося: ' + fatal + ' Потім натисни «Перевірити решту» — продовжить з місця зупинки.' : stopped ? 'Зупинено вручну.' : r.skip.length ? 'Готово, але частину речень ШІ не зміг перевірити — нижче є кнопка «Перевірити решту».' : '✓ Готово.') + ' Перевірено ' + r.checked + ' з ' + r.total + ' речень.';
    AIJOB = null; runL.disabled = false; stop2.hidden = true; track('ai', { k: 'lesson-run', n: r.checked, f: r.items.length });
  };
  const runL = h('button', { class: 'btn', disabled: !aiOn(), onclick: () => {
    const Ls = lessons.filter(L => sel.has(L.id)); if (!Ls.length) { toast('Вибери уроки'); return; }
    const jobs = []; Ls.forEach(L => { const ps = lessonPairs(L); for (let i = 0; i < ps.length; i += 30) jobs.push({ lid: L.id, items: ps.slice(i, i + 30) }); });
    runJobs(jobs, null);
  } }, 'Перевірити вибрані уроки');
  wrap.append(h('div', { class: 'card' }, h('h3', null, 'Перевірка уроків'),
    h('p', { class: 'small', style: 'margin:0' }, 'ШІ читає речення завдань і текстів разом із перекладом і шукає справжні помилки: граматику, діакритику, правопис, неправильний переклад. Пачками по 30 речень.'),
    pick, h('div', { class: 'row wrap', style: 'gap:8px' }, runL, stop2), bar2, st2, repBox));
  main.append(wrap);
};
/* =====================================================================
   ПОВТОРЕННЯ: 15 контрольних, кожна — по темах 2–4 уроків.
   Відкривається, коли пройдено всі дні граматичних уроків блоку. Завдання — з уже наявних уроків (бази), щоразу інший набір.
   S.review[n] = { best, tries, passed: 'YYYY-MM-DD', last: { at, pct }, used: [mkey…] };  S.rtopic['g09:3'] = { p, at, n } — остання оцінка теми
   ===================================================================== */
const RV_BLOCKS = [
  { n: 1, g: [1, 2], v: [1, 2], t: 'Абетка, голосні, byť і mať' },
  { n: 2, g: [3, 4], v: [3, 4], t: 'Приголосні, теперішній час, модальні дієслова' },
  { n: 3, g: [5, 6], v: [5, 6], t: 'Минулий час, числа, ten/tá/to, прикметники' },
  { n: 4, g: [7, 8], v: [7, 8], t: 'Чоловічий рід: chlap, hrdina, множина' },
  { n: 5, g: [9, 10], v: [9, 10], t: 'Взори dub і stroj, ísť, прийменники' },
  { n: 6, g: [11, 12], v: [], t: 'Взори žena й ulica' },
  { n: 7, g: [13, 14], v: [], t: 'Середній рід, прикметники pekný і cudzí' },
  { n: 8, g: [15, 16], v: [], t: 'Числівники й займенники' },
  { n: 9, g: [17, 18], v: [], t: 'Присвійні, ten і všetok, ступені порівняння' },
  { n: 10, g: [19, 20], v: [], t: 'Dlaň і kosť, vysvedčenie, вид і майбутній час' },
  { n: 11, g: [21, 22], v: [], t: 'Sa і si, прийменники' },
  { n: 12, g: [23, 24, 25], v: [], t: 'Умовний і наказовий спосіб, час' },
  { n: 13, g: [26, 27, 28], v: [], t: 'Dievča, i чи y, aby, дієприслівник' },
  { n: 14, g: [29, 30, 31], v: [], t: 'Дієприкметники, пасив, частки' },
  { n: 15, g: [32, 33, 34, 35], v: [], t: 'Керування, сполучники, пряма мова, інфінітив' }
];
const RV_PASS = 80, RV_WEAK = 70, RV_PER_DAY = 2, RV_PER_LEX = 4;
const rvRange = b => b.g[0] === b.g[b.g.length - 1] ? String(b.g[0]) : b.g[0] + '–' + b.g[b.g.length - 1];
const rvKey = n => 'review-' + n;
/** повторення відкрите, якщо курс уже пройшов ці уроки (для учасників курсу) або пройдено всі звичайні дні граматичних уроків (дні «Повторення 1/2» не потрібні) */
const rvByCourse = (b, k) => onCourse(k) && courseNum() > b.g[b.g.length - 1];
function rvDays(b, doneMap) {
  const gl = b.g.map(n => C.lessons[lid('g', n)]);
  let total = 0, done = 0;
  gl.forEach(L => { if (!L) { total += 5; return; } L.days.forEach(d => { if (rvSkipDay(d)) return; total++; if (doneMap[dayKey(L, d)]) done++; }); });
  return { missing: gl.some(L => !L), total, done };
}
/** стан блоку: lock | open | retry | pass; для закритого — скільки днів пройдено з потрібних */
function rvInfo(b) {
  const { missing, total, done } = rvDays(b, S.done || {});
  let r = S.review && typeof S.review === 'object' ? S.review[b.n] : null;
  if (!r || typeof r !== 'object' || !Number.isFinite(+r.best)) r = null; else r = Object.assign({}, r, { best: Math.round(+r.best), tries: +r.tries || 1 });
  const byCourse = rvByCourse(b);
  const open = testOn() || (!missing && (byCourse || done >= total));
  return { open, missing, total, done, r, byCourse, status: !open ? 'lock' : !r ? 'open' : (r.best || 0) >= RV_PASS ? 'pass' : 'retry' };
}
const rvOk = (t, i) => GRADED.includes(t.t) && (t.t !== 'dict' || canSay());
const rvSkipDay = d => d.kind === 'review' || /^Повторення/.test(d.title || '');
/** теми блоку: граматика — кожен звичайний день уроку (крім «Повторення 1/2»); лексика — весь урок однією темою */
function rvTopics(b) {
  const out = [];
  b.g.map(n => C.lessons[lid('g', n)]).filter(Boolean).forEach(L => (L.days || []).forEach(d => {
    if (rvSkipDay(d)) return;
    const pool = []; (d.tasks || []).forEach((t, i) => { if (rvOk(t)) pool.push({ type: t.t, L, task: t, mkey: L.id + ':' + d.n + ':' + i }); });
    if (pool.length) out.push({ key: L.id + ':' + d.n, name: d.title || ('День ' + d.n), pool, q: RV_PER_DAY });
  }));
  b.v.map(n => C.lessons[lid('v', n)]).filter(Boolean).forEach(L => {
    const pool = []; (L.days || []).forEach(d => { if (!rvSkipDay(d)) (d.tasks || []).forEach((t, i) => { if (rvOk(t)) pool.push({ type: t.t, L, task: t, mkey: L.id + ':' + d.n + ':' + i }); }); });
    if (pool.length) out.push({ key: L.id, name: 'Слова: ' + L.title, pool, q: RV_PER_LEX });
  });
  return out;
}
const rvCount = b => rvTopics(b).reduce((x, t) => x + Math.min(t.q, t.pool.length), 0);
/** на тему — 2 завдання (лексика — 4): спершу ті, яких не було минулого разу, і по можливості різних типів */
function rvPick(b) {
  const tops = rvTopics(b); if (!tops.length) return [];
  const prev = S.review && typeof S.review === 'object' ? S.review[b.n] : null;
  const used = new Set(prev && Array.isArray(prev.used) ? prev.used : []);
  const items = [];
  tops.forEach(t => {
    const cand = shuffle(t.pool.filter(x => !used.has(x.mkey))).concat(shuffle(t.pool.filter(x => used.has(x.mkey))));
    const got = [], types = new Set();
    while (got.length < Math.min(t.q, cand.length)) {
      const k = cand.findIndex(x => !types.has(x.type)); const x = cand.splice(k >= 0 ? k : 0, 1)[0];
      got.push(x); types.add(x.type); if (types.size >= 3) types.clear();
    }
    got.forEach(x => items.push(Object.assign({}, x, { rv: b.n, tk: t.key, tn: t.name })));
  });
  return shuffle(items);
}
/** де розбирали тему: «урок 9, день 3» або «лексика 4» */
function rvWhere(k) { const [id, dn] = String(k).split(':'); const L = C.lessons[id]; if (!L) return k; return (L.track === 'g' ? 'урок ' : 'лексика ') + L.num + (dn ? ', день ' + dn : ''); }
function rvStart(b) {
  const sv = savedSession(rvKey(b.n)); if (sv && resumeSession(sv)) return;
  const items = rvPick(b);
  if (items.length < 6) { toast('У цих уроках замало завдань для контрольної'); return; }
  const t = 'Контрольна ' + b.n + ' · уроки ' + rvRange(b);
  track('rv', { a: 'start', n: b.n });
  startSession({ title: t, label: t, resumeKey: rvKey(b.n), exam: true, rvn: b.n, parts: [{ items }] });
}
function rvStartDialog(b) {
  const sv = savedSession(rvKey(b.n));
  if (sv) { rvStart(b); return; }
  dialog('Контрольна ' + b.n + ' · уроки ' + rvRange(b), h('div', { class: 'col', style: 'gap:10px' },
    h('p', { style: 'margin:0' }, 'Коротка контрольна: чи лишилися в голові теми цих уроків.'),
    h('ul', { class: 'small', style: 'margin:0;padding-left:20px;display:flex;flex-direction:column;gap:4px' },
      h('li', null, rvCount(b) + ' завдань, ' + (rvCount(b) > 28 ? '20–25' : '15–20') + ' хвилин'),
      h('li', null, 'Без шпаргалки й підказок, помилки не повторюються в кінці'),
      aiOn() ? h('li', null, 'Пояснення ШІ — після відповіді, як завжди') : null,
      h('li', null, RV_PASS + '% і більше — контрольну зараховано ✓')),
    h('p', { class: 'small muted', style: 'margin:0' }, 'Можна вийти й продовжити пізніше. Перепроходити — скільки завгодно, завдання щоразу трохи інші.')),
    [['Почати', () => rvStart(b)], ['Пізніше', () => { }, 'ghost']]);
}
/** стан повторень будь-якої людини (для аналітики): зараховані, спроби, статус кожного блоку */
function rvSummary(st, k) {
  const done = st && st.done && typeof st.done === 'object' ? st.done : {};
  const rv = st && st.review && typeof st.review === 'object' && !Array.isArray(st.review) ? st.review : {};
  return RV_BLOCKS.map(b => {
    const dd = rvDays(b, done);
    const open = !dd.missing && (rvByCourse(b, k) || dd.done >= dd.total);
    const r = rv[b.n] && typeof rv[b.n] === 'object' && Number.isFinite(+rv[b.n].best) ? rv[b.n] : null;
    return { b, open, r, status: r ? (+r.best >= RV_PASS ? 'pass' : 'retry') : open ? 'open' : 'lock' };
  });
}
/** «Сьогодні»: маленька картка — відкрилося нове повторення або є слабка тема. «Пізніше» ховає (тему — на 3 дні) */
function rvTodayCard() {
  if (!Object.keys(C.lessons).length) return null;
  const hid = S.news && S.news.rvh && typeof S.news.rvh === 'object' ? S.news.rvh : {};
  const hide = keys => { S.news = Object.assign({}, S.news, { rvh: Object.assign({}, hid, Object.fromEntries(keys.map(k => [k, Date.now()]))) }); save(); track('rv', { a: 'hide' }); render(); };
  const box = (title, text, t, fn, lt, later) => moreRow('rvrow', title, text, t, fn, [lt, later]);
  /* 1. нове повторення: відкрите, ще жодної спроби й немає незавершеної */
  const open = RV_BLOCKS.filter(b => rvInfo(b).status === 'open' && !hid['open-' + b.n] && !savedSession(rvKey(b.n)));
  if (open.length) {
    const b = open[0];
    return box('Контрольна ' + b.n, 'Уроки ' + rvRange(b) + ' · 15–20 хв' + (open.length > 1 ? ' · відкрито ще ' + (open.length - 1) : ''), 'Почати', () => rvStartDialog(b), 'Сховати',
      () => hide(open.map(x => 'open-' + x.n)));
  }
  /* 2. найслабша тема з повторень, яку ще не перепройдено (і не сховано за останні 3 дні) */
  const weak = rvWeakList();
  if (weak.length) {
    const [k, t] = weak[0];
    return box('Слабка тема: ' + (t.name || k), t.p + '% у контрольній ' + t.n + ' · ' + rvWhere(k) + (weak.length > 1 ? ' · ще слабких тем: ' + (weak.length - 1) : ''), 'Перепройти', () => rvRedo(k), 'Сховати на 3 дні',
      () => hide(['weak-' + k]));
  }
  return null;
}
/** слабкі теми з контрольних: ще не перепройдені й не сховані «Пізніше» за останні 3 дні; найслабша — перша */
function rvWeakList() {
  const hid = S.news && S.news.rvh && typeof S.news.rvh === 'object' ? S.news.rvh : {};
  return Object.entries(S.rtopic && typeof S.rtopic === 'object' ? S.rtopic : {}).filter(([k, t]) => {
    if (!t || typeof t !== 'object' || !Number.isFinite(t.p) || t.p >= RV_WEAK || !C.lessons[String(k).split(':')[0]]) return false;
    if (hid['weak-' + k] && Date.now() - hid['weak-' + k] < 3 * 86400000) return false;
    const [id, dn] = String(k).split(':'); const v = dn && S.done[id + ':' + dn]; return !(v && v >= dstr(new Date(t.at || 0)));
  }).sort((x, y) => x[1].p - y[1].p);
}
/** «Сьогодні»: 5 завдань зі слабкої теми, не частіше ніж раз на 3 дні для однієї теми */
function todayWeak() {
  const wt = (S.news && S.news.wkT) || {};
  for (const [k, t] of rvWeakList()) {
    if (wt[k] && wt[k] > addDays(today(), -3) && wt[k] !== today()) continue;
    const [id, dn] = String(k).split(':'); const L = C.lessons[id]; if (!L) continue;
    const pool = lessonPool(L).filter(x => !dn || x.mkey.startsWith(id + ':' + dn + ':'));
    if (pool.length < 3) continue;
    return { k, name: t.name || k, where: rvWhere(k), p: t.p, items: sample(pool, 5) };
  }
  return null;
}
/** «Сьогодні»: до 5 помилок — спершу ті, що пора перевірити вдруге, потім найдавніші відкриті */
function todayMistakes(n) {
  const list = mistakeItems().filter(x => x.L || x.phr || x.task);
  const m = x => S.mistakes[x.mkey] || {};
  const re = shuffle(list.filter(x => m(x).fx)), op = list.filter(x => !m(x).fx).sort((a, b) => String(m(a).last || '').localeCompare(String(m(b).last || '')));
  return re.concat(op).slice(0, n || 4);
}
/** день уроку, де розбирали тему: одразу відкриваємо його */
function rvRedo(tk) {
  const [id, dn] = String(tk).split(':'); const L = C.lessons[id];
  if (L && !dn) { track('rv', { a: 'redo', k: tk }); go('lesson-' + id); return; }
  const d = L && (L.days || []).find(x => String(x.n) === dn);
  if (!L || !d) { toast('Цього уроку зараз немає'); return; }
  track('rv', { a: 'redo', k: tk }); startDay(L, d);
}
const rvCls = p => p >= RV_PASS ? 'g' : p >= RV_WEAK - 10 ? 'y' : 'r';
function rvTopicRow(tk, name, where, p, redoFn) {
  const c = rvCls(p), redo = p < RV_WEAK && redoFn;
  return h('div', { class: 'rvrow' }, h('span', { class: 'rvdot ' + c, 'aria-hidden': 'true' }),
    h('div', { class: 'nm' }, h('div', { class: 'b' }, name), h('div', { class: 'tiny muted' }, where),
      redo ? h('button', { class: 'link small rvredo-m', type: 'button', onclick: redoFn }, 'Перепройти →') : null),
    h('span', { class: 'rvpct ' + c }, p + '%'),
    redo ? h('button', { class: 'btn ghost small rvredo-d', type: 'button', onclick: redoFn }, 'Перепройти') : null);
}
/** кінець повторення: оцінка по темах, запис результату, поради */
function rvEnd(mins) {
  const n = PL.rvn, b = RV_BLOCKS.find(x => x.n === n);
  const items = PL.items.filter(it => it.rv === n && !it.retry);
  const T = {}; let got = 0;
  items.forEach(it => { const sc = it._st === 'ok' ? 1 : it._st === 'almost' ? 0.5 : 0; got += sc; const t = T[it.tk] = T[it.tk] || { name: it.tn, sc: 0, n: 0 }; t.sc += sc; t.n++; });
  const pct = items.length ? Math.round(100 * got / items.length) : 0;
  const now = Date.now();
  if (!S.review || typeof S.review !== 'object' || Array.isArray(S.review)) S.review = {};
  if (!S.rtopic || typeof S.rtopic !== 'object' || Array.isArray(S.rtopic)) S.rtopic = {};
  const r = S.review[n] = Object.assign({ best: 0, tries: 0, passed: '' }, S.review[n] && typeof S.review[n] === 'object' ? S.review[n] : {});
  r.tries = (r.tries || 0) + 1; r.best = Math.max(r.best || 0, pct); r.last = { at: now, pct }; r.used = items.map(it => it.mkey).slice(0, 60);
  if (pct >= RV_PASS && !r.passed) r.passed = today();
  S.rtopic = S.rtopic || {};
  Object.entries(T).forEach(([k, t]) => { S.rtopic[k] = { p: Math.round(100 * t.sc / t.n), at: now, n, name: t.name, q: t.n }; });
  save(); track('rv', { a: 'end', n, p: pct, q: items.length });
  const where = rvWhere;
  const rows = Object.entries(T).map(([k, t]) => [k, t, Math.round(100 * t.sc / t.n)]).sort((x, y) => x[2] - y[2]);
  const worst = rows.find(x => x[2] < RV_WEAK);
  const bad = items.filter(it => it._st !== 'ok').length;
  const pass = pct >= RV_PASS;
  $('#pl-body').replaceChildren(h('div', { class: 'pl-inner endscreen' },
    h('div', { class: 'rvscore ' + rvCls(pct) }, pct + '%'),
    h('h2', { style: 'margin:4px 0 0' }, pass ? (r.tries > 1 && r.best === pct ? 'Зараховано! Новий рекорд' : 'Зараховано ✓') : pct >= RV_PASS - 10 ? 'Майже! Для заліку — ' + RV_PASS + '%' : 'Ще не зараховано: потрібно ' + RV_PASS + '%'),
    h('p', { class: 'muted', style: 'margin:0' }, 'Правильно ' + (Number.isInteger(got) ? got : got.toFixed(1).replace('.', ',')) + ' з ' + items.length + ' · ~' + mins + ' хв'),
    h('div', { class: 'card rvres' }, h('h3', { style: 'margin:0 0 4px' }, 'Як із темами'),
      h('div', { class: 'rvweak' }, rows.map(([k, t, p]) => rvTopicRow(k, t.name, where(k), p, () => closePlayer(() => rvRedo(k)))))),
    h('p', { class: 'small muted', style: 'max-width:560px' }, (bad ? bad + ' ' + plural(bad, 'помилка', 'помилки', 'помилок') + ' — у «Помилках». ' : '') +
      (worst ? 'Порада: ' + (worst[0].includes(':') ? 'перепройди ' + where(worst[0]) + ' (' + worst[1].name + ')' : 'повтори слова уроку ' + where(worst[0]).replace('лексика', 'лексики')) + ', а потім спробуй цю контрольну ще раз.' : pass ? 'Усі теми на місці. Наступна контрольна відкриється, коли пройдеш наступні уроки.' : 'Спробуй ще раз — завдання будуть трохи інші.')),
    !pass ? h('button', { class: 'btn ghost', type: 'button', onclick: () => closePlayer(() => { if (b) rvStart(b); }) }, 'Пройти ще раз') : null));
  setFoot({ label: 'До повторень', fn: () => { closePlayer(() => go('review')); } });
}
/* =====================================================================
   ВЕЛИКІ ТЕСТИ (трек e, документи lessons/e01…): тест на визначення рівня A1–C1 (kind 'place')
   і «Пробний B1» (kind 'b1'). Зміст — лише в Firestore, як і уроки.
   Незавершена спроба — на цьому пристрої (Store 'ex.<профіль>.<id>'), підсумки — у прогресі S.ex.
   ===================================================================== */
const EX_LV = ['A1', 'A2', 'B1', 'B2', 'C1'], EX_BLOCK = 8, EX_OKN = 5, EX_B1 = 60, EX_PART = 50;
const EX_PARTN = { r: 'Читання', l: 'Аудіювання', g: 'Граматика й лексика', w: 'Письмо', o: 'Говоріння' };
const EX_SECN = { r: 'Текст', l: 'Запис', g: 'Блок', w: 'Завдання', o: 'Завдання' };
const EX_ICON = { r: 'book', l: 'headphones', g: 'grammar', w: 'pen', o: 'mic' };
/** письмо й говоріння — завдання (tasks), решта — блоки з питаннями (secs) */
const exIsT = k => k === 'w' || k === 'o';
const exLv = E => E.lv || 'B1';
const exName = E => E.kind === 'week' ? 'Завдання тижня' : 'Пробний ' + exLv(E);
const exVar = E => E.title.replace(/^Пробний [ABC]\d · /, '');
const EX_TFN = [['t', 'Pravda'], ['f', 'Nepravda'], ['n', 'Nie je v texte']];
const EX_CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
const EX_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>';
const EX_STOP = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';
const exList = () => Object.values(C.exams || {}).sort((a, b) => a.num - b.num);
const exPlaceDoc = () => exList().find(E => E.kind === 'place') || null;
/** говоріння для пробних B1 лежить у документі усних тем (mock): так старі версії застосунку відкривають тести без нього */
function exFull(E) {
  const O = exList().find(x => x.kind === 'oral'), p = O && O.mock && O.mock[E.id];
  return !p || E.parts.some(x => x.k === 'o') ? E : Object.assign({}, E, { parts: E.parts.concat([p]) });
}
const exB1Docs = () => exList().filter(E => E.kind === 'b1' || E.kind === 'mock').map(exFull);
/** частини, які є в цій спробі: у давніх спробах говоріння ще не було */
const exPs = (E, st) => E.parts.filter(p => st.parts[p.k]);
function exS() {
  if (!S.ex || typeof S.ex !== 'object' || Array.isArray(S.ex)) S.ex = {};
  if (!S.ex.b1 || typeof S.ex.b1 !== 'object' || Array.isArray(S.ex.b1)) S.ex.b1 = {};
  return S.ex;
}
const exKey = id => (testOn() ? 'ex.T.' : 'ex.') + PROFILE + '.' + id;
const exLastKey = id => (testOn() ? 'exlast.T.' : 'exlast.') + PROFILE + '.' + id;
function exSaved(id) { const v = Store.get(exKey(id), null); return v && v.v === 1 && v.id === id && !v.fin && Date.now() - (v.at || 0) < 30 * 864e5 ? v : null; }
/** завершена спроба (fin) лежить окремо: її підсумок і відповіді можна переглянути пізніше */
function exPut(st) { st.at = Date.now(); Store.set(st.fin ? exLastKey(st.id) : exKey(st.id), st); }
const exDrop = id => Store.del(exKey(id));
const exTts = () => !!SK_VOICE && !(S.settings && S.settings.tts === false);
const exWords = t => (String(t || '').match(/[A-Za-zÀ-žА-яІіЇїЄєҐґ0-9'’-]+/g) || []).length;
const exFmt = s => { s = Math.max(0, Math.ceil(s)); return pad(Math.floor(s / 60)) + ':' + pad(s % 60); };
const exPct = (a, b) => b ? Math.round(100 * a / b) : 0;
/** бал за відповідь: 1, 0.5 (лише діакритика) або 0; null — «не знаю» / без відповіді */
function exScore(q, v) {
  if (v == null || v === '') return 0;
  if (q.t === 'input') { const r = checkText(String(v), q.a); return r.status === 'ok' ? 1 : r.status === 'almost' ? 0.5 : 0; }
  return v === q.a ? 1 : 0;
}
/** правильна відповідь словами (для перегляду) */
const exRight = q => q.t === 'input' ? q.a[0] : q.t === 'tfn' ? (EX_TFN.find(x => x[0] === q.a) || [, ''])[1] : q.o[q.a];
const exYours = (q, v) => v == null || v === '' ? '—' : q.t === 'input' ? String(v) : q.t === 'tfn' ? (EX_TFN.find(x => x[0] === v) || [, '—'])[1] : (q.o[v] != null ? q.o[v] : '—');

/* ---------- перевірка формату документа e01…e09 ---------- */
function validateExam(L) {
  const E = [], isS = x => typeof x === 'string' && x.trim().length > 0;
  if (!L || L.schema !== 1) E.push('schema має бути 1');
  if (!L || L.id !== 'e' + pad(L.num) || !Number.isInteger(L.num) || L.num < 1 || L.num > 9) E.push('id має бути "e01"…"e09"');
  if (!L || !isS(L.title)) E.push('немає title');
  const qOk = (q, at) => {
    if (!q || !['choice', 'tfn', 'input'].includes(q.t)) { E.push(at + ': t має бути choice, tfn або input'); return; }
    if (typeof q.q !== 'string') E.push(at + ': немає q');
    if (q.t === 'choice' && (!Array.isArray(q.o) || q.o.length < 2 || q.o.some(x => !isS(x)) || !Number.isInteger(q.a) || q.a < 0 || q.a >= q.o.length)) E.push(at + ': варіанти o і номер правильного a');
    if (q.t === 'tfn' && !['t', 'f', 'n'].includes(q.a)) E.push(at + ': a має бути "t", "f" або "n"');
    if (q.t === 'input' && (!Array.isArray(q.a) || !q.a.length || q.a.some(x => !isS(x)))) E.push(at + ': a — список правильних відповідей');
  };
  const secOk = x => Array.isArray(x) && x.length === 2 && x.every(n => Number.isFinite(n) && n > 0) && x[0] < x[1];
  const svgOk = x => x == null || (isS(x) && x.trim().startsWith('<svg'));
  const oOk = (ts, at) => { if (!Array.isArray(ts) || !ts.length || ts.some(t => !t || !isS(t.id) || !isS(t.q) || !OR_KIND[t.kind] || !secOk(t.sec) || !svgOk(t.pic))) E.push(at + ': tasks з id, kind (mono, pic, sit), q і sec [від, до]'); };
  if (L && L.kind === 'oral') {
    const ids = new Set(); if (!Array.isArray(L.topics) || !L.topics.length) E.push('немає topics');
    else L.topics.forEach((t, k) => { const at = 'тема ' + (k + 1); if (!t || !isS(t.id) || ids.has(t.id)) { E.push(at + ': id порожній або повторюється'); return; } ids.add(t.id);
      if (!['A2', 'B1'].includes(t.lv) || !OR_KIND[t.kind] || !['sk', 'uk', 'qs', 'q', 'md', 'mdu'].every(f => isS(t[f])) || !secOk(t.sec)) E.push(at + ': lv, kind, sk, uk, qs, q, md, mdu, sec');
      if (!Array.isArray(t.ph) || t.ph.some(x => !Array.isArray(x) || !isS(x[0]) || !isS(x[1]))) E.push(at + ': ph — пари [словацькою, українською]');
      if (t.pic && !(L.pics && isS(L.pics[t.pic]) && svgOk(L.pics[t.pic]))) E.push(at + ': немає картинки ' + t.pic); });
    Object.entries(L.mock || {}).forEach(([k, p]) => { if (!p || p.k !== 'o' || !Number.isFinite(p.min)) E.push('mock ' + k + ': потрібна частина k "o" з min'); else oOk(p.tasks, 'mock ' + k); });
  } else if (L && L.kind === 'prep') {
    if (!Array.isArray(L.weeks) || !L.weeks.length) E.push('немає weeks');
    else L.weeks.forEach((w, k) => { const at = 'тиждень ' + (k + 1); if (!w || w.n !== k + 1 || !isS(w.title) || !EX_LV.includes(w.lv) || (!w.mock && !w.part)) { E.push(at + ': n, title, lv і part або mock'); return; }
      if (w.part) validateExam({ schema: 1, id: 'e09', num: 9, title: w.title, kind: 'b1', parts: [w.part] }).forEach(x => E.push(at + ': ' + x)); });
  } else if (L && L.kind === 'place') {
    if (!Array.isArray(L.items) || L.items.length < 20) E.push('items: потрібно щонайменше 20 завдань');
    else {
      const ids = new Set();
      L.items.forEach((x, k) => { const at = 'завдання ' + (k + 1); if (!x || !isS(x.id) || ids.has(x.id)) E.push(at + ': id порожній або повторюється'); else ids.add(x.id); if (!x || !EX_LV.includes(x.lv)) E.push(at + ': lv має бути A1…C1'); qOk(x, at); });
      EX_LV.forEach(lv => { if (L.items.filter(x => x && x.lv === lv && x.k !== 'l').length < EX_BLOCK) E.push(lv + ': потрібно щонайменше ' + EX_BLOCK + ' завдань без аудіювання'); });
    }
  } else if (L && (L.kind === 'b1' || L.kind === 'mock')) {
    if (L.kind === 'mock' && !EX_LV.includes(L.lv)) E.push('lv має бути A1…C1');
    if (!Array.isArray(L.parts) || !L.parts.length) E.push('немає parts');
    else L.parts.forEach((p, pi) => {
      const at = 'частина ' + (pi + 1);
      if (!p || !EX_PARTN[p.k]) { E.push(at + ': k має бути r, l, g, w або o'); return; }
      if (!Number.isFinite(p.min) || p.min < 1 || p.min > 120) E.push(at + ': min — хвилини від 1 до 120');
      if (p.k === 'o') { oOk(p.tasks, at); return; }
      if (p.k === 'w') { if (!Array.isArray(p.tasks) || !p.tasks.length || p.tasks.some(t => !t || !isS(t.id) || !isS(t.q) || !Number.isFinite(t.min) || !Number.isFinite(t.max))) E.push(at + ': tasks з id, q, min, max'); return; }
      if (!Array.isArray(p.secs) || !p.secs.length) { E.push(at + ': немає secs'); return; }
      p.secs.forEach((s, si) => {
        const as = at + ', блок ' + (si + 1);
        if (!s || !Array.isArray(s.qs) || !s.qs.length) { E.push(as + ': немає qs'); return; }
        if (p.k === 'l' && (!Array.isArray(s.au) || !s.au.length || s.au.some(x => !isS(x)))) E.push(as + ': au — список речень для озвучення');
        if (s.paras && (!Array.isArray(s.paras) || s.paras.some(x => typeof x !== 'string'))) E.push(as + ': paras — список абзаців');
        s.qs.forEach((q, qi) => qOk(q, as + ', питання ' + (qi + 1)));
      });
    });
  } else E.push('kind має бути place, b1, mock, oral або prep');
  return E;
}

/* ---------- оверлей тесту: власний екран поверх застосунку ---------- */
let EX = null;
function exEl() {
  let e = $('#exam');
  if (!e) { e = h('div', { id: 'exam', role: 'dialog', 'aria-modal': 'true', hidden: true }); document.body.append(e); }
  return e;
}
function exShow() { const e = exEl(); if (e.hidden) { e.hidden = false; document.body.style.overflow = 'hidden'; document.documentElement.style.overscrollBehavior = 'none'; plHistPush(); } }
function exStopTimer() { if (EX && EX.tick) { clearInterval(EX.tick); EX.tick = null; } }
function exHide(after) {
  exStopTimer(); exAuStop(); const e = $('#exam'); if (e) { e.hidden = true; e.replaceChildren(); }
  document.body.style.overflow = ''; document.documentElement.style.overscrollBehavior = '';
  EX = null; render(); plHistPop(after);
}
const exOpenNow = () => { const e = $('#exam'); return !!(e && !e.hidden); };
function exAskExit() {
  if (!EX) { exHide(); return; }
  if (EX.mode === 'part' || EX.mode === 'q') {
    dialog('Вийти з тесту?', h('p', null, EX.mode === 'part' ? 'Відповіді збережено на цьому пристрої. Таймер стане на паузу, продовжиш з того ж місця.' : 'Відповіді збережено на цьому пристрої. Продовжиш з того ж завдання.'),
      [['Продовжити', () => { }, 'ghost'], ['Вийти', () => { exPause(); exHide(); }]]);
  } else exHide();
}
/** верх екрана: хрестик, назва, підзаголовок, справа — таймер або нічого */
function exTop(title, sub, right) {
  return h('header', { class: 'ex-top' }, h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Вийти з тесту', onclick: exAskExit, html: I.x }),
    h('div', { class: 'ttl' }, h('b', null, title), sub ? h('span', { class: 'tiny muted' }, sub) : null), right || null);
}
function exFoot(...kids) { return h('div', { class: 'ex-foot' }, h('div', { class: 'in' }, kids)); }
function exFrame(top, body, foot, extra) {
  const e = exEl(); const sc = h('div', { class: 'ex-body' }, body);
  e.replaceChildren(top, extra || null, testOn() ? h('div', { class: 'testline' }, 'Тестовий режим: результат не збережеться') : null, sc, foot || null); exShow(); return sc;
}
/** абзац тексту з пропусками «(1) ___» → позначка з наскрізним номером питання */
const exGapP = (t, base) => h('p', null, ...String(t).split(/(\(\d+\) ___)/).map(x => /^\(\d+\) ___$/.test(x) ? h('span', { class: 'gap' }, String(base + parseInt(x.slice(1), 10))) : x));
/** одне питання: варіанти, правда/неправда або поле. rv — режим перегляду з правильною відповіддю */
function exQ(q, num, val, onPick, ord, rv, uk) {
  const done = val != null && val !== '';
  const box = h('div', { class: 'ex-q' + (done && !rv ? ' done' : ''), 'data-n': num });
  const qt = /^\(\d+\)$/.test(String(q.q || '')) ? 'Пропуск ' + num + ' у тексті' : String(q.q || '');
  box.append(h('div', { class: 'qh' }, h('span', { class: 'qn' }, String(num)), h('span', { class: 'qt', lang: uk || /^Пропуск \d/.test(qt) ? null : 'sk' }, rich(qt))));
  if (q.t === 'input') {
    const inp = h('input', { class: 'ex-inp', type: 'text', lang: 'sk', autocomplete: 'off', autocapitalize: 'off', 'aria-label': 'Відповідь ' + num, value: val || '', disabled: !!rv });
    if (!rv) inp.addEventListener('input', () => { onPick(inp.value); box.classList.toggle('done', !!inp.value.trim()); });
    box.append(inp);
  } else {
    const opts = q.t === 'tfn' ? EX_TFN.map(([k, l]) => [k, l]) : (ord || q.o.map((_, k) => k)).map(k => [k, q.o[k]]);
    const row = h('div', { class: 'ex-os' + (q.t === 'tfn' ? ' row3' : '') });
    opts.forEach(([k, label], n) => {
      let cls = 'ex-o';
      if (rv) { if (k === q.a) cls += ' ok'; else if (k === val) cls += ' bad'; } else if (k === val) cls += ' sel';
      const b = h('button', { class: cls, type: 'button', disabled: !!rv, 'aria-pressed': !rv && k === val ? 'true' : 'false' },
        q.t === 'tfn' ? null : h('span', { class: 'k' }, 'abcdef'[n]), h('span', { lang: 'sk' }, label));
      if (!rv) b.onclick = () => { onPick(k); row.querySelectorAll('.ex-o').forEach(x => { x.classList.remove('sel'); x.setAttribute('aria-pressed', 'false'); }); b.classList.add('sel'); b.setAttribute('aria-pressed', 'true'); box.classList.add('done'); };
      row.append(b);
    });
    box.append(row);
  }
  if (rv) {
    const sc = exScore(q, val);
    box.append(h('div', { class: 'row wrap yours', style: 'gap:6px 10px' }, h('span', { class: 'ex-tag ' + (sc === 1 ? 'ok' : sc ? 'half' : 'bad') }, sc === 1 ? 'правильно' : sc ? 'діакритика' : val == null || val === '' ? 'без відповіді' : 'неправильно'),
      q.t === 'input' ? h('span', { class: 'small' }, 'Твоя: ', h('b', { lang: 'sk' }, exYours(q, val)), ' · правильно: ', h('b', { lang: 'sk' }, exRight(q))) : null));
  }
  return box;
}
/* ---------- озвучення записів аудіювання: репліки «A:»/«B:» — різною висотою голосу ---------- */
let EX_AU = null;
function exAuStop() { if (EX_AU) { EX_AU.stop = true; EX_AU = null; } sayCancel(); }
function exAuPlay(lines, onEnd) {
  exAuStop(); const me = { stop: false }; EX_AU = me; let i = 0; const whole = auLines(lines), done = () => { if (me.stop) return; if (EX_AU === me) EX_AU = null; onEnd(); };
  const nextLine = () => {
    if (me.stop) return; if (i >= lines.length) { if (EX_AU === me) EX_AU = null; onEnd(); return; }
    const raw = String(lines[i++]), m = raw.match(/^([AB]):\s*/), t = m ? raw.slice(m[0].length) : raw;
    try {
      const u = new SpeechSynthesisUtterance(t); sayWho(u, !m ? 0 : m[1] === 'B' ? 2 : 1); u.rate = 0.9;
      u.onend = u.onerror = () => setTimeout(nextLine, SAY_GAP); speechSynthesis.speak(u);
    } catch (e) { me.stop = true; onEnd(); }
  };
  if (auHas(whole)) auRun(whole, 0.9, null, done, () => { if (!me.stop) nextLine(); }); else nextLine();
}

/* ================= «Пробний B1» ================= */
function exB1New(E) {
  const parts = {}; E.parts.forEach(p => { parts[p.k] = { left: p.min * 60, done: false, skip: false, ans: {}, plays: {} }; });
  return { v: 1, id: E.id, kind: 'b1', started: Date.now(), parts, w: {}, wres: null, o: {}, ores: null, ord: {}, cur: { p: E.parts[0].k, s: 0 } };
}
function exB1Start(E, fresh) {
  let st = !fresh && exSaved(E.id);
  if (!st) { st = exB1New(E); exPut(st); track('ex', { a: 'start', k: E.id }); }
  /* спроба, почата до появи говоріння: додаємо частину, якої бракує */
  if (!st.o) st.o = {}; E.parts.forEach(p => { if (!st.parts[p.k]) st.parts[p.k] = { left: p.min * 60, done: false, skip: false, ans: {}, plays: {} }; });
  EX = { E, st, mode: 'intro' }; if (E.kind === 'week') { if (st.parts[E.parts[0].k].done) exWeekFinish(); else exPartOpen(E.parts[0].k); } else exB1Intro();
}
const exPartOf = (E, k) => E.parts.find(p => p.k === k);
const exNextPart = (E, st) => E.parts.find(p => !st.parts[p.k].done);
const exQn = p => exIsT(p.k) ? p.tasks.length : p.secs.reduce((n, s) => n + s.qs.length, 0);
function exB1Intro() {
  const { E, st } = EX; EX.mode = 'intro'; exStopTimer(); if (E.kind === 'week') { exHide(); return; }
  const nx = exNextPart(E, st), any = E.parts.some(p => st.parts[p.k].done || Object.keys(st.parts[p.k].ans).length || (exIsT(p.k) && Object.keys(st[p.k] || {}).length));
  const row = (p, n) => {
    const ps = st.parts[p.k], cur = nx === p;
    const stt = ps.done ? (ps.skip ? h('span', { class: 'st muted' }, 'пропущено') : h('span', { class: 'st', style: 'color:var(--green-t)' }, '✓ здано')) : cur ? h('span', { class: 'st', style: 'color:var(--blue-t)' }, ps.left < p.min * 60 ? 'лишилось ' + exFmt(ps.left) : 'наступна') : h('span', { class: 'st muted' }, 'далі');
    return h('div', { class: 'ex-part' }, h('span', { class: 'ico ' + (ps.done ? 'g' : cur ? 'v' : 's'), html: I[EX_ICON[p.k]] }),
      h('div', { class: 'col grow', style: 'gap:2px' }, h('b', null, (n + 1) + '. ' + EX_PARTN[p.k]), h('span', { class: 'tiny muted' }, p.min + ' хв · ' + exQn(p) + ' ' + (p.k === 'w' ? plural(exQn(p), 'текст', 'тексти', 'текстів') : plural(exQn(p), 'завдання', 'завдання', 'завдань')))), stt);
  };
  const ttsNote = nx && nx.k === 'l' && !exTts() ? h('div', { class: 'note small' }, 'На цьому пристрої немає словацького голосу, тож аудіювання не прозвучить. Відкрий тест на іншому пристрої (часто допомагає Chrome або Safari) або пропусти цю частину: тоді підсумок буде без неї.') : null;
  const aiNote = nx && exIsT(nx.k) && !aiOn() ? h('div', { class: 'note small' }, 'ШІ-помічник зараз вимкнено, тож ' + EX_PARTN[nx.k].toLowerCase() + ' не оціниться. Завдання можна зробити й переглянути, але в підсумку цієї частини не буде.') : null;
  const orNote = nx && nx.k === 'o' ? h('div', { class: 'note small' }, 'Знайди тихе місце: відповідати треба вголос. Програма запише твої слова текстом, його можна виправити перед здачею.' + (speechRec() ? '' : ' Цей браузер не розпізнає мову, тож відповідь доведеться написати. Найкраще працює Chrome.')) : null;
  const body = h('div', { class: 'ex-in' },
    h('div', { class: 'ex-intro' }, h('span', { class: 'kicker' }, E.title), h('h1', null, 'Пробний іспит ' + exLv(E)),
      h('p', { class: 'muted' }, E.parts.length + ' ' + plural(E.parts.length, 'частина', 'частини', 'частин') + ', кожна з таймером. Правильні відповіді побачиш у кінці. Для рівня ' + exLv(E) + ' потрібно ' + EX_B1 + '% загалом і щонайменше ' + EX_PART + '% у кожній частині.')),
    h('div', { class: 'card', style: 'gap:0;padding:8px 18px' }, h('div', { class: 'ex-parts' }, E.parts.map(row))),
    h('ul', { class: 'small muted', style: 'margin:0;padding-left:20px;display:flex;flex-direction:column;gap:4px' },
      h('li', null, 'Частини йдуть по черзі. Здану частину змінити вже не можна.'),
      h('li', null, 'Можна вийти між частинами й продовжити іншим разом на цьому пристрої. Якщо вийти посеред частини, таймер стане на паузу.'),
      h('li', null, 'В аудіюванні кожен запис можна прослухати двічі, тексту не буде.'),
      h('li', null, 'Письмо й говоріння оцінює ШІ після здачі частини.')),
    ttsNote, aiNote, orNote);
  const acts = [];
  if (nx) {
    if (nx.k === 'l' && !exTts()) acts.push(h('button', { class: 'btn ghost small', type: 'button', onclick: () => dialog('Пропустити аудіювання?', h('p', null, 'Частину буде позначено як пропущену. Підсумок рахуватиметься без неї.'), [['Скасувати', () => { }, 'ghost'], ['Пропустити', () => { st.parts.l.done = true; st.parts.l.skip = true; exPut(st); track('ex', { a: 'skip', k: E.id, p: 'l' }); exB1Intro(); }]]) }, 'Пропустити аудіювання'));
    if (nx.k === 'o') acts.push(h('button', { class: 'btn ghost small', type: 'button', onclick: () => dialog('Пропустити говоріння?', h('p', null, 'Підсумок порахується без нього. Потренуватися можна окремо: «Тренажери» → «Говоріння».'), [['Скасувати', () => { }, 'ghost'], ['Пропустити', () => { st.parts.o.done = true; st.parts.o.skip = true; exPut(st); track('ex', { a: 'skip', k: E.id, p: 'o' }); exNextPart(E, st) ? exB1Intro() : exB1Finish(); }]]) }, 'Пропустити говоріння'));
    if (any) acts.push(h('button', { class: 'link small', type: 'button', onclick: () => dialog('Почати заново?', h('p', null, 'Усі відповіді цієї спроби зникнуть.'), [['Скасувати', () => { }, 'ghost'], ['Почати заново', () => { exDrop(E.id); exB1Start(E, true); }]]) }, 'Почати заново'));
    acts.push(h('span', { class: 'grow' }));
    if (!(nx.k === 'l' && !exTts())) acts.push(h('button', { class: 'btn small', type: 'button', onclick: () => exPartOpen(nx.k) }, (st.parts[nx.k].left < nx.min * 60 || Object.keys(st.parts[nx.k].ans).length ? 'Продовжити: ' : 'Почати: ') + EX_PARTN[nx.k]));
  } else acts.push(h('span', { class: 'grow' }), h('button', { class: 'btn small', type: 'button', onclick: exB1Finish }, 'Підсумок'));
  exFrame(exTop(exName(E), exVar(E)), body, exFoot(acts));
}
function exPartOpen(k) {
  const { E, st } = EX; const p = exPartOf(E, k); if (!p) return;
  st.cur = { p: k, s: st.cur && st.cur.p === k ? st.cur.s || 0 : 0 }; EX.mode = 'part'; exPut(st);
  if (!st.parts[k].opened) { st.parts[k].opened = Date.now(); track('ex', { a: 'part', k: E.id, p: k }); }
  exPartRender(); exResume();
}
/** таймер частини: рахує від останнього тіку; на паузі (вийшов, діалог) не йде */
function exResume() {
  if (!EX || EX.mode !== 'part') { if (EX && EX.mode === 'q') EX.paused = false; return; }
  exStopTimer(); EX.last = Date.now();
  EX.tick = setInterval(() => {
    if (!EX || EX.mode !== 'part') return exStopTimer();
    const ps = EX.st.parts[EX.st.cur.p], now = Date.now(); ps.left -= (now - EX.last) / 1000; EX.last = now;
    const el = $('#ex-time'); if (el) { el.lastChild.textContent = exFmt(ps.left); el.classList.toggle('low', ps.left < 300); }
    if (Math.floor(ps.left) % 5 === 0) exPut(EX.st);
    if (ps.left <= 0) { ps.left = 0; exStopTimer(); exPartSubmit(true); }
  }, 1000);
}
function exPause() { if (EX && EX.mode === 'part' && EX.tick) { const ps = EX.st.parts[EX.st.cur.p]; ps.left -= (Date.now() - EX.last) / 1000; exStopTimer(); exPut(EX.st); } exAuStop(); orStop(); }
function exPartRender() {
  const { E, st } = EX, k = st.cur.p, p = exPartOf(E, k), ps = st.parts[k], pi = E.parts.indexOf(p);
  const secs = exIsT(k) ? p.tasks : p.secs, oDone = t => exWords((st.o[t.id] || {}).text) > 0, si = Math.min(st.cur.s || 0, secs.length - 1);
  const answered = () => k === 'o' ? p.tasks.filter(oDone).length : k === 'w' ? p.tasks.filter(t => exWords(st.w[t.id]) > 0).length : Object.values(ps.ans).filter(v => v != null && v !== '').length;
  const secDone = (s, n) => k === 'o' ? (oDone(s) ? 1 : 0) : k === 'w' ? exWords(st.w[s.id]) : s.qs.filter((_, qi) => { const v = ps.ans[n + '.' + qi]; return v != null && v !== ''; }).length;
  const cnt = h('span', { class: 'grow small muted' });
  const updCnt = () => { cnt.textContent = k === 'o' ? 'Відповідей: ' + answered() + ' з ' + p.tasks.length : k === 'w' ? 'Написано текстів: ' + answered() + ' з ' + p.tasks.length : 'Відповіді: ' + answered() + ' з ' + exQn(p); };
  const tabs = secs.length > 1 ? h('div', { class: 'ex-tabs', role: 'tablist' }, secs.map((s, n) => {
    const d = secDone(s, n), full = k === 'o' ? d > 0 : k === 'w' ? d >= s.min : d === s.qs.length;
    return h('button', { type: 'button', role: 'tab', class: (n === si ? 'on' : '') + (full ? ' full' : ''), 'aria-selected': n === si ? 'true' : 'false', onclick: () => { exAuStop(); orStop(); st.cur.s = n; exPut(st); exPartRender(); } },
      EX_SECN[k] + ' ' + (n + 1), h('span', { class: 'dn' }, k === 'o' ? (d ? '✓' : '') : k === 'w' ? d + ' ' + plural(d, 'слово', 'слова', 'слів') : d + '/' + s.qs.length));
  })) : null;
  const sec = secs[si], body = h('div', { class: 'ex-in' + (k === 'r' || (k === 'g' && sec.paras) ? ' wide' : '') }, tabs);
  let qn = 0; for (let n = 0; n < si; n++) qn += exIsT(k) ? 0 : secs[n].qs.length;
  if (k === 'o') {
    const box = speakBox(sec.sec, st.o[sec.id], v => { st.o[sec.id] = Object.assign({}, v); exPut(st); updCnt(); if (tabs && tabs.isConnected) { const b = tabs.children[si]; b.lastChild.textContent = oDone(sec) ? '✓' : ''; b.classList.toggle('full', oDone(sec)); } }, sttCtx(sec.q, sec.ph, sec.md ? orForm(sec.md) : ''));
    body.append(sec.pic ? orPic(sec.pic) : '', h('div', { class: 'card', style: 'gap:8px' }, h('span', { class: 'kicker' }, 'Завдання ' + (si + 1) + ' · ' + OR_KIND[sec.kind] + ' · ' + sec.sec[0] + '–' + sec.sec[1] + ' с'), sec.sk ? h('b', { lang: 'sk' }, sec.sk) : null, h('p', null, sec.q), sec.pts && sec.pts.length ? h('ul', { class: 'small muted orpts' }, sec.pts.map(x => h('li', null, x))) : null), box.el);
  } else if (k === 'w') {
    const ta = h('textarea', { class: 'ex-wr', lang: 'sk', 'aria-label': 'Твій текст', placeholder: 'Пиши тут словацькою…' }); ta.value = st.w[sec.id] || '';
    const wc = h('span', { class: 'n b' });
    const upd = () => { const n = exWords(ta.value); wc.textContent = n + ' ' + plural(n, 'слово', 'слова', 'слів') + (n < sec.min ? ' · ще щонайменше ' + (sec.min - n) : n > sec.max ? ' · більше, ніж треба (' + sec.min + '–' + sec.max + ')' : ' · у межах ' + sec.min + '–' + sec.max); wc.classList.toggle('low', n < sec.min || n > sec.max); };
    let tt = null; ta.addEventListener('input', () => { st.w[sec.id] = ta.value; upd(); updCnt(); if (tabs) { const n = exWords(ta.value), b = tabs.children[si]; b.lastChild.textContent = n + ' ' + plural(n, 'слово', 'слова', 'слів'); b.classList.toggle('full', n >= sec.min); } clearTimeout(tt); tt = setTimeout(() => exPut(st), 800); });
    upd();
    body.append(h('div', { class: 'card', style: 'gap:8px' }, h('span', { class: 'kicker' }, 'Завдання ' + (si + 1) + ' · ' + sec.min + '–' + sec.max + ' слів'), h('p', null, sec.q)), ta, diaBar(ta), h('div', { class: 'ex-wc tiny' }, wc, h('span', { class: 'muted' }, aiOn() ? 'Оцінить ШІ після здачі частини' : 'ШІ вимкнено: текст не оціниться')));
  } else {
    const pick = qi => v => { ps.ans[si + '.' + qi] = v; exPut(st); updCnt(); if (tabs) { const d = secDone(sec, si), b = tabs.children[si]; b.lastChild.textContent = d + '/' + sec.qs.length; b.classList.toggle('full', d === sec.qs.length); } };
    const qs = h('div', { class: 'ex-qs' }, sec.head ? h('p', { class: 'small b' }, sec.head) : null, sec.qs.map((q, qi) => {
      const key = E.id + ':' + k + si + '.' + qi;
      if (q.t === 'choice' && !q.fix && !st.ord[key]) st.ord[key] = shuffle(q.o.map((_, n) => n));
      return exQ(q, qn + qi + 1, ps.ans[si + '.' + qi], pick(qi), q.t === 'choice' && !q.fix ? st.ord[key] : null);
    }));
    if (sec.qs.some(q => q.t === 'input')) { const any = h('input', { type: 'text', hidden: true }); qs.append(h('div', { class: 'ex-dia' }, diaBar(any))); }
    if (k === 'l') {
      const plays = ps.plays[si] || 0, max = 2;
      const btn = h('button', { class: 'play', type: 'button', 'aria-label': 'Слухати запис', html: EX_PLAY, disabled: plays >= max || !exTts() });
      const lab = h('span', { class: 'tiny muted' }, plays >= max ? 'Прослухано 2 з 2' : 'Прослухано ' + plays + ' з ' + max);
      btn.onclick = () => {
        if (btn.classList.contains('on')) { exAuStop(); btn.classList.remove('on'); btn.innerHTML = EX_PLAY; btn.disabled = (ps.plays[si] || 0) >= max; lab.textContent = 'Прослухано ' + (ps.plays[si] || 0) + ' з ' + max; return; }
        ps.plays[si] = (ps.plays[si] || 0) + 1; exPut(st); track('ex', { a: 'play', k: E.id, s: si, n: ps.plays[si] });
        btn.classList.add('on'); btn.innerHTML = EX_STOP; btn.setAttribute('aria-label', 'Зупинити'); lab.textContent = 'Прослухано ' + ps.plays[si] + ' з ' + max + ' · звучить…';
        exAuPlay(sec.au, () => { if (!btn.isConnected) return; btn.classList.remove('on'); btn.innerHTML = EX_PLAY; btn.setAttribute('aria-label', 'Слухати запис'); btn.disabled = ps.plays[si] >= max; lab.textContent = 'Прослухано ' + ps.plays[si] + ' з ' + max; });
      };
      if (!exTts()) body.append(h('div', { class: 'note small' }, 'На цьому пристрої немає словацького голосу, тож запис не прозвучить. Вийди й відкрий завдання на іншому пристрої (часто допомагає Chrome або Safari).'));
      body.append(h('p', { class: 'small muted' }, 'Спершу прочитай питання. Запис можна прослухати двічі, тексту не буде.'),
        h('div', { class: 'ex-au' }, btn, h('div', { class: 'col grow', style: 'gap:2px' }, h('b', { lang: 'sk' }, sec.title || EX_SECN[k] + ' ' + (si + 1)), lab)), qs);
    } else if (sec.paras) {
      body.append(h('div', { class: 'ex-split' }, h('div', { class: 'ex-text', lang: 'sk' }, sec.title && k === 'r' ? h('h3', null, sec.title) : k === 'g' ? h('p', { class: 'small b', lang: 'uk' }, sec.title) : null,
        sec.paras.map(t => exGapP(t, qn))), qs));
    } else body.append(k === 'g' ? h('h3', { lang: 'sk' }, sec.title) : null, qs);
  }
  updCnt();
  const last = si >= secs.length - 1;
  const timer = h('span', { class: 'ex-time' + (ps.left < 300 ? ' low' : ''), id: 'ex-time', role: 'timer', 'aria-label': 'Лишилось часу' }, h('span', { class: 'svgi', html: EX_CLOCK, style: 'display:inline-flex' }), exFmt(ps.left));
  const foot = exFoot(cnt, last ? h('button', { class: 'btn small', type: 'button', onclick: async () => { orStop(); if (OR_BUSY) { toast('Розпізнаю запис…'); await OR_BUSY; } if (EX && EX.mode === 'part') exPartSubmit(false); } }, exIsT(k) && aiOn() ? 'Здати й отримати оцінку' : E.kind === 'week' ? 'Перевірити' : 'Здати частину')
    : h('button', { class: 'btn small', type: 'button', onclick: () => { exAuStop(); orStop(); st.cur.s = si + 1; exPut(st); exPartRender(); } }, EX_SECN[k] + ' ' + (si + 2) + ' →'));
  const sc = exFrame(exTop(EX_PARTN[k], E.kind === 'week' ? 'Завдання тижня · ' + E.lv : exName(E) + ' · частина ' + (pi + 1) + ' з ' + E.parts.length + ' · ' + exVar(E), timer), body, foot);
  sc.scrollTop = 0;
}
function exPartSubmit(timeUp) {
  const { E, st } = EX, k = st.cur.p, p = exPartOf(E, k), ps = st.parts[k];
  const go2 = () => {
    exPause(); ps.done = true; ps.at = Date.now(); exPut(st); track('ex', { a: 'pdone', k: E.id, p: k, t: timeUp ? 1 : 0 });
    if (timeUp) toast('Час вийшов: частину «' + EX_PARTN[k] + '» здано');
    if (exIsT(k)) exAiEval(k).then(() => { if (EX && EX.st === st) exNextPart(E, st) ? exB1Intro() : exB1Finish(); });
    else if (exNextPart(E, st)) exB1Intro(); else exB1Finish();
  };
  if (timeUp) { go2(); return; }
  const left = k === 'o' ? p.tasks.filter(t => !exWords((st.o[t.id] || {}).text)).length : k === 'w' ? p.tasks.filter(t => !exWords(st.w[t.id])).length : exQn(p) - Object.values(ps.ans).filter(v => v != null && v !== '').length;
  if (E.kind === 'week' && !left) { go2(); return; }
  dialog(E.kind === 'week' ? 'Завершити завдання?' : 'Здати частину «' + EX_PARTN[k] + '»?', h('p', null, left ? (k === 'o' ? 'Завдань без відповіді: ' + left + '. ' : k === 'w' ? 'Є ненаписані тексти: ' + left + '. ' : 'Без відповіді: ' + left + ' ' + plural(left, 'завдання', 'завдання', 'завдань') + '. ') + 'Після здачі змінити вже не можна.' : 'Після здачі змінити відповіді вже не можна.'),
    [['Ще подумаю', () => { }, 'ghost'], ['Здати', go2]]);
}
/** оцінка письма (w) або говоріння (o): по одному запиту ШІ на завдання. Порожня відповідь — 0 без запиту */
async function exAiEval(k) {
  const { E, st } = EX, p = exPartOf(E, k), rk = k === 'o' ? 'ores' : 'wres', nm = k === 'o' ? 'говоріння' : 'письмо'; if (!p || !st.parts[k] || st.parts[k].skip) return;
  if (!aiOn()) { st[rk] = { off: true }; exPut(st); return; }
  exFrame(exTop(exName(E) + ' · ' + EX_PARTN[k], 'Перевірка'), h('div', { class: 'ex-in' }, h('div', { class: 'ex-verdict' }, h('span', { class: 'ico v', html: I.spark }), h('h2', null, 'ШІ перевіряє ' + nm + '…'), h('p', { class: 'muted small' }, 'Зазвичай це 10–30 секунд.'))), null);
  if (k === 'o' && OR_BUSY) await OR_BUSY;
  const res = Object.assign({}, st[rk] && !st[rk].off ? st[rk] : {}); let err = null;
  for (const t of p.tasks) {
    if (res[t.id] && !res[t.id].err) continue;
    const v = k === 'o' ? st.o[t.id] || {} : null, text = String((v ? v.text : st.w[t.id]) || '').trim();
    if (!exWords(text)) { res[t.id] = { sc: { task: 0, gram: 0, lex: 0, coh: 0 }, empty: true }; continue; }
    try { res[t.id] = v ? await orEval(t, exLv(E), v, t.scn) : aiMarks((await aiCall('b1w', { lv: exLv(E), task: t.q, min: t.min, max: t.max, text: text.slice(0, 3000) })).out); }
    catch (e) { err = e; res[t.id] = { err: e.message || 'помилка' }; }
  }
  st[rk] = res; exPut(st);
  if (err) toast('Не вдалося оцінити ' + nm + ': ' + err.message);
}
/** картки «оцінка ШІ» для письма й говоріння */
function exMarkCards(E, st) {
  return ['w', 'o'].map(k => {
    const p = exPartOf(E, k), R = k === 'o' ? st.ores : st.wres, T = k === 'o' ? 'Відповідь ' : 'Текст '; if (!p || !st.parts[k] || !R || R.off) return null;
    return h('div', { class: 'card', style: 'gap:12px' }, h('h3', null, EX_PARTN[k] + ': оцінка ШІ'), p.tasks.map((t, n) => {
      const r = R[t.id]; if (!r) return null; const nm = p.tasks.length > 1 ? T + (n + 1) : T.trim();
      if (r.err) return h('p', { class: 'small' }, nm + ': не вдалося оцінити.');
      if (r.empty) return h('p', { class: 'small' }, nm + ': порожньо, 0 балів.');
      return h('div', { class: 'col', style: 'gap:6px' }, h('b', { class: 'small' }, nm + ' · ' + orSum(r.sc) + ' з 20'), marksBody(r));
    }), p.tasks.some(t => R[t.id] && R[t.id].err) ? aiButton('Оцінити ще раз', async () => { await exAiEval(k); exB1Finish(); }, 'btn ghost small') : null);
  });
}
/** бали частини 0–100 (null — пропущена або письмо не оцінено) */
function exPartPct(E, st, k) {
  const p = exPartOf(E, k), ps = st.parts[k]; if (!p || !ps || ps.skip) return null;
  if (exIsT(k)) {
    const r = k === 'o' ? st.ores : st.wres; if (!r || r.off || p.tasks.some(t => !r[t.id] || r[t.id].err)) return null;
    return exPct(p.tasks.reduce((s, t) => s + Object.values(r[t.id].sc).reduce((a, b) => a + b, 0), 0), p.tasks.length * 20);
  }
  let got = 0, n = 0; p.secs.forEach((s, si) => s.qs.forEach((q, qi) => { n++; got += exScore(q, ps.ans[si + '.' + qi]); }));
  return exPct(got, n);
}
/** теми граматики з помилками: tp → {n, bad, l} */
function exWeak(E, st) {
  const T = {}, p = exPartOf(E, 'g'); if (!p || !st.parts.g) return [];
  p.secs.forEach((s, si) => s.qs.forEach((q, qi) => { if (!q.tp || q.tp === 'Текст із пропусками') return; const t = T[q.tp] = T[q.tp] || { tp: q.tp, n: 0, ok: 0, l: q.l || '' }; t.n++; t.ok += exScore(q, st.parts.g.ans[si + '.' + qi]); }));
  return Object.values(T).filter(t => t.ok < t.n).sort((a, b) => a.ok / a.n - b.ok / b.n);
}
function exB1Finish() {
  if (EX.E.kind === 'week') { exWeekFinish(); return; }
  const { E, st } = EX; exStopTimer(); exAuStop();
  const parts = {}; exPs(E, st).forEach(p => { parts[p.k] = exPartPct(E, st, p.k); });
  const got = Object.values(parts).filter(v => v != null), pct = got.length ? Math.round(got.reduce((a, b) => a + b, 0) / got.length) : 0;
  const full = got.length === exPs(E, st).length, pass = full && pct >= EX_B1 && got.every(v => v >= EX_PART);
  if (!st.fin) {
    st.fin = Date.now();
    const X = exS(), r = X.b1[E.id] = Object.assign({ best: 0, tries: 0, passed: '' }, X.b1[E.id] || {});
    r.tries = (r.tries || 0) + 1; r.best = Math.max(r.best || 0, pct); if (pass && !r.passed) r.passed = today();
    r.last = { at: st.fin, pct, parts, pass, full };
    save(); track('ex', { a: 'end', k: E.id, p: pct, ok: pass ? 1 : 0, r: parts.r, l: parts.l, g: parts.g, w: parts.w, o: parts.o });
    Store.set(exLastKey(E.id), st); exDrop(E.id);
  } else if (['w', 'o'].some(k => parts[k] != null && (!exS().b1[E.id] || !exS().b1[E.id].last || exS().b1[E.id].last.parts[k] == null))) {
    /* письмо чи говоріння оцінили пізніше: оновлюємо збережений підсумок */
    const r = exS().b1[E.id]; if (r && r.last && r.last.at === st.fin) { r.last = { at: st.fin, pct, parts, pass, full }; r.best = Math.max(r.best || 0, pct); if (pass && !r.passed) r.passed = today(); save(); }
    Store.set(exLastKey(E.id), st);
  }
  EX.mode = 'res'; exB1Result(parts, pct, pass, full);
}
function exB1Result(parts, pct, pass, full) {
  const { E, st } = EX;
  const near = !pass && full && pct >= EX_B1 - 8;
  const row = p => { const v = parts[p.k]; return h('div', { class: 'ex-prow' }, h('span', { class: 'b' }, EX_PARTN[p.k]),
    h('span', { class: 'pc', style: 'color:var(' + (v == null ? '--muted' : v < EX_PART ? '--orange-t' : '--green-t') + ')' }, v == null ? (st.parts[p.k].skip ? 'пропущено' : 'не оцінено') : v + '%'),
    h('div', { class: 'ex-pbar' }, h('i', { class: v != null && v < EX_PART ? 'o' : '', style: 'width:' + (v || 0) + '%' }), h('span', { class: 'm', style: 'left:' + EX_PART + '%' }))); };
  const weak = exWeak(E, st).slice(0, 6);
  const tips = [];
  if (parts.r != null && parts.r < EX_PART) tips.push(['Читання', 'Тексти уроків з питаннями на розуміння', 'txt']);
  if (parts.l != null && parts.l < EX_PART) tips.push(['Аудіювання', 'Тексти уроків на слух', 'txt']);
  if (parts.o != null && parts.o < EX_PART && exOral()) tips.push(['Говоріння', '20 усних тем з опорними фразами й зразками', 'oral']);
  if (parts.w != null && parts.w < EX_PART) tips.push(['Письмо', 'Пиши короткі тексти й перевіряй їх із ШІ', 'texts']);
  const weakCard = weak.length || tips.length ? h('div', { class: 'card', style: 'gap:4px' }, h('h3', { style: 'margin-bottom:4px' }, 'Варто підтягнути'),
    weak.map(t => { const L = t.l && C.lessons[t.l]; const c = t.ok / t.n < 0.5 ? 'r' : 'y';
      return h('div', { class: 'rvrow' }, h('span', { class: 'rvdot ' + c }), h('div', { class: 'nm' }, h('div', { class: 'b' }, t.tp), h('div', { class: 'tiny muted' }, L ? (L.track === 'g' ? 'урок ' : 'лексика ') + L.num : 'граматика')),
        h('span', { class: 'rvpct ' + c }, (Number.isInteger(t.ok) ? t.ok : t.ok.toFixed(1).replace('.', ',')) + '/' + t.n), L ? h('button', { class: 'btn ghost small', type: 'button', onclick: () => exHide(() => go('lesson-' + L.id)) }, 'Урок') : null); }),
    tips.map(([n, d, r]) => h('div', { class: 'rvrow' }, h('span', { class: 'rvdot r' }), h('div', { class: 'nm' }, h('div', { class: 'b' }, n), h('div', { class: 'tiny muted' }, d)), h('button', { class: 'btn ghost small', type: 'button', onclick: () => exHide(() => go(r)) }, 'Відкрити')))) : null;
  const lv = exLv(E), PS = exPs(E, st), GEN = { r: 'читання', l: 'аудіювання', g: 'граматики', w: 'письма', o: 'говоріння' };
  /* бракує лише говоріння, а решту складено: письмова частина є */
  const wrOk = !full && parts.o == null && PS.every(p => p.k === 'o' || (parts[p.k] != null && parts[p.k] >= EX_PART)) && pct >= EX_B1;
  const title = wrOk ? 'Письмова частина ' + lv + ' є ✓' : !full ? 'Підсумок без ' + PS.filter(p => parts[p.k] == null).map(p => GEN[p.k]).join(' і ') : pass ? 'Рівень ' + lv + ' є ✓' : near ? 'Рівень ' + lv + ': ще трохи' : 'Рівень ' + lv + ': ще ні';
  const body = h('div', { class: 'ex-in' },
    h('div', { class: 'ex-verdict' }, h('span', { class: 'kicker' }, 'Результат'), h('div', { class: 'big ' + (pass || wrOk ? 'g' : 'o') }, pct + '%'), h('h2', null, title),
      h('p', { class: 'muted small' }, pass ? 'Загалом ' + pct + '% і кожна частина не нижче ' + EX_PART + '%. Так тримати!' : wrOk ? 'Лишилося говоріння: з ним буде видно весь рівень.' : 'Для ' + lv + ' потрібно ' + EX_B1 + '% загалом і щонайменше ' + EX_PART + '% у кожній частині.' + (!full ? ' Без усіх частин рівень не визначається.' : ''))),
    h('div', { class: 'card', style: 'gap:0' }, h('h3', { style: 'margin-bottom:6px' }, 'Частини'), PS.map(row), h('p', { class: 'tiny muted', style: 'margin-top:8px' }, 'Риска — межа ' + EX_PART + '% для частини.')),
    exMarkCards(E, st), weakCard,
    h('div', { class: 'row wrap' }, h('button', { class: 'btn ghost', type: 'button', onclick: () => exReview(E, st) }, 'Переглянути відповіді'),
      h('button', { class: 'btn ghost', type: 'button', onclick: () => exB1Start(E, true) }, 'Пройти ще раз')));
  exFrame(exTop(exName(E) + ' · підсумок', exVar(E) + ' · ' + fmtDate(dstr(new Date(st.fin || Date.now())))), body, exFoot(h('span', { class: 'grow' }), h('button', { class: 'btn small', type: 'button', onclick: () => exHide(() => go('review')) }, 'До тестів')));
}
/** відповіді всіх частин спроби з правильними варіантами */
function exRvParts(E, st, body) {
  exPs(E, st).forEach(p => {
    const ps = st.parts[p.k]; body.append(h('h2', null, EX_PARTN[p.k] + (ps.skip ? ' · пропущено' : '')));
    if (exIsT(p.k)) { p.tasks.forEach((t, n) => body.append(h('div', { class: 'card', style: 'gap:8px' }, h('span', { class: 'kicker' }, 'Завдання ' + (n + 1)), h('p', { class: 'small' }, t.q), h('div', { class: 'ex-text', lang: 'sk', style: 'white-space:pre-wrap;font-size:16px' }, (p.k === 'o' ? ((st.o || {})[t.id] || {}).text : st.w[t.id]) || '—')))); return; }
    let qn = 0; p.secs.forEach((s, si) => {
      body.append(h('h3', { lang: 'sk' }, s.title || EX_SECN[p.k] + ' ' + (si + 1)));
      if (p.k === 'l') body.append(h('details', { class: 'card', style: 'gap:6px' }, h('summary', { class: 'small b' }, 'Текст запису'), h('div', { class: 'ex-text', lang: 'sk', style: 'font-size:16px' }, s.au.map(t => h('p', null, t)))));
      else if (s.paras && (p.k === 'g' || E.kind === 'week')) body.append(h('div', { class: 'ex-text', lang: 'sk', style: 'font-size:16px' }, s.paras.map(t => exGapP(t, qn))));
      s.qs.forEach((q, qi) => body.append(exQ(q, ++qn, ps.ans[si + '.' + qi], null, null, true)));
    });
  });
}
/** перегляд відповідей: частини одна за одною, правильні відповіді позначено */
function exReview(E, st) {
  EX = { E, st, mode: 'rv' };
  const body = h('div', { class: 'ex-in ex-rv' });
  if (E.kind === 'place') {
    st.blocks.forEach(b => { body.append(h('h2', null, 'Рівень ' + EX_LV[b.lv] + ' · ' + b.sc + ' з ' + b.ids.length));
      b.ids.forEach((id, n) => { const q = E.items.find(x => x.id === id); if (!q) return; body.append(exPlBox(q, n + 1, st.ans[id], true)); }); });
  } else exRvParts(E, st, body);
  const back = () => { if (E.kind === 'place') { EX = { E, st, mode: 'res' }; exPlResult(); } else { EX = { E, st, mode: 'res' }; exB1Finish(); } };
  exFrame(exTop('Відповіді', E.title), body, exFoot(h('span', { class: 'grow' }), h('button', { class: 'btn small', type: 'button', onclick: back }, 'До підсумку')));
}

/* ================= Говоріння: мікрофон → текст → оцінка ШІ =================
   Мову розпізнає сам браузер (SpeechRecognition), платформа отримує лише текст. Людина бачить його й може виправити перед оцінкою. */
const exOral = () => exList().find(E => E.kind === 'oral') || null;
const exPrep = () => exList().find(E => E.kind === 'prep') || null;
const OR_KIND = { mono: 'розповідь', pic: 'картинка', sit: 'ситуація' };
const OR_CR = [['task', 'Завдання'], ['gram', 'Граматика'], ['lex', 'Слова'], ['coh', 'Зв\'язність']];
const speechRec = () => window.SpeechRecognition || window.webkitSpeechRecognition || null;
const orMob = () => /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const orSum = sc => OR_CR.reduce((a, [k]) => a + ((sc && +sc[k]) || 0), 0);
const orKey = id => (testOn() ? 'or.T.' : 'or.') + PROFILE + '.' + id;
/** шматки розпізнаного в один текст. Телефон надсилає ту саму фразу кілька разів, щоразу довшу й часом виправлену:
    якщо початок (без діакритики) збігається щонайменше на 3/4 — це та сама фраза, лишаємо довшу. На комп'ютері шматки завжди різні */
function srJoin(list, mob) {
  const n = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[.,!?…]/g, '').replace(/\s+/g, ' ').trim(), out = [];
  list.forEach(t => { t = String(t || '').trim(); if (!t) return;
    if (mob && out.length) { const a = n(t), b = n(out[out.length - 1]); let c = 0; while (c < a.length && c < b.length && a[c] === b[c]) c++;
      if (c >= 0.75 * Math.min(a.length, b.length) && c > 2) { if (a.length >= b.length) out[out.length - 1] = t; return; } }
    out.push(t); });
  return out.join(' ');
}
/** зразок із двома формами {rád|rada}: чоловіча або жіноча */
const orForm = (s, fem) => String(s || '').replace(/\{([^|{}]*)\|([^{}]*)\}/g, (_, m, f) => fem ? f : m);
const orFem = () => S.settings && S.settings.fem != null ? !!S.settings.fem : /[ая]$/i.test(NAMES[PROFILE] || '');
/** запис, що йде зараз (один на сторінку): зупиняємо, коли людина виходить чи здає частину */
let OR_STOP = null;
function orStop() { if (OR_STOP) { const f = OR_STOP; OR_STOP = null; f(true); } }
/** картинка-сцена: лише як <img data:…>, тож скрипти всередині SVG не виконуються */
const orPic = (svg, alt) => h('img', { class: 'orpic', alt: alt || 'Картинка до завдання', src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) });
/* ---------- голос → текст. Основний шлях: запис (MediaRecorder) іде у воркер, там його розпізнає Whisper (прив'язка AI).
   Запасний — розпізнавання самого браузера: на Android воно часто мовчить, тому лише коли у воркері немає AI ---------- */
let STT = null, STTV = 1, STTPRO = false; /* null — ще не питали воркер; версія 2 приймає тему й уточнює текст */
async function sttOn() {
  if (STT != null) return STT; if (!aiOn() || !canRec()) return false;
  try { const j = await aiCall('ping', {}); STT = !!j.stt; STTV = j.sttv || 1; STTPRO = !!j.pro; } catch (e) { return false; }
  return STT;
}
const blobB64 = b => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(String(f.result).split(',').pop() || ''); f.onerror = () => no(f.error); f.readAsDataURL(b); });
/** WAV 16 кГц моно — якщо сервер не прочитав формат запису цього телефона */
async function toWav(blob) {
  const AC = window.AudioContext || window.webkitAudioContext, c = new AC(), src = await c.decodeAudioData(await blob.arrayBuffer()); c.close().catch(() => { });
  const off = new OfflineAudioContext(1, Math.ceil(src.duration * 16000), 16000), n = off.createBufferSource(); n.buffer = src; n.connect(off.destination); n.start();
  const d = (await off.startRendering()).getChannelData(0), v = new DataView(new ArrayBuffer(44 + d.length * 2)), w = (p, t) => [...t].forEach((x, i) => v.setUint8(p + i, x.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + d.length * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, d.length * 2, true);
  for (let i = 0; i < d.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 32767, true);
  return new Blob([v.buffer], { type: 'audio/wav' });
}
const STT_ERR = { net: 'Немає зв\'язку з сервером. Перевір інтернет і натисни «Розпізнати ще раз».', limit: 'На сьогодні розпізнавання вичерпано. Завтра — знову, а поки напиши відповідь текстом.', 'no-stt': 'Розпізнавання голосу на сервері ще не увімкнено. Напиши відповідь текстом.', audio: 'Сервер не зміг прочитати запис. Спробуй записати ще раз.' };
/* ---------- особисті назви: ім'я, місто, школа. Словник розпізнавання їх не знає, тож програма підставляє їх сама ----------
   Живуть на пристрої (працюють і в тестовому режимі) і в прогресі (щоб були на всіх пристроях). Перемагає новіша зміна */
function mywGet() {
  const ok = o => o && typeof o === 'object' && Array.isArray(o.w) ? { w: o.w.filter(x => typeof x === 'string' && x).slice(0, 20), ts: +o.ts || 1 } : null;
  const a = ok(Store.get('myw.' + PROFILE, null)), b = ok(S && S.news && S.news.myw), o = a && b ? (b.ts > a.ts ? b : a) : a || b || { w: [], ts: 0 };
  if (o === a && (!b || a.ts > b.ts) && !testOn()) { S.news = Object.assign({}, S.news, { myw: a }); save(); }
  return o;
}
function mywSet(w) { const o = { w: w.slice(0, 20), ts: Date.now() }; Store.set('myw.' + PROFILE, o); if (!testOn()) { S.news = Object.assign({}, S.news, { myw: o }); save(); } }
/** «Мелітополь» → «Melitopoľ»: розпізнавання пише латинкою */
const UA_SK = { а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'je', ж: 'ž', з: 'z', и: 'y', і: 'i', ї: 'ji', й: 'j', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'ch', ц: 'c', ч: 'č', ш: 'š', щ: 'šč', ю: 'ju', я: 'ja', "'": '', '’': '' };
const uaToSk = t => String(t).replace(/([дтнл])ь/gi, (_, c) => { const x = { д: 'ď', т: 'ť', н: 'ň', л: 'ľ' }[c.toLowerCase()]; return c === c.toLowerCase() ? x : x.toUpperCase(); }).replace(/ь/gi, '')
  .replace(/[а-яіїєґ'’]/gi, c => { const x = UA_SK[c.toLowerCase()]; return x == null ? c : c === c.toLowerCase() ? x : x.charAt(0).toUpperCase() + x.slice(1); });
function mywAdd(str) {
  const w = mywGet().w.slice(), add = String(str || '').split(/[,;\n]+/).map(x => (/[а-яіїєґ]/i.test(x) ? uaToSk(x) : x).replace(/[^\p{L}\p{N} .-]+/gu, ' ').replace(/\s+/g, ' ').trim()).filter(x => x.length >= 2 && x.length <= 40).map(x => x.charAt(0).toUpperCase() + x.slice(1));
  const fresh = add.filter((x, i) => !w.some(y => y.toLowerCase() === x.toLowerCase()) && add.findIndex(y => y.toLowerCase() === x.toLowerCase()) === i).slice(0, Math.max(0, 20 - w.length));
  if (fresh.length) mywSet(w.concat(fresh)); return fresh;
}
/** «на слух»: без діакритики, дзвінкі й глухі разом, y = i, без j і подвоєнь */
const sndKey = t => strip(t).replace(/[^a-z]/g, '').replace(/ch/g, 'h').replace(/[yj]/g, c => c === 'y' ? 'i' : '').replace(/b/g, 'p').replace(/d/g, 't').replace(/[gq]/g, 'k').replace(/z/g, 's').replace(/[vw]/g, 'f').replace(/x/g, 'ks').replace(/(.)\1+/g, '$1');
function sndDist(a, b) {
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; }
  return p[b.length];
}
/** «z mesta Mery Topol» + назва Melitopoľ → «z mesta Melitopoľ». Відмінкові форми (v Melitopole) й звичайні слова не чіпаємо */
function mywFix(text) {
  const T = mywGet().w.map(w => ({ w, k: sndKey(w), n: w.split(' ').length })).filter(x => x.k.length >= 4).sort((a, b) => b.k.length - a.k.length); if (!T.length || !text) return text;
  let tk = text.split(/\s+/).map(x => { const m = x.match(/^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u); return { a: m[1], w: m[2], z: m[3], done: false }; });
  T.forEach(x => {
    const lim = x.k.length >= 8 ? 2 : x.k.length >= 6 ? 1 : 0;
    for (let i = 0; i < tk.length; i++) {
      let best = null;
      for (let n = 1; n <= Math.min(4, x.n + 2) && i + n <= tk.length; n++) {
        const W = tk.slice(i, i + n); if (W.some(t => t.done || !t.w) || W.slice(0, -1).some(t => t.z) || W.slice(1).some(t => t.a)) break;
        const s = W.map(t => t.w).join(' '), k = sndKey(s); if (k[0] !== x.k[0] || Math.abs(k.length - x.k.length) > 2) continue;
        const d = sndDist(k, x.k); if (d > lim) continue;
        if (n === 1 && d > 0 && k.startsWith(x.k.slice(0, -1))) { best = null; break; } /* відмінкова форма */
        if (n === 1 && glossOf(s) && (d > 0 || s[0] === s[0].toLowerCase())) continue; /* звичайне слово */
        if (!best || d < best.d) best = { n, d };
      }
      if (best) { const W = tk.slice(i, i + best.n); tk.splice(i, best.n, { a: W[0].a, w: x.w, z: W[W.length - 1].z, done: true }); }
    }
  });
  return tk.map(t => t.a + t.w + t.z).join(' ');
}
/** список назв із полем. Згорнутий, якщо вже щось є */
function mywCard(open) {
  const box = h('div', { class: 'row wrap', style: 'gap:6px' }), n = h('span', { class: 'tiny muted' }), inp = h('input', { class: 'txt grow', style: 'min-width:0', maxlength: '200', autocomplete: 'off', 'aria-label': 'Ім\'я, місто чи інша назва', placeholder: 'Олег, Полтава…' });
  const draw = () => { const w = mywGet().w; n.textContent = w.length ? w.join(', ') : 'щоб програма чула їх правильно'; box.hidden = !w.length;
    box.replaceChildren(...w.map(x => h('span', { class: 'chip myw' }, h('span', { lang: 'sk' }, x), h('button', { type: 'button', class: 'mywx', 'aria-label': 'Прибрати ' + x, html: I.x, onclick: () => { mywSet(mywGet().w.filter(y => y !== x)); draw(); } })))); };
  const add = () => { const v = inp.value.trim(); if (!v) { inp.focus(); return; } const f = mywAdd(v); if (f.length) { inp.value = ''; toast('Додано: ' + f.join(', ')); } else toast(mywGet().w.length >= 20 ? 'Тут уміщується до 20 назв' : 'Така назва вже є'); draw(); };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }); draw();
  return h('details', { class: 'hsec fold mywbox', open: open || null }, h('summary', null, h('span', { class: 'col', style: 'gap:0;min-width:0' }, h('span', null, 'Мої імена й назви'), n), icon('back')),
    h('div', { class: 'hbody' }, h('p', { class: 'small muted' }, 'Ім\'я, місто, школа, імена рідних. Можна писати українською, програма запише їх латинкою. Перевір написання: саме так вони з\'являтимуться в тексті.'), h('div', { class: 'row', style: 'gap:8px' }, inp, h('button', { class: 'btn small', type: 'button', onclick: add }, 'Додати')), box));
}
/** підказка для розпізнавання: завдання й опорні фрази теми (без трикрапок і варіантів через «/») */
const sttCtx = (task, ph, voc) => ({ voc: String(voc || '').slice(0, 700), task: String(task || '').slice(0, 500), ph: (ph || []).map(x => String(Array.isArray(x) ? x[0] : x).replace(/\s*\/\s*[^\s.,…]+/g, '').replace(/…/g, ' ').replace(/\s+/g, ' ').replace(/ ([.,!?])/g, '$1').trim()).filter(Boolean).map(x => /[.!?]$/.test(x) ? x : x.replace(/,$/, '') + '.').join(' ').slice(0, 500), me: NAMES[PROFILE] || '' });
/** чим уточнений текст відрізняється від почутого: [{from, to}] — лише інші слова (діакритика й розділові знаки не рахуються); null — текст переписано, не беремо */
function sttDiff(a, b) {
  const W = t => t.split(/\s+/).filter(Boolean), K = w => strip(w).replace(/[^a-z0-9а-яіїєґ]/g, ''), x = W(a), y = W(b), X = x.map(K), Y = y.map(K), n = x.length, m = y.length;
  if (!n || !m || n > 700 || m > 700) return null;
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = X[i] === Y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  if (L[0][0] < 0.5 * Math.max(n, m)) return null;
  const bare = w => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''), out = []; let i = 0, j = 0, f = [], t = [];
  const cut = () => { if ((f.length || t.length) && f.map(K).join('') !== t.map(K).join('')) out.push({ from: bare(f.join(' ')), to: bare(t.join(' ')) }); f = []; t = []; };
  while (i < n || j < m) { if (i < n && j < m && X[i] === Y[j]) { cut(); i++; j++; } else if (j >= m || (i < n && L[i + 1][j] >= L[i][j + 1])) f.push(x[i++]); else t.push(y[j++]); }
  cut(); return out;
}
/** запис → {text, fix: [{from, to}]}. Текст уже уточнено за змістом; fix показуємо, щоб можна було повернути, як було */
async function sttSend(blob, ctx, extra) {
  const t0 = Date.now(), fail = k => { track('stt', { ok: 0, k, b: blob.size, t: blob.type }); return Object.assign(new Error(STT_ERR[k] || 'Не вдалося розпізнати запис. Натисни «Розпізнати ще раз».'), { code: k }); };
  const send = async (b, re) => {
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 60000), au = await blobB64(b), body = STTV >= 2 ? JSON.stringify(Object.assign({ audio: au, type: b.type, nm: mywGet().w.join(', ').slice(0, 200) }, ctx || {}, extra || {})) : au;
    try { const tok = await window.Cloud.idToken(!!re), r = await fetch(AI.url.replace(/\/$/, '') + '/stt', { method: 'POST', headers: { authorization: 'Bearer ' + tok, 'content-type': 'text/plain' }, body, signal: ac.signal }); return await r.json(); } finally { clearTimeout(tm); }
  };
  let j;
  try { j = await send(blob); if (j && j.error === 'auth') j = await send(blob, true); if (j && j.error === 'audio') { let w = null; try { w = await toWav(blob); } catch (e) { } if (w) j = await send(w); } } catch (e) { throw fail('net'); }
  if (!j || !j.ok) { if (j && j.error === 'no-stt') STT = false; throw fail((j && j.error) || 'model'); }
  if (j.cmp) return j;
  if (j.usage) track('ai', Object.assign({ k: 'stt-fix', ok: 1 }, aiUse(j)));
  const raw = String(j.text || '').trim(), fx = String(j.fix || '').trim(), ok = raw && fx && sttDiff(raw, fx), res = mywFix(ok ? fx : raw), d = raw ? sttDiff(raw, res) : null;
  track('stt', { ok: 1, ms: Date.now() - t0, b: blob.size, w: exWords(raw), f: d ? d.length : -1 }); return { text: res, fix: d || [] };
}
/** адмін: один запис трьома способами, щоб вибрати, хто краще чує */
async function sttCompare(blob, ctx) {
  toast('Порівнюю, це до пів хвилини…'); let j; try { j = await sttSend(blob, ctx, { cmp: 1 }); } catch (e) { toast(e.message); return; }
  if (!Array.isArray(j.cmp)) return;
  const pick = async (id, name) => { try { const tok = await window.Cloud.idToken(), r = await fetch(AI.url.replace(/\/$/, '') + '/stt', { method: 'POST', headers: { authorization: 'Bearer ' + tok, 'content-type': 'text/plain' }, body: JSON.stringify({ set: id }) }), k = await r.json(); if (!k.ok) throw new Error(k.error); closeDialog(); toast('Тепер слухає ' + name + ', для всіх учасників'); } catch (e) { toast(e.message === 'no-kv' ? 'Щоб запам\'ятати вибір, прив\'яжи до воркера KV з назвою NOTIFY_CACHE' : 'Не вдалося зберегти вибір'); } };
  dialog('Хто краще почув?', h('div', { class: 'col', style: 'gap:12px;max-height:60vh;overflow:auto' }, h('p', { class: 'small muted' }, 'Той самий запис, без уточнення за змістом. Вибери той, де слова найближчі до сказаного.'),
    j.cmp.map(x => h('div', { class: 'cmp' + (x.id === j.eng ? ' on' : '') }, h('div', { class: 'spread' }, h('b', { class: 'small' }, x.name), x.id === j.eng ? h('span', { class: 'tiny b muted' }, 'працює зараз') : x.err || !x.text ? null : h('button', { class: 'link small', type: 'button', onclick: () => pick(x.id, x.name) }, 'Вибрати')),
      x.err ? h('p', { class: 'small muted' }, x.err === 'lang' ? 'Ця модель тут не знає словацької.' : x.err === 'limit' ? 'Безкоштовний ліміт Cloudflare на сьогодні вичерпано.' : 'Не відповіла: ' + (x.detail || x.err)) : h('p', { lang: 'sk' }, x.text || '(нічого не почула)')))), [['Закрити', () => { }]]);
}
/** запис зупинено, але текст ще розпізнається: здача частини тесту чекає на нього */
let OR_BUSY = null;
/** поле відповіді вголос. sec = [від, до] секунд; v = {text, sec, src}; onChange(v) — після кожної зміни */
function speakBox(sec, v0, onChange, ctx) {
  const v = Object.assign({ text: '', sec: 0, src: '' }, v0 || {}), Rec = speechRec(), maxS = sec[1] + 30, root = h('div', { class: 'orbox' });
  /** srv — запис і воркер; web — розпізнає браузер; rec — лише запис для себе; none — лише текст */
  const engine = () => STT && canRec() ? 'srv' : Rec ? 'web' : canRec() ? 'rec' : 'none';
  let eng = engine(), st = 'idle', sr = null, t0 = 0, b0 = 0, base = 0, tick = null, wait = null, parts = [], cur = '', quick = 0, last = null, add = false, gone = false;
  let peak = 0, loud = 0, metered = false, lv = [], ev = '', free = null, fixes = [];
  const rc = canRec() ? recorder(root, { max: maxS * 1000 + 3000, ext: true, raw: true, bits: 48000, onlevel: level, onfail: e => fail(e && e.name === 'NotAllowedError' ? 'not-allowed' : 'audio-capture'), onstart: () => { if (st === 'wait' && eng !== 'web') begin(); else if (st === 'idle') rc.halt(); },
    /* запис міг зупинитися й сам (дзвінок, інша програма забрала мікрофон) — беремо те, що є */
    onstop: b => { if (eng === 'web') return; if (st === 'rec') halt(true); if (st === 'stop') got(b).finally(done); } }) : null;
  const done = () => { if (free) { free(); free = null; OR_BUSY = null; } };
  const btn = h('button', { class: 'orbtn', type: 'button', html: I.mic, onclick: () => st === 'rec' ? halt(false) : ask(false) });
  const lab = h('div', { class: 'b', role: 'status' }), hint = h('div', { class: 'small muted', style: 'min-height:20px' });
  const bars = h('div', { class: 'orlev', hidden: true, 'aria-hidden': 'true' }, Array.from({ length: 13 }, () => h('i'))), spin = h('div', { class: 'orspin', hidden: true, 'aria-hidden': 'true' });
  const live = h('div', { class: 'orlive', lang: 'sk', hidden: true });
  const ta = h('textarea', { class: 'ex-wr orta', lang: 'sk', 'aria-label': 'Текст твоєї відповіді', placeholder: 'Тут буде текст твоєї відповіді…' }); ta.value = v.text;
  const wc = h('span', { class: 'tiny muted' }), head = h('b', { class: 'small' }), sub = h('span', { class: 'tiny muted' });
  const fixEl = h('div', { class: 'orfixes', hidden: true });
  /** слова, які програма уточнила за змістом: торкнутися — повернути, як почула */
  const drawFix = () => { fixes = fixes.filter(f => !f.to || ta.value.includes(f.to)); fixEl.hidden = !fixes.length; fixEl.replaceChildren(h('span', { class: 'tiny muted' }, 'Уточнено за змістом. Сказано було інакше? Торкнись, щоб повернути.'), h('div', { class: 'row wrap', style: 'gap:6px' }, fixes.map(f => h('button', { class: 'orfx', type: 'button', 'aria-label': 'Повернути «' + (f.from || 'без слова') + '» замість «' + (f.to || 'пропущеного') + '»', onclick: () => { if (f.to) ta.value = ta.value.replace(f.to, f.from).replace(/ {2,}/g, ' ').trim(); else ta.value = (ta.value + ' ' + f.from).trim(); fixes = fixes.filter(x => x !== f); drawFix(); words(); push(); } }, h('s', { lang: 'sk' }, f.from || '∅'), ' → ', h('b', { lang: 'sk' }, f.to || '∅'))))); };
  const sugEl = h('div', { class: 'orfixes', hidden: true }); let auto = '', sugT = null;
  /** виправив назву руками — пропонуємо запам'ятати, щоб далі програма чула її правильно */
  const drawSug = () => { const have = mywGet().w.map(x => strip(x)), c = auto && v.src === 'sr' && !EX ? [...new Set((sttDiff(auto, ta.value) || []).flatMap(x => x.to.split(/\s+/)).map(x => x.replace(/[^\p{L}-]+/gu, '')).filter(x => x.length >= 4 && x[0] !== x[0].toLowerCase() && !glossOf(x) && !have.includes(strip(x))))].slice(0, 3) : [];
    sugEl.hidden = !c.length; sugEl.replaceChildren(h('span', { class: 'tiny muted' }, 'Це ім\'я чи назва? Запам\'ятай, і програма чутиме її правильно.'), h('div', { class: 'row wrap', style: 'gap:6px' }, c.map(x => h('button', { class: 'orfx', type: 'button', onclick: () => { mywAdd(x); toast('Запам\'ятано: ' + x); drawSug(); } }, '+ ', h('b', { lang: 'sk' }, x))))); };
  const edit = h('div', { class: 'col', style: 'gap:6px;width:100%', hidden: !v.text && eng !== 'none' }, head, sub, ta, diaBar(ta), wc, fixEl, sugEl);
  const more = h('button', { class: 'link small', type: 'button', onclick: () => ask(true) }, 'Договорити');
  const redo = h('button', { class: 'link small', type: 'button', hidden: true, onclick: () => { if (last && st === 'idle') { st = 'stop'; got(last); } } }, 'Розпізнати ще раз');
  const cmp = h('button', { class: 'link small', type: 'button', hidden: true, onclick: async e => { const b = e.currentTarget; b.disabled = true; await sttCompare(last, ctx); b.disabled = false; } }, 'Порівняти розпізнавання');
  const typ = h('button', { class: 'link small', type: 'button', onclick: () => { edit.hidden = false; paint(); ta.focus(); } }, 'Написати текстом');
  const fmt = s => Math.floor(s / 60) + ':' + pad(Math.floor(s) % 60);
  const el = () => base + (t0 ? (Date.now() - t0) / 1000 : 0);
  const words = () => { const n = exWords(ta.value); wc.textContent = n + ' ' + plural(n, 'слово', 'слова', 'слів'); if (ta.offsetParent) { ta.style.height = 'auto'; ta.style.height = Math.min(320, ta.scrollHeight + 4) + 'px'; } };
  const push = () => { v.text = ta.value.trim(); if (onChange) onChange(v); };
  ta.addEventListener('input', () => { if (!v.src) v.src = 'typed'; words(); push(); if (fixes.length) drawFix(); clearTimeout(sugT); if (auto) sugT = setTimeout(drawSug, 900); });
  function level(x, ok) {
    if (ok) { metered = true; if (x > peak) peak = x; if (x > 0.015) loud++; }
    lv.push(x); if (lv.length > 13) lv.shift();
    [...bars.children].forEach((b, i) => { const y = lv[lv.length - 13 + i] || 0; b.style.height = Math.round(6 + Math.min(1, y * 5) * 36) + 'px'; });
    bars.classList.toggle('low', x < 0.015);
  }
  function paint(msg) {
    const on = st === 'rec', busy = st === 'stop' || st === 'wait'; btn.classList.toggle('on', on); btn.disabled = busy; btn.setAttribute('aria-label', on ? 'Зупинити запис' : 'Почати запис'); btn.innerHTML = on ? EX_STOP : I.mic;
    lab.textContent = on ? 'Запис · ' + fmt(el()) : st === 'wait' ? 'Вмикаю мікрофон…' : st === 'stop' ? 'Розпізнаю…' : eng === 'none' ? 'Напиши відповідь' : v.text || last ? 'Записати ще раз' : 'Натисни й говори';
    if (msg != null) hint.textContent = msg;
    else if (on) { const s = el() - (add ? base : 0), S0 = el(); hint.textContent = s > 5 && ((eng === 'srv' && metered && loud < 5) || (eng === 'web' && !cur && !parts.length && s > 8)) ? 'Тебе майже не чути: говори ближче до мікрофона' : S0 < sec[0] ? 'ще ' + Math.ceil(sec[0] - S0) + ' с до мінімуму' : S0 < sec[1] ? 'добре, можна завершувати' : 'час завершувати'; }
    else if (st === 'stop') hint.textContent = 'Зазвичай це кілька секунд';
    else if (st === 'idle') hint.textContent = eng === 'none' ? 'Цей браузер не дає доступу до мікрофона. Відповідай уголос, а потім напиши текст.' : sec[0] + '–' + sec[1] + ' секунд';
    bars.hidden = !(on && eng !== 'web'); spin.hidden = st !== 'stop';
    live.hidden = !(on && eng === 'web'); if (on && eng === 'web') { live.textContent = parts.concat(cur || []).join(' ') || 'Слухаю…'; live.scrollTop = live.scrollHeight; }
    head.textContent = v.src === 'sr' ? 'Що почула програма' : 'Твоя відповідь';
    sub.textContent = v.src === 'sr' ? 'Виправ слова, які розпізналися не так. Коми й великі літери не важливі.' : eng === 'rec' ? 'Послухай свій запис і напиши, що сказав(-ла).' : 'Напиши так, як сказав(-ла) би вголос.';
    edit.classList.toggle('off', on || busy); ta.disabled = on || busy; more.hidden = on || busy || !['srv', 'web'].includes(eng) || !v.text; typ.hidden = on || busy || !edit.hidden; redo.hidden = !(st === 'idle' && eng === 'srv' && last && !v.text); cmp.hidden = !(st === 'idle' && eng === 'srv' && last && STTV >= 2 && CLOUD && isAdmin() && !(EX && EX.mode === 'part')); btn.hidden = eng === 'none'; words();
  }
  async function ask(more2) {
    if (st !== 'idle') return; st = 'wait'; paint('');
    if (STT == null) await Promise.race([sttOn(), new Promise(r => setTimeout(r, 4000))]);
    if (gone || !root.isConnected) return; eng = engine(); st = 'idle'; const srv = eng === 'srv', nk = srv ? 'or.note2' : 'or.note';
    if ((srv || eng === 'web') && !Store.get(nk, false)) {
      paint();
      dialog('Перед першим записом', h('div', { class: 'col', style: 'gap:8px' }, srv ? h('p', null, 'Щоб перетворити мовлення на текст, запис надсилається на сервер, розпізнається й не зберігається.') : h('p', null, 'Щоб перетворити мовлення на текст, браузер надсилає звук своїй службі розпізнавання: у Chrome це Google, у Safari — Apple.'),
        h('p', null, 'Далі йде лише текст, який ти побачиш і зможеш виправити.')), [['Скасувати', () => { }, 'ghost'], ['Зрозуміло, почати', () => { Store.set(nk, true); start(more2); }]]);
      return;
    }
    start(more2);
  }
  function start(more2) {
    orStop(); stopSpeech(); exAuStop(); add = !!more2;
    parts = add && ta.value.trim() ? [ta.value.trim()] : []; cur = ''; quick = 0; base = add ? v.sec : 0; peak = 0; loud = 0; metered = false; lv = []; ev = ''; t0 = 0; st = 'wait'; OR_STOP = halt; paint('');
    if (eng === 'web') { begin(); boot(); if (rc && !orMob() && /Chrome\//.test(navigator.userAgent)) rc.start(); } else rc.start();
  }
  function begin() {
    t0 = Date.now(); st = 'rec'; clearInterval(tick);
    tick = setInterval(() => { if (!root.isConnected) { gone = true; halt(true); if (rc) rc.stop(true); done(); return; } if (st === 'rec' && el() - (add ? base : 0) >= maxS) { halt(false); return; } if (st === 'rec') paint(); }, 250); paint();
  }
  /** запис готовий: надсилаємо або (без сервера) даємо написати текст самому */
  async function got(blob) {
    last = blob; if (eng === 'rec') { v.src = v.src || 'typed'; st = 'idle'; edit.hidden = false; push(); paint(v.sec ? 'Тривалість ' + fmt(v.sec) : ''); return; }
    if (!blob.size || (metered && peak < 0.0008)) { st = 'idle'; edit.hidden = !ta.value; push(); track('or', { a: 'err', k: 'silent ' + peak.toFixed(3) }); last = null; paint('Мікрофон нічого не записав. Перевір, чи його не використовує інша програма і чи не вимкнено доступ до мікрофона в налаштуваннях телефона.'); return; }
    paint(); let t = '', er = null; try { const o = await sttSend(blob, ctx); t = o.text; fixes = parts.length ? fixes.concat(o.fix) : o.fix; } catch (e) { er = e; }
    if (gone) return; st = 'idle'; if (er) { edit.hidden = !ta.value; if (er.code === 'no-stt') { eng = engine(); edit.hidden = false; } push(); paint(er.message); return; }
    if (t) { ta.value = parts.concat(t).join(' '); v.src = 'sr'; edit.hidden = false; } else edit.hidden = !ta.value;
    auto = t ? ta.value : ''; drawSug(); drawFix(); push(); paint(t ? 'Тривалість ' + fmt(v.sec) : 'Слів не розпізнано. Послухай «Мій запис» і спробуй ще раз, ближче до мікрофона.');
  }
  /* ----- запасний шлях: розпізнавання браузера ----- */
  function boot() {
    b0 = Date.now();
    try { sr = new Rec(); sr.lang = 'sk-SK'; sr.continuous = !orMob(); sr.interimResults = true; sr.maxAlternatives = 1; } catch (e) { fail('unsupported'); return; }
    const me = sr; [['onaudiostart', 'a'], ['onsoundstart', 's'], ['onspeechstart', 'm']].forEach(([k, c]) => { sr[k] = () => { if (!ev.includes(c)) ev += c; }; });
    sr.onresult = e => { if (me !== sr) return; cur = srJoin([...e.results].map(r => r && r[0] ? r[0].transcript : ''), orMob()); if (st === 'rec') paint(); };
    sr.onerror = e => { if (me === sr && !['no-speech', 'aborted'].includes(e.error)) fail(e.error); };
    sr.onend = () => { if (me !== sr) return; if (cur) { parts.push(cur); cur = ''; }
      if (st === 'stop') { fin(); return; } if (st !== 'rec') return;
      quick = Date.now() - b0 < 700 ? quick + 1 : 0; if (quick > 4) { fail('restart'); return; } setTimeout(() => { if (st === 'rec' && root.isConnected) boot(); }, 120); };
    try { sr.start(); } catch (e) { fail('start'); }
  }
  /** force: одразу, з тим, що вже є (вихід зі сторінки, час вийшов) */
  function halt(force) {
    if (st === 'wait') { st = 'idle'; if (rc) rc.halt(); if (OR_STOP === halt) OR_STOP = null; paint(); return; }
    if (st !== 'rec' && !(force && st === 'stop' && eng === 'web')) return;
    if (st === 'rec') { v.sec = Math.round(el()); t0 = 0; }
    st = 'stop'; clearInterval(tick); if (OR_STOP === halt) OR_STOP = null;
    if (eng !== 'web') { if (!free && !gone) { OR_BUSY = new Promise(ok => { free = ok; }); setTimeout(done, 90000); } paint(); if (rc) rc.halt(); return; }
    if (rc) rc.halt();
    if (!sr || force) { const x = sr; sr = null; if (x) try { x.abort(); } catch (e) { } if (cur) { parts.push(cur); cur = ''; } fin(); return; }
    paint(''); clearTimeout(wait); wait = setTimeout(() => { if (st === 'stop') halt(true); }, 1600);
    try { sr.stop(); } catch (e) { halt(true); }
  }
  function fin() {
    clearTimeout(wait); sr = null; st = 'idle'; const t = parts.join(' ').trim(), fresh = t && t !== v.text;
    if (t) { ta.value = t; v.src = 'sr'; } if (!fresh) track('or', { a: 'err', k: 'empty ' + (ev || '-') });
    edit.hidden = !ta.value; push(); paint(!t ? 'Браузер нічого не розпізнав. Спробуй ще раз або напиши відповідь текстом.' : v.sec ? 'Тривалість ' + fmt(v.sec) : '');
  }
  function fail(code) {
    const x = sr; sr = null; if (x) try { x.abort(); } catch (e) { }
    if (cur) { parts.push(cur); cur = ''; } clearInterval(tick); if (t0) { v.sec = Math.round(el()); t0 = 0; }
    st = 'idle'; if (rc) rc.halt(); if (OR_STOP === halt) OR_STOP = null; if (parts.length) { ta.value = parts.join(' '); v.src = 'sr'; push(); }
    edit.hidden = false; track('or', { a: 'err', k: code });
    paint(code === 'not-allowed' ? 'Мікрофон заборонено. Дозволь його в налаштуваннях сайту в браузері або напиши відповідь текстом.' : code === 'network' ? 'Немає зв\'язку зі службою розпізнавання. Спробуй пізніше або напиши відповідь текстом.' : code === 'audio-capture' ? 'Мікрофон не знайдено або його зайняла інша програма. Напиши відповідь текстом.' : 'Розпізнавання тут не працює. Напиши відповідь текстом або надиктуй: на словацькій клавіатурі телефона є свій мікрофон.');
  }
  root.append(btn, lab, hint, bars, spin, live, edit, h('div', { class: 'row wrap', style: 'justify-content:center;gap:4px 18px' }, more, redo, typ, cmp), rc ? rc.el : null);
  paint(v.text && v.sec ? 'Тривалість ' + fmt(v.sec) : null);
  sttOn().then(() => { if (st === 'idle' && root.isConnected && engine() !== eng) { eng = engine(); paint(); } });
  return { el: root, get: () => v, reset: () => { orStop(); v.text = ''; v.sec = 0; v.src = ''; ta.value = ''; last = null; fixes = []; auto = ''; drawFix(); drawSug(); edit.hidden = eng !== 'none'; paint(sec[0] + '–' + sec[1] + ' секунд'); } };
}
/** відповідь моделі → оцінка: чотири критерії 0–5, помилки, похвала, порада */
function aiMarks(out, voice) {
  const o = out && typeof out === 'object' ? out : {}, s = o.sc && typeof o.sc === 'object' ? o.sc : {}, n = x => Math.max(0, Math.min(5, Math.round(+x || 0)));
  return { sc: { task: n(s.task), gram: n(s.gram), lex: n(s.lex), coh: n(s.coh) }, good: String(o.good || '').slice(0, 300), tip: String(o.tip || '').slice(0, 300),
    mistakes: (Array.isArray(o.mistakes) ? o.mistakes : []).filter(x => x && x.from && x.to && norm(x.from) !== norm(x.to) && !(voice && (strip(x.from).replace(/[^a-z0-9]+/g, ' ').trim() === strip(x.to).replace(/[^a-z0-9]+/g, ' ').trim() || /розпізна|нерозбірлив|недочут/i.test(String(x.why || ''))))).slice(0, 6).map(x => ({ from: String(x.from).slice(0, 120), to: String(x.to).slice(0, 120), why: String(x.why || '').slice(0, 120) })) };
}
/** оцінка усної відповіді. Старий воркер ще не знає виду oral: тоді оцінюємо як письмовий текст */
async function orEval(t, lv, v, scn) {
  const text = String(v.text || '').trim().slice(0, 3000), w = lv === 'A2' ? [40, 90] : [70, 150];
  try { return aiMarks((await aiCall('oral', { lv, tk: t.kind, task: t.q, pts: t.pts || [], sec: v.sec || 0, typed: v.src === 'typed' ? 1 : 0, scn: String(scn || '').slice(0, 1200), text })).out, v.src !== 'typed'); }
  catch (e) { if (e.code !== 'kind') throw e; }
  return aiMarks((await aiCall('b1w', { lv, task: t.q + ' (усна відповідь: розділові знаки й великі літери не важливі)', min: w[0], max: w[1], text })).out);
}
/** рядки оцінки: критерії, помилки, похвала, порада */
const marksBody = r => [h('div', { class: 'ex-crit' }, OR_CR.flatMap(([k, l]) => [h('span', null, l), h('b', null, r.sc[k] + '/5')])),
  (r.mistakes || []).map(m => h('p', { class: 'small orfix' }, h('s', { lang: 'sk' }, m.from), ' → ', h('b', { lang: 'sk' }, m.to), m.why ? ' · ' + m.why : '')),
  r.good ? h('div', { class: 'orgood small' }, h('b', null, 'Добре: '), rich(r.good.replace(/^добре:\s*/i, ''))) : null,
  r.tip ? h('p', { class: 'small muted' }, 'Порада: ', rich(r.tip)) : null];

/* ---------- 20 усних тем ---------- */
function orSaveScore(t, r) {
  const X = exS(), p = orSum(r.sc), at = Date.now(); if (!X.or || typeof X.or !== 'object') X.or = {};
  const o = X.or[t.id] = Object.assign({ n: 0, best: 0 }, X.or[t.id] || {}); o.n++; o.best = Math.max(o.best || 0, p); o.last = { at, p, sc: r.sc };
  X.orh = (Array.isArray(X.orh) ? X.orh : []).concat({ at, id: t.id, p }).slice(-60); save();
}
const orHist = () => (S.ex && Array.isArray(S.ex.orh) ? S.ex.orh : []).filter(x => x && Number.isFinite(x.p));
/** перший захід у «Говоріння»: одна невелика підказка, далі не показуємо (діє й у тестовому режимі) */
function oralTip() {
  if (!canRec() || !aiOn() || !$('#player').hidden || Store.get('or.tip.' + PROFILE, false) || (S.news && S.news.ortip)) return;
  const seen = () => { Store.set('or.tip.' + PROFILE, true); if (!testOn()) { S.news = Object.assign({}, S.news, { ortip: today() }); save(); } };
  seen(); dialog('ШІ може недочути назву', h('p', null, 'Імена, міста, школи він іноді чує неправильно. Впиши свої в блок «Мої імена й назви» на сторінці завдання, і він писатиме їх так, як треба.'),
    [['Зрозуміло', () => { }, 'ghost'], ['Вписати зараз', () => { const d = document.querySelector('details.mywbox'); if (!d) return; d.open = true; d.scrollIntoView({ block: 'center' }); const i = d.querySelector('input'); if (i) i.focus({ preventScroll: true }); }]]);
}
VIEWS.oral = (main, sub) => {
  setTimeout(() => { if (ROUTE.split('-')[0] === 'oral' && !document.querySelector('#dlg')) oralTip(); }, 400);
  const E = exOral(); if (!E) { main.append(h('div', { class: 'stack' }, trBack('oral'), h('h1', null, 'Говоріння'), h('div', { class: 'note' }, 'Теми ще не додано.'))); return; }
  if (sub) { const t = E.topics.find(x => x.id === sub); if (!t) { go('oral'); return; } orTopic(main, E, t); return; }
  const R = (S.ex && S.ex.or) || {}, H = orHist(), from = weekStart(), wk = H.filter(x => dstr(new Date(x.at)) >= from).length;
  let lv = Store.get('or.lv', 'A2') === 'B1' ? 'B1' : 'A2';
  const avg = a => (a.reduce((s, x) => s + x.p, 0) / a.length).toFixed(1).replace('.', ',').replace(',0', '');
  const list = h('div', { class: 'col' }), seg = h('div', { class: 'seg', role: 'tablist' });
  const draw = () => {
    seg.replaceChildren(...['A2', 'B1'].map(x => h('button', { type: 'button', role: 'tab', class: x === lv ? 'on' : '', 'aria-selected': x === lv ? 'true' : 'false', onclick: () => { lv = x; Store.set('or.lv', x); draw(); } }, 'Рівень ' + x)));
    list.replaceChildren(...E.topics.map((t, i) => [t, i + 1]).filter(([t]) => t.lv === lv).map(([t, n]) => { const r = R[t.id];
      return h('a', { class: 'scn', href: '#oral-' + t.id }, h('span', { class: 'em' + (t.kind === 'pic' ? ' v' : '') }, n), h('div', { class: 'col grow', style: 'gap:1px;min-width:0' }, h('b', { lang: 'sk' }, t.sk), h('span', { class: 'small muted' }, t.uk.replace(/^(Картинка|Ситуація): (.)/, (_, a, c) => c.toUpperCase()) + ' · ' + OR_KIND[t.kind])),
        h('span', { class: 'go' + (r ? ' ok' : '') }, r ? r.best + ' з 20' : 'Почати')); }));
  };
  draw();
  main.append(h('div', { class: 'stack', style: 'max-width:760px' }, h('a', { class: 'small b trback', href: '#train' }, '‹ Тренажери'), h('h1', null, 'Говоріння'),
    h('p', { class: 'muted', style: 'margin-top:-6px' }, 'Розкажи вголос, як на усному іспиті. Програма запише твої слова текстом' + (aiOn() ? ', а ШІ оцінить відповідь і покаже помилки.' : '.')),
    H.length ? h('div', { class: 'soft spread' }, h('span', { class: 'small' }, h('b', null, 'Цього тижня: ' + wk), ' · добре мати 2 відповіді на тиждень'), H.length >= 6 ? h('span', { class: 'small' }, 'Середня оцінка: ' + avg(H.slice(0, 3)) + ' → ', h('b', null, avg(H.slice(-3)))) : null) : null,
    canRec() && aiOn() ? mywCard(!mywGet().w.length) : null,
    seg, list, h('p', { class: 'tiny muted' }, 'Вимову програма не оцінює: лише зміст, граматику, слова й зв\'язність. ШІ іноді помиляється, важливе перепитуй у викладачки.')));
};
function orTopic(main, E, t) {
  const n = E.topics.indexOf(t) + 1, svg = t.pic && E.pics && E.pics[t.pic], old = Store.get(orKey(t.id), null);
  const res = h('div', { class: 'col', style: 'gap:14px' }), act = h('div', { class: 'row wrap', style: 'justify-content:center' });
  const show = (r, prev, when) => res.replaceChildren(h('div', { class: 'card', style: 'gap:10px' }, h('div', { class: 'spread' }, h('h3', null, 'Оцінка ШІ · ' + orSum(r.sc) + ' з 20'), when ? h('span', { class: 'tiny muted' }, when) : prev != null && orSum(r.sc) > prev ? h('span', { class: 'rvchip ok' }, 'було ' + prev) : null), marksBody(r)));
  const box = speakBox(t.sec, null, () => acts(), sttCtx(t.q + ' (' + t.qs + ')', t.ph, orForm(t.md)));
  const acts = () => { const v = box.get(); act.replaceChildren(...(v.text ? [aiOn() ? aiButton('Оцінити відповідь', async () => {
    orStop(); const v = box.get(); if (exWords(v.text) < 12) { toast('Замало тексту для оцінки: скажи хоча б 3–4 речення'); return; }
    const prev = S.ex && S.ex.or && S.ex.or[t.id] ? S.ex.or[t.id].best : null;
    const r = await orEval(t, t.lv, v, t.kind === 'pic' ? orForm(t.md) : '');
    orSaveScore(t, r); Store.set(orKey(t.id), { text: v.text, sec: v.sec, r, at: Date.now() }); track('or', { a: 'end', k: t.id, p: orSum(r.sc), s: v.sec, w: exWords(v.text), m: v.src });
    if (res.isConnected) { show(r, prev); res.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  }, 'btn aib') : h('p', { class: 'small muted' }, 'ШІ-помічник зараз вимкнено. Порівняй свою відповідь зі зразком нижче.')] : [])); };
  const pop = wpop(); let fem = orFem(), md = h('div', { class: 'col', style: 'gap:10px' });
  const model = () => {
    const sk = orForm(t.md, fem), lines = sk.match(/[^.!?]+[.!?]+/g) || [sk], uk = h('p', { class: 'small muted', hidden: true }, orForm(t.mdu, fem));
    const pl = h('button', { class: 'btn small', type: 'button', onclick: () => { if (pl.dataset.on) { exAuStop(); delete pl.dataset.on; pl.lastChild.textContent = 'Слухати'; return; } orStop(); pl.dataset.on = '1'; pl.lastChild.textContent = 'Зупинити'; exAuPlay(lines.map(x => x.trim()), () => { delete pl.dataset.on; pl.lastChild.textContent = 'Слухати'; }); } }, icon('speak'), h('span', null, 'Слухати'));
    md.replaceChildren(/\{/.test(t.md) ? h('div', { class: 'seg sm', style: 'align-self:flex-start' }, [[false, 'Каже він'], [true, 'Каже вона']].map(([f, l]) => h('button', { type: 'button', class: f === fem ? 'on' : '', onclick: () => { fem = f; S.settings = Object.assign({}, S.settings, { fem: f }); save(); exAuStop(); model(); } }, l))) : '',
      h('div', { class: 'ex-text', lang: 'sk' }, h('p', null, tapText(sk, pop))), pop, h('div', { class: 'row wrap' }, exTts() ? pl : null, h('button', { class: 'link', type: 'button', onclick: e => { uk.hidden = !uk.hidden; e.target.textContent = uk.hidden ? 'Переклад' : 'Сховати переклад'; } }, 'Переклад')), uk);
  };
  model();
  main.append(h('div', { class: 'stack ortopic', style: 'max-width:760px' }, h('a', { class: 'small b trback', href: '#oral' }, '‹ Говоріння'),
    h('div', { class: 'col', style: 'gap:2px' }, h('span', { class: 'kicker' }, 'Говоріння · тема ' + n + ' з ' + E.topics.length + ' · ' + t.lv), h('h1', { lang: 'sk' }, t.sk)),
    svg ? orPic(svg, t.uk) : null,
    h('div', { class: 'card', style: 'gap:8px' }, h('b', { lang: 'sk' }, t.qs), h('p', null, t.q), t.pts && t.pts.length ? h('ul', { class: 'small muted orpts' }, t.pts.map(x => h('li', null, x))) : null,
      h('p', { class: 'small' }, h('b', null, 'Опора: '), h('span', { lang: 'sk' }, t.ph.map(x => x[0].replace(/\.$/, '')).join(' · '))), h('p', { class: 'small muted' }, t.sec[0] + '–' + t.sec[1] + ' секунд, як на усному іспиті.')),
    box.el, act, res, canRec() && aiOn() ? mywCard(false) : null,
    h('details', { class: 'hsec fold' }, h('summary', null, h('span', { class: 'col', style: 'gap:0' }, h('span', null, 'Опорні фрази'), h('span', { class: 'tiny muted' }, 'з перекладом' + (exTts() ? ' і вимовою' : ''))), icon('back')), h('div', { class: 'hbody', style: 'gap:0' }, t.ph.map(([a, b]) => h('div', { class: 'orph' }, h('div', { class: 'grow' }, h('div', { class: 'b', lang: 'sk' }, a), h('div', { class: 'small muted' }, b)), speakBtn(a.replace(/…/g, ' ').replace(/ \/ [^ ]+/g, '')))))),
    old && old.r && old.r.sc ? h('details', { class: 'hsec fold' }, h('summary', null, h('span', { class: 'col', style: 'gap:0' }, h('span', null, 'Минула відповідь · ' + orSum(old.r.sc) + ' з 20'), h('span', { class: 'tiny muted' }, fmtDate(dstr(new Date(old.at))))), icon('back')), h('div', { class: 'hbody' }, h('div', { class: 'ex-text', lang: 'sk', style: 'font-size:16px' }, h('p', null, old.text)), marksBody(old.r))) : null,
    h('details', { class: 'hsec fold' }, h('summary', null, h('span', { class: 'col', style: 'gap:0' }, h('span', null, 'Зразок відповіді'), h('span', { class: 'tiny muted' }, 'спершу спробуй без нього')), icon('back')), h('div', { class: 'hbody' }, md))));
}

/* ---------- «Завдання тижня» й сторінка «Підготовка до тесту» (лише для редакторів) ---------- */
const prepOn = () => (canEdit() || !CLOUD) && !!exPrep();
const wkLast = w => { const X = S.ex || {}; if (w.mock) { const r = X.b1 && X.b1[w.mock]; return r && r.last ? { at: r.last.at, p: r.last.pct } : null; } return (X.wk && X.wk[w.n]) || null; };
const wkOk = w => !!(w.mock ? exB1Docs().find(E => E.id === w.mock) : w.part);
/** наступне завдання й чи вже щось зроблено цього тижня. Пропущений тиждень нічого не ламає: черга просто чекає */
function wkState() {
  const D = exPrep(); if (!D) return null; const ws = (D.weeks || []).filter(wkOk), from = weekStart();
  return { D, ws, next: ws.find(w => !wkLast(w)) || null, now: ws.some(w => { const r = wkLast(w); return r && dstr(new Date(r.at)) >= from; }), done: ws.filter(wkLast).length };
}
const wkMin = w => w.mock ? (exB1Docs().find(E => E.id === w.mock) || { parts: [] }).parts.reduce((a, p) => a + p.min, 0) : w.part.min;
/** тривалість словами: «~8 хв», «~1,5 год» */
const exDur = m => m < 75 ? '~' + m + ' хв' : '~' + String(Math.round(m / 30) / 2).replace('.', ',') + ' год';
const wkId = w => exPrep().id + 'w' + w.n;
function wkStart(w, fresh) {
  if (w.mock) { exB1Start(exB1Docs().find(E => E.id === w.mock)); return; }
  exB1Start({ id: wkId(w), kind: 'week', wn: w.n, lv: w.lv, title: w.title, parts: [w.part] }, fresh);
}
function weekCard() {
  if (!prepOn()) return null; const s = wkState(); if (!s || !s.next || s.now || today() < s.D.start) return null;
  const w = s.next, sv = exSaved(w.mock || wkId(w));
  return moreRow('wkrow', 'Завдання тижня ' + w.n + ' · ' + w.title, w.lv + ' · ' + (w.mock ? exDur(wkMin(w)) + ', можна частинами' : '~' + wkMin(w) + ' хв, як на мовному іспиті'), sv ? 'Продовжити' : 'Почати', () => wkStart(w));
}
/** результати за навичками у відсотках: завдання тижня, пробні тести й говоріння; рахуємо 4 останні */
function prepSkills() {
  const X = S.ex || {}, D = exPrep(), out = {}; Object.keys(EX_PARTN).forEach(k => { out[k] = []; });
  (D && D.weeks || []).forEach(w => { const r = X.wk && X.wk[w.n]; if (w.part && r && Number.isFinite(r.p)) out[w.part.k].push([r.at, r.p]); });
  Object.values(X.b1 || {}).forEach(r => { if (r && r.last && r.last.parts) Object.entries(r.last.parts).forEach(([k, p]) => { if (out[k] && Number.isFinite(p)) out[k].push([r.last.at, p]); }); });
  orHist().forEach(x => out.o.push([x.at, x.p * 5]));
  return Object.entries(out).map(([k, a]) => { a.sort((x, y) => x[0] - y[0]); const l = a.slice(-4); return { k, n: a.length, p: l.length ? Math.round(l.reduce((s, x) => s + x[1], 0) / l.length) : null }; });
}
VIEWS.prep = main => {
  if (!prepOn()) { go('today'); return; }
  const s = wkState(), D = s.D, P = D.prep || {}, X = exS(), t0 = today(), chk = X.chk && typeof X.chk === 'object' ? X.chk : {};
  const days = d => Math.round((new Date(d + 'T12:00:00') - new Date(t0 + 'T12:00:00')) / 864e5), hot = (P.dates || []).find(x => x.hot && x.d >= t0);
  const row = w => { const r = wkLast(w), cur = w === s.next, sv = exSaved(w.mock || wkId(w)), run = () => wkStart(w, !!r && !sv), lab = sv ? 'Продовжити' : r ? 'Ще раз' : 'Почати';
    return h('div', { class: 'ex-part' }, h('span', { class: 'ico ' + (r ? 'g' : cur ? 'v' : 's'), html: w.mock ? I.check : I[EX_ICON[w.part.k]] }),
      h('div', { class: 'col grow', style: 'gap:2px;min-width:0' }, h('b', null, w.n + '. ' + w.title), h('span', { class: 'tiny muted' }, w.lv + ' · ' + exDur(wkMin(w)) + (r ? ' · ' + fmtDate(dstr(new Date(r.at))) : ''), cur ? null : [' · ', h('button', { class: 'link tiny wklink', type: 'button', onclick: run }, lab)])),
      r ? h('b', { style: 'flex:none;color:var(' + (r.p == null || r.p >= EX_B1 ? '--green-t' : '--orange-t') + ')' }, r.p == null ? '✓' : r.p + '%') : cur ? h('button', { class: 'btn small', type: 'button', style: 'flex:none', onclick: run }, lab) : null); };
  const sk = prepSkills(), low = sk.filter(x => x.p != null).sort((a, b) => a.p - b.p)[0], go2 = { r: 'txt', l: 'txt', g: 'gram', w: 'texts', o: 'oral' };
  const cnt = h('span', { class: 'tiny muted' }), docs = P.docs || [], upd = () => { cnt.textContent = docs.filter(d => chk[d.id] > 0).length + ' з ' + docs.length; }; upd();
  main.append(h('div', { class: 'stack' }, h('a', { class: 'small b trback', href: '#review' }, '‹ Контрольні'), h('div', { class: 'col', style: 'gap:2px' }, h('h1', null, P.title || D.title), P.place ? h('p', { class: 'muted' }, P.place) : null),
    h('div', { class: 'grid2' }, h('div', { class: 'stack' },
      h('div', { class: 'card', style: 'gap:0' }, h('div', { class: 'spread', style: 'margin-bottom:6px' }, h('h3', null, 'План'), h('span', { class: 'tiny muted' }, s.done + ' з ' + s.ws.length)), h('p', { class: 'small muted', style: 'margin-bottom:6px' }, 'Одне завдання на тиждень: спершу рівень A2, потім B1. Після кожних п\'яти — пробний тест.'), h('div', { class: 'ex-parts' }, s.ws.map(row)))),
    h('div', { class: 'stack' },
      hot ? h('div', { class: 'card', style: 'gap:6px' }, h('span', { class: 'kicker' }, hot.t), h('h2', null, 'Ще ' + days(hot.d) + ' ' + plural(days(hot.d), 'день', 'дні', 'днів')), h('p', { class: 'small muted' }, 'До ' + fmtDate(hot.d) + '. ' + (P.note || ''))) : null,
      h('div', { class: 'card', style: 'gap:0' }, h('h3', { style: 'margin-bottom:4px' }, 'Що виходить, а що ні'), sk.every(x => x.p == null) ? h('p', { class: 'small muted' }, 'З\'явиться після першого завдання.') : sk.map(x => h('div', { class: 'ex-prow' }, h('span', { class: 'b' }, EX_PARTN[x.k]), h('span', { class: 'pc' }, x.p == null ? '—' : x.p + '%'), h('div', { class: 'ex-pbar' }, h('i', { class: x.p != null && x.p < EX_B1 ? 'o' : '', style: 'width:' + (x.p || 0) + '%' })))),
        low && low.p < 80 ? h('p', { class: 'small', style: 'margin-top:8px' }, 'Найслабше зараз: ', h('a', { class: 'b', href: '#' + go2[low.k] }, EX_PARTN[low.k].toLowerCase()), '.') : null),
      docs.length ? h('div', { class: 'card', style: 'gap:0' }, h('div', { class: 'spread', style: 'margin-bottom:4px' }, h('h3', null, 'Документи й кроки'), cnt), docs.map(d => { const b = h('input', { type: 'checkbox', checked: chk[d.id] > 0 ? true : null }); b.addEventListener('change', () => { chk[d.id] = b.checked ? Date.now() : -Date.now(); X.chk = chk; save(); upd(); }); return h('label', { class: 'prepdoc' }, b, h('span', null, h('b', null, d.t), h('span', { class: 'small muted' }, d.d))); }),
        P.checked ? h('p', { class: 'tiny muted', style: 'margin-top:8px' }, 'За умовами факультету на 2026/2027 рік, перевірено ' + fmtDate(P.checked) + '.') : null) : null,
      (P.levels || []).length ? h('div', { class: 'card', style: 'gap:8px' }, h('h3', null, 'Який рівень потрібен'), P.levels.map(([a, b]) => h('div', { class: 'col', style: 'gap:0' }, h('span', { class: 'small muted' }, a), h('b', { class: 'small' }, b)))) : null))));
};
/** підсумок завдання тижня: результат, розбір ШІ й відповіді одразу під ним */
function exWeekFinish() {
  const { E, st } = EX, k = E.parts[0].k; exStopTimer(); exAuStop(); const p = exPartPct(E, st, k);
  const fresh = !st.fin; if (fresh) st.fin = Date.now();
  const X = exS(); if (!X.wk || typeof X.wk !== 'object') X.wk = {};
  if (fresh || (X.wk[E.wn] && X.wk[E.wn].at === st.fin && X.wk[E.wn].p !== p)) { X.wk[E.wn] = { at: st.fin, p }; save(); }
  if (fresh) { track('ex', { a: 'wk', k: E.id, p: p == null ? undefined : p }); exDrop(E.id); }
  EX.mode = 'res'; const ws = wkState(), nx = ws && ws.next;
  const body = h('div', { class: 'ex-in ex-rv' }, h('div', { class: 'ex-verdict' }, h('span', { class: 'kicker' }, 'Завдання тижня ' + E.wn), h('div', { class: 'big ' + (p == null || p >= EX_B1 ? 'g' : 'o') }, p == null ? '✓' : p + '%'), h('h2', null, p == null ? 'Зроблено' : p >= 80 ? 'Дуже добре' : p >= EX_B1 ? 'Добре' : 'Є що підтягнути'), h('p', { class: 'muted small' }, nx ? 'Наступне завдання з\'явиться з понеділка.' : 'Усі завдання плану зроблено.')), exMarkCards(E, st));
  if (k !== 'w' && k !== 'o') exRvParts(E, st, body);
  exFrame(exTop('Завдання тижня', E.title), body, exFoot(h('span', { class: 'grow' }), h('button', { class: 'btn small', type: 'button', onclick: () => exHide() }, 'Готово')));
}

/* ================= Тест на визначення рівня ================= */
/** блок з 8 завдань рівня lv: одне читання, одне аудіювання (якщо є голос), решта — граматика й лексика */
function exPlBlock(E, st, lv) {
  const used = new Set(st.blocks.flatMap(b => b.ids)), pool = E.items.filter(x => x.lv === EX_LV[lv] && !used.has(x.id));
  const r = sample(pool.filter(x => x.k === 'r'), 1), l = exTts() ? sample(pool.filter(x => x.k === 'l'), 1) : [];
  const rest = sample(pool.filter(x => x.k !== 'r' && x.k !== 'l'), EX_BLOCK - r.length - l.length);
  const ids = shuffle(rest.concat(r, l)).map(x => x.id);
  st.blocks.push({ lv, ids, sc: null }); st.bi = 0;
  ids.forEach(id => { const q = E.items.find(x => x.id === id); if (q.t === 'choice') st.ord[id] = shuffle(q.o.map((_, n) => n)); });
}
function exPlStart(E, fresh) {
  let st = !fresh && exSaved(E.id);
  if (!st) { st = { v: 1, id: E.id, kind: 'place', started: Date.now(), blocks: [], ans: {}, ord: {}, bi: 0 }; exPlBlock(E, st, 1); exPut(st); track('ex', { a: 'start', k: E.id }); }
  EX = { E, st, mode: 'q' }; if (st.fin) exPlResult(); else exPlShow();
}
/** питання тесту рівня (тексти/запис над питанням) */
function exPlBox(q, num, val, rv, onPick, ord) {
  const wrap = h('div', { class: 'col', style: 'gap:12px' });
  if (q.txt) wrap.append(h('div', { class: 'ex-text', lang: 'sk' }, h('p', null, q.txt)));
  if (q.au && rv) wrap.append(h('div', { class: 'ex-text', lang: 'sk', style: 'font-size:16px' }, h('p', null, q.au)));
  const qq = Object.assign({}, q, { q: (q.sk ? q.sk : q.q) });
  const box = exQ(qq, num, val, onPick || (() => { }), ord, rv, !q.sk);
  if (!rv) { const qt = box.querySelector('.qt'); if (qt) qt.style.fontSize = '19px'; }
  wrap.append(box); return wrap;
}
function exPlShow() {
  const { E, st } = EX; EX.mode = 'q';
  const b = st.blocks[st.blocks.length - 1], id = b.ids[st.bi], q = E.items.find(x => x.id === id);
  if (!q) { exPlAfter(); return; }
  const n = st.blocks.reduce((s, x) => s + (x === b ? st.bi : x.ids.length), 0) + 1;
  const est = Math.max(n + (b.ids.length - st.bi) - 1, 16), prog = Math.min(96, Math.round(100 * (n - 1) / Math.max(est, 24)));
  let val = st.ans[id]; const btnNext = h('button', { class: 'btn small', type: 'button', disabled: val == null || val === '' }, 'Далі');
  const pick = v => { val = v; st.ans[id] = v; exPut(st); btnNext.disabled = v == null || String(v).trim() === ''; };
  const body = h('div', { class: 'ex-in' }, h('span', { class: 'kicker' }, q.sk ? q.q : q.tp || 'Завдання'));
  if (q.au) {
    const plays = (st.plays || {})[id] || 0;
    const pb = h('button', { class: 'play', type: 'button', 'aria-label': 'Слухати', html: EX_PLAY, disabled: plays >= 2 || !exTts() });
    const lab = h('span', { class: 'tiny muted' }, 'Можна прослухати двічі · ' + plays + ' з 2');
    pb.onclick = () => { if (pb.classList.contains('on')) return; st.plays = st.plays || {}; st.plays[id] = (st.plays[id] || 0) + 1; exPut(st); pb.classList.add('on'); pb.innerHTML = EX_STOP;
      exAuPlay([q.au], () => { if (!pb.isConnected) return; pb.classList.remove('on'); pb.innerHTML = EX_PLAY; pb.disabled = st.plays[id] >= 2; lab.textContent = 'Можна прослухати двічі · ' + st.plays[id] + ' з 2'; }); };
    body.append(h('div', { class: 'ex-au' }, pb, h('div', { class: 'col grow', style: 'gap:2px' }, h('b', null, 'Запис'), lab)));
  }
  body.append(exPlBox(q, n, val, false, pick, q.t === 'choice' ? st.ord[id] : null));
  if (q.t === 'input') { const inp = body.querySelector('.ex-inp'); body.append(diaBar(inp)); inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !btnNext.disabled) btnNext.click(); }); setTimeout(() => { if (inp.isConnected && matchMedia('(min-width:900px)').matches) inp.focus(); }, 50); }
  body.append(h('p', { class: 'tiny muted' }, 'Не знаєш — натисни «Не знаю»: так результат буде точнішим, ніж навмання.'));
  const step = v => { exAuStop(); st.ans[id] = v; st.bi++; exPut(st); if (st.bi >= b.ids.length) exPlAfter(); else exPlShow(); };
  btnNext.onclick = () => step(st.ans[id]);
  const sc = exFrame(exTop('Визначення рівня', 'Завдання ' + n), body, exFoot(h('button', { class: 'btn ghost small', type: 'button', onclick: () => step(null) }, 'Не знаю'), h('span', { class: 'grow' }), btnNext),
    h('div', { class: 'ex-bar', role: 'progressbar', 'aria-label': 'Прогрес тесту', 'aria-valuenow': prog, 'aria-valuemax': 100 }, h('i', { style: 'width:' + prog + '%' })));
  sc.scrollTop = 0;
}
/** кінець блоку: рахуємо і вирішуємо — вище, нижче чи результат */
function exPlAfter() {
  const { E, st } = EX, b = st.blocks[st.blocks.length - 1];
  b.sc = b.ids.reduce((s, id) => s + exScore(E.items.find(x => x.id === id) || {}, st.ans[id]), 0);
  const res = {}; st.blocks.forEach(x => { res[x.lv] = x.sc; });
  const ok = b.sc >= EX_OKN; let nx = null;
  if (ok && b.lv < EX_LV.length - 1 && res[b.lv + 1] === undefined) nx = b.lv + 1;
  if (!ok && b.lv > 0 && res[b.lv - 1] === undefined) nx = b.lv - 1;
  if (nx != null && E.items.some(x => x.lv === EX_LV[nx])) { exPlBlock(E, st, nx); exPut(st); exPlShow(); return; }
  st.fin = Date.now(); exPut(st);
  const r = exPlLevel(st), X = exS();
  X.pl = { at: st.fin, lv: r.lv, plus: r.plus, n: st.blocks.reduce((s, x) => s + x.ids.length, 0), mins: Math.max(1, Math.round((st.fin - st.started) / 60000)), sc: Object.fromEntries(st.blocks.map(x => [EX_LV[x.lv], x.sc])) };
  X.plh = (Array.isArray(X.plh) ? X.plh : []).concat([{ at: st.fin, lv: r.lv, plus: r.plus }]).slice(-10);
  save(); track('ex', { a: 'end', k: E.id, lv: r.lv + (r.plus ? '+' : ''), n: X.pl.n });
  Store.set(exLastKey(E.id), st); exDrop(E.id);
  exPlResult();
}
/** рівень: найвищий складений блок; «+» — наступний рівень майже (4 з 8) */
function exPlLevel(st) {
  const res = {}; st.blocks.forEach(x => { res[x.lv] = x; });
  let top = -1; EX_LV.forEach((_, k) => { if (res[k] && res[k].sc >= EX_OKN) top = Math.max(top, k); });
  const nx = res[top + 1], plus = !!(nx && nx.sc >= EX_OKN - 1 && nx.sc < EX_OKN);
  return { top, lv: top >= 0 ? EX_LV[top] : '', plus, res };
}
const exPlWord = (sc, n) => sc >= n - 1 ? 'впевнено' : sc >= EX_OKN ? 'так' : sc >= EX_OKN - 1 ? 'майже' : 'ще ні';
function exPlResult() {
  const { E, st } = EX; EX.mode = 'res';
  const r = exPlLevel(st), name = r.lv ? r.lv + (r.plus ? '+' : '') : 'A0';
  const lines = st.blocks.slice().sort((a, b) => a.lv - b.lv).map(b => EX_LV[b.lv] + ': ' + exPlWord(b.sc, b.ids.length) + ' (' + (Number.isInteger(b.sc) ? b.sc : b.sc.toFixed(1).replace('.', ',')) + ' з ' + b.ids.length + ')');
  const goal = r.top < EX_LV.length - 1 ? EX_LV[r.top + 1] : null;
  /* теми з помилками: рівні до наступного за результатом */
  const T = {};
  st.blocks.filter(b => b.lv <= r.top + 1).forEach(b => b.ids.forEach(id => { const q = E.items.find(x => x.id === id); if (!q) return; const sc = exScore(q, st.ans[id]); if (sc >= 1) return;
    const key = q.k === 'r' ? 'Читання' : q.k === 'l' ? 'Аудіювання' : q.tp || 'Інше'; const t = T[key] = T[key] || { tp: key, lv: b.lv, n: 0, l: q.k === 'r' || q.k === 'l' ? '' : q.l || '', k: q.k }; t.n++; t.lv = Math.min(t.lv, b.lv); }));
  const weak = Object.values(T).sort((a, b) => a.lv - b.lv || b.n - a.n).slice(0, 6);
  const scale = h('div', { class: 'ex-scale', 'aria-label': 'Шкала рівнів' }, EX_LV.map((lv, k) => { const b = r.res[k]; return h('span', { class: k === r.top ? 'me' : k < r.top ? 'ok' : b && b.sc >= EX_OKN - 1 && k === r.top + 1 ? 'near' : '' }, lv); }));
  const body = h('div', { class: 'ex-in' },
    h('div', { class: 'ex-verdict' }, h('span', { class: 'kicker' }, 'Твій рівень зараз'), h('div', { class: 'big g' }, name),
      h('p', { class: 'muted small' }, (r.top < 0 ? 'Поки що до A1. ' : '') + lines.join(' · ') + (r.plus && goal ? '. До ' + goal + ' лишилось небагато.' : '.'))),
    scale,
    weak.length ? h('div', { class: 'card', style: 'gap:4px' }, h('h3', { style: 'margin-bottom:4px' }, goal ? 'Що підтягнути до ' + goal : 'Що підтягнути'),
      weak.map(t => { const L = t.l && C.lessons[t.l]; const dest = L ? 'lesson-' + L.id : t.k === 'r' || t.k === 'l' ? 'txt' : null;
        return h('div', { class: 'rvrow' }, h('span', { class: 'rvdot ' + (t.lv <= r.top ? 'r' : 'y') }), h('div', { class: 'nm' }, h('div', { class: 'b' }, t.tp), h('div', { class: 'tiny muted' }, L ? (L.track === 'g' ? 'урок ' : 'лексика ') + L.num : t.k === 'r' ? 'Тексти → читання' : t.k === 'l' ? 'Тексти → на слух' : 'рівень ' + EX_LV[t.lv])),
          dest ? h('button', { class: 'btn ghost small', type: 'button', onclick: () => exHide(() => go(dest)) }, 'Відкрити') : null); })) : null,
    h('p', { class: 'small muted' }, 'Тест можна пройти знову будь-коли: завдання щоразу інші.'));
  const mins = Math.max(1, Math.round(((st.fin || Date.now()) - st.started) / 60000)), n = st.blocks.reduce((s, x) => s + x.ids.length, 0);
  exFrame(exTop('Визначення рівня · результат', n + ' ' + plural(n, 'завдання', 'завдання', 'завдань') + ' · ' + mins + ' хв'), body,
    exFoot(h('button', { class: 'btn ghost small', type: 'button', onclick: () => exReview(E, st) }, 'Переглянути відповіді'), h('span', { class: 'grow' }), h('button', { class: 'btn small', type: 'button', onclick: () => exHide(() => go('review')) }, 'Готово')));
}
function exPlIntro(E) {
  const sv = exSaved(E.id);
  if (sv && !sv.fin) { exPlStart(E); return; }
  dialog('Визначити рівень', h('div', { class: 'col', style: 'gap:10px' },
    h('p', { style: 'margin:0' }, 'Тест від A1 до C1. Починаємо з A2: якщо виходить, завдання стають складнішими, якщо ні — простішими.'),
    h('ul', { class: 'small', style: 'margin:0;padding-left:20px;display:flex;flex-direction:column;gap:4px' },
      h('li', null, '16–32 завдання, приблизно 15–25 хвилин, без таймера'),
      h('li', null, 'Правильні відповіді — у кінці, не після кожного завдання'),
      h('li', null, 'Граматика, слова, короткі тексти' + (exTts() ? ' і записи на слух' : '')),
      h('li', null, 'Не знаєш — натисни «Не знаю», не вгадуй')),
    !exTts() ? h('p', { class: 'small muted', style: 'margin:0' }, 'На цьому пристрої немає словацького голосу, тож завдань на слух не буде.') : null),
    [['Почати', () => exPlStart(E, true)], ['Пізніше', () => { }, 'ghost']]);
}
/** «Мій прогрес»: рівень за тестом і найкращий пробний B1 (лише якщо вже проходив) */
function exProgCard() {
  const X = S && S.ex && typeof S.ex === 'object' ? S.ex : null; if (!X) return null;
  const pl = X.pl, b1 = Object.entries(X.b1 && typeof X.b1 === 'object' ? X.b1 : {}).filter(([, v]) => v && Number.isFinite(v.best)).sort((a, b) => b[1].best - a[1].best);
  const H = orHist(); if (!pl && !b1.length && !H.length) return null;
  const vn = id => (C.exams && C.exams[id] ? exVar(C.exams[id]) : id), lvOf = id => (C.exams && C.exams[id] ? exLv(C.exams[id]) : 'B1');
  return h('div', { class: 'card', style: 'gap:8px' }, h('div', { class: 'spread' }, h('h3', null, 'Рівень'), h('a', { class: 'tiny b', href: '#review' }, 'Великі тести →')),
    pl ? h('div', { class: 'exlast small' }, h('span', { class: 'muted' }, 'Тест рівня:'), h('span', { class: 'exlvl' }, pl.lv ? pl.lv + (pl.plus ? '+' : '') : 'A0'), h('span', { class: 'tiny muted' }, fmtDate(dstr(new Date(pl.at))))) : null,
    ['A2', 'B1'].map(lv => { const a = b1.filter(([id]) => lvOf(id) === lv); return a.length ? h('div', { class: 'exlast small' }, h('span', { class: 'muted' }, 'Пробний ' + lv + ':'), h('b', null, 'найкраще ' + a[0][1].best + '%'), h('span', { class: 'tiny muted' }, vn(a[0][0]) + (a.some(([, v]) => v.passed) ? ' · ' + lv + ' є ✓' : ''))) : null; }),
    H.length ? h('div', { class: 'exlast small' }, h('span', { class: 'muted' }, 'Говоріння:'), h('b', null, 'остання оцінка ' + H[H.length - 1].p + ' з 20'), h('span', { class: 'tiny muted' }, 'відповідей: ' + H.length)) : null);
}
/** блок «Великі тести» вгорі «Контрольних» */
function exHub() {
  const P = exPlaceDoc(), B = exB1Docs(); if (!P && !B.length) return null;
  const X = exS(), cards = [];
  if (P) {
    const sv = exSaved(P.id), pl = X.pl;
    cards.push(h('div', { class: 'card excard' }, h('div', { class: 'hd' }, h('span', { class: 'ico v', style: 'font-weight:900;font-size:14px' }, 'A–C'),
      h('div', { class: 'col grow', style: 'gap:4px' }, h('h3', null, 'Визначити рівень'), h('p', { class: 'small muted' }, 'Від A1 до C1. Завдання підлаштовуються під твої відповіді: правильно — складніше, неправильно — простіше.'))),
      h('div', { class: 'meta' }, h('span', null, '16–32 завдання'), h('span', null, '~20 хв'), h('span', null, 'без таймера')),
      pl && pl.lv != null ? h('div', { class: 'exlast small' }, h('span', { class: 'muted' }, 'Останній результат:'), h('span', { class: 'exlvl' }, pl.lv ? pl.lv + (pl.plus ? '+' : '') : 'A0'), h('span', { class: 'tiny muted' }, fmtDate(dstr(new Date(pl.at)))),
        Store.get(exLastKey(P.id), null) ? h('button', { class: 'link tiny', type: 'button', style: 'min-height:0;padding:2px 0', onclick: () => { EX = { E: P, st: Store.get(exLastKey(P.id), null), mode: 'res' }; exPlResult(); } }, 'Підсумок') : null) : null,
      h('button', { class: 'btn small', style: 'align-self:flex-start', type: 'button', onclick: () => exPlIntro(P) }, sv && !sv.fin ? 'Продовжити тест' : pl ? 'Пройти ще раз' : 'Пройти тест')));
  }
  const vrow = E => {
    const sv = exSaved(E.id), r = X.b1[E.id], last = Store.get(exLastKey(E.id), null);
    const nd = sv ? E.parts.filter(p => sv.parts[p.k] && sv.parts[p.k].done).length : 0;
    const sub = sv ? (nd ? 'Здано частин: ' + nd + ' з ' + E.parts.length : 'Почато') : r ? 'найкраще: ' + r.best + '%' + (r.passed ? ' · ' + exLv(E) + ' є ✓' : '') + (r.tries > 1 ? ' · спроб: ' + r.tries : '') : 'Ще не проходив(-ла)';
    return h('div', { class: 'exvar' }, h('div', { class: 'nm' }, h('b', null, exVar(E).replace(/^в/, 'В')), h('div', { class: 'tiny muted' }, sub),
      !sv && last && last.fin ? h('button', { class: 'link tiny', type: 'button', style: 'min-height:0;padding:2px 0', onclick: () => { EX = { E, st: last, mode: 'res' }; exB1Finish(); } }, 'Останній підсумок') : null),
      h('button', { class: 'btn small' + (r && !sv ? ' ghost' : ''), type: 'button', onclick: () => exB1Start(E) }, sv ? 'Продовжити' : r ? 'Ще раз' : 'Почати'));
  };
  const dur = E => exDur(E.parts.reduce((a, p) => a + p.min, 0));
  ['A2', 'B1'].forEach(lv => { const D = B.filter(E => exLv(E) === lv); if (!D.length) return; const np = Math.max(...D.map(E => E.parts.length));
    cards.push(h('div', { class: 'card excard' }, h('div', { class: 'hd' }, h('span', { class: 'ico g', style: 'font-weight:900' }, lv),
      h('div', { class: 'col grow', style: 'gap:4px' }, h('h3', null, 'Пробний ' + lv), h('p', { class: 'small muted' }, 'Як справжній іспит: читання, аудіювання, граматика й лексика, письмо' + (np > 4 ? ', говоріння' : '') + '. Кожна частина з таймером.'))),
      h('div', { class: 'meta' }, h('span', null, np + ' ' + plural(np, 'частина', 'частини', 'частин')), h('span', null, dur(D[0])), h('span', null, 'можна по частинах')),
      h('div', null, D.map(vrow)))); });
  if (prepOn()) { const w = wkState(); cards.push(h('div', { class: 'card excard' }, h('div', { class: 'hd' }, h('span', { class: 'ico o', html: I.check }),
    h('div', { class: 'col grow', style: 'gap:4px' }, h('h3', null, 'Підготовка до тесту'), h('p', { class: 'small muted' }, 'Одне завдання на тиждень, дати вступу, документи й результати за навичками.'))),
    h('div', { class: 'meta' }, h('span', null, 'зроблено ' + w.done + ' з ' + w.ws.length), w.next ? h('span', null, 'далі: ' + w.next.title) : null),
    h('a', { class: 'btn small', style: 'align-self:flex-start', href: '#prep' }, 'Відкрити'))); }
  return h('div', { class: 'col', style: 'gap:12px' }, h('h2', { style: 'margin-top:4px' }, 'Великі тести'), h('div', { class: 'exgrid' }, cards));
}
VIEWS.review = main => {
  const hub = exHub();
  const infos = RV_BLOCKS.map(b => [b, rvInfo(b)]);
  const passed = infos.filter(([, i]) => i.status === 'pass').length, waiting = infos.filter(([, i]) => i.status === 'open' || i.status === 'retry').length;
  const weak = Object.entries(S.rtopic && typeof S.rtopic === 'object' ? S.rtopic : {}).filter(([k, t]) => t && typeof t === 'object' && Number.isFinite(t.p) && t.p < RV_WEAK && C.lessons[String(k).split(':')[0]]).sort((x, y) => x[1].p - y[1].p);
  const where = rvWhere;
  const redoneAfter = (k, at) => { const [id, dn] = k.split(':'); if (!dn) return false; const v = S.done[id + ':' + dn]; return v && v >= dstr(new Date(at)); };
  const chip = (i) => i.status === 'pass' ? h('span', { class: 'rvchip ok' }, '✓ ' + i.r.best + '%') : i.status === 'retry' ? h('span', { class: 'rvchip mid' }, i.r.best + '% · ще раз') : i.status === 'open' ? h('span', { class: 'rvchip go' }, 'Відкрито') : h('span', { class: 'rvchip lock', 'aria-label': 'Закрито' }, '🔒');
  const card = ([b, i]) => {
    const sv = i.open && savedSession(rvKey(b.n));
    const tops = [...new Set(b.g.map(n => C.lessons[lid('g', n)]).filter(Boolean).flatMap(L => L.days.filter(d => d.kind !== 'review' && !/^(Повторення|Текст і нові слова)/.test(d.title || '')).map(d => d.title)))].slice(0, 5);
    return h('div', { class: 'card rvcard' + (i.open ? '' : ' lock') },
      h('div', { class: 'rvhead' }, h('h3', null, 'Контрольна ' + b.n), chip(i)),
      h('div', null, h('span', { class: 'kicker' }, 'Уроки ' + rvRange(b)), h('div', { class: 'b' }, b.t)),
      tops.length ? h('div', { class: 'rvtopics' }, tops.join(' · ')) : null,
      !i.open ? h('div', { class: 'col', style: 'gap:6px' },
        i.missing ? null : h('div', { class: 'rvbar', role: 'progressbar', 'aria-valuenow': i.done, 'aria-valuemax': i.total }, h('i', { style: 'width:' + Math.round(100 * i.done / Math.max(1, i.total)) + '%' })),
        h('span', { class: 'tiny muted' }, i.missing ? 'Відкриється, коли уроки ' + rvRange(b) + ' з\'являться на платформі' : (onCourse() ? 'Відкриється, коли курс перейде на урок ' + (b.g[b.g.length - 1] + 1) + ' або коли пройдеш уроки ' + rvRange(b) + ' тут: ' : 'Відкриється, коли пройдеш уроки ' + rvRange(b) + ': ') + i.done + ' з ' + i.total + ' днів'),
        CLOUD && isAdmin() && !i.missing ? h('button', { class: 'link tiny', style: 'align-self:flex-start;min-height:0;padding:2px 0', onclick: () => rvStartDialog(b) }, 'Відкрити все одно (бачиш лише ти)') : null)
        : h('div', { class: 'row wrap', style: 'gap:8px;margin-top:2px;align-items:center' },
          h('button', { class: 'btn small' + (i.status === 'pass' && !sv ? ' ghost' : ''), onclick: () => rvStartDialog(b) }, sv ? 'Продовжити (' + sv.done + ' з ' + sv.total + ')' : i.status === 'open' ? 'Почати' : 'Пройти ще раз'),
          i.r ? h('span', { class: 'tiny muted' }, 'найкраще: ' + i.r.best + '%' + (i.r.tries > 1 ? ' · спроб: ' + i.r.tries : '')) : null));
  };
  main.append(h('div', { class: 'stack' },
    h('h1', null, 'Контрольні'),
    hub ? h('p', { class: 'muted' }, 'Великі тести показують твій рівень загалом. Короткі контрольні за уроками перевіряють, чи теми лишилися в голові через тижні.') : null,
    hub, hub ? h('h2', { style: 'margin-top:6px' }, 'Контрольні за уроками') : null,
    h('p', { class: 'muted' }, 'Короткі контрольні на 15–20 хвилин: перевіряють, чи тема лишилася в голові через тижні. Кожна відкривається, коли курс уже пройшов її уроки або коли ти пройшов їх тут.'),
    h('div', { class: 'rvsum' },
      h('div', { class: 't' }, h('b', null, passed + ' з ' + RV_BLOCKS.length), h('span', { class: 'tiny muted' }, 'зараховано')),
      h('div', { class: 't' }, h('b', null, String(waiting)), h('span', { class: 'tiny muted' }, waiting === 1 ? 'чекає на тебе' : 'чекають на тебе')),
      h('div', { class: 't' }, h('b', null, String(weak.length)), h('span', { class: 'tiny muted' }, 'слабкі теми'))),
    weak.length ? h('div', { class: 'card' }, h('h2', { style: 'margin:0 0 4px' }, 'Варто підтягнути'),
      h('p', { class: 'small muted', style: 'margin:0 0 6px' }, 'Теми, де в контрольних найбільше помилок. Перепройди день уроку, де їх розбирали, — і спробуй контрольну ще раз.'),
      weak.length > 6 ? h('p', { class: 'tiny muted', style: 'margin:0 0 4px' }, 'Показано 6 найслабших з ' + weak.length + '.') : null,
      h('div', { class: 'rvweak' }, weak.slice(0, 6).map(([k, t]) => redoneAfter(k, t.at)
        ? h('div', { class: 'rvrow' }, h('span', { class: 'rvdot g' }), h('div', { class: 'nm' }, h('div', { class: 'b' }, t.name || k), h('div', { class: 'tiny muted' }, where(k) + ' · перепройдено — тепер спробуй контрольну ' + t.n + ' ще раз')), h('span', { class: 'rvpct ' + rvCls(t.p) }, t.p + '%'))
        : rvTopicRow(k, t.name || k, where(k) + ' · контрольна ' + t.n, t.p, () => rvRedo(k))))) : null,
    h('div', { class: 'rvgrid' }, infos.map(card))));
};
/** сторінка «ШІ-помічник»: що вміє, чим корисний, як користуватися */
VIEWS.ai = main => {
  const on = aiOn();
  const feat = (ic, col, title, text, where, href) => h('div', { class: 'card aifeat' },
    h('div', { class: 'row', style: 'gap:10px;align-items:center' }, h('span', { class: 'ico ' + col, html: I[ic] }), h('h3', null, title)),
    h('p', { class: 'small', style: 'margin:0' }, rich(text)),
    h('p', { class: 'tiny muted', style: 'margin:auto 0 0' }, href ? h('a', { href }, where) : where));
  const plus = t => h('li', null, h('span', { class: 'aiok', html: I.check }), h('span', null, rich(t)));
  main.append(h('div', { class: 'stack', style: 'max-width:900px' },
    h('div', { class: 'card aihero' },
      h('div', { class: 'row', style: 'gap:14px;align-items:center' }, h('span', { class: 'ico g aibig', html: I.spark }),
        h('div', { class: 'col', style: 'gap:4px;min-width:0' }, h('h1', { style: 'margin:0' }, 'ШІ-помічник'),
          h('span', { class: 'chip ' + (on ? 'aion' : '') }, on ? '● Увімкнено' : '○ Зараз вимкнено'))),
      h('p', { style: 'margin:0' }, rich('Розумний помічник прямо у вправах. Пояснює помилки, перевіряє твої переклади й тексти та відповідає на питання про словацьку — **українською й простими словами**.')),
      on ? null : h('p', { class: 'small muted', style: 'margin:0' }, 'Коли Діма його ввімкне, на платформі з\'являться кнопки з зірочкою ✦.')),
    h('h2', null, 'Що він уміє'),
    h('div', { class: 'aigrid' },
      feat('redo', 'o', 'Пояснює помилки', 'Помилився у вправі? Натисни **«Пояснити · ШІ»** під відповіддю — і дізнаєшся, чому правильно саме так і яке правило тут працює.', 'У будь-якій вправі, після помилки'),
      feat('check', 'g', 'Перевіряє твій варіант', 'Переклав речення інакше, ніж у ключі? **«Перевірити мій варіант · ШІ»** скаже, чи твій переклад теж правильний. Якщо так — його зараховано.', 'У завданнях на переклад речень'),
      feat('book', 'v', 'Перекладає нові слова', 'Натисни на незнайоме слово в реченні чи тексті. Якщо перекладу ще немає — **«Перекласти · ШІ»**. Переклад з\'явиться одразу й збережеться для всіх.', 'Будь-яке слово у вправах і текстах'),
      feat('camera', 'g', 'Допомагає з домашкою', 'Додай скрін вправи з підручника. ШІ не дасть готових відповідей, а **підкаже крок за кроком**, де помилка й чому. Розмови зберігаються, до них можна повернутися.', '«Домашка» →', '#hw'),
      feat('pen', 'g', 'Допомагає з текстами', 'ШІ перевірить твій текст: виправить помилки й пояснить кожну. А якщо не знаєш, з чого почати, — **«Допоможи написати»** підкаже ідею та приклад.', '«Тренажери» → «Письмо» →', '#texts'),
      feat('chat', 'v', 'Відповідає на питання', 'Коли «v», а коли «vo»? Чому «v obchode», але «na trhu»? Питай про граматику й слова — пояснить з прикладами.', 'У «Шпаргалках» або тут, нижче ↓')),
    h('div', { class: 'card' }, h('h2', null, 'Чим він корисний'),
      h('ul', { class: 'aiplus' },
        plus('**Відповідь за кілька секунд** — коли завгодно, не треба чекати заняття.'),
        plus('**Пояснює, а не просто каже «неправильно»** — так правило запам\'ятовується набагато краще.'),
        plus('**Зараховує правильні варіанти**, яких немає в ключі, — менше несправедливих помилок.'),
        plus('**Говорить українською**, а приклади дає словацькою з правильною діакритикою.'),
        plus('**Знає наш рівень** (A1–B1) і не вантажить зайвою теорією.'),
        plus('**Поповнює словник для всіх**: якщо ти переклав нове слово, інші вже бачитимуть його переклад.'))),
    h('div', { class: 'card' }, h('h2', null, 'Як користуватися з розумом'),
      h('ul', { class: 'small', style: 'margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px' },
        h('li', null, rich('**Спершу спробуй сам.** ШІ найкорисніший, коли пояснює твою власну помилку, а не підказує наперед.')),
        h('li', null, rich('**ШІ теж іноді помиляється.** Якщо пояснення здається дивним — перепитай у викладачки або натисни прапорець «Повідомити про проблему».')),
        h('li', null, rich('**Не пиши особистого.** ШІ бачить лише те, що ти надсилаєш кнопкою з зірочкою: завдання, свою відповідь, текст чи фото вправи. Платформа зберігає лише розмови з «Домашки»: їх бачиш тільки ти й можеш видалити.')))),
    on ? aiAskCard() : null,
    CLOUD && isAdmin() ? h('p', { class: 'small muted' }, 'Для тебе як адміна: ', h('a', { href: '#more' }, 'налаштування ШІ'), ' · ', h('a', { href: '#aitools' }, 'словник і перевірка уроків'), '.') : null));
};
/** адмін: сильніша модель для уточнення мовлення й усної оцінки (вибір лежить у воркері, у KV) */
function sttProRow() {
  const b = h('button', { class: 'btn small ghost', type: 'button', style: 'white-space:nowrap;flex:none', disabled: true, onclick: async () => { b.disabled = true;
    try { const tok = await window.Cloud.idToken(), r = await fetch(AI.url.replace(/\/$/, '') + '/stt', { method: 'POST', headers: { authorization: 'Bearer ' + tok, 'content-type': 'text/plain' }, body: JSON.stringify({ pro: STTPRO ? 0 : 1 }) }), k = await r.json(); if (!k.ok) throw new Error(k.error); STTPRO = !!k.pro; toast(STTPRO ? 'Говоріння оцінює Claude Sonnet' : 'Говоріння оцінює Claude Haiku'); }
    catch (e) { toast(e.message === 'no-kv' ? 'Щоб запам\'ятати вибір, прив\'яжи до воркера KV з назвою NOTIFY_CACHE' : 'Не вдалося зберегти вибір'); } b.disabled = false; draw(); } });
  const draw = () => { b.textContent = STTPRO ? 'Точніша: так' : 'Точніша: ні'; b.classList.toggle('ghost', !STTPRO); b.setAttribute('aria-pressed', STTPRO ? 'true' : 'false'); };
  const row = h('div', { class: 'spread wrap', style: 'gap:8px', hidden: true }, h('div', { class: 'col grow', style: 'gap:0;min-width:200px;flex:1 1 200px' }, h('span', { class: 'small b' }, 'Модель для говоріння'), h('span', { class: 'tiny muted' }, 'Точніша (Sonnet замість Haiku) краще відновлює недочуті слова й пояснює помилки, але її токени у 20 разів дорожчі. Витрати видно в «Аналітиці».')), b);
  draw(); if (aiOn()) aiCall('ping', {}).then(j => { STT = !!j.stt; STTV = j.sttv || 1; STTPRO = !!j.pro; if ((j.sttv || 1) < 3 || j.provider !== 'claude') return; row.hidden = false; b.disabled = false; draw(); }, () => { });
  return row;
}
/** картка «ШІ-помічник» у «Налаштуваннях» */
function aiSettingsCard() {
  if (!CLOUD) return null;
  if (!isAdmin()) return aiOn() ? h('div', { class: 'card' }, h('div', { class: 'row', style: 'gap:8px;align-items:center' }, h('span', { class: 'ico g', html: I.spark }), h('h2', null, 'ШІ-помічник')),
    h('p', { class: 'small', style: 'margin:0' }, 'Увімкнено. Пояснює помилки, перевіряє твій варіант перекладу, допомагає з текстами, перекладає нові слова. ', h('a', { href: '#ai' }, 'Докладніше')),
    AI.used != null ? h('p', { class: 'tiny muted', style: 'margin:0' }, 'Сьогодні запитів: ' + AI.used + ' з ' + AI.limit) : null) : null;
  const url = h('input', { class: 'txt', value: AI.url || '', placeholder: 'https://назва.твій-акаунт.workers.dev', 'aria-label': 'Адреса воркера', autocomplete: 'off', style: 'max-width:440px' });
  const lim = h('input', { class: 'txt', type: 'number', min: '0', max: '1000', value: String(AI.limit ?? 40), 'aria-label': 'Ліміт на людину на день', style: 'max-width:120px' });
  const saveAi = o => window.Cloud.saveAi(Object.assign({ on: AI.on, url: AI.url, limit: AI.limit }, o)).then(() => toast('Збережено'), e => toast('Не вдалося: ' + (e.code || e.message) + (e.code === 'permission-denied' ? ' — онови правила Firestore' : '')));
  const okUrl = v => /^https:\/\/[a-z0-9.-]+\.workers\.dev\/?$/i.test(v);
  return h('div', { class: 'card' },
    h('div', { class: 'spread wrap', style: 'gap:8px' }, h('div', { class: 'row', style: 'gap:8px;align-items:center' }, h('span', { class: 'ico g', html: I.spark }), h('h2', null, 'ШІ-помічник')),
      h('button', { class: 'btn small' + (AI.on ? '' : ' ghost'), 'aria-pressed': AI.on ? 'true' : 'false', onclick: () => { if (!AI.on && !okUrl(AI.url || '')) { toast('Спершу збережи адресу воркера'); return; } saveAi({ on: !AI.on }); } }, AI.on ? 'Працює: так' : 'Працює: ні')),
    h('p', { class: 'small muted', style: 'margin:0' }, 'Вимикаєш — у всіх зникають кнопки ШІ, решта платформи працює як завжди.'),
    h('label', { class: 'small b' }, 'Адреса воркера'), h('div', { class: 'row wrap', style: 'gap:8px' }, url, h('button', { class: 'btn ghost small', onclick: () => { const v = url.value.trim(); if (!okUrl(v)) { toast('Адреса має бути на кшталт https://…workers.dev'); return; } saveAi({ url: v.replace(/\/$/, '') }); } }, 'Зберегти')),
    h('label', { class: 'small b' }, 'Запитів на людину на день (на тебе ліміт не діє)'), h('div', { class: 'row wrap', style: 'gap:8px' }, lim, h('button', { class: 'btn ghost small', onclick: () => saveAi({ limit: Math.max(0, Math.min(1000, parseInt(lim.value, 10) || 0)) }) }, 'Зберегти')),
    sttProRow(),
    h('div', { class: 'row wrap', style: 'gap:8px' },
      h('button', { class: 'btn ghost small', disabled: !aiOn(), onclick: async e => { const b = e.currentTarget; b.disabled = true; try { const j = await aiCall('ping', {}); STT = !!j.stt; STTV = j.sttv || 1; STTPRO = !!j.pro; toast('Працює: ' + j.provider + (j.model ? ' · ' + j.model : '') + ' · розпізнавання голосу: ' + (j.stt ? 'є' : 'немає прив\'язки AI у воркері')); } catch (er) { toast(er.message); } b.disabled = false; } }, 'Перевірити зв\'язок'),
      h('button', { class: 'btn ghost small', disabled: !AI.url, onclick: async e => {
        const b = e.currentTarget; b.disabled = true;
        try { const tok = await window.Cloud.idToken(); const r = await fetch(AI.url.replace(/\/$/, '') + '/check', { headers: { authorization: 'Bearer ' + tok } }); const t = await r.text();
          dialog('Діагностика воркера', h('pre', { class: 'small', style: 'white-space:pre-wrap;word-break:break-word;max-height:60vh;overflow:auto;margin:0;font-family:inherit' }, t.slice(0, 20000)), [['Закрити', () => { }, 'ghost']]); }
        catch (er) { toast('Воркер не відповів: перевір адресу'); }
        b.disabled = false; } }, 'Діагностика воркера'),
      h('a', { class: 'btn ghost small', href: '#aitools' }, 'Словник і перевірка уроків')));
}

/* =====================================================================
   НОВА ВЕРСІЯ. Файли й так завжди беруться свіжі з мережі, але застосунок, що висить у фоні,
   не перезавантажується. Тож час від часу дивимось на index.html сайту: якщо там новий app.js?v=…,
   показуємо плашку. Під час вправи — не заважаємо: плашка з'явиться після сесії.
   ===================================================================== */
const SCRIPT_V = (() => { const el = document.querySelector('script[src*="app.js"]'); const m = el && (el.getAttribute('src') || '').match(/[?&]v=([^&]+)/); return m ? m[1] : ''; })();
const UPD = { at: 0, ready: '', off: 0 };
async function checkUpdate(force) {
  if (!SCRIPT_V || UPD.ready || (navigator.onLine === false)) return false;
  if (!force && Date.now() - UPD.at < 10 * 60000) return false;
  UPD.at = Date.now();
  try {
    const r = await fetch('index.html', { cache: 'no-store' }); if (!r.ok) return false;
    const m = (await r.text()).match(/app\.js\?v=([^"'&\s>]+)/);
    if (m && m[1] !== SCRIPT_V) { UPD.ready = m[1]; track('upd', { a: 'seen', from: SCRIPT_V, to: m[1] }); showUpdate(); return true; }
  } catch (e) { }
  return false;
}
function showUpdate() {
  if (!UPD.ready || $('#upd') || !PROFILE || !$('#player').hidden || ONB) return;
  if (UPD.off && Date.now() - UPD.off < 60 * 60000) return;
  const later = h('button', { class: 'btn ghost small', onclick: () => { UPD.off = Date.now(); bar.remove(); track('upd', { a: 'later' }); } }, 'Пізніше');
  const now = h('button', { class: 'btn small', onclick: () => applyUpdate(now) }, 'Оновити');
  const bar = h('div', { id: 'upd', role: 'status', 'aria-live': 'polite' },
    h('div', { class: 'upd-t' }, h('b', null, 'Доступна нова версія'), h('span', { class: 'small muted' }, 'Кілька секунд — прогрес збережеться.')),
    h('div', { class: 'row', style: 'gap:6px;flex:none' }, later, now));
  document.body.append(bar);
}
async function applyUpdate(btn) {
  if (btn) { btn.disabled = true; btn.textContent = 'Оновлюю…'; }
  track('upd', { a: 'apply', to: UPD.ready });
  try { localStorage.setItem('sk.updFrom', APP_VERSION); } catch (e) { }
  /* усе незбережене — в чергу бази (вона переживає перезавантаження) і в цей браузер */
  try { if (PROFILE && S && !noSave()) Store.set('p.' + PROFILE, S); if (cloudT) pushCloud(); if (SLOT_Q.size) slotFlush(); flushAn(); } catch (e) { }
  let gone = false; const go = () => { if (!gone) { gone = true; location.reload(); } };
  try { const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (reg) reg.update().catch(() => { }); } catch (e) { }
  setTimeout(go, 1200);
}
/** після оновлення — коротко сказати, що вийшло */
function updDone() {
  let from = null; try { from = localStorage.getItem('sk.updFrom'); localStorage.removeItem('sk.updFrom'); } catch (e) { }
  if (from && from !== APP_VERSION) { toast('Оновлено до версії ' + APP_VERSION); track('upd', { a: 'done', from, to: APP_VERSION }); }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { checkUpdate(); showUpdate(); } });
window.addEventListener('online', () => checkUpdate(true));
setInterval(() => { if (document.visibilityState === 'visible') checkUpdate(); }, 15 * 60000);

/* =====================================================================
   ЗНАЙОМСТВО: один раз при першому вході нового учасника (кроки: вітання, урок, нагадування, застосунок і озвучка).
   Повторно — з «Довідки». Позначка S.news.onb синхронізується між пристроями.
   ===================================================================== */
let INSTALL_EVT = null, ONB = null;
const isStandalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); INSTALL_EVT = e; if (ONB) ONB.draw(); else if (PROFILE && ROUTE === 'more' && $('#player').hidden) render(); });
window.addEventListener('appinstalled', () => { INSTALL_EVT = null; track('onb', { a: 'installed' }); if (ONB) ONB.draw(); });
function installApp(after) {
  const ev = INSTALL_EVT; if (!ev) return; INSTALL_EVT = null;
  try { ev.prompt(); ev.userChoice.then(c => { track('onb', { a: 'install', ok: c && c.outcome === 'accepted' ? 1 : 0 }); if (after) after(); }).catch(() => { if (after) after(); }); } catch (e) { if (after) after(); }
}
const onbNeeded = () => CLOUD && S && !(S.news && S.news.onb) && !Object.keys(S.sessions || {}).length && !Object.keys(S.done || {}).length && !Object.keys(S.cards || {}).length;
function onboarding(again) {
  if (ONB) return;
  closeDialog();
  /* крок про ШІ — лише коли він увімкнений (налаштування може прийти, поки людина на першому кроці) */
  const mkSteps = () => ['hello'].concat(aiOn() ? ['ai'] : [], ['focus'], !again && S.nb && !S.nb.asked ? [] : ['notif'], ['app']);
  let steps = mkSteps();
  let i = 0, pick = !again && onCourse() ? courseNum() : focusNum(), other = false;
  const ov = h('div', { id: 'onb', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'onb-h' });
  const box = h('div', { class: 'onb-box' }); ov.append(box);
  document.body.append(ov); document.body.classList.add('onb-open');
  track('onb', { a: again ? 'again' : 'start' });
  const keys = e => { if (e.key === 'Escape' && !$('#dlg')) { e.preventDefault(); close('skip'); } };
  document.addEventListener('keydown', keys);
  function close(how) {
    track('onb', { a: again ? 'again_' + how : how, s: i + 1 });
    if (!(S.news && S.news.onb) && !again) { S.news = Object.assign({}, S.news, { onb: today(), wn: WN_VER }); save(); }
    else if (!(S.news && S.news.onb)) { S.news = Object.assign({}, S.news, { onb: today() }); save(); }
    document.removeEventListener('keydown', keys);
    ov.remove(); ONB = null; document.body.classList.remove('onb-open');
    if ($('#player').hidden) render();
  }
  const li = (ic, t, d) => h('li', null, h('span', { class: 'ico g', html: I[ic] }), h('div', null, h('b', null, t), h('div', { class: 'small muted' }, d)));
  const ok = (t, d) => h('div', { class: 'onb-ok' }, h('b', null, '✓ ' + t), d ? h('div', { class: 'small muted' }, d) : null);
  function draw() {
    if (i === 0) steps = mkSteps();
    const step = steps[i], primary = [];
    const nav = (label, fn) => { const b = h('button', { class: 'btn', onclick: fn || (() => { i++; draw(); }) }, label); primary.push(b);
      return h('div', { class: 'onb-nav' }, i ? h('button', { class: 'btn ghost', onclick: () => { i--; draw(); } }, 'Назад') : h('span'), b); };
    let c = [];
    if (step === 'hello') c = [
      h('div', { class: 'onb-emoji', 'aria-hidden': 'true' }, '👋'),
      h('h2', { id: 'onb-h' }, 'Вітаю, ' + (NAMES[PROFILE] || '') + '!'),
      h('p', { class: 'muted' }, 'Це тренажер словацької для нашого курсу. Коротко, як усе працює:'),
      h('ul', { class: 'onb-list' },
        li('home', 'Щодня — «Сесія на сьогодні»', '20–30 хвилин: картки, граматика й лексика твого уроку. Можна перервати й продовжити.'),
        li('redo', 'Помилки не губляться', 'Вони повертаються, поки не відповіси правильно.'),
        li('chat', 'Натисни на слово', 'Будь-яке словацьке слово в завданні — і побачиш переклад.'),
        li('cards', 'Усе зберігається', 'В акаунті Google: на телефоні й комп\'ютері той самий прогрес.')),
      nav('Далі')];
    else if (step === 'ai') c = [
      h('div', { class: 'onb-emoji', 'aria-hidden': 'true' }, '✨'),
      h('h2', { id: 'onb-h' }, 'Твій ШІ-помічник'),
      h('p', { class: 'muted' }, 'Тут є штучний інтелект. Він не робить завдання за тебе, а допомагає зрозуміти. Шукай кнопки з зірочкою:'),
      h('ul', { class: 'onb-list' },
        li('redo', 'Пояснює помилки', 'Під неправильною відповіддю — «Пояснити»: чому саме так і яке тут правило.'),
        li('check', 'Перевіряє твій варіант', 'Переклав інакше, ніж у ключі? ШІ скаже, чи це теж правильно, і зарахує.'),
        li('book', 'Перекладає нові слова', 'Натисни на слово без перекладу — «Перекласти · ШІ».'),
        li('pen', 'Допомагає з текстами', 'У «Моїх текстах» виправить помилки й пояснить кожну.'),
        li('chat', 'Відповідає на питання', 'Про граматику й слова — у «Шпаргалках».')),
      h('p', { class: 'small muted' }, 'Відповідає українською за кілька секунд. Іноді теж помиляється — важливе перепитуй у викладачки. Докладніше — у меню «ШІ-помічник».'),
      nav('Далі', () => { track('onb', { a: 'ai' }); i++; draw(); })];
    else if (step === 'focus') {
      const opts = [];
      if (onCourse() && courseNum() > 1) opts.push([courseNum(), 'Урок ' + courseNum(), 'Там зараз курс — вчитимешся разом із групою']);
      opts.push([1, 'Урок 1', 'З самого початку: повториш усе по черзі']);
      const isOther = other || !opts.some(o => o[0] === pick);
      const grid = h('div', { class: 'numgrid', hidden: !isOther }, Array.from({ length: 35 }, (_, n) => n + 1).map(n => h('button', { class: n === pick ? 'on' : '', 'aria-pressed': n === pick ? 'true' : 'false', onclick: () => { pick = n; other = true; draw(); } }, n)));
      const opt = (v, t, d) => h('button', { class: 'onb-opt' + (v === 'other' ? (isOther ? ' on' : '') : (!isOther && pick === v ? ' on' : '')), role: 'radio', 'aria-checked': (v === 'other' ? isOther : !isOther && pick === v) ? 'true' : 'false', onclick: () => { if (v === 'other') { other = true; } else { other = false; pick = v; } draw(); } }, h('b', null, t), h('span', { class: 'small muted' }, d));
      c = [h('h2', { id: 'onb-h' }, 'З якого уроку почнеш?'),
        h('p', { class: 'muted' }, '«Сесія на сьогодні» даватиме граматику й лексику з цього уроку. Інші уроки завжди відкриті в «Уроках», а змінити вибір можна будь-коли.'),
        h('div', { class: 'onb-opts', role: 'radiogroup', 'aria-label': 'Урок' }, opts.map(o => opt(...o)), opt('other', isOther ? 'Інший урок: ' + pick : 'Інший урок', 'Вибрати номер')), grid,
        nav('Далі', () => { if (S.focus !== pick) { S.focus = pick; if (savedSession('today')) resetSession('today'); save(); } track('onb', { a: 'focus', n: pick }); i++; draw(); })];
    } else if (step === 'notif') {
      const sup = pushSupported(), here = !!(NT.devices && NT.devices[DEV]), denied = sup && Notification.permission === 'denied';
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
      const what = 'Щоденне нагадування о ' + NT.daily + (onCourse() && NT.cls ? ', про заняття — за ' + NT.cls + ' хв' : '') + '.';
      let st;
      if (!sup) st = h('div', { class: 'note small' }, pushHint() + (IS_IOS && !isStandalone() ? ' Як це зробити — на наступному кроці.' : ''));
      else if (here) st = ok('Сповіщення увімкнено на цьому пристрої', what + ' Змінити — «Ще» → «Сповіщення».');
      else if (denied) st = h('div', { class: 'note small' }, 'Браузер заблокував сповіщення для цього сайту. Дозволь їх: значок біля адреси → Сповіщення → Дозволити. Потім «Ще» → «Сповіщення» → «Увімкнути тут».');
      else { const b = h('button', { class: 'btn wide', onclick: async () => { b.disabled = true; b.textContent = 'Вмикаю…'; await ntEnableHere(); track('onb', { a: 'notif', ok: NT.devices && NT.devices[DEV] ? 1 : 0 }); if (ONB) draw(); } }, 'Увімкнути сповіщення'); st = h('div', { class: 'col', style: 'gap:6px' }, b, h('span', { class: 'tiny muted', style: 'text-align:center' }, 'Браузер спитає дозвіл — натисни «Дозволити». ' + what)); }
      c = [h('div', { class: 'onb-emoji', 'aria-hidden': 'true' }, '🔔'), h('h2', { id: 'onb-h' }, 'Нагадування'),
        h('p', { class: 'muted' }, 'Платформа може нагадати про щоденну сесію' + (onCourse() ? ' і про заняття' : '') + '. Лише це, нічого зайвого. Якщо сесію вже пройдено, нагадування не прийде.'),
        st, nav(here || !sup || denied ? 'Далі' : 'Пізніше')];
    } else {
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), andr = /Android/.test(navigator.userAgent);
      let app;
      if (isStandalone()) app = ok('Ти вже відкрив платформу як застосунок');
      else if (INSTALL_EVT) app = h('div', { class: 'col', style: 'gap:8px' }, h('p', { class: 'small' }, 'Окрема іконка, весь екран і надійніші сповіщення.'), h('button', { class: 'btn ghost', onclick: () => installApp(() => { if (ONB) draw(); }) }, 'Встановити застосунок'));
      else app = h('div', { class: 'col', style: 'gap:6px' }, h('p', { class: 'small', style: 'margin:0' }, installHint()), ios ? h('p', { class: 'tiny muted', style: 'margin:0' }, 'Лише так на iPhone працюватимуть сповіщення.') : null);
      let voice;
      if (SK_VOICE) voice = h('div', { class: 'col', style: 'gap:8px' }, ok('Словацька озвучка є', 'Голос: ' + SK_VOICE.name + '. Кнопка динаміка озвучує слова й речення.'), h('button', { class: 'btn ghost small', style: 'align-self:flex-start', onclick: () => { if (!say('Ahoj! Vitaj na kurze slovenčiny.')) toast('Озвучку вимкнено в «Ще»'); } }, h('span', { class: 'row', style: 'gap:6px' }, icon('speak'), 'Послухати')));
      else if (!VOICE_READY && 'speechSynthesis' in window) voice = h('p', { class: 'small muted' }, 'Перевіряю, чи є словацький голос…');
      else voice = h('div', { class: 'col', style: 'gap:8px' }, h('div', { class: 'onb-no' }, h('b', null, 'На цьому пристрої немає словацького голосу'), h('div', { class: 'small muted' }, 'Без нього слова не озвучуватимуться. Встановити — 2 хвилини.')), h('button', { class: 'btn ghost small', style: 'align-self:flex-start', onclick: () => { close('done'); go('help-voice'); } }, 'Як встановити'));
      c = [h('h2', { id: 'onb-h' }, 'Останнє: застосунок і озвучка'),
        h('div', { class: 'onb-card' }, h('h3', null, 'Застосунок'), app),
        h('div', { class: 'onb-card' }, h('h3', null, 'Словацька озвучка'), voice),
        h('p', { class: 'small muted' }, 'Усе це є в «Довідці» — пункт меню зі знаком питання. Там же кнопка «Повідомити про проблему».'),
        nav(again ? 'Готово' : 'Почати навчання', () => close('done'))];
    }
    const dots = h('div', { class: 'onb-dots', 'aria-label': 'Крок ' + (i + 1) + ' з ' + steps.length }, steps.map((_, k) => h('i', { class: k === i ? 'on' : k < i ? 'done' : '' })));
    box.replaceChildren(h('div', { class: 'onb-top' }, dots, h('button', { class: 'link small', onclick: () => close('skip') }, again ? 'Закрити' : 'Пропустити')), h('div', { class: 'onb-body' }, ...c));
    box.scrollTop = 0;
    const f = primary[primary.length - 1]; if (f) setTimeout(() => { if (f.isConnected) f.focus({ preventScroll: true }); }, 30);
  }
  ONB = { draw };
  draw();
}

/* =====================================================================
   ЩО НОВОГО: кілька сторінок у стилі знайомства — один раз для кожного, хто займався до 4.15.0.
   Позначка S.news.wn синхронізується між пристроями. Повторно — з «Довідки».
   ===================================================================== */
const WN_VER = '4.17';
const wnNeeded = () => CLOUD && S && !testOn() && !onbNeeded() && !(S.news && S.news.wn === WN_VER);
function whatsNew(again) {
  if (ONB) return;
  closeDialog();
  const tests = exList().length > 0;
  const seenV = again ? '' : (S.news && S.news.wn) || '', far = onCourse() && ['g', 'v'].some(tr => behindBy(tr) > BEHIND);
  const steps = (exOral() ? ['s417'] : []).concat(seenV === '4.16' ? [] : seenV === '4.15' ? ['s416'] : ['s416', 'menu', 'listen', 'gram', 'talk'].concat(tests ? ['tests'] : []));
  if (!steps.length) return; /* теми говоріння ще не додано: сторінка з'явиться, коли вони будуть */
  let i = 0;
  const ov = h('div', { id: 'onb', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'onb-h' });
  const box = h('div', { class: 'onb-box' }); ov.append(box);
  document.body.append(ov); document.body.classList.add('onb-open');
  track('wn', { a: again ? 'again' : 'start' });
  const keys = e => { if (e.key === 'Escape' && !$('#dlg')) { e.preventDefault(); close('skip'); } };
  document.addEventListener('keydown', keys);
  function close(how, after) {
    track('wn', { a: (again ? 'again_' : '') + how, s: i + 1 });
    if (!(S.news && S.news.wn === WN_VER)) { S.news = Object.assign({}, S.news, { wn: WN_VER }); save(); }
    document.removeEventListener('keydown', keys);
    ov.remove(); ONB = null; document.body.classList.remove('onb-open');
    if (after) after(); else if ($('#player').hidden) render();
  }
  const li = (ic, t, d) => h('li', null, h('span', { class: 'ico g', html: I[ic] }), h('div', null, h('b', null, t), h('div', { class: 'small muted' }, d)));
  function draw() {
    const step = steps[i], last = i === steps.length - 1, primary = [];
    const nav = (label, fn) => { const b = h('button', { class: 'btn', onclick: fn || (() => { i++; draw(); }) }, label); primary.push(b);
      return h('div', { class: 'onb-nav' }, i ? h('button', { class: 'btn ghost', onclick: () => { i--; draw(); } }, 'Назад') : h('span'), b); };
    const end = () => nav(again ? 'Готово' : 'До навчання', () => close('done'));
    let c = [];
    if (step === 's417') c = [
      h('div', { class: 'onb-emoji', 'aria-hidden': 'true' }, '🎙️'),
      h('h2', { id: 'onb-h' }, 'Говори словацькою вголос'),
      h('ul', { class: 'onb-list' },
        li('mic', '20 тем як на усному іспиті', '10 тем рівня A2 і 10 рівня B1: розповіді, картинки й ситуації. До кожної є опорні фрази й зразок відповіді.'),
        aiOn() ? li('spark', 'Оцінка твоєї відповіді', 'Програма запише твої слова текстом, ШІ поставить оцінку з 20 і покаже головні помилки. «Тренажери» → «Говоріння».') : li('speak', 'Твої слова текстом', 'Програма запише твою відповідь текстом, а ти порівняєш її зі зразком. «Тренажери» → «Говоріння».'),
        exB1Docs().some(E => exLv(E) === 'A2') ? li('check', 'Пробний тест A2', 'Коротший за B1, близько півтори години. У «Контрольних», можна проходити частинами. В обох рівнях тепер є й говоріння.') : null,
        prepOn() ? li('book', 'Завдання тижня', 'Одне типове завдання мовного іспиту на тиждень: картка на «Сьогодні». Дати, документи й результати зібрано на сторінці «Підготовка до тесту».') : null),
      last ? end() : nav('Далі')];
    else if (step === 's416') c = [
      h('div', { class: 'onb-emoji', 'aria-hidden': 'true' }, '⏱️'),
      h('h2', { id: 'onb-h' }, 'Сесія під твій час'),
      h('ul', { class: 'onb-list' },
        li('home', '10, 15 або 20 хвилин', 'Обираєш, скільки маєш часу, і бачиш чесну оцінку. Довша сесія ділиться на дві частини: після першої день уже зараховано.'),
        li('headphones', 'Послухай і відповідай', 'У кожному дні уроку є уривок на слух і одне питання. Текст з\'явиться після відповіді.'),
        li('sent', 'Зрозуміліша перевірка перекладу', 'Приймаються інші порядки слів і жіночі форми, а в помилці видно, яке саме слово не те.' + (aiOn() ? ' Незвичний варіант сам перевірить ШІ.' : '')),
        far ? li('book', 'Мінімум до заняття', 'Напередодні заняття: головні слова й правило уроку, який зараз на курсі. Твій шлях по уроках не змінюється.') : li('cards', 'Картки в кожному дні', 'На початку дня уроку буде до 10 слів, що вже чекають на повтор.')),
      last ? end() : nav('Далі')];
    else if (step === 'menu') c = [
      h('div', { class: 'onb-emoji', 'aria-hidden': 'true' }, '🎉'),
      h('h2', { id: 'onb-h' }, 'Що ще нового на платформі'),
      h('p', { class: 'muted' }, 'За ці тижні тут багато чого змінилося. Ось головне на хвилину.'),
      h('ul', { class: 'onb-list' },
        li('home', 'Розумніша «Сесія на сьогодні»', 'Сама додає твої помилки й найслабшу тему й показує, з чого складається.'),
        li('trainer', 'Простіше меню', 'Унизу на телефоні 5 кнопок. Усі вправи зібрано в «Тренажерах»: Помилки, Контрольні, Граматика, Переклад, Тексти.'),
        li('cards', 'Картки без зайвого', 'Одне слово тепер одна картка, навіть якщо воно є в кількох уроках. Рідкісні слова можна вимкнути («Додаткові слова»), а якщо карток назбиралося багато, платформа розкладе їх на кілька днів.')),
      last ? end() : nav('Далі')];
    else if (step === 'listen') c = [
      h('div', { class: 'onb-emoji', 'aria-hidden': 'true' }, '🎧'),
      h('h2', { id: 'onb-h' }, 'Слухати, читати, писати'),
      h('ul', { class: 'onb-list' },
        li('headphones', 'Тексти на слух', 'Тексти уроків можна слухати без тексту, двома швидкостями, а потім відповідати на питання. «Тренажери» → «Тексти».'),
        li('check', 'Нові завдання в уроках', '«Правда / неправда / не сказано» до текстів, «Перетвори речення» і «Знайди помилку» в днях повторення.'),
        li('pen', 'Письмо', 'Короткі тексти на тему уроку. ' + (aiOn() ? 'ШІ виправить помилки й пояснить кожну.' : 'Їх зручно перечитувати перед заняттям.'))),
      last ? end() : nav('Далі')];
    else if (step === 'gram') c = [
      h('div', { class: 'onb-emoji', 'aria-hidden': 'true' }, '📈'),
      h('h2', { id: 'onb-h' }, 'Граматика й твій прогрес'),
      h('ul', { class: 'onb-list' },
        li('grammar', 'Тренажер форм', '11 тем: відмінки після прийменників, прикметники, займенники, часи, вид, дієслова руху, умовний і наказовий спосіб.'),
        li('trend', 'Мій прогрес', 'Скільки слів вивчено, точність за тиждень, найслабші теми й календар занять. Бачиш лише ти. Якщо ввімкнені сповіщення, у неділю ввечері прийде короткий підсумок тижня.'),
        li('search', 'Словник', 'Пошук по всіх словах курсу й набір «Хибні друзі»: слова, схожі на українські, але з іншим значенням.')),
      last ? end() : nav('Далі')];
    else if (step === 'talk') c = [
      h('div', { class: 'onb-emoji', 'aria-hidden': 'true' }, '🗣️'),
      h('h2', { id: 'onb-h' }, 'Говорити словацькою'),
      h('ul', { class: 'onb-list' },
        li('speak', 'Запис голосу', 'У завданнях «Прочитай уголос» можна записати себе й порівняти з правильною вимовою. Запис лишається лише на твоєму пристрої.'),
        aiOn() ? li('chat', 'Розмова з ШІ', '12 сценок за темами уроків: на кордоні, в магазині, у лікаря та інші. ШІ грає роль, а в кінці розбирає твої помилки. «Тренажери» → «Розмова з ШІ».') : null),
      last ? end() : nav('Далі')];
    else c = [
      h('div', { class: 'onb-emoji', 'aria-hidden': 'true' }, '🏆'),
      h('h2', { id: 'onb-h' }, 'Великі тести'),
      h('p', { class: 'muted' }, 'Угорі сторінки «Контрольні» є великі тести:'),
      h('ul', { class: 'onb-list' },
        li('check', 'Визначити рівень', 'Від A1 до C1, 15–25 хвилин. Завдання підлаштовуються під твої відповіді, а в кінці буде рівень і теми, які варто підтягнути.'),
        li('book', 'Пробні A2 і B1', 'Як справжній іспит: читання, аудіювання, граматика, письмо, говоріння. Кожна частина з таймером, можна проходити по частинах.')),
      h('div', { class: 'onb-nav' }, h('button', { class: 'btn ghost', onclick: () => { i--; draw(); } }, 'Назад'),
        (() => { const b = h('button', { class: 'btn', onclick: () => close('tests', () => go('review')) }, 'Подивитися тести'); primary.push(b); return b; })()),
      h('button', { class: 'link small', style: 'align-self:center;margin-top:4px', onclick: () => close('done') }, again ? 'Закрити' : 'Пізніше')];
    const dots = h('div', { class: 'onb-dots', 'aria-label': 'Сторінка ' + (i + 1) + ' з ' + steps.length }, steps.map((_, k) => h('i', { class: k === i ? 'on' : k < i ? 'done' : '' })));
    box.replaceChildren(h('div', { class: 'onb-top' }, dots, h('button', { class: 'link small', onclick: () => close('skip') }, again ? 'Закрити' : 'Пропустити')), h('div', { class: 'onb-body' }, ...c));
    box.scrollTop = 0;
    const f = primary[primary.length - 1]; if (f) setTimeout(() => { if (f.isConnected) f.focus({ preventScroll: true }); }, 30);
  }
  ONB = { draw };
  draw();
}

/* =====================================================================
   ПОВІДОМЛЕННЯ ПРО ПРОБЛЕМИ: прапорець у вправі, кнопка в «Довідці».
   reports/{id}: текст + контекст (завдання, відповідь, версія, пристрій). Адмін бачить усі в «Аналітиці»
   й позначає «розглянуто» з відповіддю; автор бачить відповідь у «Довідці» (крапка на пункті меню).
   ===================================================================== */
let REPORTS = [], MY_REPORTS = [], REP_WATCH = false, REP_INIT = { my: false, all: false }, HELP_FRESH = [];
const REP_CAT = { ok: 'Моя відповідь правильна', task: 'Помилка в завданні', unclear: 'Незрозуміло, що робити', bug: 'Щось не працює', idea: 'Ідея чи побажання', other: 'Інше' };
const repSeenGet = () => { try { return JSON.parse(localStorage.getItem('sk.repSeen') || '[]'); } catch (e) { return []; } };
const repUnseen = () => { const s = repSeenGet(); return MY_REPORTS.filter(r => r.status === 'done' && !s.includes(r.id)); };
function repMarkSeen() { try { localStorage.setItem('sk.repSeen', JSON.stringify(MY_REPORTS.filter(r => r.status === 'done').map(r => r.id).slice(0, 300))); } catch (e) { } }
const repNew = () => REPORTS.filter(r => r.status !== 'done').length;
function repWatch() {
  if (REP_WATCH || !CLOUD || !UID || !window.Cloud || !window.Cloud.watchReports) return; REP_WATCH = true;
  const redraw = () => { if (!$('#side')) return; renderNav(ROUTE.split('-')[0]); const a = $('#rep-box'); if (a) drawReports(a); const m = $('#my-reps'); if (m) drawMyReps(m); };
  window.Cloud.watchReports(true, list => {
    const before = repUnseen().length; MY_REPORTS = list.sort((a, b) => b.ts - a.ts);
    if (REP_INIT.my && repUnseen().length > before) toast('Діма відповів на твоє повідомлення — див. «Довідку»');
    REP_INIT.my = true; redraw();
    /* відповідь прийшла, коли «Довідка» вже відкрита, — перемальовуємо, щоб розкрити розділ */
    if (repUnseen().length && ROUTE.split('-')[0] === 'help' && $('#player').hidden && !$('#dlg') && !HELP_FRESH.length) render();
  }, () => { });
  if (isAdmin()) window.Cloud.watchReports(false, list => {
    const was = repNew(); REPORTS = list.sort((a, b) => b.ts - a.ts);
    if (REP_INIT.all && repNew() > was) toast('Нове повідомлення про проблему');
    REP_INIT.all = true; redraw();
  }, () => { });
}
/** контекст повідомлення: де людина, пристрій і (якщо з вправи) завдання та відповідь */
function repCtx(it) {
  const d = devInfo(), c = { r: it ? 'сесія' : ROUTE.split('-')[0], plat: d.plat, br: d.br, pwa: d.pwa, w: d.w, dev: DEV };
  if (!it) return c;
  const t = it.task || {};
  const q = t.uk || t.sk || t.q || t.word || (it.card && [it.card.sk, it.card.uk].filter(Boolean).join(' — ')) || '';
  Object.assign(c, { k: it.mkey || it.key || (t.sid ? 'sent:' + t.sid : ''), l: it.L ? it.L.id : '', y: t.t || it.type || '', ti: String(PL.label || PL.title || '').slice(0, 80), q: String(q).replace(/\*\*/g, '').slice(0, 300) });
  if (it.answered) Object.assign(c, { st: it._st || '', u: String(it._user || '').slice(0, 300), exp: String(it._exp || '').slice(0, 300) });
  Object.keys(c).forEach(k => { if (c[k] === '' || c[k] === undefined || c[k] === null) delete c[k]; });
  return c;
}
function reportDialog(it) {
  if (!CLOUD || !window.Cloud || !window.Cloud.sendReport) { toast('Повідомлення працюють лише з акаунтом'); return; }
  const cats = it ? ['ok', 'task', 'unclear', 'other'] : ['bug', 'idea', 'other'];
  let cat = '';
  const chips = h('div', { class: 'row wrap', style: 'gap:6px', role: 'radiogroup', 'aria-label': 'Що сталося' }, cats.map(v => h('button', { class: 'chip', role: 'radio', 'aria-checked': 'false', 'data-v': v, onclick: () => { cat = cat === v ? '' : v; chips.querySelectorAll('.chip').forEach(c => { const on = c.dataset.v === cat; c.classList.toggle('on', on); c.setAttribute('aria-checked', on ? 'true' : 'false'); }); } }, REP_CAT[v])));
  const ta = h('textarea', { class: 'txt', rows: 4, maxlength: 1500, placeholder: it ? 'Що саме не так? Наприклад: «мій переклад теж правильний, бо…»' : 'Що ти робив, що очікував і що сталося?', 'aria-label': 'Опис проблеми' });
  const what = it ? h('div', { class: 'rep-ctx tiny' }, h('div', null, h('span', { class: 'muted' }, 'Завдання: '), h('span', null, repCtx(it).q || '—'))) : null;
  dialog(it ? 'Проблема з цим завданням' : 'Повідомити про проблему', h('div', { class: 'col', style: 'gap:10px' }, what, chips, ta,
    h('p', { class: 'tiny muted', style: 'margin:0' }, it ? 'Разом із повідомленням Діма побачить це завдання, твою відповідь, версію платформи й тип пристрою.' : 'Разом із повідомленням Діма побачить розділ, де ти зараз, версію платформи й тип пристрою.')),
    [['Скасувати', () => { }, 'ghost'], ['Надіслати', () => {
      const txt = ta.value.trim();
      if (!txt && !cat) { toast('Вибери варіант або коротко опиши проблему'); ta.focus(); return false; }
      sendReport(txt || REP_CAT[cat], Object.assign(repCtx(it), cat ? { cat } : {}));
    }]]);
}
function sendReport(text, ctx) {
  track('rep', { cat: ctx.cat, k: ctx.k });
  let done = false;
  window.Cloud.sendReport({ name: NAMES[PROFILE] || PROFILE, text: String(text).slice(0, 1500), ctx, v: APP_VERSION })
    .then(() => { done = true; toast('Надіслано. Дякую!'); })
    .catch(e => { done = true; toast('Не вдалося надіслати: ' + (e.code || e.message) + '. Спробуй ще раз пізніше.'); });
  setTimeout(() => { if (!done) toast('Збережено. Надішлеться, щойно з\'явиться інтернет'); }, 5000);
}
/** «Довідка» → «Щось не працює?»: кнопка й твої повідомлення з відповідями */
function contactBox() {
  const list = h('div', { id: 'my-reps', class: 'col', style: 'gap:8px' }); drawMyReps(list);
  return h('div', { class: 'col', style: 'gap:12px' }, h('button', { class: 'btn small', style: 'align-self:flex-start', onclick: () => reportDialog(null) }, h('span', { class: 'row', style: 'gap:8px' }, icon('flag'), 'Повідомити про проблему')), list);
}
function drawMyReps(box) {
  if (!MY_REPORTS.length) { box.replaceChildren(); return; }
  box.replaceChildren(h('h4', { style: 'margin:4px 0 0' }, 'Твої повідомлення'), ...MY_REPORTS.slice(0, 20).map(r => h('div', { class: 'rep mine' + (r.status === 'done' ? ' done' : '') + (HELP_FRESH.includes(r.id) ? ' fresh' : '') },
    h('div', { class: 'spread wrap' }, h('span', { class: 'tiny muted' }, anWhen(r.ts)), r.status === 'done' ? h('span', { class: 'small yes' }, '✓ Розглянуто') : h('span', { class: 'small muted b' }, 'Надіслано, чекає')),
    h('p', { class: 'rep-t' }, r.text),
    r.reply ? h('div', { class: 'note small' }, h('b', null, 'Відповідь Діми: '), r.reply) : null)));
}
/** «Аналітика» (адмін): скринька повідомлень, оновлюється наживо без перемальовування сторінки */
function repBox() { const box = h('div', { class: 'card', id: 'rep-box' }); drawReports(box); return box; }
function drawReports(box) {
  const ui = AN.ui || {}, showAll = !!ui.repAll;
  const list = REPORTS.filter(r => showAll || r.status !== 'done');
  const tab = (on, label, v) => h('button', { class: 'chip' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', onclick: () => { ui.repAll = v; AN.ui = ui; drawReports(box); } }, label);
  box.replaceChildren(
    h('div', { class: 'spread wrap', style: 'gap:8px' }, h('h3', null, 'Повідомлення про проблеми', repNew() ? h('span', { class: 'badge', style: 'margin-left:8px' }, repNew()) : null), h('div', { class: 'row', style: 'gap:6px' }, tab(!showAll, 'Нові', false), tab(showAll, 'Усі (' + REPORTS.length + ')', true))),
    list.length ? h('div', { class: 'reps' }, list.slice(0, showAll ? 100 : 40).map(repItem))
      : h('p', { class: 'small muted', style: 'margin:0' }, showAll ? 'Повідомлень ще не було.' : 'Нових немає. Учасники надсилають їх прапорцем у вправі або з «Довідки».'));
}
function repItem(r) {
  const c = r.ctx || {}, t = c.k ? anTask(c.k) : null;
  const dev = [AN_PLAT[c.plat] || c.plat, c.pwa ? 'застосунок' : AN_BR[c.br] || c.br, c.w ? c.w + ' px' : ''].filter(Boolean).join(' · ');
  const ST = { ok: 'зараховано', almost: '«майже»', bad: 'не зараховано' };
  const exp = c.exp || (t && t.ans) || '';
  return h('div', { class: 'rep' + (r.status === 'done' ? ' done' : '') },
    h('div', { class: 'spread wrap', style: 'gap:6px' }, h('span', null, h('b', null, r.name || r.email), h('span', { class: 'small muted' }, ' · ' + anWhen(r.ts))), c.cat ? h('span', { class: 'chip static small' }, REP_CAT[c.cat] || c.cat) : null),
    h('p', { class: 'rep-t' }, r.text),
    h('div', { class: 'rep-ctx tiny' },
      c.q || c.k ? h('div', null, h('span', { class: 'muted' }, (t && t.where !== c.k ? t.where : c.ti || 'Завдання') + ': '), h('span', { lang: 'sk' }, c.q || (t && t.txt) || c.k)) : h('div', null, h('span', { class: 'muted' }, 'Де: '), anRoute(c.r)),
      c.u ? h('div', null, h('span', { class: 'muted' }, 'Відповідь: '), h('b', { lang: 'sk' }, c.u), c.st ? ' (' + (ST[c.st] || c.st) + ')' : '') : null,
      exp ? h('div', null, h('span', { class: 'muted' }, 'Очікувалось: '), h('span', { lang: 'sk' }, exp)) : null,
      h('div', { class: 'muted' }, 'Версія ' + (r.v || '—') + (dev ? ' · ' + dev : ''), c.k ? h('span', null, ' · ', h('code', null, c.k)) : null)),
    r.status === 'done' ? h('div', { class: 'small' }, h('span', { class: 'yes' }, '✓ Розглянуто' + (r.doneAt ? ' ' + anWhen(r.doneAt) : '')), r.reply ? h('div', null, h('span', { class: 'muted' }, 'Твоя відповідь: '), r.reply) : null) : null,
    h('div', { class: 'row wrap', style: 'gap:6px' },
      r.status !== 'done' ? h('button', { class: 'btn small', onclick: () => repAnswer(r) }, 'Розглянуто')
        : h('button', { class: 'btn ghost small', onclick: () => window.Cloud.answerReport(r.id, 'new', r.reply || '').catch(repErr) }, 'Повернути в нові'),
      h('button', { class: 'btn ghost small', onclick: () => dialog('Видалити повідомлення?', h('p', null, 'Воно зникне і в тебе, і в ' + (r.name || 'автора') + '.'), [['Скасувати', () => { }, 'ghost'], ['Видалити', () => { window.Cloud.deleteReport(r.id).catch(repErr); }, 'orange']]) }, 'Видалити')));
}
function repAnswer(r) {
  const ta = h('textarea', { class: 'txt', rows: 3, maxlength: 1500, placeholder: 'Наприклад: «Дякую! Додав твій варіант, тепер приймається.»', 'aria-label': 'Відповідь' });
  dialog('Позначити як розглянуте', h('div', { class: 'col', style: 'gap:8px' }, h('p', { class: 'small muted', style: 'margin:0' }, (r.name || 'Автор') + ' побачить це в «Довідці», а на пункті меню з\'явиться крапка. Відповідь — необов\'язково.'), ta),
    [['Скасувати', () => { }, 'ghost'], ['Готово', () => { window.Cloud.answerReport(r.id, 'done', ta.value.trim()).then(() => toast('Позначено як розглянуте')).catch(repErr); }]]);
}
const repErr = e => toast('Не вдалося: ' + (e.code || e.message) + (e.code === 'permission-denied' ? ' — онови правила Firestore' : ''));

/* ---------- перевірка формату уроку (той самий формат дає шаблон для безкоштовного чату) ---------- */
function validateLesson(L) {
  const E = [];
  const isStr = x => typeof x === 'string' && x.length > 0 && x.length < 20000;
  if (!L || typeof L !== 'object' || Array.isArray(L)) return ['Це не JSON-об\'єкт уроку'];
  if (L.schema !== 1) E.push('schema має бути 1');
  if (!['g', 'v'].includes(L.track)) E.push('track має бути "g" (граматика) або "v" (лексика)');
  if (!Number.isInteger(L.num) || L.num < 1 || L.num > 40) E.push('num: номер уроку від 1 до 40');
  if (L.id !== String(L.track) + pad(L.num)) E.push('id має бути "' + L.track + pad(L.num) + '"');
  if (!isStr(L.title)) E.push('немає title');
  const cards = new Set();
  (L.cards || []).forEach((c, i) => { if (!c || !isStr(c.id) || !isStr(c.sk) || !isStr(c.uk)) E.push('картка ' + (i + 1) + ': потрібні id, sk, uk'); else if (cards.has(c.id)) E.push('картка ' + c.id + ' повторюється'); else cards.add(c.id); });
  const cheats = new Set();
  (L.cheats || []).forEach((c, i) => { if (!c || !/^[a-z0-9]+$/.test(c.id || '')) E.push('шпаргалка ' + (i + 1) + ': id лише малі латинські літери й цифри'); else cheats.add(c.id); if (!c || !Array.isArray(c.blocks)) E.push('шпаргалка ' + (i + 1) + ': немає blocks'); });
  const paras = L.text && Array.isArray(L.text.paras) ? L.text.paras : null;
  if (L.text && !paras) E.push('text.paras має бути списком абзаців');
  if (!Array.isArray(L.days) || L.days.length !== 7) E.push('days: потрібно рівно 7 днів');
  (Array.isArray(L.days) ? L.days : []).forEach((d, di) => {
    const at = 'день ' + (di + 1);
    if (!d || d.n !== di + 1) E.push(at + ': n має бути ' + (di + 1));
    if (!d || !['new', 'review'].includes(d.kind)) E.push(at + ': kind має бути "new" або "review"');
    if (!d || !Array.isArray(d.tasks)) { E.push(at + ': немає tasks'); return; }
    if (d.kind === 'new' && !d.tasks.length) E.push(at + ': порожній день');
    if (d.early !== undefined && (!Array.isArray(d.early) || d.early.some(id => !cards.has(id)))) E.push(at + ': early — список id карток цього уроку');
    d.tasks.forEach((t, ti) => {
      const w = at + ', завдання ' + (ti + 1) + ' (' + (t && t.t) + ')';
      if (!t) { E.push(w + ': порожнє'); return; }
      if (t.cheat && !cheats.has(t.cheat)) E.push(w + ': немає шпаргалки "' + t.cheat + '"');
      if (t.t === 'learn') { if (!Array.isArray(t.cards) || !t.cards.length) E.push(w + ': немає cards'); else t.cards.forEach(id => { if (!cards.has(id)) E.push(w + ': немає картки "' + id + '"'); }); }
      else if (t.t === 'rule') { if (!Array.isArray(t.blocks)) E.push(w + ': немає blocks'); }
      else if (t.t === 'choice') { if (!Array.isArray(t.o) || t.o.length < 2 || !Number.isInteger(t.a) || t.a < 0 || t.a >= t.o.length) E.push(w + ': потрібні o (варіанти) і a (номер правильного, з 0)'); }
      else if (t.t === 'input') { if (!Array.isArray(t.a) || !t.a.length || !isStr(t.sk)) E.push(w + ': потрібні sk і a (список правильних відповідей)'); }
      else if (t.t === 'match') { if (!Array.isArray(t.pairs) || t.pairs.length < 2 || t.pairs.some(x => !Array.isArray(x) || x.length !== 2)) E.push(w + ': pairs — список пар [словацькою, українською]'); }
      else if (t.t === 'read') { if (!paras || !Array.isArray(t.p) || t.p.some(x => !paras[x]) || (t.qs || []).some(x => !L.text.qs || !L.text.qs[x])) E.push(w + ': неправильні p або qs'); }
      else if (t.t === 'det') { if (!isStr(t.word) || !PAT[t.vzor] || !(t.case in CI) || !['sg', 'pl'].includes(t.num) || !Array.isArray(t.a)) E.push(w + ': потрібні word, vzor, case, num, a'); }
      else if (t.t === 'tr') { if (!isStr(t.uk) || !Array.isArray(t.a) || !t.a.length) E.push(w + ': потрібні uk і a (список правильних перекладів)'); }
      else if (t.t === 'build') { if (!isStr(t.sk) || !isStr(t.uk) || tokens(t.sk).length < 2) E.push(w + ': потрібні sk (речення) і uk'); }
      else if (t.t === 'dict' || t.t === 'speak') { if (!isStr(t.sk)) E.push(w + ': потрібне sk'); }
      else E.push(w + ': невідомий тип завдання');
    });
  });
  /* таблиці форм і текст: щоб урок із чату не зламав тренажер форм чи питання до тексту */
  const six = a => Array.isArray(a) && a.length === 6 && a.every(isStr);
  if (L.forms !== undefined && !Array.isArray(L.forms)) E.push('forms має бути списком');
  (Array.isArray(L.forms) ? L.forms : []).forEach((f, i) => { const w = 'forms ' + (i + 1) + (f && f.lemma ? ' (' + f.lemma + ')' : ''); if (!f || !isStr(f.lemma) || !isStr(f.uk)) E.push(w + ': потрібні lemma і uk'); else if (!PAT[f.vzor]) E.push(w + ': невідомий vzor "' + f.vzor + '"'); else if (!six(f.sg) || !six(f.pl)) E.push(w + ': sg і pl — по 6 форм (N G D A L I)'); });
  if (L.verbs !== undefined && !Array.isArray(L.verbs)) E.push('verbs має бути списком');
  (Array.isArray(L.verbs) ? L.verbs : []).forEach((v, i) => { const w = 'verbs ' + (i + 1) + (v && v.lemma ? ' (' + v.lemma + ')' : ''); if (!v || !isStr(v.lemma) || !isStr(v.uk)) E.push(w + ': потрібні lemma і uk'); else ['pres', 'past', 'pastf', 'fut'].forEach(k => { if (!six(v[k])) E.push(w + ': ' + k + ' — 6 форм (ja, ty, on, my, vy, oni)'); }); });
  if (paras) {
    paras.forEach((p, i) => { if (!p || !isStr(p.sk)) E.push('text.paras ' + (i + 1) + ': немає sk'); });
    (L.text.qs || []).forEach((q, i) => { if (!q || !isStr(q.q) || !Array.isArray(q.o) || q.o.length < 2 || !Number.isInteger(q.a) || q.a < 0 || q.a >= q.o.length) E.push('text.qs ' + (i + 1) + ': потрібні q, o (варіанти) і a (номер правильного, з 0)'); });
  }
  if (L.tf !== undefined) { if (!Array.isArray(L.tf)) E.push('tf має бути списком'); else L.tf.forEach((x, i) => { const w = 'tf ' + (i + 1); if (!x || !isStr(x.q) || !isStr(x.sk) || !Array.isArray(x.a) || !x.a.length || !x.a.every(isStr)) E.push(w + ': потрібні q (інструкція), sk (речення) і a (список відповідей)'); else if (!Number.isInteger(x.d) || x.d < 1 || x.d > 5) E.push(w + ': d — день від 1 до 5'); }); }
  if (L.role !== undefined) { if (!Array.isArray(L.role)) E.push('role має бути списком'); else L.role.forEach((x, i) => { if (!x || !isStr(x.id) || !isStr(x.t) || !isStr(x.task) || !isStr(x.ai) || !isStr(x.start) || !Array.isArray(x.goals) || !x.goals.length || !x.goals.every(isStr)) E.push('role ' + (i + 1) + ': потрібні id, t, task, ai, start і goals'); }); }
  if (L.drill !== undefined) { const MODS = ['prep', 'adj', 'pron', 'fut', 'asp', 'mot', 'cond', 'imp']; if (!Array.isArray(L.drill)) E.push('drill має бути списком'); else L.drill.forEach((x, i) => { const w = 'drill ' + (i + 1); if (!x || !MODS.includes(x.m)) E.push(w + ': m — одна з тем ' + MODS.join(', ')); else if (!isStr(x.sk) || !x.sk.includes('___')) E.push(w + ': sk — речення з ___'); else if (x.t === 'input' ? !(Array.isArray(x.a) && x.a.length && x.a.every(isStr)) : x.t === 'choice' ? !(Array.isArray(x.o) && x.o.length > 1 && x.o.every(isStr) && Number.isInteger(x.a) && x.a >= 0 && x.a < x.o.length) : true) E.push(w + ': t "input" з a (список) або "choice" з o і a (номер)'); }); }
  if (L.text && L.text.tfn !== undefined) { if (!Array.isArray(L.text.tfn)) E.push('text.tfn має бути списком'); else L.text.tfn.forEach((x, i) => { if (!x || !isStr(x.s) || !['t', 'f', 'n'].includes(x.a)) E.push('text.tfn ' + (i + 1) + ': потрібні s (твердження) і a: "t", "f" або "n"'); }); }
  if (JSON.stringify(L).length > 850000) E.push('урок завеликий');
  return E;
}
/** знаходить усі JSON-об'єкти верхнього рівня (відповідь може бути з 2 частин) і зливає їх */
function parseLessonText(text) {
  const objs = []; let depth = 0, start = -1, inStr = false, esc = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"' && depth > 0) { inStr = true; continue; }
    if (ch === '{') { if (depth === 0) start = i; depth++; }
    else if (ch === '}' && depth > 0) { depth--; if (depth === 0) { objs.push(text.slice(start, i + 1)); start = -1; } }
  }
  if (!objs.length) throw new Error(depth > 0 ? 'JSON обірвався: схоже, відповідь скопійована не повністю (або Claude не дописав її — напиши йому «продовж»)' : 'не знайдено JSON');
  const out = {}; let parts = 0;
  objs.forEach(o => { let x; try { x = JSON.parse(o); } catch (e) { return; } if (x && typeof x === 'object' && !Array.isArray(x)) { parts++; delete x.part; Object.assign(out, x); } });
  if (!parts) throw new Error(depth > 0 ? 'JSON обірвався: схоже, відповідь скопійована не повністю' : 'JSON з помилкою синтаксису');
  return { lesson: out, parts };
}
function saveLessonEverywhere(L) {
  if (CLOUD) return window.Cloud.saveLesson(L).then(() => { storeContent(L); });
  const list = (Store.get('lessons.local', []) || []).filter(x => x.id !== L.id); list.push(L); Store.set('lessons.local', list); storeContent(L); return Promise.resolve();
}

/* ---------- «Довідка» ----------
   Розділи — масив { id, t: заголовок, b: блоки }. Блок: рядок (абзац, **жирний**), ['ul', ...пункти] або ['note', текст].
   Посилання на розділ: #help-<id>. Пошук шукає по заголовку й тексту. */
function helpSections() {
  const course = onCourse() || !CLOUD, ed = canEdit() || !CLOUD;
  /* хто може: адміну — «ти», редактору — «Діма (і ти теж)», решті — «Діма» */
  const whoCan = (base, you) => isAdmin() || !CLOUD ? you + '.' : ed ? base + ' (і ти теж).' : base + '.';
  return [
    { id: 'start', t: 'Як займатися щодня', b: [
      'Головне — **«Сесія на сьогодні»** на головній сторінці. Обери, скільки маєш часу (**10, 15 або 20 хвилин**), і натисни «Почати». Час рахується за справжнім темпом, а після кількох сесій — за твоїм власним.',
      ['ul', '**Картки** — 8, 12 або 15 слів, спершу ті, що чекають найдовше.', '**День граматики** й **день лексики** з уроку, який ти вчиш. Якщо обидва не вміщаються у вибраний час, сьогодні буде один, а завтра — другий.', '**«Послухай і відповідай»** — уривок тексту на слух і одне питання. Текст з\'явиться після відповіді.', '**Помилки** — до 5 завдань, що чекають на перевірку. Якщо є час, ще й **слабка тема** з контрольної.', 'На початку кожного нового дня — **міні-повтор**: 4 вправи з днів, які ти пройшов 1–3 дні тому.'],
      'Коли в сесії два дні уроків, вона ділиться на **дві частини**. Після першої день уже зараховано: можна зупинитися, а другу пройти пізніше того ж дня.',
      'Сесію можна перервати будь-коли: прогрес збережеться, а кнопка «Продовжити» почне з того ж завдання — навіть на іншому пристрої.',
      'Коли сесію на сьогодні пройдено, на головній з\'являється «На сьогодні все». Можна займатися далі: кнопка «Ще один день», картки, тренажери, контрольні, будь-який день у «Уроках».',
      'Ще на головній з\'являються підказки, коли вони потрібні: незавершені сесії, розминка перед заняттям, нова контрольна чи слабка тема.'] },
    { id: 'lessons', t: 'Уроки, дні й «Я вчу»', b: [
      'Кожен урок граматики й лексики — це **7 днів**: 5 днів з новим матеріалом і 2 дні повторення. Дні повторення змішують вправи цього уроку, його слова і твої помилки з інших уроків.',
      '**«Я вчу: уроки з N-го»** (на головній і в «Ще») — з якого уроку «Сесія на сьогодні» бере дні граматики й лексики. Наприклад, 10 — це уроки десятого тижня курсу. Попередні уроки лишаються в «Уроках», їх можна пройти будь-коли.',
      course ? '**«Курс зараз: урок N»** — де група на заняттях. Від цього числа залежать розминка перед заняттям і те, які слова бере тренажер форм. ' + whoCan('Змінює його Діма', 'Змінюєш його ти (у «Ще»)') : null,
      'Будь-який день відкривається в «Уроки» → урок → номер дня. На початку дня буде до 10 карток, що вже чекають на повтор.',
      course ? '**Курс далеко попереду?** Якщо ти позаду більше ніж на 3 уроки, на головній у розділі «Уроки» є перемикач **«Пропускати старі дні повторення»**: тоді на урок іде 5 днів замість 7.' : null,
      '**Зазирнув в урок наперед?** Нові слова потрапляють у картки, коли ти їх уперше бачиш у дні уроку. Якщо почав день і **скинув незавершену сесію** (або змінив «Я вчу»), слова з днів, які ти так і не завершив, приберуться з карток. Щоб прибрати все з уроку, навіть із завершених днів: «Уроки» → урок → **«Перезапустити урок»** — дні стануть непройденими, а його слова й помилки зникнуть з карток і «Помилок». «Мої слова» це не зачіпає.'] },
    { id: 'check', t: 'Як перевіряються відповіді', b: [
      ['ul', '**Не важливі:** великі чи малі літери, зайві пробіли, крапка чи знак питання в кінці.', '**Важлива діакритика.** Якщо все правильно, крім рисок і гачків (á, č, ľ, ô…), буде **«Майже»** з підсвіченим місцем. Таке завдання теж іде в «Помилки».', '**Одруківка** навіть в одній літері — це «Не зовсім». Наприклад, «moij» замість «moji».'],
      'У перекладі речень приймаються й інші правильні варіанти: без **ja, ty, my, vy** на початку, з іншим порядком слів (Včera som bol doma / Bol som včera doma) і в жіночому роді (bola som).',
      aiOn() ? 'Переклад речення часто має кілька правильних варіантів. Якщо твого варіанта немає в ключі, ШІ сам подивиться на нього під відповіддю: погодиться — відповідь зарахується й запам\'ятається, ні — коротко пояснить чому.' + (ed ? ' Кнопка **«Додати до ключа»** (бачать адмін і редактори) додає варіант в урок, і тоді його приймають у всіх. Раніше зараховані варіанти чекають на сторінці «Додати урок».' : '')
        : 'Переклад речення часто має кілька правильних варіантів. Якщо твій правильний, а платформа його не прийняла, натисни **«Мій варіант теж правильний»**: відповідь зарахується, і цей варіант запам\'ятається для цього завдання. Якщо сумніваєшся — краще подивись в інтернеті або спитай в ШІ, ніж зараховувати помилку.'] },
    { id: 'hints', t: 'Підказки, шпаргалки й переклад слів', b: [
      ['ul', '**Синя плашка** у вправі з пропуском — переклад слова, яке треба вставити, і число (однина чи множина), якщо з речення його не видно.', '**«Підказка»** — словацьке слово й переклад усього речення. Відкривай, коли справді застряг: самостійна спроба запам\'ятовується краще.', '**«Шпаргалка»** вгорі під час вправи — правило цього уроку.'],
      '**Переклад по дотику.** Натисни будь-яке слово в реченні завдання, у правильній відповіді чи в тексті уроку — з\'явиться переклад і кнопка озвучки. Якщо поруч написано «(форма від …)», платформа сама вгадала початкову форму слова: тут можливі неточності.',
      'У тій самій плашці є **«+ в картки»** (слово піде в «Мої слова») і **«Виправити»** (твій переклад замість платформного — бачиш лише ти; «Повернути як було» скасовує).' + (aiOn() ? ' Якщо перекладу слова ще немає — **«Перекласти · ШІ»**.' : ''),
      '**Озвучка:** повторне натискання того самого динаміка зупиняє читання.'] },
    { id: 'cards', t: 'Картки й «Мої слова»', b: [
      'Нові слова з\'являються в днях уроків і того ж дня ввечері вже чекають на повтор. Далі шкала: **завтра → 3 дні → тиждень → 2 тижні → місяць → 2 місяці**.',
      ['ul', '**«Легко»** — слово йде далі за шкалою.', '**«Важко»** — рівень не росте, слово повернеться скоро.', '**«Забув»** — картка повернеться в цій же сесії через кілька інших, поки не згадаєш, а рівень падає на 2 кроки, не з нуля.', 'Нове слово в сесії показується двічі, і лише потім іде на завтра.'],
      'Режим на сторінці «Картки»: **«Змішано»** (нові впізнаєш, знайомі часом пишеш сам), **«Впізнати»** або **«Написати»**. Коли пишеш, пропущена риска — це «майже», без покарання.',
      '**«Важкі слова»** — ті, які ти забув 3+ рази. Їх можна тренувати окремо, а на звороті картки — додати асоціацію: від ШІ (зберігається, повторний перегляд безкоштовний) або свою.',
      'Вечірнє нагадування про картки вмикається на сторінці «Картки» або в «Налаштуваннях» → «Сповіщення» (там і час). Приходить, лише якщо слова на сьогодні ще не повторені.',
      'У «Сесії на сьогодні» 8, 12 або 15 карток (залежно від вибраного часу), і ще до 10 — на початку кожного дня, який відкриваєш окремо. Спершу ті, що чекають найдовше. Після сесії з\'являється плашка **«Ще N карток»** з кнопкою «Повторити 20».',
      '**Основні й додаткові слова.** Рідкісні й книжні слова уроку позначені як додаткові: вони є в завданнях, але в повтори не йдуть. Хочеш учити й їх — «Картки» → перемикач **«Додаткові слова»**. Однакове слово з різних уроків повторюється як одна картка.',
      'Сторінка **«Картки»**: усі слова по уроках з рівнями, «Пройти всі» або «Пройти 25 найслабших».',
      '**«Мої слова»** — те, що ти додав сам. Додати можна будь-коли: «Картки» → **«Додати слово»** (слово, переклад і, якщо хочеш, приклад), у **«Тренажері фраз»** — плюсом біля фрази в списку, або в завданні чи тексті: натисни на слово → «+ в картки». Повторюються вони так само; виправити — олівцем, видалити — хрестиком у списку.'] },
    { id: 'mistakes', t: 'Помилки', b: [
      'Неправильна відповідь або «Майже» потрапляє в розділ **«Помилки»** (крім питань до тексту: без тексту вони не мають сенсу). Там вони розбиті на 4 групи: **лише діакритика**, **форми слів**, **вибір і пари**, **речення**. Кожну групу можна пройти окремо.',
      ['ul', '**Помилка зникає після двох правильних відповідей у різні дні** — будь-де: у «Помилках», розминці, днях повторення чи «Повторенні». Після першої вона ховається в рядок **«Ще перевірю»** і не рахується в числі помилок, а через 2 дні сама повертається в розминку.', 'Неправильна відповідь **повторюється в кінці сесії** (вимкнути: «Ще» → **«Повтор помилок у кінці сесії»**). Правильна відповідь там — це перша з двох.', 'За раз — 15 завдань. Наприкінці буде кнопка **«Ще 15»**, якщо лишились.'],
      '**Тренування діакритики**: слово складене з літер, торкаєшся потрібної — вона змінюється (a → á → ä, c → č). Після відповіді — коротке правило: ритмічне правило, коли пишеться ä, ô, дифтонги.'] },
    { id: 'review', t: 'Контрольні', b: [
      '**«Контрольні»** — 15 коротких контрольних, кожна по 2–4 уроках. Перевіряють, чи тема лишилася в голові через тижні.',
      ['ul', 'Контрольна **відкривається**, коли курс уже пройшов її уроки (наприклад, курс на уроці 10 — відкриті контрольні 1–4, а контрольна 5 до уроків 9–10 відкриється, коли курс перейде на 11-й), **або** коли ти сам пройшов на платформі всі звичайні дні граматичних уроків блоку (дні «Повторення 1/2» не потрібні). На закритій картці видно, скільки днів лишилося.', '**Режим контрольної:** без шпаргалки й підказок, помилки не повторюються в кінці. Пояснення ШІ — після відповіді.', RV_PASS + '% і більше — контрольну **зараховано** ✓. Можна перепроходити скільки завгодно, завдання щоразу трохи інші.', 'Наприкінці — результат **по темах**. Якщо тема слабка (менше ' + RV_WEAK + '%), кнопка «Перепройти» відкриє саме той день уроку, де її розбирали.', 'Помилки з контрольних, як і завжди, потрапляють у «Помилки».', 'Коли відкривається нова контрольна або є слабка тема, на **«Сьогодні»** з\'являється маленька картка. «Пізніше» її ховає (слабку тему — на 3 дні).']] },
    exList().length ? { id: 'exams', t: 'Великі тести: рівень, пробні A2 і B1', b: [
      'Угорі сторінки **«Контрольні»** є великі тести.',
      ['ul', '**Визначити рівень** (A1–C1): починає з A2. Блок з 8 завдань складено, якщо правильних 5 і більше: тоді завдання складнішають, інакше простішають. Виходить 16–32 завдання без таймера. Наприкінці буде рівень і теми, які варто підтягнути. Якщо не знаєш відповіді, натисни «Не знаю», а не вгадуй.',
        '**Пробний A2** (близько півтори години) і **Пробний B1** (понад дві години): читання, аудіювання, граматика й лексика, письмо й говоріння, кожна частина з таймером. Рівень є, якщо загалом 60% і в кожній частині не менше 50%.',
        'Правильні відповіді видно лише після тесту: «Переглянути відповіді».',
        'Між частинами можна вийти й продовжити іншим разом на тому самому пристрої. Якщо вийти посеред частини, таймер стане на паузу.',
        'Аудіювання озвучує словацький голос пристрою, кожен запис можна прослухати двічі. Немає голосу — частину можна пропустити, тоді підсумок буде без неї. Так само можна пропустити говоріння, якщо зараз немає тихого місця.',
        'Письмо й говоріння оцінює ШІ-помічник за чотирма критеріями: виконання завдання, граматика, лексика, зв\'язність. Він також показує помилки.']] } : null,
    exOral() ? { id: 'oral', t: 'Говоріння', b: [
      '**«Тренажери» → «Говоріння»**: 20 тем, 10 рівня A2 і 10 рівня B1. Є розповіді, картинки й ситуації (лікар, вокзал, магазин).',
      ['ul', 'Прочитай завдання й опорні фрази, натисни кнопку з мікрофоном і говори. Програма запише твої слова текстом.', 'Якщо якесь слово розпізналося не так, виправ його в тексті. Коми й великі літери не важливі.', aiOn() ? 'Натисни **«Оцінити відповідь»**: ШІ поставить до 5 балів за завдання, граматику, слова й зв\'язність і покаже помилки. Вимову він не оцінює.' : 'Порівняй свою відповідь зі зразком унизу сторінки.', 'Зразок відповіді можна послухати й перемкнути: каже він або каже вона.'],
      '**Мікрофон.** Поки говориш, смужки під кнопкою рухаються: так видно, що тебе чути. Після зупинки текст з\'являється за кілька секунд, а кнопка «Мій запис» дає себе послухати. Якщо розпізнавання не спрацювало, натисни «Розпізнати ще раз» або напиши відповідь текстом.',
      '**Уточнення.** Програма іноді недочуває слова через акцент, тому ШІ відновлює їх за змістом. Під текстом видно, що саме він змінив: торкнись слова, щоб повернути, як було. Твоїх граматичних помилок він не виправляє, їх покаже оцінка. Довготу й гачки в усній відповіді не оцінюємо.',
      '**Імена й назви.** Своє місто, ім\'я чи школу додай у «Мої імена й назви»: звичайний словник їх не знає, тому без цього програма часто чує щось інше. Якщо виправиш назву в тексті, програма сама запропонує її запам\'ятати.',
      '**Приватність.** Запис надсилається на сервер лише для того, щоб перетворити його на текст, і там не зберігається. Якщо серверне розпізнавання вимкнено, звук обробляє служба браузера (у Chrome це Google, у Safari — Apple).'] } : null,
    prepOn() ? { id: 'prep', t: 'Завдання тижня й підготовка до тесту', b: [
      'На «Сьогодні» є картка **«Завдання тижня»**: одне типове завдання мовного іспиту на 5–15 хвилин. Зробив — картка ховається до понеділка. Пропущений тиждень нічого не ламає: завдання просто чекає.',
      'Усього 12 кроків: п\'ять завдань A2, пробний A2, п\'ять завдань B1, пробний B1.',
      'Сторінка **«Підготовка до тесту»** (з картки або з «Контрольних»): план, дні до кінця подання заявки, список документів і результати за навичками. Її бачать лише редактори.'] } : null,
    canEdit() || !CLOUD ? { id: 'builder', t: 'Конструктор уроку лексики', b: [
      '**«Додати урок» → «Конструктор уроку лексики»**: новий урок із презентації без Claude. Потрібен увімкнений ШІ-помічник.',
      ['ul', '**Матеріал.** Додай презентацію (.pptx), скріни з уроку або встав слова текстом.', '**Слова.** Перевір переклади, прибери зайве, перенеси слова між днями. Слова, які вже є в інших уроках, удруге не вчаться, але трапляються у вправах.', '**Чернетка.** ШІ складає чотири дні вправ, текст і питання. Це триває кілька хвилин, готові дні зберігаються на пристрої.', '**Перевірка.** Платформа шукає помилки формату, задовгі відповіді, невідповідні прийменники, а ШІ-редактор перечитує словацьку. Кожну вправу можна виправити, прибрати або спробувати.'],
      'ШІ іноді помиляється, тому перед збереженням пройди хоча б один день кнопкою «Спробувати день».'] } : null,
    { id: 'tools', t: 'Тренажери й інші розділи', b: [
      'Усі тренажери зібрані в розділі **«Тренажери»** (у меню й у нижній панелі на телефоні). Нагорі **«Помилки»** й **«Контрольні»** з лічильниками, під ними групи: **«Граматика»** (форми слів, «Знайди помилку», «Перетвори речення», числівники, розбір кроками), **«Переклад»** (речення, фрази, хибні друзі) і **«Тексти»** (читання, аудіювання, письмо)' + (exOral() ? ', а також **«Говоріння»**' : '') + '.',
      ['ul', '**Тренажер форм** — 11 тем по 10 завдань: відмінки іменників, прийменник + відмінок, прикметник + іменник, займенники, теперішній, минулий і майбутній час, вид дієслова, дієслова руху, умовний і наказовий способи. Тема відкривається з уроку, де її вчать. Для відмінків можна вибрати, які саме тренувати.', '**Мій прогрес** — скільки слів вивчено, точність за тиждень, найслабші теми з кнопкою «Потренувати» й календар занять. Бачиш лише ти. У неділю ввечері приходить підсумок тижня (вимикається в «Сповіщеннях»).', '**Словник** — пошук по всіх словах з уроків словацькою чи українською, навіть без діакритики. Біля слова видно, з якого воно уроку й чи воно вже в картках; «+ у картки» додає його в повторення. Там же **хибні друзі**: слова, схожі на українські, але з іншим значенням (čerstvý — свіжий, ovocie — фрукти), з тренуванням.', '**Тренажер речень** — переклад українських речень словацькою, 5 рівнів складності по 100 речень. Спершу дає ті, які ти ще не розв\'язав.', '**Розбір кроками** (колишній «Визначник», у «Граматиці») — покроково: рід, істота чи ні, взор, відмінок, і лише потім форма слова. Допомагає зрозуміти, чому закінчення саме таке.', '**Тексти** — один список текстів уроків: «Читати» (абзацами, переклад за кнопкою, слово за дотиком) і «Слухати» (аудіювання). Позначка ✓ — уже прочитано чи прослухано.', '**Письмо** (вкладка в «Текстах») — пишеш короткий текст словацькою, ШІ перевіряє й пояснює помилки (бачиш лише ти). Після 5-го дня кожного уроку на його сторінці є «Письмо до уроку» з темою.', '**Перетвори речення** — дано речення й що з ним зробити (минулий час, множина, заперечення, інший відмінок). Пишеш змінене. По одному такому завданню є в днях 2–5 уроків.', '**Правда / неправда / не сказано** — твердження про текст уроку: у 5-му дні після питань до тексту, в «Слухати» й на сторінці тексту.', '**Знайди помилку** — речення з уроків, які ти пройшов: одне слово неправильне, торкнись його. По два такі завдання є й у днях повторення (6-й і 7-й день уроку).', '**Тренажер числівників** — числа словами й на слух, число + іменник (dve knihy, päť kníh, traja študenti), відмінки (s dvoma, v troch), порядкові й дати, годинник (pol ôsmej), ціни, вік, збірні, дробові й кратні. Завдання щоразу нові. Унизу — правила й «Перевір число».', '**Тренажер фраз** — понад 250 готових фраз за темами (заняття, магазин, транспорт, житло, лікар, офіційні справи…). Вибери теми й вправи: «Що це означає?», «Як сказати?», «Послухай», «Склади фразу», «Пропущене слово», «Переклади сам», «З\'єднай пари». Фраза «знайома» після 2 правильних відповідей поспіль; помилки йдуть у «Помилки». Нижче — усі фрази з пошуком, озвучкою й плюсом «в «Мої слова»».', '**Розмова з ШІ** (якщо ШІ увімкнений) — сценки за темами уроків: магазин, вокзал, лікар, готель, усний іспит B1. ШІ грає роль, ти пишеш словацькою. Помилки можна бачити одразу під реплікою або лише в підсумку (перемикач угорі розмови). Кнопка «Шпаргалка» — слова уроку. До 10 твоїх реплік у розмові.', '**Прочитай уголос** — можна записати свій голос і послухати його поруч із правильною вимовою. Запис лишається лише на твоєму пристрої й зникає після завдання.', '**Шпаргалки** — правила всіх уроків на одному екрані (на телефоні — у «Ще»).', '**e-slovak** — якщо викладачка задала блоки на e-slovak.sk, посилання на них є на сторінці уроку.']] },
    course ? { id: 'classes', t: 'Заняття й розминка', b: [
      'Розклад курсу: **граматика — у вівторок, лексика — у середу, о 17:00**. Найближче заняття — у картці на головній.',
      'Приблизно за добу до заняття в картці з\'являється **«Розминка»** (~5 хв): вправи уроку, твої помилки, кілька слів і фраза вголос.',
      'Якщо ти позаду курсу більше ніж на 3 уроки, замість розминки буде **«Мінімум до заняття»** (5–10 хв): головні слова й правило того уроку, який буде на занятті. Ці слова не йдуть у картки, а помилки — у «Помилки»: твій шлях по уроках не змінюється.',
      ed ? whoCan('Переносити заняття може **Діма**', 'Переносити заняття можеш **ти**') + ' Кнопка «перенести» — у картці заняття. Перенесення одразу бачать усі, а нагадування його враховують. Там же — «Історія занять».' : 'Якщо заняття перенесли, це одразу видно в картці, а нагадування приходять на новий час. Переносить заняття Діма.'] } : null,
    { id: 'streaks', t: 'Вогники й активність', b: [
      '**Вогник** — скільки днів поспіль ти завершив хоча б одну сесію (будь-яку: сесію на сьогодні, картки, тренажер). Пропустив день — рахунок починається знову.',
      '**«Активність за 2 тижні»** — кожен заповнений квадрат означає день, коли була сесія.',
      'Інші учасники курсу бачать **лише твій вогник** — скільки днів поспіль. Активність за днями, уроки, картки й помилки їм не видно. Якщо день пропущено через збій, Діма може його зарахувати.'] },
    { id: 'voice', t: 'Словацька озвучка', b: [
      'Кнопка 🔊 і озвучка слів беруть **словацький голос, встановлений на пристрої**. Якщо його немає, кнопок озвучки просто не видно. Перевірити: «Ще» → **«Озвучка»**.',
      ['el', h('div', { class: 'note small' }, 'На цьому пристрої: ', h('b', null, SK_VOICE ? 'словацький голос є (' + SK_VOICE.name + ')' : !VOICE_READY ? 'перевіряю…' : 'словацького голосу немає'))],
      '**Android** (назви пунктів трохи різняться залежно від телефона):',
      ['ul', 'Налаштування → **Система** → **Мови** (або «Мова й введення») → **Синтез мовлення** (Text-to-speech).', '«Бажана система» — **Google** («Розпізнавання й синтез мовлення від Google»). Якщо її немає, встанови цей застосунок з Google Play.', 'Шестерня біля Google → **«Встановити голосові дані»** → **Slovenčina (словацька)** → завантажити.', 'На **Samsung**: Налаштування → Загальне керування → **Синтез мовлення** → бажана система **Google** → далі так само.'],
      '**iPhone чи iPad:** Параметри → **Доступність** → **Озвучений вміст** → **Голоси** → **Словацька** → завантажити голос **Laura**.',
      '**Windows:** Параметри → **Час і мова** → **Мовлення** → «Додати голоси» → **Slovenčina** (голос Filip).',
      '**Mac:** Системні параметри → **Доступність** → **Озвучений вміст** → Системний голос → «Керувати голосами» → **Словацька** → Laura.',
      ['note', 'Після встановлення **повністю закрий браузер або застосунок** (змахни з недавніх) і відкрий знову: браузер бачить нові голоси лише після перезапуску. У «Ще» замість «немає голосу» з\'явиться «увімкнено».']] },
    { id: 'notif', t: 'Сповіщення', b: [
      ['ul', '«Ще» → **«Сповіщення»** → «Увімкнути». Це треба зробити **на кожному пристрої окремо** й дозволити сповіщення, коли браузер спитає.', '**Щоденне нагадування** приходить о вибраній годині. Якщо сесію на сьогодні вже пройдено (досить першої частини) — не приходить.', course ? '**Про заняття** — за вибрану кількість хвилин до початку. Перенесення враховуються.' : null, '**«Тест»** — пробне сповіщення протягом хвилини-двох.', '«Вимкнути всі сповіщення» — тимчасово вимикає все, налаштування зберігаються.'],
      ['note', '**Немає вібрації на Android?** Налаштування телефону → Застосунки → Chrome (або встановлений застосунок «slovenčina») → Сповіщення → канал цього сайту → увімкни вібрацію. Android ігнорує вібрацію, яку просить сайт, — вона налаштовується лише там.'],
      'Якщо браузер **заблокував** сповіщення: натисни значок замка біля адреси сайту → Сповіщення → Дозволити.',
      'Після 2 днів без занять щоденне нагадування стає м\'якшим і приходить через день, а після тижня — раз на тиждень (до двох місяців), щоб не набридати.',
      'Якщо нагадування не приходять: зроби «Тест»; перевір, чи телефон не в режимі економії заряду для Chrome.',
      '**iPhone і iPad:** сповіщення працюють лише в застосунку з Початкового екрана (iOS 16.4+) — див. розділ «iPhone, iPad і Mac». Вібрацію там налаштовує сама система: Параметри → Сповіщення → Slovenčina.'] },
    { id: 'install', t: 'Встановити як застосунок', b: [
      'Платформа працює в браузері, але її можна поставити як звичайний застосунок: відкривається на весь екран, швидше, і сповіщення надійніші.',
      ['ul', '**Android (Chrome):** меню ⋮ → «Додати на головний екран» або «Встановити застосунок».', '**Комп\'ютер (Chrome чи Edge):** значок встановлення праворуч в адресному рядку.', '**iPhone чи iPad (Safari):** «Поширити» → «На Початковий екран». Докладно — у розділі «iPhone, iPad і Mac».', '**Mac (Safari):** «Файл» → «Додати в Dock».']] },
    { id: 'apple', t: 'iPhone, iPad і Mac', b: [
      'Платформа повністю працює в **Safari**. Але **сповіщення на iPhone й iPad** бувають лише в застосунку з Початкового екрана (iOS/iPadOS 16.4 і новіші), тож краще його додати:',
      ['ul', '**iOS 26 і новіші:** у Safari натисни **«•••»** праворуч від адреси → **«Поширити»** → **«На Початковий екран»**. Перемикач **«Відкрити як вебпрограму»** має бути увімкнений → **«Додати»**.', '**iOS 16–18:** кнопка **«Поширити»** (квадрат зі стрілкою) → **«На Початковий екран»** → **«Додати»**.', 'Відкрий платформу **з іконки** й увійди через Google **ще раз**: застосунок на Початковому екрані не бачить входу з Safari. Прогрес той самий.', 'Далі «Ще» → «Сповіщення» → **«Увімкнути»** → **«Дозволити»**.'],
      '**Mac:** у Safari — «Файл» → **«Додати в Dock»** (macOS Sonoma і новіші); у Chrome — значок встановлення в адресному рядку. Сповіщення на Mac працюють і просто в Safari чи Chrome.',
      '**Словацька клавіатура** (щоб легко писати ľ, ô, ŕ):',
      ['ul', '**iPhone:** Параметри → Загальні → Клавіатура → Клавіатури → «Додати нову клавіатуру» → **Словацька**. Перемикай кнопкою з глобусом.', '**Mac:** Системні параметри → Клавіатура → Джерела введення → «Змінити» → «+» → **Словацька**. Або затисни літеру (наприклад, «c») — з\'являться варіанти з рисками й гачками.', 'А ще в кожній вправі під полем відповіді є кнопки з усіма словацькими літерами.'],
      '**Озвучка:** голос **Laura** — див. розділ «Словацька озвучка».',
      '**Не чути звуків чи озвучки на iPhone?** Перевір гучність і перемикач беззвучного режиму збоку телефона.',
      ['note', '**Не вдається увійти в застосунку з Початкового екрана?** Спробуй ще раз: вікно Google має відкритися поверх застосунку й закритися саме. Якщо не виходить — користуйся платформою просто в Safari (усе працює, крім сповіщень) і напиши Дімі, яка в тебе версія iOS.']] },
    { id: 'sync', t: 'Кілька пристроїв, інтернет і оновлення', b: [
      ['ul', 'Прогрес зберігається в хмарі. Заходь **тим самим акаунтом Google** — і все буде однаковим на телефоні й комп\'ютері.', 'Незавершену сесію можна продовжити на іншому пристрої.', 'Без інтернету займатися можна: зміни відправляться, щойно з\'явиться зв\'язок.', 'Стан збереження видно в «Ще» → «Синхронізація»; «Зберегти зараз» відправляє примусово.'],
      '**Оновлення.** Коли виходить нова версія, внизу з\'являється плашка **«Доступна нова версія»** — натисни «Оновити», прогрес збережеться. Під час вправи плашка не заважає: з\'явиться після сесії. Перевірити вручну — «Ще» → «Перевірити оновлення» (внизу сторінки, біля номера версії).'] },
    aiOn() || (CLOUD && isAdmin()) ? { id: 'ai', t: 'ШІ-помічник', b: [
      aiOn() ? 'Зараз **увімкнено**. Там, де можна, з\'являються кнопки з зірочкою:' : 'Зараз **вимкнено** (вмикає Діма в «Налаштуваннях»). Коли увімкнено, з\'являються кнопки з зірочкою:',
      ['ul', '**«Пояснити · ШІ»** — під неправильною відповіддю: чому правильно саме так і в чому помилка.', '**Твій варіант перекладу** — якщо його немає в ключі, ШІ сам перевіряє, чи він теж правильний, і зараховує.', '**Натисни на слово без перекладу** → «Перекласти · ШІ». Переклад збережеться для всіх.', '**«Мої тексти»** — «Перевірити текст» (помилки з поясненнями й виправлений текст) і «Допоможи написати» (простий зразок на твою тему).', '**«Шпаргалки»** і сторінка **«ШІ-помічник»** — «Запитай ШІ про граматику».', 'У **«Повторенні»** пояснення ШІ теж є — після відповіді.'],
      'Є **денний ліміт запитів** на людину — щоб вистачило всім. ШІ теж помиляється: важливе перепитуй у викладачки. Докладніше — на сторінці **«ШІ-помічник»** у меню.',
      ['note', '**Що бачить ШІ:** лише те, що ти надсилаєш кнопкою (завдання, твоя відповідь чи текст). Обробляє це сервіс ШІ (Claude від Anthropic, Gemini від Google або Cloudflare). Платформа не зберігає твої запити, лише рахує їх. Виняток — «Домашка»: розмови й фото вправ зберігаються на сервері, щоб ти міг повернутися до них; їх бачиш лише ти, і кожну можна видалити. Спільно зберігаються тільки переклади слів. Якщо підключено безкоштовний Gemini, Google може використовувати й переглядати ці запити для покращення своїх сервісів — тож не пиши в текстах особистих даних.']] } : null,
    { id: 'data', t: 'Які дані збираються і навіщо', b: [
      '**Твій прогрес** — пройдені дні, картки, помилки, «Мої слова», результати повторень, налаштування. Він потрібен, щоб усе працювало однаково на всіх твоїх пристроях. Іншим учасникам видно **лише твій вогник**, адміністратору платформи — увесь прогрес.',
      '**Тексти з «Письма»** лежать в окремому приватному сховищі: читати й змінювати їх можеш лише ти (з будь-якого свого пристрою).',
      '**Статистика використання** — її бачить **лише адміністратор платформи**, щоб її покращувати. Що в ній:',
      ['ul', 'які розділи ти відкриваєш і скільки часу займаєшся;', 'які сесії почав, закінчив чи кинув і на якому завданні;', 'чи правильна відповідь, скільки секунд ти думав, чи відкривав підказку чи шпаргалку;', '**текст відповіді — лише для неправильних і «Майже»**: так видно завдання, де перевірка надто сувора або підказка незрозуміла;', 'які слова ти натискаєш і що додаєш у «Мої слова»;', 'які кнопки натискаєш (без варіантів відповідей у вправах);', 'тип пристрою й браузера, чи є на ньому словацька озвучка, версія платформи та збої, якщо вони трапились.'],
      '**ШІ-помічник** (якщо увімкнено) — те, що ти сам надсилаєш кнопкою з зірочкою, обробляє сервіс ШІ й одразу відповідає; платформа рахує лише кількість запитів. Спільно зберігаються тільки переклади слів.',
      '**Повідомлення про проблеми** — лише ті, що ти надсилаєш сам: текст, завдання й твоя відповідь (якщо надсилаєш із вправи), версія й тип пристрою. Бачить їх лише Діма.',
      '**Не збирається:** тексти правильних відповідей, паролі, контакти, місцезнаходження. Дані лежать у базі Firebase цього проєкту й нікому не передаються. Питання — до Діми.'] },
    { id: 'faq', t: 'Часті питання', b: [
      ['ul', aiOn() ? '**Відповідь правильна, а не зарахувало.** Перевір діакритику й одруківки. У перекладах ШІ сам перевіряє варіанти, яких немає в ключі. Якщо й він помилився — прапорець «Повідомити про проблему».' : '**Відповідь правильна, а не зарахувало.** Перевір діакритику й одруківки. Якщо варіант справді правильний — «Мій варіант теж правильний».',
        aiOn() ? '**ШІ пояснив дивно або помилився.** ШІ теж іноді помиляється. Перепитай у викладачки або натисни прапорець «Повідомити про проблему» — Діма подивиться. Більше про помічника — у меню «ШІ-помічник».' : null,
        '**Випадково зарахував неправильний варіант.** Повідом про це (розділ «Щось не працює?») і напиши, яке це було завдання, — Діма прибере варіант.', '**Знайшов помилку в завданні.** Прапорець угорі під час вправи → «Помилка в завданні».', '**«Сьогодні» дає не той урок.** Головна → «Я вчу» → «змінити».', '**Не прийшло нагадування.** Див. розділ «Сповіщення»: «Тест», дозвіл у браузері, економія заряду.', '**Немає кнопки озвучки.** На пристрої немає словацького голосу — див. розділ «Словацька озвучка».', '**Не бачу прогрес на іншому пристрої.** Перевір, що це той самий акаунт Google, і подивись «Ще» → «Синхронізація».', '**Як вийти з акаунта.** «Ще» → «Профіль» → «Вийти».']] },
    { id: 'contact', t: 'Щось не працює?', b: [
      'Натисни **«Повідомити про проблему»** й опиши: що ти робив, що очікував і що сталося. Повідомлення бачить лише Діма. Платформа ще й сама записує збої, тож часто він побачить проблему раніше.',
      'Якщо щось не так у **конкретному завданні**, краще натисни **прапорець** угорі під час вправи (або «Повідомити про проблему» під неправильною відповіддю): тоді Діма одразу побачить саме це завдання й твою відповідь.',
      CLOUD ? ['el', contactBox()] : null] }
  ].filter(Boolean);
}
function helpBlock(b) {
  if (!b) return null;
  if (typeof b === 'string') return h('p', null, rich(b));
  if (b[0] === 'ul') return h('ul', null, b.slice(1).filter(Boolean).map(x => h('li', null, rich(x))));
  if (b[0] === 'note') return h('div', { class: 'note small' }, rich(b[1]));
  if (b[0] === 'el') return b[1] || null;
  return null;
}
VIEWS.help = (main, open) => {
  /* є відповідь Діми на твоє повідомлення — одразу відкриваємо розділ і гасимо крапку */
  const fresh = repUnseen().map(r => r.id);
  if (!open && fresh.length) open = 'contact';
  if (open === 'contact' && fresh.length) setTimeout(() => { const el = $('#help-contact .rep.fresh'); if (el) el.scrollIntoView({ block: 'center' }); }, 60);
  if (fresh.length) setTimeout(() => { repMarkSeen(); renderNav('help'); }, 1200);
  HELP_FRESH = fresh;
  const secs = helpSections();
  const plain = x => String(x || '').replace(/\*\*/g, '').toLowerCase();
  const items = secs.map(sec => {
    const text = plain(sec.t + ' ' + sec.b.flat(2).filter(x => typeof x === 'string').join(' '));
    const det = h('details', { class: 'hsec', id: 'help-' + sec.id, open: open === sec.id ? true : null }, h('summary', null, h('span', null, sec.t), icon('back')), h('div', { class: 'hbody' }, sec.b.map(helpBlock)));
    return { sec, text, det };
  });
  const none = h('p', { class: 'muted', hidden: true }, 'Нічого не знайдено. Спробуй інше слово або повідом про проблему в розділі «Щось не працює?».');
  const q = h('input', { class: 'txt', type: 'search', placeholder: 'Пошук: наприклад, вібрація, діакритика, картки', 'aria-label': 'Пошук у довідці', autocomplete: 'off' });
  q.addEventListener('input', () => {
    /* шукаємо за основою: «вібрація» знайде «вібрацію», «картки» — «карток» */
    const words = plain(q.value).split(/\s+/).filter(Boolean).map(w => w.length > 5 ? w.slice(0, w.length - 2) : w.length > 3 ? w.slice(0, w.length - 1) : w); let n = 0;
    items.forEach(it => { const hit = !words.length || words.every(w => it.text.includes(w)); it.det.hidden = !hit; if (hit) n++; it.det.open = words.length ? hit : it.sec.id === open; });
    none.hidden = n > 0;
  });
  main.append(h('div', { class: 'stack', style: 'max-width:760px' }, h('h1', null, 'Довідка'),
    h('div', { class: 'spread wrap', style: 'margin-top:-6px;gap:8px' }, h('p', { class: 'muted', style: 'margin:0' }, 'Як усе влаштовано і що робити, якщо щось не так.'), CLOUD ? h('div', { class: 'row wrap', style: 'gap:4px 14px' }, h('button', { class: 'link small b', onclick: () => whatsNew(true) }, 'Що нового'), h('button', { class: 'link small b', onclick: () => onboarding(true) }, 'Показати знайомство ще раз')) : null), q, none,
    h('div', { class: 'helplist' }, items.map(it => it.det)),
    h('p', { class: 'tiny muted' }, 'Версія ' + (CLOUD ? APP_VERSION : 'пілот') + '.')));
  if (open) setTimeout(() => { const el = document.getElementById('help-' + open); if (el) el.scrollIntoView({ block: 'start' }); }, 30);
};

/* ---------- сторінка «Аналітика» (лише адмін) ---------- */
const AN_ROUTES = { builder: 'Конструктор уроку', oral: 'Говоріння', prep: 'Підготовка до тесту', talk: 'Розмова з ШІ', gram: 'Граматика', trans: 'Переклад', txt: 'Тексти', progress: 'Мій прогрес', dict: 'Словник', review: 'Контрольні', train: 'Тренажери', ai: 'ШІ-помічник', today: 'Сьогодні', lessons: 'Уроки', lesson: 'Урок', cards: 'Картки', cheats: 'Шпаргалки', cheat: 'Шпаргалка', sent: 'Тренажер речень', num: 'Тренажер числівників', trainer: 'Тренажер форм', det: 'Визначник', mistakes: 'Помилки', reading: 'Читання', read: 'Текст уроку', texts: 'Письмо', text: 'Мій текст', phrases: 'Фрази', eslovak: 'e-slovak', help: 'Довідка', add: 'Додати урок', howto: 'Як додати урок', people: 'Учасники', analytics: 'Аналітика', more: 'Ще', 'сесія': 'У сесії' };
const AN_EV = { tap: 'Переклад слова по дотику', myc: '«+ в картки»', fxg: '«Виправити» переклад', own: '«Мій варіант теж правильний»', hint: 'Відкрив підказку до відповіді', cheat: 'Відкрив шпаргалку', fl: 'Картки (відповідей)' };
const anDayL = ds => { const dt = new Date(+ds.slice(0, 4), +ds.slice(5, 7) - 1, +ds.slice(8, 10)); return UA_DAYS[dt.getDay()] + ' ' + dt.getDate() + '.' + ds.slice(5, 7); };
const AN_TYPES = { tf: 'Перетвори речення', tfn: 'Правда / неправда', fix: 'Знайди помилку', listen: 'Аудіювання', choice: 'Вибір варіанта', input: 'Вписати слово', build: 'Скласти речення', tr: 'Переклад', dict: 'Диктант', match: 'Пари слів', det: 'Визначник', speak: 'Прочитай уголос', flash: 'Картки', learn: 'Нові слова', read: 'Питання до тексту' };
const anType = y => AN_TYPES[y] || y || '—';
/** «Журнал дій» однієї людини: подія → зрозумілий рядок (null — не показуємо) */
function anLogLine(x) {
  const AI_K = { explain: 'пояснення помилки', judge: 'перевірка «мій варіант»', gloss: 'переклад слова', 'text-check': 'перевірка тексту', 'text-help': 'допомога з текстом', ask: 'питання', ping: 'перевірка зв\'язку', 'lesson-check': 'перевірка уроків', mnemo: 'асоціація', chat: 'розмова', 'chat-sum': 'розбір розмови', oral: 'оцінка говоріння', 'les-img': 'читання фото', 'les-words': 'слова для уроку', 'les-day': 'вправи для уроку', 'les-text': 'текст для уроку', b1w: 'оцінка письма B1' };
  switch (x.e) {
    case 'open': return 'Відкрив платформу' + (x.plat ? ' · ' + x.plat + (x.br ? ', ' + x.br : '') + (x.pwa ? ', як застосунок' : '') : '') + (x.v ? ' · версія ' + x.v : '');
    case 'view': return 'Сторінка «' + anRoute(x.r) + '»';
    case 'onb': return 'Знайомство: ' + ({ start: 'почав', done: 'пройшов до кінця', skip: 'пропустив на кроці ' + (x.s || '?'), focus: 'обрав урок ' + (x.n || '?'), notif: x.ok ? 'увімкнув сповіщення' : 'сповіщення не ввімкнулись', ai: 'переглянув крок про ШІ', install: x.ok ? 'встановив застосунок' : 'відмовився від встановлення', installed: 'застосунок встановлено', again: 'відкрив ще раз' }[x.a] || x.a || '?');
    case 'ss': return (x.re ? 'Продовжив' : 'Почав') + ' сесію «' + (x.ti || anKind(x.k)) + '»' + (x.n ? ', завдань: ' + x.n : '');
    case 'se': return 'Завершив сесію: правильно ' + (x.ok || 0) + ', помилок ' + (x.bad || 0) + (x.s ? ', ' + Math.round(x.s / 60) + ' хв' : '');
    case 'sp': return 'Пройшов частину 1 «Сесії на сьогодні»: правильно ' + (x.ok || 0) + ', помилок ' + (x.bad || 0) + (x.s ? ', ' + Math.round(x.s / 60) + ' хв' : '');
    case 'td': return 'Склав сесію на ' + (x.m || '?') + ' хв' + (x.p === 2 ? ', дві частини' : '');
    case 'mins': return 'Обрав час сесії: ' + (x.n || '?') + ' хв';
    case 'min': return 'Почав «Мінімум до заняття» · ' + (x.id || '');
    case 'au': return 'Слухав словацьку: ' + (x.s || 0) + ' с';
    case 'own': return 'Зараховано свій варіант: «' + (x.u || '') + '»';
    case 'key': return 'Додав варіант до ключа: «' + (x.u || '') + '»';
    case 'skiprev': return x.on ? 'Увімкнув пропуск старих днів повторення' : 'Вимкнув пропуск старих днів повторення';
    case 'sx': return 'Вийшов із сесії на завданні ' + (x.i || 0) + ' з ' + (x.n || '?');
    case 'ans': { const t = anTask(x.k); return (x.st === 'ok' ? '✓' : x.st === 'almost' ? '≈' : '✗') + ' ' + String(t.txt || '').slice(0, 60) + (x.st !== 'ok' && x.u ? ' → «' + x.u + '»' : ''); }
    case 'ex': { const wn = /^e\d+w(\d+)$/.exec(x.k || ''), nm = x.k === 'e01' ? 'Тест рівня' : wn ? 'Завдання тижня ' + wn[1] : x.k === 'e02' ? 'Пробний B1 (варіант 1)' : x.k === 'e03' ? 'Пробний B1 (варіант 2)' : x.k === 'e05' ? 'Пробний A2 (варіант 1)' : 'Пробний тест ' + (x.k || '?'), pn = { r: 'читання', l: 'аудіювання', g: 'граматика', w: 'письмо', o: 'говоріння' };
      if (wn) return x.a === 'start' ? nm + ': почав' : x.a === 'wk' ? nm + ': зроблено' + (x.p != null ? ', ' + x.p + '%' : '') : null;
      return x.a === 'start' ? nm + ': почав' : x.a === 'part' ? nm + ': почав частину «' + (pn[x.p] || x.p) + '»' : x.a === 'pdone' ? nm + ': здав частину «' + (pn[x.p] || x.p) + '»' + (x.t ? ' (час вийшов)' : '') : x.a === 'skip' ? nm + ': пропустив ' + (pn[x.p] || 'частину') : x.a === 'play' ? null
        : x.a === 'end' ? (x.k === 'e01' ? nm + ': результат ' + (x.lv || 'нижче A1') + ', завдань ' + (x.n || 0) : nm + ': результат ' + x.p + '%' + (x.ok ? ', рівень є' : '') + ' · читання ' + (x.r ?? '—') + ', аудіювання ' + (x.l ?? '—') + ', граматика ' + (x.g ?? '—') + ', письмо ' + (x.w ?? '—') + (x.o != null ? ', говоріння ' + x.o : '')) : null; }
    case 'or': { const O = exOral(), T = O && O.topics.find(t => t.id === x.k); return x.a === 'end' ? 'Говоріння: «' + (T ? T.uk : x.k || '?') + '» — ' + (x.p ?? '?') + ' з 20, ' + (x.s ? x.s + ' с, ' : '') + (x.w || 0) + ' ' + plural(x.w || 0, 'слово', 'слова', 'слів') + (x.m === 'typed' ? ' (текстом)' : '') : 'Говоріння: запис не вдався (' + (x.k || '?') + ')'; }
    case 'stt': return x.ok ? 'Голос → текст: ' + (x.w || 0) + ' ' + plural(x.w || 0, 'слово', 'слова', 'слів') + ', ' + Math.round((x.ms || 0) / 100) / 10 + ' с' : 'Голос → текст: помилка ' + (x.k || '?');
    case 'bld': return x.a === 'words' ? 'Конструктор: знайдено слів ' + x.n : x.a === 'gen' ? 'Конструктор: чернетка уроку ' + x.n + ' готова' : 'Конструктор: збережено урок ' + x.n + ' (слів ' + x.w + ', вправ ' + x.t + ')';
    case 'pace': return x.a === 'go' ? '«Сьогодні»: перейшов з уроку ' + x.f + ' до уроку курсу ' + x.n : '«Сьогодні»: іде по порядку, урок ' + x.f + ' (курс на ' + x.n + '-му)';
    case 'wn': return x.a === 'start' ? 'Відкрив «Що нового»' : x.a === 'again' ? 'Відкрив «Що нового» з Довідки' : /done|tests/.test(x.a) ? 'Переглянув «Що нового» до кінця' + (x.a.includes('tests') ? ' і перейшов до тестів' : '') : /skip/.test(x.a) ? 'Пропустив «Що нового» на сторінці ' + (x.s || '?') : null;
    case 'rv': return x.a === 'end' ? 'Контрольна ' + x.n + ': результат ' + x.p + '%' : x.a === 'redo' ? 'Контрольні: перепроходить день ' + (x.k || '') : 'Контрольна ' + x.n + ': почав';
    case 'ai': return 'ШІ: ' + (AI_K[x.k] || x.k || '?') + (x.ok ? '' : ' — помилка ' + (x.er || '?'));
    case 'tap': return 'Переклад слова «' + (x.w || '') + '»';
    case 'myc': return 'Додав слово в картки';
    case 'rep': return 'Повідомив про проблему';
    case 'err': return '⚠ Помилка програми: ' + (x.m || '') + (x.s ? ' (' + x.s + ')' : '');
    case 'signfail': return '⚠ Не вдалося увійти' + (x.c ? ': ' + x.c : '');
    case 'upd': return x.a === 'done' ? 'Оновився до версії ' + (x.to || '?') : x.a === 'apply' ? 'Натиснув «Оновити»' : null;
    case 'listen': return 'Аудіювання: ' + (x.id || '');
    case 'lplay': return 'Аудіювання: слухав абзац';
    case 'wrt': return 'Письмо до уроку ' + (x.id || '');
    case 'tts': return 'Словацька озвучка: ' + (x.ok ? 'є' + (x.vn ? ' (' + x.vn + ')' : '') : 'немає на пристрої');
    case 'phr': return 'Тренажер фраз: ' + (x.n || 0) + ' завдань';
    case 'num': return 'Тренажер числівників: ' + (x.n || 0) + ' завдань';
    case 'xw': return x.on ? 'Увімкнув додаткові слова' : 'Вимкнув додаткові слова';
    case 'lbak': return 'Завантажив копію уроків (' + (x.n || 0) + ')';
    case 'spk': return 'Вимова: «Сказав» через ' + (x.s || 0) + ' с' + (x.ls ? ' · слухав ' + x.ls + ' р.' : ' · не слухав');
    case 'cheat': return 'Відкрив шпаргалку'; case 'hint': return 'Відкрив підказку';
    case 'vis': return x.s === 'hidden' ? 'Згорнув / перейшов на іншу вкладку' : 'Повернувся на вкладку';
    default: return null;
  }
}
const anRoute = r => AN_ROUTES[String(r || '').split('-')[0]] || r || '—';
function anKind(k) {
  if (!k) return '—'; if (k === 'today') return 'Сесія на сьогодні';
  if (k.startsWith('sent:')) return 'Тренажер речень'; if (k.startsWith('misc:')) return k.slice(5);
  const m = /^([gv])(\d+):(\d+)$/.exec(k); if (m) return 'Окремий день уроку';
  return k;
}
/** що за завдання за ключем: де, текст, правильна відповідь */
function anTask(k) {
  if (!k) return { where: '—', txt: '—' };
  if (k.startsWith('sent:')) { const id = k.slice(5); for (const B of Object.values(C.banks || {})) { const x = (B.items || []).find(i => i.id === id); if (x) return { where: 'Тренажер речень · рівень ' + B.num, txt: x.uk, ans: x.sk[0] }; } return { where: 'Тренажер речень', txt: id }; }
  if (k.startsWith('tr:')) { const p = k.split(':'); return { where: 'Тренажер форм', txt: p[1] + ' · ' + (p[2] || '') }; }
  const [lp, a, b] = k.split(':'); const L = C.lessons[lp]; const where = L ? (L.track === 'g' ? 'Граматика ' : 'Лексика ') + L.num : lp;
  if (L && a && a.startsWith('lq')) { const q = ((L.text && L.text.qs) || [])[+a.slice(2)]; return q ? { where: where + ' · на слух', txt: q.q, ans: q.o[q.a] } : { where, txt: k }; }
  if (L && a && a[0] === 'q') { const q = ((L.text && L.text.qs) || [])[+a.slice(1)]; return q ? { where: where + ' · текст', txt: q.q, ans: q.o[q.a] } : { where, txt: k }; }
  const d = L && L.days.find(x => String(x.n) === a), t = d && d.tasks[+b];
  if (!t) return { where, txt: k };
  const ans = Array.isArray(t.a) ? t.a[0] : (t.o && typeof t.a === 'number') ? t.o[t.a] : t.t === 'tr' || t.t === 'build' ? (t.a || [t.sk])[0] : '';
  return { where: where + ' · день ' + a, txt: String(t.sk || t.uk || t.q || t.word || t.t).replace(/\*\*/g, ''), ans: ans || t.sk || '', type: t.t };
}
/** аналітика: завдання однієї теми — де помиляються і що саме відповідають. Рахується з уже завантажених подій, без нових читань бази */
function anTopicDialog(title, sub, evs) {
  const by = {};
  evs.forEach(x => { const o = by[x.k] = by[x.k] || { n: 0, sc: 0, wrong: [] }; const sc = x.st === 'ok' ? 1 : x.st === 'almost' ? 0.5 : 0; o.n++; o.sc += sc;
    if (x.st !== 'ok') o.wrong.push([x.who, x.u || '', x.st, x.t]); });
  const rows = Object.entries(by).map(([k, o]) => [k, o, Math.round(100 * o.sc / o.n)]).sort((a, b) => a[2] - b[2] || b[1].n - a[1].n);
  const body = rows.length ? h('div', { class: 'col', style: 'gap:10px' },
    h('p', { class: 'small muted', style: 'margin:0' }, sub + ' · ' + evs.length + ' ' + plural(evs.length, 'відповідь', 'відповіді', 'відповідей') + ' за вибраний період. Спершу — завдання з найменшою точністю.'),
    rows.map(([k, o, p]) => { const t = anTask(k);
      return h('div', { class: 'antopic' },
        h('div', { class: 'spread', style: 'gap:10px;align-items:flex-start' }, h('div', { style: 'min-width:0' }, h('div', { class: 'b' }, t.txt), t.ans ? h('div', { class: 'tiny muted' }, 'Правильно: ', h('b', null, String(t.ans).replace(/\*\*/g, ''))) : null),
          h('div', { style: 'text-align:right;flex:none' }, h('div', { class: 'rvpct ' + rvCls(p) }, p + '%'), h('div', { class: 'tiny muted' }, (o.n - o.wrong.length) + ' з ' + o.n))),
        o.wrong.length ? h('div', { class: 'col', style: 'gap:2px;margin-top:6px' }, o.wrong.sort((a, b) => b[3] - a[3]).slice(0, 6).map(([w, u, st]) =>
          h('div', { class: 'tiny' }, h('span', { class: 'muted' }, (NAMES[w] || w || '?') + ': '), u ? h('span', { class: st === 'almost' ? 'anu almost' : 'anu' }, '«' + String(u).slice(0, 160) + '»') : h('span', { class: 'muted' }, st === 'almost' ? '«майже»' : 'без тексту відповіді'))),
          o.wrong.length > 6 ? h('div', { class: 'tiny muted' }, '…ще ' + (o.wrong.length - 6)) : null) : null);
    }))
    : h('p', { class: 'muted', style: 'margin:0' }, 'За вибраний період відповідей на цю тему немає. Вибери довший період угорі («30 днів» або «Увесь час»).');
  dialog(title, body, [['Закрити', () => { }, 'ghost']]);
}
/** активний час: сума проміжків між сусідніми подіями, якщо проміжок ≤ 5 хв */
/** час за завданнями: лише поки відкрита сесія (ss … se/sx) і вкладка видима; паузи понад 5 хв не рахуються.
   Повертає { 'YYYY-MM-DD': секунди }. Сесія через північ ділиться між днями. */
function anTaskSec(evs) {
  const out = {}; let on = false, vis = true, prev = 0;
  for (const e of evs) {
    if (on && vis && prev) { const g = (e.t - prev) / 1000; if (g > 0 && g <= 300) { const d = dstr(new Date(e.t)); out[d] = (out[d] || 0) + g; } }
    prev = e.t;
    if (e.e === 'ss') { on = true; vis = true; }
    else if (e.e === 'se' || e.e === 'sx' || e.e === 'open') on = false;
    else if (e.e === 'hb') { if (e.r !== 'сесія') on = false; }
    else if (e.e === 'vis') vis = e.s !== 'hidden';
  }
  return out;
}
function anLoad(days, force) {
  const from = days === 'all' ? '2000-01-01' : addDays(today(), -(days - 1));
  if (!force && AN.cache && AN.cache.from <= from && Date.now() - AN.cache.at < 5 * 60000) return Promise.resolve(AN.cache.docs);
  flushAn();
  return window.Cloud.loadEvents(from).then(docs => { docs = anClean(docs); AN.cache = { from, at: Date.now(), docs }; return docs; });
}
/** події пише кожен учасник сам — зіпсований документ не має ламати аналітику для всіх */
const AI_ERR_CODES = ['net', 'model', 'rate', 'limit', 'off', 'auth', 'access', 'parse', 'no-provider', 'too-many', 'body', 'kind', 'admin', 'config'];
function anClean(docs) {
  const okv = v => (typeof v === 'string' && v.length <= 4000) || (typeof v === 'number' && Number.isFinite(v)) || typeof v === 'boolean';
  return (Array.isArray(docs) ? docs : []).filter(d => d && typeof d === 'object' && typeof d.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.day)).map(d => ({
    uid: String(d.uid || ''), email: typeof d.email === 'string' ? d.email : '', name: typeof d.name === 'string' ? d.name.slice(0, 40) : '', day: d.day, v: typeof d.v === 'string' ? d.v.slice(0, 40) : '',
    ev: (Array.isArray(d.ev) ? d.ev : []).filter(x => x && typeof x === 'object' && typeof x.e === 'string' && Number.isFinite(x.t)).map(x => { const o = {}; Object.keys(x).forEach(k => { if (okv(x[k])) o[k] = x[k]; });
      /* до 4.3.4 помилки ШІ записувались із кодом замість типу події — відновлюємо */
      if (o.ok === 0 && o.k && AI_ERR_CODES.includes(o.e)) { o.er = o.e; o.e = 'ai'; }
      return o; })
  }));
}
/** ціна токенів Claude, $ за мільйон: [вхідні, вихідні] */
const AI_PRICE = { h: [0.10, 0.50], s: [2, 10], o: [4, 20] };
const aiCost = x => { if (x.pv && x.pv !== 'claude') return 0; const p = AI_PRICE[x.m || (['les-words', 'les-day', 'les-text'].includes(x.k) ? 's' : 'h')] || AI_PRICE.h; return ((x.i || 0) * p[0] + (x.o || 0) * p[1]) / 1e6; };
const aiUsd = c => c > 0 && c < 0.001 ? 'менше $0,001' : '$' + c.toFixed(c < 0.1 ? 3 : 2).replace('.', ',');
/** «ШІ-помічник» в аналітиці. ai — звичайні запити, test — токени з тестового режиму (без запитів і дій) */
function anAiSec(sec, users, ai, test) {
  if (!ai.length && !test.length) return null;
  const K = { hw: 'домашка', 'mk-find': 'розбір помилок', explain: 'пояснення', judge: 'мій варіант', gloss: 'переклад слів', 'text-check': 'перевірка тексту', 'text-help': 'допомога з текстом', ask: 'питання', 'lesson-check': 'перевірка уроків', ping: 'перевірка зв\'язку', mnemo: 'асоціація', chat: 'розмова', 'chat-sum': 'розбір розмови', oral: 'оцінка говоріння', 'les-img': 'читання фото', 'les-words': 'слова для уроку', 'les-day': 'вправи для уроку', 'les-text': 'текст для уроку', b1w: 'оцінка письма B1', 'stt-fix': 'уточнення мовлення' };
  const num = n => n.toLocaleString('uk-UA'), sum = (a, k) => a.reduce((n, x) => n + (x[k] || 0), 0), tok = a => sum(a, 'i') + sum(a, 'o'), cost = a => a.reduce((n, x) => n + aiCost(x), 0);
  const names = {}; users.forEach(u => { names[u.key] = u.name; }); test.forEach(x => { if (!names[x.who]) names[x.who] = x.name; });
  const cnt = a => Object.entries(a.reduce((o, x) => { o[x.k] = (o[x.k] || 0) + 1; return o; }, {})).sort((x, y) => y[1] - x[1]).map(([k, n]) => (K[k] || k) + ' ' + n).join(', ');
  const rows = Object.entries(names).map(([k, nm]) => { const a = ai.filter(x => x.who === k), t = test.filter(x => x.who === k), bad = a.filter(x => !x.ok), ec = {}; bad.forEach(x => { ec[x.er || '?'] = (ec[x.er || '?'] || 0) + 1; });
    return a.length || t.length ? [h('b', null, nm), a.filter(x => x.ok).length || '·', num(tok(a) + tok(t)), aiUsd(cost(a) + cost(t)), Object.entries(ec).map(([e, n]) => n + (e !== '?' ? ' (' + e + ')' : '')).join(', ') || '·', cnt(a.filter(x => x.ok)) || '·'] : null; }).filter(Boolean);
  const all = ai.concat(test);
  return sec('ШІ-помічник', 'Токенів: ' + num(sum(all, 'i')) + ' вхідних, ' + num(sum(all, 'o')) + ' вихідних · приблизно ' + aiUsd(cost(all)) + ' за період · запитів: ' + ai.filter(x => x.ok).length + '.' + (test.length ? ' З них у тестовому режимі: ' + num(tok(test)) + ' токенів, приблизно ' + aiUsd(cost(test)) + ' (у кількість запитів не входять).' : ''),
    anTable(['Хто', 'Запитів', 'Токенів', 'Приблизно', 'Помилок', 'На що'], rows));
}
function anAgg(docs, days, who) {
  const from = addDays(today(), -(days - 1)), dayList = Array.from({ length: days }, (_, i) => addDays(from, i));
  const U = {}, test = [];
  docs.forEach(d => {
    if (!d || d.day < from) return;
    const key = EMAIL_KEY[String(d.email || '').toLowerCase()] || d.email; if (who !== 'all' && key !== who) return;
    /* токени з тестового режиму рахуємо окремо: на активність, дні й запити вони не впливають */
    const evs = (d.ev || []).filter(x => x.e !== 'ait'); (d.ev || []).forEach(x => { if (x.e === 'ait') test.push(Object.assign({ who: key, name: NAMES[key] || d.name || key }, x)); });
    if (!evs.length) return;
    const u = U[key] = U[key] || { key, name: NAMES[key] || d.name || key, email: d.email, byDay: {}, ev: [], v: d.v };
    u.byDay[d.day] = 0; u.ev.push(...evs); if (d.v) u.v = d.v;
  });
  Object.values(U).forEach(u => {
    u.ev.sort((x, y) => x.t - y.t);
    Object.entries(anTaskSec(u.ev)).forEach(([d, sec]) => { if (d >= from) u.byDay[d] = Math.round(sec / 60); });
    u.mins = Object.values(u.byDay).reduce((a, b) => a + b, 0);
    u.days = Object.keys(u.byDay).filter(d => u.ev.some(e => e.e !== 'vis' && dstr(new Date(e.t)) === d)).length;
    u.last = u.ev.length ? u.ev[u.ev.length - 1].t : 0;
    const c = e => u.ev.filter(x => x.e === e);
    u.au = Math.round(c('au').reduce((n, x) => n + (x.s || 0), 0) / 60);
    u.ss = c('ss').filter(x => !x.re).length; u.se = c('se').length; u.sx = c('sx').length;
    const ans = c('ans'); u.ans = ans.length; u.ok = ans.filter(x => x.st === 'ok').length;
    u.open = c('open').slice(-1)[0] || null;
  });
  return { U, dayList, test, all: Object.values(U).flatMap(u => u.ev.map(e => Object.assign({ who: u.key }, e))) };
}
const anTable = (head, rows, cls) => rows.length ? h('div', { class: 'tablewrap' }, h('table', { class: 'atable' + (cls ? ' ' + cls : '') }, h('thead', null, h('tr', null, head.map(x => h('th', null, x)))), h('tbody', null, rows.map(r => h('tr', null, r.map(c => h('td', null, c))))))) : h('p', { class: 'small muted' }, 'Поки немає даних за цей період.');
const anWhen = t => { if (!t) return '—'; const d = new Date(t), ds = dstr(d); return (ds === today() ? 'сьогодні' : ds === addDays(today(), -1) ? 'вчора' : anDayL(ds)) + ' ' + hm(d); };
const pct = (a, b) => b ? Math.round(100 * a / b) + '%' : '—';
const AN_PLAT = { android: 'Android', ios: 'iPhone/iPad', windows: 'Windows', mac: 'Mac', linux: 'Linux' }, AN_BR = { chrome: 'Chrome', edge: 'Edge', firefox: 'Firefox', safari: 'Safari', opera: 'Opera' };
const anDev = o => [AN_PLAT[o.plat] || o.plat || '?', o.pwa ? 'застосунок' : AN_BR[o.br] || o.br].filter(Boolean).join(' · ');
/** стовпчики «хвилини по днях»: один колір, підказка при наведенні/фокусі з розкладом по людях */
function anBars(dayList, U) {
  /* до 60 днів — стовпчик на день; більше — на тиждень (з понеділка) */
  const weekly = dayList.length > 60, buckets = [];
  dayList.forEach(d => {
    if (!weekly) { buckets.push({ lab: d.slice(8) + '.' + d.slice(5, 7), title: anDayL(d), keys: [d] }); return; }
    const dt = new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)), mon = addDays(d, -((dt.getDay() + 6) % 7));
    const last = buckets[buckets.length - 1];
    if (last && last.mon === mon) last.keys.push(d); else buckets.push({ mon, lab: mon.slice(8) + '.' + mon.slice(5, 7), title: 'тиждень з ' + anDayL(mon), keys: [d] });
  });
  const sum = (u, b) => b.keys.reduce((a, k) => a + (u.byDay[k] || 0), 0);
  const vals = buckets.map(b => Object.values(U).reduce((a, u) => a + sum(u, b), 0)), max = Math.max(10, ...vals);
  const nice = Math.ceil(max / 10) * 10;
  const tip = h('div', { class: 'ctip', hidden: true, role: 'status' });
  const show = (i, el) => { const b = buckets[i]; const per = Object.values(U).map(u => [u.name, sum(u, b)]).filter(x => x[1] > 0).sort((a, c) => c[1] - a[1]);
    tip.replaceChildren(h('b', null, b.title + ': ' + vals[i] + ' хв'), ...per.map(([n, m]) => h('div', { class: 'tiny' }, n + ' — ' + m + ' хв'))); tip.hidden = false;
    const r = el.getBoundingClientRect(), pr = wrap.getBoundingClientRect(); tip.style.left = Math.min(Math.max(0, r.left - pr.left + r.width / 2 - 75), pr.width - 150) + 'px'; };
  const step = buckets.length <= 14 ? 1 : Math.ceil(buckets.length / 10);
  const bars = h('div', { class: 'bars' }, buckets.map((b, i) => h('div', { class: 'bcol' },
    h('div', { class: 'bar' + (vals[i] ? '' : ' zero'), style: 'height:' + (vals[i] ? Math.max(2, 100 * vals[i] / nice) : 0) + '%', tabindex: 0, role: 'img', 'aria-label': b.title + ': ' + vals[i] + ' хвилин', onmouseenter: e => show(i, e.currentTarget), onfocus: e => show(i, e.currentTarget), onmouseleave: () => { tip.hidden = true; }, onblur: () => { tip.hidden = true; } }),
    h('span', { class: 'bx' }, (i % step === 0 || i === buckets.length - 1) ? b.lab : ''))));
  const wrap = h('div', { class: 'bchart' }, h('div', { class: 'grid' }, [nice, nice / 2, 0].map(v => h('div', { class: 'gl' }, h('span', null, v)))), bars, tip);
  return wrap;
}
VIEWS.analytics = main => {
  if (!CLOUD || !isAdmin() || !window.Cloud || !window.Cloud.loadEvents) { main.append(h('div', { class: 'stack' }, h('h1', null, 'Аналітика'), h('p', { class: 'muted' }, 'Сторінка лише для адміна.'))); return; }
  const ui = AN.ui = AN.ui || { days: 7, who: 'all' };
  const body = h('div', { class: 'stack' }, h('p', { class: 'muted' }, 'Завантажую дані…'));
  const chip = (v, l) => h('button', { class: 'chip' + (ui.days === v ? ' on' : ''), 'aria-pressed': ui.days === v ? 'true' : 'false', onclick: () => { ui.days = v; render(); } }, l);
  const whoSel = h('select', { class: 'txt', style: 'max-width:200px;min-height:40px', 'aria-label': 'Чиї дані' }, h('option', { value: 'all' }, 'Усі'), Object.keys(NAMES).map(k => h('option', { value: k, selected: ui.who === k }, NAMES[k])));
  whoSel.addEventListener('change', () => { ui.who = whoSel.value; render(); });
  main.append(h('div', { class: 'stack', style: 'max-width:1100px' }, h('h1', null, 'Аналітика'), repBox(),
    h('div', { class: 'row wrap filters', style: 'gap:8px;align-items:center' }, chip(7, '7 днів'), chip(14, '14 днів'), chip(30, '30 днів'), chip('all', 'За весь час'), whoSel,
      h('button', { class: 'btn ghost small', onclick: () => { AN.cache = null; render(); } }, 'Оновити'),
      h('button', { class: 'btn ghost small', onclick: () => { const blob = new Blob([JSON.stringify((AN.cache && AN.cache.docs) || [], null, 1)], { type: 'application/json' }); const a = h('a', { href: URL.createObjectURL(blob), download: 'analytics-' + today() + '.json' }); document.body.append(a); a.click(); a.remove(); } }, 'Завантажити дані (JSON)')),
    body));
  anLoad(ui.days).then(docs => {
    if (ROUTE !== 'analytics') return;
    const first = docs.reduce((m, d) => d && d.day && d.day < m ? d.day : m, today());
    const nDays = ui.days === 'all' ? Math.round((new Date(today() + 'T12:00') - new Date(first + 'T12:00')) / 86400000) + 1 : ui.days;
    const { U, dayList, all, test: testAi } = anAgg(docs, nDays, ui.who), users = Object.values(U).sort((a, b) => b.mins - a.mins);
    const ev = e => all.filter(x => x.e === e);
    const ans = ev('ans'), ss = ev('ss').filter(x => !x.re), se = ev('se'), sx = ev('sx');
    const okAll = ans.filter(x => x.st === 'ok').length;
    const activeToday = users.filter(u => u.ev.some(e => e.e !== 'vis' && dstr(new Date(e.t)) === today())).length;
    const tile = (n, l, sub) => h('div', { class: 'stat' }, h('div', { class: 'sn' }, n), h('div', { class: 'sl' }, l), sub ? h('div', { class: 'tiny muted' }, sub) : null);
    /* сесії за типами */
    const kinds = {}; ss.forEach(x => { const k = anKind(x.k); (kinds[k] = kinds[k] || { st: 0, fin: 0, ex: 0, pos: [] }).st++; });
    se.forEach(x => { const k = anKind(x.k); (kinds[k] = kinds[k] || { st: 0, fin: 0, ex: 0, pos: [] }).fin++; });
    sx.forEach(x => { const k = anKind(x.k); const o = kinds[k] = kinds[k] || { st: 0, fin: 0, ex: 0, pos: [] }; o.ex++; if (x.n) o.pos.push(Math.round(100 * (x.i || 0) / x.n)); });
    /* найважчі завдання */
    const byTask = {}; ans.filter(x => x.k).forEach(x => { const o = byTask[x.k] = byTask[x.k] || { n: 0, bad: 0, al: 0, ms: [], wrong: [] }; o.n++; if (x.st === 'bad') o.bad++; if (x.st === 'almost') o.al++; if (x.ms) o.ms.push(x.ms); if (x.st !== 'ok' && x.u && !o.wrong.includes(x.u)) o.wrong.push(x.u); });
    const minN = nDays >= 14 ? 3 : 2;
    const hard = Object.entries(byTask).filter(([, o]) => o.n >= minN && o.bad + o.al > 0).sort((a, b) => (b[1].bad + b[1].al) / b[1].n - (a[1].bad + a[1].al) / a[1].n || b[1].n - a[1].n).slice(0, 15);
    const typeStat = {}; ans.forEach(x => { const o = typeStat[x.y || '—'] = typeStat[x.y || '—'] || { n: 0, ok: 0, ms: [] }; o.n++; if (x.st === 'ok') o.ok++; if (x.ms) o.ms.push(x.ms); });
    const med = a => { if (!a.length) return '—'; const b = a.slice().sort((x, y) => x - y); return Math.round(b[Math.floor(b.length / 2)] / 1000) + ' с'; };
    const wrongAll = ans.filter(x => x.st !== 'ok').sort((a, b) => b.t - a.t).slice(0, 60), wrongRecent = wrongAll.slice(0, ui.moreWrong ? 60 : 10);
    /* функції */
    const featRows = Object.keys(AN_EV).map(e => [AN_EV[e], ...users.map(u => u.ev.filter(x => x.e === e).length || '·')]);
    featRows.push(['Тренажер форм (сесій)', ...users.map(u => u.ev.filter(x => x.e === 'ss' && /Тренажер форм/.test(x.k || '')).length || '·')]);
    featRows.push(['Тренажер речень (сесій)', ...users.map(u => u.ev.filter(x => x.e === 'ss' && /^sent:/.test(x.k || '')).length || '·')]);
    featRows.push(['Знайомство: пройшов до кінця', ...users.map(u => u.ev.filter(x => x.e === 'onb' && x.a === 'done').length || '·')]);
    featRows.push(['Знайомство: пропустив', ...users.map(u => u.ev.filter(x => x.e === 'onb' && x.a === 'skip').map(x => 'на кроці ' + (x.s || '?')).join(', ') || '·')]);
    featRows.push(['Повідомив про проблему', ...users.map(u => u.ev.filter(x => x.e === 'rep').length || '·')]);
    featRows.push(['Вимова: завдань / з них за 3 с і швидше', ...users.map(u => { const a = u.ev.filter(x => x.e === 'spk'); return a.length ? a.length + ' / ' + a.filter(x => (x.s || 0) <= 3).length : '·'; })]);
    featRows.push(['Розминка (сесій)', ...users.map(u => u.ev.filter(x => x.e === 'ss' && /Розминк/i.test(x.k || '')).length || '·')]);
    /* слова */
    const cnt = (arr, f) => { const m = {}; arr.forEach(x => { const k = f(x); if (k) m[k] = (m[k] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
    const taps = cnt(ev('tap'), x => String(x.w || '').toLowerCase()).slice(0, 24);
    const tapWho = {}; ev('tap').forEach(x => { const w = String(x.w || '').toLowerCase(); (tapWho[w] = tapWho[w] || new Set()).add(x.who); });
    /* додані в картки: яке слово натиснули перед цим (форма в реченні) і як зберегли */
    const adds = ev('myc').sort((a, b) => b.t - a.t).map(x => { const prev = all.filter(y => y.e === 'tap' && y.who === x.who && y.t <= x.t && x.t - y.t < 180000).sort((a, b) => b.t - a.t)[0]; return { x, form: prev ? prev.w : '', n: (tapWho[String(prev ? prev.w : '').toLowerCase()] || new Set()).size }; });
    const addedForms = new Set(adds.map(a => String(a.form).toLowerCase()));
    const views = {}; ev('view').forEach(x => { const r = anRoute(x.r); const o = views[r] = views[r] || { n: 0, who: new Set() }; o.n++; o.who.add(x.who); });
    const clicks = cnt(ev('click'), x => anRoute(x.r) + ' → ' + x.l).slice(0, 25);
    const errs = {}; ev('err').forEach(x => { const k = x.m + ' @ ' + (x.s || ''); const o = errs[k] = errs[k] || { n: 0, who: new Set(), v: '', t: 0 }; o.n++; o.who.add(NAMES[x.who] || x.who); if (x.t > o.t) { o.t = x.t; o.v = x.v || ''; } });
    const sec = (title, note, ...kids) => h('div', { class: 'card' }, h('h3', null, title), note ? h('p', { class: 'small muted', style: 'margin-top:-4px' }, note) : null, ...kids);
    /* пристрої й озвучка: останній стан кожного пристрою (id пристрою з 3.8; старі — за платформою й браузером) */
    const devs = {};
    all.filter(x => x.e === 'open' || x.e === 'tts').forEach(x => {
      const key = x.who + '|' + (x.d || [x.plat, x.br, x.pwa ? 1 : 0].join('/'));
      const o = devs[key] = devs[key] || { who: x.who, legacy: !x.d, t: 0, tts: null };
      if (x.t >= o.t) { o.t = x.t; if (x.plat) Object.assign(o, { plat: x.plat, br: x.br, pwa: x.pwa }); }
      if (x.e === 'tts' && (!o.tts || x.t >= o.tts.t)) o.tts = x;
    });
    Object.entries(devs).forEach(([k, o]) => { if (o.legacy && Object.values(devs).some(y => !y.legacy && y.who === o.who && y.plat === o.plat && y.br === o.br && !!y.pwa === !!o.pwa)) delete devs[k]; });
    const devRows = Object.values(devs).sort((a, b) => ((a.tts ? (a.tts.ok ? 2 : 0) : 1) - (b.tts ? (b.tts.ok ? 2 : 0) : 1)) || String(NAMES[a.who] || a.who).localeCompare(NAMES[b.who] || b.who) || b.t - a.t);
    const noVoice = devRows.filter(o => o.tts && !o.tts.ok);
    body.replaceChildren(
      h('div', { class: 'stats' }, tile(activeToday, 'активні сьогодні'), tile(users.filter(u => u.days).length, ui.days === 'all' ? 'активні за весь час' : 'активні за ' + ui.days + ' дн.', ui.days === 'all' ? 'з ' + anDayL(first) : null), tile(users.reduce((a, u) => a + u.mins, 0), 'хвилин навчання'),
        tile(se.length + ' / ' + ss.length, 'сесій завершено / почато'), tile(pct(okAll, ans.length), 'правильних відповідей', ans.length + ' відповідей')),
      sec(dayList.length > 60 ? 'Хвилини навчання по тижнях' : 'Хвилини навчання по днях', 'Лише час за завданнями: поки відкрита сесія, картки чи тренажер. Паузи понад 5 хвилин і інші сторінки не рахуються. Наведи на стовпчик, щоб побачити, хто скільки.', anBars(dayList, U)),
      sec('Люди', 'Вогник і «сесія на сьогодні» — з прогресу; решта — за обраний період.', anTable(['Хто', 'Роль', 'Остання дія', 'Днів', 'Хв', 'Слух, хв', 'Сесій', 'Кинуто', 'Відповідей', 'Точність', 'Вогник', 'Сьогодні', 'Пристрій', 'Версія'],
        users.map(u => { const st = stateOf(u.key); const o = u.open || {}; return [h('b', null, u.name), ROLE_UA[roleOf(u.key)] || '—', anWhen(u.last), u.days, u.mins, u.au || '·', u.se + ' / ' + u.ss, u.sx || '·', u.ans, pct(u.ok, u.ans), st ? streakOf(st) : '—', st && st.daily && st.daily[today()] ? (st.daily[today()] === true ? '✓ пройдена' : 'частина 1') : '—', o.plat ? o.plat + (o.pwa ? ', застосунок' : ', ' + o.br) : '—', u.v || '—']; }))),
      ui.who !== 'all' ? (() => {
        const lines = all.filter(x => x.who === ui.who).sort((a, b) => b.t - a.t).map(x => [x, anLogLine(x)]).filter(([, l]) => l);
        const shown = lines.slice(0, ui.moreLog ? 400 : 80);
        if (!lines.length) return sec('Журнал дій: ' + (NAMES[ui.who] || ui.who), null, h('p', { class: 'small muted', style: 'margin:0' }, 'За цей період дій немає. Якщо людина казала, що заходила, — значить, вона не пройшла вхід: перевір, чи її пошта є в «Учасниках» і чи була ввімкнена реєстрація («Enable create») у Firebase, коли вона входила вперше.'));
        let lastDay = '';
        return sec('Журнал дій: ' + (NAMES[ui.who] || ui.who), 'Що людина робила, від найновішого. Час — твій місцевий.',
          h('div', { class: 'anlog' }, shown.map(([x, l]) => { const d = dstr(new Date(x.t)), head = d !== lastDay ? h('div', { class: 'anlog-day' }, fmtDate(d)) : null; lastDay = d;
            return [head, h('div', { class: 'anlog-row' + (/^⚠/.test(l) ? ' warn' : '') }, h('span', { class: 'anlog-t' }, new Date(x.t).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit', second: '2-digit' })), h('span', null, l))]; })),
          lines.length > shown.length ? h('button', { class: 'link small', onclick: () => { ui.moreLog = true; render(); } }, 'Показати ще ' + (lines.length - shown.length)) : null);
      })() : null,
      /* ---------- повторення й слабкі теми групи ---------- */
      (() => {
        const people = Object.keys(NAMES).filter(k => (ui.who === 'all' || k === ui.who) && stateOf(k));
        if (!people.length) return '';
        const out = [];
        /* 1. хто скільки повторень зарахував (зі стану прогресу, не з періоду) */
        const sums = people.map(k => [k, rvSummary(stateOf(k), k)]);
        if (sums.some(([, a]) => a.some(x => x.status !== 'lock'))) {
          const cell = x => h('span', { class: 'rvmini ' + x.status, title: 'Контрольна ' + x.b.n + ': ' + (x.status === 'pass' ? 'зараховано, ' + Math.round(x.r.best) + '%' : x.status === 'retry' ? 'не зараховано, найкраще ' + Math.round(x.r.best) + '%' : x.status === 'open' ? 'відкрито, ще не проходив' : 'закрито') }, x.status === 'pass' || x.status === 'retry' ? String(Math.round(x.r.best)) : x.status === 'open' ? '·' : '');
          out.push(sec('Контрольні', 'Стан на зараз (з прогресу). Клітинки — контрольні 1–15: зелена — зараховано (число — найкращий %), помаранчева — ще ні, синя — відкрито, але не проходив, сіра — закрито.',
            anTable(['Хто', 'Зараховано', 'Спроб', 'Контрольні 1–15', 'Слабких тем'], sums.map(([k, a]) => {
              const st = stateOf(k), rt = st.rtopic && typeof st.rtopic === 'object' ? Object.values(st.rtopic).filter(t => t && Number.isFinite(t.p) && t.p < RV_WEAK).length : 0;
              return [h('b', null, NAMES[k] || k), a.filter(x => x.status === 'pass').length + ' з ' + RV_BLOCKS.length, a.reduce((n, x) => n + (x.r ? +x.r.tries || 1 : 0), 0) || '·', h('div', { class: 'rvminis' }, a.map(cell)), rt || '·'];
            }))));
        }
        /* 2. найслабші теми в повтореннях (остання спроба кожної людини) */
        const RT = {};
        people.forEach(k => { const st = stateOf(k); Object.entries(st.rtopic && typeof st.rtopic === 'object' ? st.rtopic : {}).forEach(([tk, t]) => {
          if (!t || !Number.isFinite(t.p) || !C.lessons[String(tk).split(':')[0]]) return; const o = RT[tk] = RT[tk] || { name: t.name || tk, n: t.n, ps: [] }; o.ps.push([k, t.p]); }); });
        const rtRows = Object.entries(RT).map(([tk, o]) => [tk, o, Math.round(o.ps.reduce((x, y) => x + y[1], 0) / o.ps.length)]).filter(r => r[2] < RV_PASS).sort((a, b) => a[2] - b[2] || b[1].ps.length - a[1].ps.length).slice(0, 12);
        const whoList = ps => ps.sort((a, b) => a[1] - b[1]).map(([k, p]) => (NAMES[k] || k) + ' ' + p + '%').join(', ');
        if (rtRows.length) out.push(sec('Найслабші теми в контрольних', 'Середній результат теми в останній спробі кожної людини (показано теми нижче ' + RV_PASS + '%). Натисни на тему — побачиш завдання з контрольних за вибраний період.',
          anTable(['Тема', 'Де розбирали', 'Середнє', 'Хто'], rtRows.map(([tk, o, p]) => [h('button', { class: 'link b antlink', type: 'button', title: 'Показати завдання', onclick: () => anTopicDialog(o.name, rvWhere(tk) + ' · повторення ' + o.n, ans.filter(x => /^review-/.test(x.sk || '') && (x.k || '').startsWith(tk + ':') && (ui.who === 'all' || x.who === ui.who))) }, o.name), rvWhere(tk) + ' · повт. ' + o.n, h('span', { class: 'rvpct ' + rvCls(p) }, p + '%'), whoList(o.ps)]))));
        /* 3. найслабші теми в уроках (відповіді за обраний період, без повторень) */
        const LT = {};
        ans.forEach(x => { const m = /^([gv]\d{2}):(\d+):\d+$/.exec(x.k || ''); if (!m || /^review-/.test(x.sk || '') || (ui.who !== 'all' && x.who !== ui.who)) return;
          const L = C.lessons[m[1]]; const d = L && (L.days || []).find(y => String(y.n) === m[2]); if (!d || rvSkipDay(d)) return;
          const tk = m[1] + ':' + m[2], o = LT[tk] = LT[tk] || { name: d.title || ('День ' + d.n), n: 0, sc: 0, who: {} };
          const sc = x.st === 'ok' ? 1 : x.st === 'almost' ? 0.5 : 0; o.n++; o.sc += sc; const w = o.who[x.who] = o.who[x.who] || [0, 0]; w[0] += sc; w[1]++; });
        const minA = ui.who === 'all' ? 6 : 4;
        const ltRows = Object.entries(LT).filter(([, o]) => o.n >= minA).map(([tk, o]) => [tk, o, Math.round(100 * o.sc / o.n)]).filter(r => r[2] < 90).sort((a, b) => a[2] - b[2] || b[1].n - a[1].n).slice(0, 12);
        out.push(sec('Найслабші теми в уроках', 'Точність відповідей за обраний період по днях уроків (без повторень; мінімум ' + minA + ' відповідей на тему). Натисни на тему — побачиш завдання й неправильні відповіді.',
          ltRows.length ? anTable(['Тема', 'Де', 'Точність', 'Відповідей', 'Хто'], ltRows.map(([tk, o, p]) => [h('button', { class: 'link b antlink', type: 'button', title: 'Показати завдання', onclick: () => anTopicDialog(o.name, rvWhere(tk), ans.filter(x => !/^review-/.test(x.sk || '') && (x.k || '').startsWith(tk + ':') && (ui.who === 'all' || x.who === ui.who))) }, o.name), rvWhere(tk), h('span', { class: 'rvpct ' + rvCls(p) }, p + '%'), o.n,
            Object.entries(o.who).map(([k, w]) => [k, Math.round(100 * w[0] / w[1])]).sort((a, b) => a[1] - b[1]).map(([k, q]) => (NAMES[k] || k) + ' ' + q + '%').join(', ')]))
            : h('p', { class: 'small muted', style: 'margin:0' }, 'За цей період замало відповідей або слабких тем немає (усі ≥ 90%).')));
        const f = document.createDocumentFragment(); out.forEach(x => f.append(x)); return f;
      })(),
      anAiSec(sec, users, all.filter(x => x.e === 'ai' && x.k !== 'lesson-run'), testAi),
      sec('Пристрої й словацька озвучка', noVoice.length ? 'Без озвучки: ' + noVoice.map(o => (NAMES[o.who] || o.who) + ' (' + anDev(o) + ')').join(', ') + '. Можна надіслати їм розділ довідки «Словацька озвучка».' : 'Стан перевіряється при кожному запуску. «Ще не відомо» — пристрій ще не відкривав версію 3.8.',
        anTable(['Хто', 'Пристрій', 'Словацька озвучка', 'Востаннє'], devRows.map(o => [h('b', null, NAMES[o.who] || o.who), anDev(o), !o.tts ? h('span', { class: 'muted' }, 'ще не відомо') : o.tts.ok ? h('span', { class: 'yes' }, '✓ є' + (o.tts.vn ? ' — ' + o.tts.vn : '')) : h('span', { class: 'no' }, '✗ немає'), anWhen(o.t)]))),
      sec('Сесії', 'Скільки почали, закінчили й кинули. «Де кидають» — середня позиція виходу.', anTable(['Тип', 'Почато', 'Завершено', 'Кинуто', 'Де кидають'],
        Object.entries(kinds).sort((a, b) => b[1].st - a[1].st).map(([k, o]) => [k, o.st, o.fin, o.ex || '·', o.pos.length ? 'на ~' + Math.round(o.pos.reduce((a, b) => a + b, 0) / o.pos.length) + '%' : '—']))),
      sec('Найважчі завдання', 'Найвищий відсоток помилок (мінімум ' + minN + ' спроби). Кандидати на виправлення або кращу підказку.', anTable(['Де', 'Завдання', 'Правильно', 'Спроб', 'Помилок', 'Як помилялись'],
        hard.map(([k, o]) => { const t = anTask(k); return [h('span', { class: 'tiny' }, t.where), h('span', { lang: 'sk' }, t.txt), h('span', { lang: 'sk', class: 'tiny' }, t.ans || '—'), o.n, pct(o.bad + o.al, o.n), h('span', { lang: 'sk', class: 'tiny' }, o.wrong.slice(0, 3).join(' · ') || '—')]; }))),
      sec('Типи завдань', 'Точність і середній (медіанний) час на відповідь.', anTable(['Тип', 'Відповідей', 'Точність', 'Час'], Object.entries(typeStat).sort((a, b) => b[1].n - a[1].n).map(([y, o]) => [anType(y), o.n, pct(o.ok, o.n), med(o.ms)]))),
      sec('Останні неправильні відповіді', 'Шукай тут випадки, коли відповідь насправді правильна, а перевірка її не прийняла.', anTable(['Коли', 'Хто', 'Завдання', 'Відповідь', 'Очікувалось'],
        wrongRecent.map(x => { const t = anTask(x.k); return [anWhen(x.t), NAMES[x.who] || x.who, h('span', null, h('span', { class: 'tiny muted' }, t.where + ' · '), h('span', { lang: 'sk' }, t.txt)), h('b', { lang: 'sk' }, (x.st === 'almost' ? '≈ ' : '') + (x.u || '—')), h('span', { lang: 'sk' }, t.ans || '—')]; })),
        wrongAll.length > wrongRecent.length ? h('button', { class: 'btn ghost small', style: 'align-self:flex-start;margin-top:8px', onclick: () => { ui.moreWrong = true; render(); } }, 'Показати ще ' + (wrongAll.length - wrongRecent.length)) : null),
      sec('Функції', 'Скільки разів кожен користувався.', anTable(['Що', ...users.map(u => u.name)], featRows)),
      sec('Слова, які натискають найчастіше', 'Найчастіше натискають слова, які погано пам\'ятають. Число — скільки разів, у дужках — скільки людей; ★ — хтось додав це слово в картки.', taps.length ? h('div', { class: 'row wrap', style: 'gap:6px' }, taps.map(([w, n]) => h('span', { class: 'chip', lang: 'sk' }, (addedForms.has(w) ? '★ ' : '') + w + ' · ' + n + (tapWho[w] && tapWho[w].size > 1 ? ' (' + tapWho[w].size + ')' : '')))) : h('p', { class: 'small muted' }, 'Поки немає.')),
      sec('Додані в «Мої слова»', 'Слова, які людина натиснула й одразу додала в картки, — найважчі для неї. «Натискали людей» — скільки людей натискали це слово за період.', anTable(['Коли', 'Хто', 'Натиснуто', 'Збережено як', 'Переклад', 'Натискали людей'],
        adds.slice(0, ui.moreAdds ? 80 : 12).map(a => [anWhen(a.x.t), NAMES[a.x.who] || a.x.who, h('span', { lang: 'sk' }, a.form || '—'), h('b', { lang: 'sk' }, a.x.w || '—'), a.x.uk || '—', a.n || '—'])),
        adds.length > 12 && !ui.moreAdds ? h('button', { class: 'btn ghost small', style: 'align-self:flex-start;margin-top:8px', onclick: () => { ui.moreAdds = true; render(); } }, 'Показати ще ' + (adds.length - 12)) : null),
      sec('Розділи', 'Скільки разів відкривали і скільки людей.', anTable(['Розділ', 'Відкрито', 'Людей'], Object.entries(views).sort((a, b) => b[1].n - a[1].n).map(([r, o]) => [r, o.n, o.who.size]))),
      sec('Кнопки', 'Що натискають (без варіантів відповідей у вправах).', anTable(['Де → що', 'Разів'], clicks)),
      sec('Збої платформи', 'Помилки JavaScript у людей. Порожньо — добре.', anTable(['Помилка', 'Разів', 'У кого', 'Версія', 'Остання'], Object.entries(errs).sort((a, b) => b[1].t - a[1].t).map(([m, o]) => [h('code', { class: 'tiny' }, m), o.n, [...o.who].join(', '), o.v || '—', anWhen(o.t)]))),
      h('p', { class: 'tiny muted' }, 'Даних: ' + all.length + ' подій від ' + users.length + ' ' + plural(users.length, 'людини', 'людей', 'людей') + '. Оновлено ' + hm(new Date(AN.cache ? AN.cache.at : Date.now())) + '.'));
  }).catch(e => { body.replaceChildren(h('div', { class: 'note' }, 'Не вдалося завантажити: ' + (e.code || e.message) + '. Якщо це «permission-denied» — перевір, чи оновлено правила Firestore.')); });
};
/** ключ профілю для нового учасника: з частини пошти до @, лише латиниця й цифри, без збігів */
function newKey(email) {
  let base = String(email).split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20) || 'user', k = base, i = 2;
  const used = new Set(Object.values((ACC && ACC.people) || {}).map(p => p.key));
  while (used.has(k)) k = base + i++;
  return k;
}
/** адмін: вогник і дні людини. Торкнись дня — зарахувати або зняти. Зберігається в config/access, прогрес людини не змінюється */
function dayEditor(em, draft, saveAll) {
  const p = draft.people[em]; if (!p) return;
  const key = p.key, st = stateOf(key), fix = Object.assign({}, p.days || {});
  const base = d => !!(st && st.sessions && st.sessions[d]);
  const on = d => fix[d] === 1 ? true : fix[d] === 0 ? false : base(d);
  const t = today(), s0 = addDays(t, -34); /* 5 тижнів, з понеділка */
  const start = addDays(s0, -((new Date(s0 + 'T12:00:00').getDay() + 6) % 7));
  const box = h('div', { class: 'col', style: 'gap:10px' });
  const streakNow = () => { let d = t; if (!on(d)) d = addDays(d, -1); let n = 0; while (on(d) && n < 3000) { n++; d = addDays(d, -1); } return n; };
  const draw = () => {
    const cells = []; for (let d = start; d <= t; d = addDays(d, 1)) {
      const f = fix[d], cls = 'dfx' + (on(d) ? ' on' : '') + (f === 1 && !base(d) ? ' add' : '') + (f === 0 && base(d) ? ' del' : '') + (d === t ? ' today' : '');
      cells.push(h('button', { class: cls, type: 'button', title: fmtDate(d) + (base(d) ? ' · займався(-лась)' : ''), 'aria-pressed': on(d) ? 'true' : 'false', 'aria-label': fmtDate(d), onclick: () => {
        if (on(d)) { if (f === 1 && !base(d)) delete fix[d]; else fix[d] = 0; } else { if (f === 0 && base(d)) delete fix[d]; else fix[d] = 1; } draw(); } }, String(+d.slice(8))));
    }
    box.replaceChildren(
      h('div', { class: 'spread' }, h('span', { class: 'b' }, 'Вогник зараз: ', h('span', { style: 'color:var(--orange-t)' }, streakNow())), Object.keys(fix).length ? h('button', { class: 'link small', type: 'button', onclick: () => { Object.keys(fix).forEach(k => delete fix[k]); draw(); } }, 'Прибрати всі правки') : null),
      h('div', { class: 'dfxg' }, ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'].map(x => h('span', null, x)), cells),
      h('div', { class: 'row wrap tiny muted', style: 'gap:12px' }, h('span', null, h('i', { class: 'dfxl on' }), ' зараховано'), h('span', null, h('i', { class: 'dfxl add' }), ' додано тобою'), h('span', null, h('i', { class: 'dfxl del' }), ' знято тобою')));
  };
  draw();
  dialog('Вогник і дні · ' + p.name, h('div', { class: 'col' }, h('p', { class: 'small muted' }, 'Торкнись дня, щоб зарахувати його або зняти. Зміну видно у вогнику. Сам прогрес людини не змінюється.'), box),
    [['Скасувати', () => { }, 'ghost'], ['Зберегти', () => { const keep = {}; const lim = addDays(t, -400); Object.entries(fix).forEach(([d, v]) => { if (d >= lim) keep[d] = v; }); if (Object.keys(keep).length) p.days = keep; else delete p.days; saveAll(p.name + ': дні збережено', () => pubFor(key, em)); }]]);
}
VIEWS.people = main => {
  if (!CLOUD || !isAdmin() || !ACC) { main.append(h('div', { class: 'stack' }, h('h1', null, 'Учасники'), h('p', { class: 'muted' }, 'Сторінка лише для адміна.'))); return; }
  const draft = JSON.parse(JSON.stringify({ people: ACC.people, roles: ACC.roles }));
  const status = h('p', { class: 'small muted' });
  const saveAll = (msg, then) => { status.textContent = 'Зберігаю…'; window.Cloud.saveAccess(Object.assign({}, ACC, draft)).then(() => { applyAccess(Object.assign({}, ACC, draft)); toast(msg || 'Збережено'); render(); if (then) then(); }, e => { status.textContent = 'Помилка: ' + (e.code || e.message); }); };
  const me = (window.Cloud.email || '').toLowerCase();
  const rows = Object.entries(draft.people).sort((a, b) => ['admin', 'editor', 'student', 'viewer'].indexOf(draft.roles[a[0]]) - ['admin', 'editor', 'student', 'viewer'].indexOf(draft.roles[b[0]]) || a[1].name.localeCompare(b[1].name)).map(([em, p]) => {
    const sel = h('select', { class: 'txt', style: 'max-width:150px;min-height:40px', 'aria-label': 'Роль: ' + p.name, disabled: em === me }, ['admin', 'editor', 'student', 'viewer'].map(r => h('option', { value: r, selected: draft.roles[em] === r }, ROLE_UA[r])));
    sel.addEventListener('change', () => { draft.roles[em] = sel.value; saveAll(p.name + ': ' + ROLE_UA[sel.value]); });
    const st = stateOf(p.key);
    const fixN = Object.keys(p.days || {}).length;
    return h('div', { class: 'li wrap prow', style: 'gap:8px' }, h('div', { class: 'col grow pwho', style: 'gap:0' }, h('span', { class: 'b' }, p.name), h('span', { class: 'tiny muted' }, em + (st ? '' : ' · ще не заходив(-ла)'))),
      h('div', { class: 'row pctl', style: 'gap:8px' }, h('button', { class: 'btn ghost small daysbtn', 'aria-label': 'Вогник і дні: ' + p.name + (fixN ? ', правок ' + fixN : ''), title: fixN ? 'Правок днів: ' + fixN : 'Вогник і дні', onclick: () => dayEditor(em, draft, saveAll) }, icon('flame'), ' ' + streakOf(st, p.key), fixN ? h('span', { class: 'fixdot', 'aria-hidden': 'true' }, '✎' + fixN) : null), sel,
      em === me ? null : h('button', { class: 'iconbtn', 'aria-label': 'Видалити ' + p.name, onclick: () => dialog('Забрати доступ у ' + p.name + '?', h('p', null, 'Людина більше не зможе увійти. Її прогрес лишиться в базі: якщо додаси знову з тією ж поштою, усе повернеться.'), [['Скасувати', () => { }, 'ghost'], ['Забрати доступ', () => { delete draft.people[em]; delete draft.roles[em]; saveAll('Доступ забрано'); }, 'orange']]) }, icon('x'))));
  });
  const em = h('input', { class: 'txt', type: 'email', placeholder: 'пошта Gmail', autocomplete: 'off', 'aria-label': 'Пошта' });
  const nm = h('input', { class: 'txt', placeholder: 'Ім\'я (як показувати)', 'aria-label': 'Ім\'я' });
  const rl = h('select', { class: 'txt', 'aria-label': 'Роль' }, ['student', 'viewer', 'editor', 'admin'].map(r => h('option', { value: r }, ROLE_UA[r])));
  const add = () => {
    const e = em.value.trim().toLowerCase(), n = nm.value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) { toast('Перевір пошту'); return; }
    if (!n) { toast('Вкажи ім\'я'); return; }
    if (draft.people[e]) { toast('Ця пошта вже є'); return; }
    draft.people[e] = { key: newKey(e), name: n.slice(0, 40) }; draft.roles[e] = rl.value; saveAll(n + ' додано');
  };
  main.append(h('div', { class: 'stack', style: 'max-width:820px' }, h('h1', null, 'Учасники'),
    h('div', { class: 'card' }, h('h3', null, 'Хто має доступ'), h('div', { class: 'list' }, rows), status),
    h('div', { class: 'card' }, h('h3', null, 'Додати учасника'),
      h('div', { class: 'col' }, em, nm, h('div', { class: 'spread wrap', style: 'gap:8px' }, rl, h('button', { class: 'btn', onclick: add }, 'Додати'))),
      h('div', { class: 'note small' }, h('b', null, 'Перший вхід нового учасника. '), 'Firebase → Authentication → Settings → User actions → увімкни «Enable create (sign-up)», дочекайся, поки людина увійде, і вимкни знову.')),
    h('div', { class: 'card' }, h('h3', null, 'Що вміє кожна роль'), h('ul', { class: 'small', style: 'margin:0;padding-left:20px;line-height:1.7' },
      h('li', null, h('b', null, 'Адмін: '), 'усе, плюс ця сторінка, можливість сховати чужий вогник і виправити пропущені дні (кнопка з вогником біля людини).'),
      h('li', null, h('b', null, 'Редактор: '), 'навчання, «Додати урок», перенесення занять, номер уроку курсу.'),
      h('li', null, h('b', null, 'Учень: '), 'навчання й заняття курсу (картка заняття, розминка, нагадування). Бачить вогники учнів, редакторів і адміна.'),
      h('li', null, h('b', null, 'Глядач: '), 'навчання без занять курсу. Бачить вогники всіх, крім інших глядачів; його вогник бачить лише адмін.')))));
};
/** що лежить на сторінці «Додати урок»: { txt, ok } — текст і чи його перевірено, { pf } — файл правок, { list } — кілька файлів */
let ADD = null;
VIEWS.add = main => {
  if (CLOUD && !canEdit()) { main.append(h('div', { class: 'stack', style: 'max-width:760px' }, h('h1', null, 'Додати урок'), h('p', { class: 'muted' }, 'Уроки додає Діма.'))); return; }
  const ta = h('textarea', { class: 'txt', id: 'lessonjson', 'data-big': '1', spellcheck: 'false', placeholder: 'Встав сюди відповідь Claude з JSON уроку…', style: 'min-height:180px;font-family:monospace;font-size:14px' });
  const file = h('input', { type: 'file', accept: '.json,application/json,text/plain', id: 'lessonfile', multiple: true });
  const out = h('div', { class: 'col' }), saveL = L => saveLessonEverywhere(L).then(x => { ADD = null; return x; });
  ta.addEventListener('input', () => { ADD = ta.value.trim() ? { txt: ta.value } : null; });
  file.addEventListener('change', () => {
    const fs = [...file.files]; if (!fs.length) return;
    const vA = L => { try { return L && typeof L === 'object' ? validateAny(L) : ['не урок']; } catch (e) { return ['не вдалося перевірити']; } };
    Promise.all(fs.map(f => f.text().then(txt => ({ f, txt })))).then(raw => {
      /* резервна копія з «Завантажити всі уроки»: один файл, у ньому всі уроки */
      raw.forEach(r => { try { const o = JSON.parse(r.txt); if (o && o.kind === LESSON_BACKUP && Array.isArray(o.lessons)) r.bundle = o.lessons; } catch (e) { } });
      const pf = raw.map(r => { try { const o = JSON.parse(r.txt); return o && o.kind === PATCH_KIND && Array.isArray(o.ops) ? o : null; } catch (e) { return null; } }).find(Boolean); if (pf) { ta.value = ''; ADD = { pf }; patchCard(pf, out); file.value = ''; return null; }
      if (raw.length === 1 && !raw[0].bundle) { ta.value = raw[0].txt; check(); return null; }
      return raw.flatMap(r => r.bundle ? r.bundle.map(L => ({ name: r.f.name + ' · ' + ((L && L.id) || '?'), L, E: vA(L) }))
        : [(() => { try { const L = parseLessonText(r.txt).lesson; return { name: r.f.name, L, E: vA(L) }; } catch (e) { return { name: r.f.name, E: ['не JSON'] }; } })()]);
    }).then(list => { if (list) { ta.value = ''; ADD = { list }; showList(list); } });
  });
  function showList(list) {
      const ok = list.filter(x => !x.E.length);
      out.replaceChildren(h('div', { class: 'card' }, h('h3', null, 'Файлів: ' + list.length + ' · готові: ' + ok.length),
        h('ul', { class: 'small', style: 'margin:0;padding-left:20px;line-height:1.6' }, list.map(x => h('li', null, x.L && x.L.id ? (x.L.track === 'e' ? 'Великий тест · ' + x.L.title : x.L.track === 'd' ? 'Словник · ' + Object.keys(x.L.words || {}).length + ' слів' : x.L.track === 'p' ? 'Фрази · ' + phraseCount(x.L) + ' фраз' : x.L.track === 'n' ? 'Тренажер числівників' : x.L.track === 's' ? 'Тренажер речень · ' + x.L.title + ' (' + (x.L.items || []).length + ' речень)' : (x.L.track === 'g' ? 'Граматика ' : 'Лексика ') + x.L.num + ' · ' + x.L.title) : x.name, x.E.length ? h('span', { style: 'color:var(--orange-t)' }, ' — ' + x.E.slice(0, 2).join('; ')) : (C.lessons[x.L.id] ? ' (замінить наявний)' : ' (новий)')))),
        ok.length ? h('button', { class: 'btn wide', onclick: async e => { e.target.disabled = true; let n = 0; for (const x of ok) { try { await saveLessonEverywhere(x.L); n++; e.target.textContent = 'Збережено ' + n + ' з ' + ok.length; } catch (err) { toast(x.L.id + ': ' + (err.code || err.message)); } } if (n === ok.length) ADD = null; toast('Збережено уроків: ' + n); go('lessons'); } }, 'Зберегти всі (' + ok.length + ')') : null));
  }
  function check() {
    ADD = ta.value.trim() ? { txt: ta.value, ok: true } : null;
    let L;
    let parts = 1;
    try { const r = parseLessonText(ta.value); L = r.lesson; parts = r.parts; } catch (e) { out.replaceChildren(h('div', { class: 'note' }, 'Не вдалося прочитати JSON: ' + e.message + '. Скопіюй відповідь Claude повністю.')); return; }
    if (L && L.track === 'd') {
      const ED = validateDict(L);
      if (ED.length) { out.replaceChildren(h('div', { class: 'note' }, h('b', null, 'Помилки у словнику:'), h('ul', { class: 'small' }, ED.slice(0, 8).map(x => h('li', null, x))))); return; }
      const n = Object.keys(L.words).length, before = missingWords().size;
      out.replaceChildren(h('div', { class: 'card raised' }, h('span', { class: 'kicker' }, 'Словник · попередній перегляд'), h('h2', null, L.title),
        h('p', { class: 'small' }, 'Слів: ' + n + ' · зараз у уроках без перекладу: ' + before),
        h('ul', { class: 'small', style: 'margin:0;padding-left:20px;line-height:1.6' }, Object.entries(L.words).slice(0, 6).map(([k, v]) => h('li', null, h('b', { lang: 'sk' }, k), ' — ' + v))),
        (C.dict || {})[L.id] ? h('div', { class: 'note' }, 'Словник ' + L.id + ' уже є. Збереження замінить його.') : null,
        h('button', { class: 'btn wide', onclick: e => { e.target.disabled = true; saveL(L).then(() => { toast('Словник збережено: без перекладу лишилось ' + missingWords().size); go('more'); }, err => { e.target.disabled = false; toast('Не вдалося зберегти: ' + (err.code || err.message)); }); } }, 'Зберегти словник')));
      return;
    }
    if (L && L.track === 'e') {
      const EE = validateExam(L);
      if (EE.length) { out.replaceChildren(h('div', { class: 'note' }, h('b', null, 'Помилки у файлі тесту:'), h('ul', { class: 'small' }, EE.slice(0, 8).map(x => h('li', null, x))))); return; }
      const nq = L.kind === 'oral' ? L.topics.length : L.kind === 'prep' ? L.weeks.length : L.kind === 'place' ? L.items.length : L.parts.reduce((n, p) => n + (exIsT(p.k) ? p.tasks.length : p.secs.reduce((m, sc) => m + sc.qs.length, 0)), 0);
      out.replaceChildren(h('div', { class: 'card raised' }, h('span', { class: 'kicker' }, 'Великий тест · попередній перегляд'), h('h2', null, L.title),
        h('p', { class: 'small' }, (L.kind === 'oral' ? 'Говоріння · тем: ' + nq + ' · картинок: ' + Object.keys(L.pics || {}).length : L.kind === 'prep' ? 'Підготовка до тесту · завдань тижня: ' + nq : L.kind === 'place' ? 'Тест рівня · завдань у банку: ' + nq + ' (' + EX_LV.map(lv => lv + ': ' + L.items.filter(x => x.lv === lv).length).join(', ') + ')' : 'Пробний ' + exLv(L) + ' · частин: ' + L.parts.length + ' · завдань: ' + nq)),
        (C.exams || {})[L.id] ? h('div', { class: 'note' }, 'Тест ' + L.id + ' уже є. Збереження замінить його. Результати учасників залишаться.') : null,
        h('button', { class: 'btn wide', onclick: e => { e.target.disabled = true; saveL(L).then(() => { toast('Збережено'); go(L.kind === 'oral' ? 'oral' : L.kind === 'prep' ? 'prep' : 'review'); }, err => { e.target.disabled = false; toast('Не вдалося зберегти: ' + (err.code || err.message)); }); } }, 'Зберегти тест')));
      return;
    }
    if (L && L.track === 'n') {
      const EN = validateNum(L);
      if (EN.length) { out.replaceChildren(h('div', { class: 'note' }, h('b', null, 'Помилки у файлі тренажера числівників:'), h('ul', { class: 'small' }, EN.slice(0, 8).map(x => h('li', null, x))))); return; }
      out.replaceChildren(h('div', { class: 'card raised' }, h('span', { class: 'kicker' }, 'Тренажер числівників · попередній перегляд'), h('h2', null, L.title),
        h('p', { class: 'small' }, 'Іменників: ' + L.nouns.length + ' · речень з числівниками: ' + L.gaps.length + ' · правил: ' + L.rules.length),
        C.num ? h('div', { class: 'note' }, 'Тренажер уже є. Збереження замінить вправи. Твій прогрес залишиться.') : null,
        h('button', { class: 'btn wide', onclick: e => { e.target.disabled = true; saveL(L).then(() => { toast('Тренажер числівників збережено'); go('num'); }, err => { e.target.disabled = false; toast('Не вдалося зберегти: ' + (err.code || err.message)); }); } }, 'Зберегти')));
      return;
    }
    if (L && L.track === 'p') {
      const EP = validatePhrases(L);
      if (EP.length) { out.replaceChildren(h('div', { class: 'note' }, h('b', null, 'Помилки у файлі фраз:'), h('ul', { class: 'small' }, EP.slice(0, 8).map(x => h('li', null, x))))); return; }
      out.replaceChildren(h('div', { class: 'card raised' }, h('span', { class: 'kicker' }, 'Фрази · попередній перегляд'), h('h2', null, L.title),
        h('p', { class: 'small' }, 'Тем: ' + L.groups.length + ' · фраз: ' + phraseCount(L)),
        h('ul', { class: 'small', style: 'margin:0;padding-left:20px;line-height:1.6' }, L.groups.map(g => h('li', null, g.t + ' — ' + g.items.length))),
        C.phrases ? h('div', { class: 'note' }, 'Фрази вже є (' + phraseCount(C.phrases) + '). Збереження замінить їх.') : null,
        h('button', { class: 'btn wide', onclick: e => { e.target.disabled = true; saveL(L).then(() => { toast('Фрази збережено'); go('phrases'); }, err => { e.target.disabled = false; toast('Не вдалося зберегти: ' + (err.code || err.message)); }); } }, 'Зберегти фрази')));
      return;
    }
    if (L && L.track === 's') {
      const EB = validateBank(L);
      if (EB.length) { out.replaceChildren(h('div', { class: 'note' }, h('b', null, 'Помилки в банку речень:'), h('ul', { class: 'small' }, EB.slice(0, 8).map(x => h('li', null, x))))); return; }
      out.replaceChildren(h('div', { class: 'card raised' }, h('span', { class: 'kicker' }, 'Тренажер речень · попередній перегляд'), h('h2', null, L.title), L.desc ? h('p', { class: 'muted' }, L.desc) : null,
        h('p', { class: 'small' }, 'Речень: ' + L.items.length + ' · варіантів перекладу: ' + L.items.reduce((n, x) => n + x.sk.length, 0)),
        C.banks[L.id] ? h('div', { class: 'note' }, 'Рівень ' + L.num + ' уже є. Збереження замінить речення. Твій прогрес залишиться.') : null,
        h('button', { class: 'btn ghost', onclick: () => tryRun(() => startSent(L, 5)) }, 'Спробувати 5 речень'),
        h('button', { class: 'btn wide', onclick: e => { e.target.disabled = true; saveL(L).then(() => { toast('Рівень збережено'); go('sent'); }, err => { e.target.disabled = false; toast('Не вдалося зберегти: ' + (err.code || err.message)); }); } }, 'Зберегти')));
      return;
    }
    const E = validateLesson(L);
    if (E.length) {
      const onlyPart1 = !Array.isArray(L.days);
      const msg = 'Платформа знайшла помилки в JSON уроку ' + (L.id || '') + ':\n' + E.map(x => '- ' + x).join('\n') + '\n\nВиправ їх і дай повний JSON ще раз (за тією самою схемою, можна у 2 частинах).';
      out.replaceChildren(h('div', { class: 'note' }, h('b', null, onlyPart1 ? 'Схоже, тут лише частина 1. Напиши в чаті «далі» і встав частину 2 у це ж поле під першою.' : 'Знайдено проблеми (' + E.length + '):'), onlyPart1 ? null : h('ul', null, E.slice(0, 25).map(x => h('li', null, x)))),
        onlyPart1 ? null : h('button', { class: 'btn ghost small', style: 'align-self:flex-start', onclick: () => copyText(msg, 'Помилки скопійовано: встав у чат з Claude') }, 'Скопіювати помилки'));
      return;
    }
    const tasks = L.days.reduce((n, d) => n + d.tasks.length, 0);
    const exists = !!C.lessons[L.id];
    out.replaceChildren(h('div', { class: 'card raised' },
      h('span', { class: 'kicker' + (L.track === 'v' ? ' v' : '') }, (L.track === 'g' ? 'Граматика' : 'Лексика') + ' · урок ' + L.num + ' · попередній перегляд'),
      h('h2', { lang: 'sk' }, L.title), L.topic ? h('p', { class: 'muted' }, L.topic) : null,
      h('p', { class: 'small' }, 'Днів: 7 · завдань: ' + tasks + ' · карток: ' + (L.cards || []).length + ' · шпаргалок: ' + (L.cheats || []).length + (L.text ? ' · абзаців тексту: ' + L.text.paras.length : '')),
      h('div', { class: 'list' }, L.days.map(d => h('div', { class: 'li' }, h('span', { class: 'b grow' }, 'День ' + d.n + ' · ' + (d.title || '')), h('button', { class: 'btn ghost small', onclick: () => tryRun(() => startDay(L, d)) }, 'Спробувати')))),
      exists ? h('div', { class: 'note' }, 'Урок ' + L.id + ' уже є. Збереження замінить його вміст. Твій прогрес залишиться.') : null,
      h('button', { class: 'btn wide', onclick: e => { e.target.disabled = true; saveL(L).then(() => { toast('Урок збережено'); go('lesson-' + L.id); }, err => { e.target.disabled = false; toast('Не вдалося зберегти: ' + (err.code || err.message)); }); } }, exists ? 'Замінити урок' : 'Зберегти урок')));
  }
  main.append(h('div', { class: 'stack', style: 'max-width:820px' }, h('h1', null, 'Додати урок'),
    h('p', { class: 'muted' }, 'Встав JSON уроку, який дав Claude за шаблоном (можна обидві частини разом), або вибери файл .json. Платформа перевірить формат і покаже урок перед збереженням.'),
    aiOn() ? h('a', { class: 'card', href: '#builder', style: 'text-decoration:none;color:inherit;border-color:var(--ok-b)' }, h('div', { class: 'spread' }, h('div', { class: 'col', style: 'gap:2px' }, h('span', { class: 'b' }, 'Конструктор уроку лексики'), h('span', { class: 'small muted' }, 'Презентація або скріни → слова → вправи від ШІ → перевірка')), icon('pen'))) : null,
    h('a', { class: 'card', href: '#howto', style: 'text-decoration:none;color:inherit' }, h('div', { class: 'spread' }, h('div', { class: 'col', style: 'gap:2px' }, h('span', { class: 'b' }, 'Як отримати урок у безкоштовному чаті Claude'), h('span', { class: 'small muted' }, 'Покрокова інструкція і шаблони запиту')), icon('book'))),
    h('div', { class: 'card' }, h('label', { for: 'lessonjson', class: 'b' }, 'JSON уроку'), ta, h('div', { class: 'row wrap' }, h('button', { class: 'btn', onclick: check }, 'Перевірити'), h('label', { class: 'btn ghost small', style: 'display:inline-flex;align-items:center' }, 'Вибрати файл', file))),
    out,
    keyQueueCard(),
    isAdmin() || !CLOUD ? lessonBackupCard() : null));
  file.style.display = 'none';
  /* повернулись на сторінку: показуємо те, що було */
  if (ADD && ADD.pf && !Object.keys(patchPlan(ADD.pf).by).length) ADD = null;
  if (ADD) { if (ADD.pf) patchCard(ADD.pf, out); else if (ADD.list) showList(ADD.list); else { ta.value = ADD.txt; if (ADD.ok) check(); } }
};
/* =====================================================================
   КОНСТРУКТОР УРОКУ ЛЕКСИКИ (4.18): матеріал → слова → чернетка від ШІ → перевірка → збереження.
   Чернетка лежить на пристрої (bld.<профіль>), тож можна вийти й продовжити. Дні 1–4 — слова й вправи, 5 — текст, 6–7 — повторення.
   ===================================================================== */
const BLD_STEPS = ['Матеріал', 'Слова', 'Чернетка', 'Перевірка'], BLD_DAY = 20;
let BLD = null, BLDJOB = null;
const bldKey = () => 'bld.' + PROFILE;
const bldSave = () => { if (BLD) { BLD.at = Date.now(); Store.set(bldKey(), BLD); } };
const bldNew = () => ({ v: 1, step: 0, num: (lessonsOf('v').slice(-1)[0] || { num: 0 }).num + 1, title: '', topic: '', src: [], text: '', words: [], days: ['', '', '', ''], parts: {}, ai: null, seen: {} });
const bldPlain = s => strip(String(s || '')).toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9 /]+/g, ' ').replace(/\s+/g, ' ').trim();
/** ключ слова для порівняння з уже вивченими: без артикля роду й дужок, перше зі «a / b» */
const bldWordKey = s => bldPlain(s).replace(/^(ten|ta|to|ti|tie) /, '').split(' / ')[0].trim();
/** слова з карток інших уроків: ключ → «урок N» */
function bldKnown() {
  const M = new Map(); const g = Math.max(courseNum(), focusNum()); Object.values(C.lessons).filter(L => L.track === 'v' ? L.num < BLD.num : L.num <= g).sort((a, b) => a.num - b.num).forEach(L => (L.cards || []).forEach(c => String(c.sk).split('/').forEach(x => { const k = bldWordKey(x); if (k && !M.has(k)) M.set(k, (L.track === 'v' ? 'лексика ' : 'граматика ') + L.num); })));
  return M;
}
/* ---------- читання презентації: .pptx — це zip із XML, розпаковує сам браузер ---------- */
async function zipRead(buf, want, bin) {
  const v = new DataView(buf), u8 = new Uint8Array(buf), dec = new TextDecoder(); let e = buf.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('це не файл .pptx');
  let p = v.getUint32(e + 16, true); const n = v.getUint16(e + 10, true), out = {};
  for (let i = 0; i < n && v.getUint32(p, true) === 0x02014b50; i++) {
    const m = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true), name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
    if (want.test(name)) { const s = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true), raw = u8.subarray(s, s + cs); const rs = new Response(m === 0 ? raw : new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))); out[name] = bin ? await rs.blob() : await rs.text(); }
    p += 46 + nl + xl + cl;
  }
  return out;
}
/** слайди: текст, а де тексту майже немає (скрін із підручника) — найбільша картинка слайда */
async function pptxRead(buf) {
  const F = await zipRead(buf, /^ppt\/slides\/(slide\d+\.xml|_rels\/slide\d+\.xml\.rels)$/), un = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&amp;/g, '&');
  const names = Object.keys(F).filter(k => !k.includes('_rels')).sort((a, b) => a.match(/\d+/)[0] - b.match(/\d+/)[0]);
  const slides = names.map(k => F[k].split('</a:p>').map(p => un([...p.matchAll(/<a:t>([^<]*)<\/a:t>|<a:br\/>/g)].map(m => m[1] == null ? ' ' : m[1]).join('')).replace(/\s+/g, ' ').trim()).filter(Boolean));
  const need = {}; names.forEach((k, i) => { if (slides[i].join(' ').length < 60) { const m = [...String(F[k.replace('slides/', 'slides/_rels/') + '.rels'] || '').matchAll(/Target="\.\.\/media\/([^"]+\.(?:png|jpe?g|webp|gif|bmp))"/gi)].map(x => x[1]); if (m.length) need[i] = [...new Set(m)]; } });
  const want = new Set(Object.values(need).flat()), M = want.size ? await zipRead(buf, /^ppt\/media\//, true) : {}, pics = [];
  Object.entries(need).forEach(([i, ms]) => { const b = ms.map(x => M['ppt/media/' + x]).filter(x => x && x.size > 15000).sort((x, y) => y.size - x.size)[0]; if (b) pics.push({ n: +i + 1, b }); });
  return { n: slides.length, slides, pics };
}
async function imgSmall(f) {
  const b = await createImageBitmap(f), k = Math.min(1, 1500 / Math.max(b.width, b.height)), c = h('canvas', { width: Math.round(b.width * k), height: Math.round(b.height * k) }); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
  return blobB64(await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.82)));
}
/* ---------- складання уроку з відповідей ШІ ---------- */
const isTxt = x => typeof x === 'string' && x.trim().length > 0;
const bldOn = d => BLD.words.filter(w => w.on && (d == null || w.d === d));
const bldIds = () => { const seen = new Set(); return bldOn().map(w => { const b = (bldPlain(w.sk).replace(/[^a-z0-9]/g, '') || 'slovo').slice(0, 24); let id = b, n = 2; while (seen.has(id)) id = b + n++; seen.add(id); return [w, id]; }); };
const bldList = (x, f, n) => (Array.isArray(x) ? x : []).filter(f).slice(0, n);
const bldArr = a => (Array.isArray(a) ? a : [a]).filter(isTxt).map(x => x.trim());
/** «Що означає слово?» і пари — без ШІ, зі слів уроку. Неправильні варіанти беремо схожі за довжиною */
function bldMean(w, pool) {
  const o = [w.uk], len = w.uk.length; pool.filter(x => x !== w && x.uk !== w.uk).map(x => [Math.abs(x.uk.length - len) + Math.random() * 3 + (x.uk.length < len ? 4 : 0), x.uk]).sort((a, b) => a[0] - b[0]).forEach(([, u]) => { if (o.length < 4 && !o.includes(u)) o.push(u); });
  return o.length < 3 ? null : { t: 'choice', q: 'Що означає слово?', sk: w.sk, o, a: 0, why: '**' + w.sk + '** = ' + w.uk + '.' };
}
function bldDayTasks(i, r) {
  const W = bldOn(i), all = bldOn(); r = r && typeof r === 'object' ? r : {};
  const ch = bldList(r.choice, x => x && isTxt(x.q) && Array.isArray(x.o) && bldArr(x.o).length >= 3 && new Set(bldArr(x.o)).size === bldArr(x.o).length, 4).map(x => Object.assign({ t: 'choice', q: x.q, sk: String(x.sk || ''), o: bldArr(x.o).slice(0, 4), a: 0, why: String(x.why || '') }, isTxt(x.uk) ? { uk: x.uk } : {}));
  const inp = bldList(r.input, x => x && isTxt(x.sk) && x.sk.includes('___') && bldArr(x.a).length, 2).map(x => Object.assign({ t: 'input', q: 'Встав слово', sk: x.sk, a: bldArr(x.a), why: String(x.why || '') }, isTxt(x.hint) ? { hint: x.hint } : {}, isTxt(x.uk) ? { uk: x.uk } : {}));
  const tr = bldList(r.tr, x => x && isTxt(x.uk) && bldArr(x.a).length, 3).map(x => ({ t: 'tr', uk: x.uk, a: bldArr(x.a) }));
  const sent = (k, n) => bldList(r[k], x => x && isTxt(x.sk) && isTxt(x.uk), n).map(x => ({ t: k, sk: x.sk.trim(), uk: x.uk.trim() })).filter(x => k !== 'build' || x.sk.split(/\s+/).length >= 3);
  const bu = sent('build', 2), di = sent('dict', 1), sp = sent('speak', 1), short = shuffle(W.filter(w => w.uk.length <= 30)), mt = short.slice(0, 5), mean = shuffle(W.slice()).map(w => bldMean(w, all)).filter(Boolean).slice(0, 2);
  const rule = r.rule && isTxt(r.rule.title) && bldArr(r.rule.items).length ? { t: 'rule', title: r.rule.title, cheat: 'd' + i, blocks: [{ t: 'list', items: bldArr(r.rule.items).slice(0, 6) }] } : null;
  if (rule) ch.concat(inp).forEach(x => { x.cheat = 'd' + i; });
  const seq = [rule, mt.length > 2 ? { t: 'match', q: 'З\'єднай пари', pairs: mt.map(w => [w.sk, w.uk]) } : null, mean[0], ch[0], inp[0], mean[1], ch[1], tr[0], bu[0], ch[2], inp[1], di[0], tr[1], ch[3], bu[1], tr[2], sp[0]];
  return { tasks: seq.filter(Boolean), tf: bldList(r.tf, x => x && isTxt(x.q) && isTxt(x.sk) && bldArr(x.a).length, 2).map(x => ({ d: i, q: x.q, sk: x.sk, a: bldArr(x.a), uk: String(x.uk || ''), why: String(x.why || '') })) };
}
function bldTextPart(r) {
  r = r && typeof r === 'object' ? r : {}; const paras = bldList(r.paras, p => p && isTxt(p.sk) && isTxt(p.uk), 4).map(p => ({ sk: p.sk.trim(), uk: p.uk.trim() }));
  const text = { title: isTxt(r.title) ? r.title : BLD.title, paras, qs: bldList(r.qs, q => q && isTxt(q.q) && bldArr(q.o).length >= 3, 6).map(q => ({ q: q.q, uk: String(q.uk || ''), o: bldArr(q.o).slice(0, 4), a: 0, why: String(q.why || '') })), tfn: bldList(r.tfn, x => x && isTxt(x.s) && ['t', 'f', 'n'].includes(x.a), 5).map(x => ({ s: x.s, uk: String(x.uk || ''), a: x.a, why: String(x.why || '') })) };
  const k = bldDayTasks(0, r).tasks.filter(x => ['tr', 'build', 'dict', 'speak'].includes(x.t));
  return { text, tasks: [{ t: 'read', p: paras.map((_, i) => i), qs: text.qs.map((_, i) => i) }].concat(k) };
}
/** слово картки в реченні: та сама основа, до 4 літер закінчення */
function bldUses(sk, w) {
  const st = x => { x = bldWordKey(x).split(' ').sort((a, b) => b.length - a.length)[0] || ''; if (x.length <= 4) return x; const m = x.replace(/(ovat|nut|iet|ast|at|it|et|ut)$/, ''); return m !== x && m.length >= 3 ? m : x.replace(/[yaoeiu]$/, ''); }, s = st(w);
  return s.length >= 4 && bldPlain(sk).split(/[ /]+/).some(t => t.startsWith(s) && t.length - s.length <= 4);
}
const bldSk = t => [t.sk].concat(Array.isArray(t.a) ? t.a.slice(0, 1) : [], t.t === 'choice' && !(t.o || []).some(x => CYR.test(x)) ? [t.o[0]] : []).filter(isTxt).join(' ');
function bldLesson() {
  const ids = bldIds(), id = new Map(ids), days = [], tf = [], cheats = [];
  for (let i = 1; i <= 4; i++) {
    const P = BLD.parts[i] || { tasks: [], tf: [] }, W = bldOn(i), later = ids.filter(([w]) => w.d > i);
    const use = P.tasks.map(bldSk).concat(P.tf.map(x => x.sk + ' ' + x.a[0])).join(' '), early = later.filter(([w]) => bldUses(use, w.sk)).map(x => x[1]);
    P.tasks.filter(t => t.t === 'rule').forEach(t => cheats.push({ id: t.cheat, title: t.title, blocks: clone(t.blocks) })); tf.push(...P.tf);
    days.push(Object.assign({ n: i, kind: 'new', title: BLD.days[i - 1] || 'День ' + i, tasks: (W.length ? [{ t: 'learn', cards: W.map(w => id.get(w)) }] : []).concat(clone(P.tasks)) }, early.length ? { early } : {}));
  }
  const X = BLD.parts[5] || { text: null, tasks: [] };
  days.push({ n: 5, kind: 'new', title: 'Текст: ' + ((X.text && X.text.title) || BLD.title), tasks: clone(X.tasks) }, { n: 6, kind: 'review', title: 'Повторення 1', count: 8, tasks: [] }, { n: 7, kind: 'review', title: 'Повторення 2', count: 8, tasks: [] });
  return Object.assign({ schema: 1, id: lid('v', BLD.num), track: 'v', num: BLD.num, title: BLD.title || 'Lekcia ' + BLD.num, topic: BLD.topic, source: 'Конструктор уроку · ' + (BLD.src.map(x => x.name).join(', ') || 'текст') + ' · ' + today(), cheats, cards: ids.map(([w, k]) => ({ id: k, sk: w.sk, uk: w.uk })), days, tf }, X.text ? { text: clone(X.text) } : {});
}
/* ---------- перевірки змісту: ті самі правила, за якими робилися попередні уроки ---------- */
const PREP_LONG = { z: 'zo', s: 'so', v: 'vo', k: 'ku' };
function bldLint(L) {
  const out = [], add = (d, i, m, k) => out.push({ d, i, m, k: k || 'task' }), has = (w, s) => new RegExp('(^|[^\\p{L}])' + w + '($|[^\\p{L}])', 'iu').test(String(s || ''));
  const cz = /[řěů]/i, ru = /[ыэъё]/i;
  const opt = (o, a, d, i, k) => { const n = o.map(x => x.length), best = Math.max(...n.filter((_, j) => j !== a)); if (n[a] > best * 1.15 && n[a] - best > 3) add(d, i, 'Правильна відповідь помітно довша за інші', k); };
  const one = (t, d, i, k) => {
    const s = JSON.stringify(t); if (cz.test(s)) add(d, i, 'Чеська літера (ř, ě або ů)', k); if (ru.test(s)) add(d, i, 'Російська літера в тексті', k);
    if (/\([^()]*\([^()]*\)/.test(String(t.q || '') + String(t.hint || ''))) add(d, i, 'Дужки всередині дужок', k);
    const ans = Array.isArray(t.a) ? t.a : t.o ? [t.o[t.a]] : [];
    Object.entries(PREP_LONG).forEach(([a, b]) => { const q = String(t.q || '') + ' ' + String(t.hint || ''); if (ans.some(x => has(b, x)) && has(a, q) && !has(b, q) && !CYR.test(a)) add(d, i, 'В умові «' + a + '», а у відповіді «' + b + '»', k); });
    if (t.t === 'choice') { opt(t.o, t.a, d, i, k); if (t.sk && !/означає/.test(t.q) && t.o[t.a].length > 3 && has(t.o[t.a].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), t.sk)) add(d, i, 'Відповідь уже є в реченні', k); }
    if (t.t === 'input' && t.hint && t.a.some(x => bldPlain(x) === bldPlain(t.hint))) add(d, i, 'Підказка збігається з відповіддю', k);
  };
  L.days.forEach(d => d.tasks.forEach((t, i) => { if (!['learn', 'read', 'match'].includes(t.t)) one(t, d.n, i); }));
  (L.tf || []).forEach((x, i) => one(x, x.d, i, 'tf')); if (L.text) { L.text.qs.forEach((q, i) => { opt(q.o, q.a, 5, i, 'qs'); if (cz.test(q.q + q.o)) add(5, i, 'Чеська літера', 'qs'); }); L.text.paras.forEach((p, i) => { if (cz.test(p.sk)) add(5, i, 'Чеська літера в тексті', 'para'); if (ru.test(p.uk)) add(5, i, 'Російська літера в перекладі', 'para'); }); }
  for (let i = 1; i <= 4; i++) { const n = L.days[i - 1].tasks.length; if (n < 9) out.push({ d: i, i: -1, m: 'Мало вправ: ' + n + '. Можна перескласти день', k: 'day' }); }
  return out;
}
/* ---------- запити до ШІ ---------- */
const bldErr = e => e && e.code === 'kind' ? 'Воркер ще старий: онови worker.js і спробуй ще раз.' : e && e.code === 'admin' ? 'Конструктор доступний лише редакторам.' : (e && e.message) || 'Не вдалося';
async function bldFind(show) {
  let text = BLD.src.map(x => x.text).filter(Boolean).concat(BLD.text.trim() || []).join('\n').trim();
  if (text.length < 40) throw new Error('Замало матеріалу: додай презентацію, скріни або встав слова');
  show('Шукаю слова…'); const o = (await aiCall('les-words', { text: text.slice(0, 16000) })).out || {};
  let G = (Array.isArray(o.groups) ? o.groups : []).map(g => ({ t: String((g && g.t) || ''), w: bldList(g && g.w, x => Array.isArray(x) && isTxt(x[0]) && isTxt(x[1]), 40).map(x => [x[0].trim(), x[1].trim()]) })).filter(g => g.w.length);
  if (!G.length) throw new Error('ШІ не знайшов слів у цьому матеріалі');
  const seen = new Set(); G.forEach(g => { g.w = g.w.filter(x => { const k = bldPlain(x[0]); if (seen.has(k)) return false; seen.add(k); return true; }); });
  /* рівно 4 дні, приблизно порівну нових слів: зайві групи доливаємо до найменшої, найбільшу ділимо навпіл */
  const K = bldKnown(), old = x => K.get(bldWordKey(x[0])) || '', nn = g => g.w.filter(x => !old(x)).length, big = () => G.reduce((x, y) => nn(y) > nn(x) ? y : x), small = () => G.reduce((x, y) => nn(y) < nn(x) ? y : x);
  const half = g => { const n = Math.ceil(nn(g) / 2); let k = 0, i = 0; while (i < g.w.length && k < n) { if (!old(g.w[i])) k++; i++; } return g.w.splice(i); };
  while (G.length > 4) { const x = small(); G.splice(G.indexOf(x), 1); small().w.push(...x.w); }
  while (G.length < 4 && nn(big()) > 1) { const m = big(); G.splice(G.indexOf(m) + 1, 0, { t: m.t ? m.t + ' 2' : '', w: half(m) }); }
  for (let k = 0; k < 4 && nn(small()) < 3 && nn(big()) > 6; k++) small().w.push(...half(big()));
  BLD.words = G.flatMap((g, i) => g.w.map(([sk, uk]) => { const o2 = old([sk]); return { sk, uk, d: i + 1, on: !o2, old: o2 }; }));
  BLD.days = [0, 1, 2, 3].map(i => (G[i] && G[i].t) || ''); if (!BLD.title && isTxt(o.title)) BLD.title = o.title; if (isTxt(o.topic)) BLD.topic = o.topic; BLD.parts = {}; BLD.ai = null; BLD.step = 1; bldSave(); track('bld', { a: 'words', n: BLD.words.length });
}
async function bldGen(i) {
  const me = BLD;
  const pr = w => [w.sk, w.uk], W = bldOn(i).map(pr), later = bldOn().filter(w => w.d > i).map(w => w.sk);
  if (i === 5) { me.parts[5] = bldTextPart((await aiCall('les-text', { title: BLD.title, topic: BLD.topic, words: bldOn().map(pr).slice(0, 90) })).out); if (!me.parts[5].text.paras.length) { delete me.parts[5]; throw new Error('ШІ не дописав текст'); } return; }
  const ask = async () => bldDayTasks(i, (await aiCall('les-day', { n: i, t: BLD.days[i - 1], title: BLD.title, words: W, prev: bldOn().filter(w => w.d < i).map(w => w.sk).slice(0, 60), old: BLD.words.filter(w => !w.on && w.old).map(w => w.sk).slice(0, 40), later })).out);
  let P = await ask(); if (P.tasks.length < 9) { const Q = await ask(); if (Q.tasks.length > P.tasks.length) P = Q; } me.parts[i] = P;
}
const bldLeft = () => [1, 2, 3, 4, 5].filter(i => !BLD.parts[i]);
async function bldRun() {
  if (BLDJOB) return; const J = BLDJOB = { stop: false, cur: 0 }, me = BLD, again = () => { if (ROUTE === 'builder' && BLD === me) render(); }; let err = '';
  try {
    for (const i of bldLeft()) { if (J.stop || BLD !== me) break; J.cur = i; again(); await bldGen(i); if (BLD === me) bldSave(); }
    if (BLD === me && !J.stop && !bldLeft().length) { J.cur = 6; again(); await bldAiCheck().catch(() => { }); if (BLD === me) { BLD.step = 3; bldSave(); track('bld', { a: 'gen', n: BLD.num }); } }
  } catch (e) { err = bldErr(e); }
  BLDJOB = null; if (BLD === me) { BLD.err = err; bldSave(); again(); if (ROUTE !== 'builder') toast(err ? 'Конструктор зупинився: ' + err : 'Чернетка уроку готова'); }
}
/** ШІ-редактор перечитує словацькі речення уроку; зауваження показуємо поруч із нашими перевірками */
async function bldAiCheck() {
  const L = bldLesson(), it = []; L.days.forEach(d => d.tasks.forEach((t, i) => { if (['tr', 'build', 'dict', 'speak', 'input'].includes(t.t)) it.push({ id: d.n + ':' + i, sk: t.t === 'tr' ? t.a[0] : t.t === 'input' ? t.sk.replace('___', t.a[0]) : t.sk, uk: t.uk || '' }); else if (t.t === 'choice' && String(t.sk).includes('___')) it.push({ id: d.n + ':' + i, sk: t.sk.replace('___', t.o[0]), uk: t.uk || '' }); }));
  (L.text ? L.text.paras : []).forEach((p, i) => it.push({ id: 'p' + i, sk: p.sk.slice(0, 300), uk: p.uk.slice(0, 300) }));
  const R = []; for (let i = 0; i < it.length; i += 30) { const o = (await aiCall('lesson-check', { items: it.slice(i, i + 30) })).out; (Array.isArray(o) ? o : []).forEach(x => { if (x && x.id && isTxt(x.problem)) R.push({ id: String(x.id), m: x.problem.slice(0, 200), fix: String(x.fix || '').slice(0, 300) }); }); }
  BLD.ai = R; bldSave();
}
/* ---------- сторінка ---------- */
VIEWS.builder = main => {
  if (CLOUD && !canEdit()) { go('today'); return; }
  if (!BLD || BLD.who !== PROFILE) { const x = Store.get(bldKey(), null); BLD = x && x.v === 1 ? x : bldNew(); BLD.who = PROFILE; }
  const st = BLD.step, max = BLD.parts[5] && !bldLeft().length ? 3 : BLD.words.length ? 2 : 0;
  const box = h('div', { class: 'stack', style: 'max-width:820px' }, h('a', { class: 'small b trback', href: '#add' }, '‹ Додати урок'), h('div', { class: 'spread wrap' }, h('h1', null, 'Конструктор уроку'), BLD.words.length || BLD.src.length ? h('button', { class: 'link small', type: 'button', onclick: () => dialog('Почати новий урок?', h('p', null, 'Чернетка уроку ' + BLD.num + ' зникне.'), [['Скасувати', () => { }, 'ghost'], ['Почати', () => { if (BLDJOB) BLDJOB.stop = true; BLD = null; Store.del(bldKey()); render(); }]]) }, 'Почати спочатку') : null),
    h('div', { class: 'bldsteps', role: 'tablist' }, BLD_STEPS.map((t, i) => h('button', { type: 'button', role: 'tab', class: (i === st ? 'on' : '') + (i < st ? ' done' : ''), 'aria-selected': i === st ? 'true' : 'false', disabled: i > max && i !== st || !!BLDJOB, onclick: () => { BLD.step = i; bldSave(); render(); } }, h('span', null, i < st ? '✓' : i + 1), t))));
  if (!aiOn()) box.append(h('div', { class: 'note' }, 'Конструктору потрібен ШІ-помічник, а він зараз вимкнений.'));
  main.append(box); [bldS1, bldS2, bldS3, bldS4][st](box);
};
function bldS1(box) {
  const num = h('input', { class: 'txt', type: 'number', min: '1', max: '40', value: String(BLD.num), style: 'max-width:110px', 'aria-label': 'Номер уроку' }), ttl = h('input', { class: 'txt', lang: 'sk', value: BLD.title, placeholder: 'можна лишити порожнім', 'aria-label': 'Назва уроку словацькою' });
  num.addEventListener('change', () => { BLD.num = Math.max(1, Math.min(40, Math.round(+num.value) || 1)); num.value = BLD.num; bldSave(); render(); }); ttl.addEventListener('input', () => { BLD.title = ttl.value.trim(); bldSave(); });
  const ta = h('textarea', { class: 'txt', style: 'min-height:110px', 'aria-label': 'Слова або текст заняття', placeholder: 'letisko — аеропорт\nbatožina — багаж' }); ta.value = BLD.text; ta.addEventListener('input', () => { BLD.text = ta.value; bldSave(); });
  const file = h('input', { type: 'file', multiple: true, accept: '.pptx,.txt,image/*', id: 'bldfile', style: 'display:none' }), stt = h('p', { class: 'small muted', role: 'status' });
  file.addEventListener('change', async () => {
    const fs = [...file.files]; file.value = ''; let k = 0;
    for (const f of fs) {
      try {
        if (/\.pptx$/i.test(f.name)) { stt.textContent = 'Читаю ' + f.name + '…'; const p = await pptxRead(await f.arrayBuffer()), T = p.slides.slice(); let ok = 0;
          for (const [j, x] of p.pics.slice(0, 25).entries()) { stt.textContent = 'ШІ читає картинки презентації: ' + (j + 1) + ' з ' + Math.min(25, p.pics.length) + '…'; const t = String((await aiCall('les-img', { data: await imgSmall(x.b) })).out || '').trim(); if (t) { ok++; T[x.n - 1] = T[x.n - 1].concat(t.split('\n')); } }
          BLD.src.push({ name: f.name, info: p.n + ' ' + plural(p.n, 'слайд', 'слайди', 'слайдів') + (p.pics.length ? ' · прочитано картинок: ' + ok : ''), text: T.map((s, i) => s.length ? '[слайд ' + (i + 1) + ']\n' + s.join('\n') : '').filter(Boolean).join('\n') }); }
        else if (/^image\//.test(f.type)) { k++; stt.textContent = 'ШІ читає фото ' + k + ' з ' + fs.filter(x => /^image\//.test(x.type)).length + '…'; const t = String((await aiCall('les-img', { data: await imgSmall(f) })).out || '').trim(); BLD.src.push({ name: f.name, info: t ? 'рядків: ' + t.split('\n').length : 'тексту не знайдено', text: t }); }
        else if (/\.txt$/i.test(f.name) || /^text\//.test(f.type)) { const t = await f.text(); BLD.src.push({ name: f.name, info: 'текст', text: t.slice(0, 16000) }); }
        else toast(f.name + ': підходять .pptx, фото або .txt');
      } catch (e) { toast(f.name + ': ' + bldErr(e)); }
      bldSave();
    }
    if (ROUTE === 'builder') render();
  });
  const ex = C.lessons[lid('v', BLD.num)];
  box.append(h('div', { class: 'card', style: 'gap:14px' }, h('div', { class: 'row wrap', style: 'gap:14px;align-items:flex-end' }, h('label', { class: 'col', style: 'gap:4px' }, h('b', { class: 'small' }, 'Урок лексики №'), num), h('label', { class: 'col grow', style: 'gap:4px;min-width:200px' }, h('b', { class: 'small' }, 'Назва словацькою'), ttl)),
    ex ? h('div', { class: 'note small' }, 'Урок ' + BLD.num + ' «' + ex.title + '» уже є. Збереження замінить його.') : null),
    h('div', { class: 'card', style: 'gap:12px' }, h('h3', null, 'Матеріал заняття'), h('p', { class: 'small muted' }, 'Презентація викладачки (.pptx), скріни з уроку або слова текстом. Можна все разом.'),
      BLD.src.length ? h('div', null, BLD.src.map((x, i) => h('div', { class: 'wrow' }, h('div', { class: 'col grow', style: 'gap:0;min-width:0' }, h('b', { class: 'small', style: 'overflow-wrap:anywhere' }, x.name), h('span', { class: 'tiny muted' }, x.info)), h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Прибрати ' + x.name, html: I.x, onclick: () => { BLD.src.splice(i, 1); bldSave(); render(); } })))) : null,
      h('div', { class: 'row wrap' }, h('button', { class: 'btn ghost small', type: 'button', onclick: () => file.click() }, 'Додати файли'), file), stt, h('label', { class: 'col', style: 'gap:4px' }, h('b', { class: 'small' }, 'Слова текстом'), ta)),
    h('button', { class: 'btn wide', type: 'button', disabled: !aiOn(), onclick: async e => { const b = e.currentTarget; b.disabled = true; const old = b.textContent; try { await bldFind(t => { b.textContent = t; }); render(); } catch (er) { toast(bldErr(er)); b.disabled = false; b.textContent = old; } } }, BLD.words.length ? 'Знайти слова заново' : 'Знайти слова'));
}
function bldS2(box) {
  const cnt = h('span', { class: 'small muted' }), upd = () => { const n = bldOn().length, o = BLD.words.filter(w => !w.on && w.old).length; cnt.textContent = 'Вчити: ' + n + (o ? ' · уже вивчені, лише у вправах: ' + o : ''); bldSave(); };
  const dirty = () => { if (Object.keys(BLD.parts).length) { BLD.parts = {}; BLD.ai = null; } upd(); };
  const row = w => { const sk = h('input', { class: 'txt', lang: 'sk', value: w.sk, 'aria-label': 'Словацькою' }), uk = h('input', { class: 'txt', value: w.uk, 'aria-label': 'Переклад' }), sel = h('select', { class: 'txt', 'aria-label': 'День' }, [1, 2, 3, 4].map(d => h('option', { value: d, selected: d === w.d ? true : null }, 'день ' + d)));
    sk.addEventListener('change', () => { w.sk = sk.value.trim(); dirty(); }); uk.addEventListener('change', () => { w.uk = uk.value.trim(); dirty(); }); sel.addEventListener('change', () => { w.d = +sel.value; dirty(); render(); });
    return h('div', { class: 'bldw' }, sk, uk, h('div', { class: 'row', style: 'gap:10px;min-width:0' }, sel, h('button', { class: 'link small', type: 'button', onclick: () => { w.on = !w.on; dirty(); render(); } }, w.on ? 'не вчити' : 'вчити'), w.old ? h('span', { class: 'tiny muted' }, w.old) : null, h('span', { class: 'grow' }), h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Видалити ' + w.sk, html: I.x, onclick: () => { BLD.words.splice(BLD.words.indexOf(w), 1); dirty(); render(); } }))); };
  upd(); box.append(h('div', { class: 'soft spread wrap' }, cnt, h('span', { class: 'small muted' }, 'Виправ переклад, прибери зайве або перенеси в інший день.')));
  for (let d = 1; d <= 4; d++) {
    const W = BLD.words.filter(w => w.d === d && w.on), n = W.length, ti = h('input', { class: 'txt b', value: BLD.days[d - 1], placeholder: 'Тема дня', 'aria-label': 'Тема дня ' + d }); ti.addEventListener('change', () => { BLD.days[d - 1] = ti.value.trim(); bldSave(); });
    box.append(h('div', { class: 'card', style: 'gap:8px' }, h('div', { class: 'spread', style: 'gap:10px' }, h('b', { style: 'flex:none' }, 'День ' + d), ti, h('span', { class: 'tiny ' + (n > BLD_DAY ? '' : 'muted'), style: 'flex:none' + (n > BLD_DAY ? ';color:var(--orange-t)' : '') }, n + ' ' + plural(n, 'слово', 'слова', 'слів'))), n > BLD_DAY ? h('p', { class: 'tiny', style: 'color:var(--orange-t)' }, 'Забагато на один день, краще до ' + BLD_DAY + '.') : null, h('div', null, W.map(row)),
      h('button', { class: 'link small', type: 'button', style: 'align-self:flex-start', onclick: () => { BLD.words.push({ sk: '', uk: '', d, on: true, old: '' }); bldSave(); render(); } }, '+ Додати слово')));
  }
  const off = BLD.words.filter(w => !w.on); if (off.length) box.append(h('details', { class: 'hsec fold' }, h('summary', null, h('span', { class: 'col', style: 'gap:0' }, h('span', null, 'Не вчити: ' + off.length), h('span', { class: 'tiny muted' }, 'уже є в інших уроках або прибрані; ШІ може вжити їх у вправах')), icon('back')), h('div', { class: 'hbody', style: 'gap:0' }, off.map(row))));
  box.append(h('button', { class: 'btn wide', type: 'button', disabled: !aiOn(), onclick: () => { BLD.words = BLD.words.filter(w => w.sk && w.uk); if (bldOn().length < 8) { toast('Замало слів: потрібно хоча б 8'); return; } if ([1, 2, 3, 4].some(d => !bldOn(d).length)) { toast('У кожному дні має бути хоча б одне слово'); return; } BLD.step = 2; BLD.err = ''; bldSave(); render(); if (bldLeft().length) bldRun(); } }, bldLeft().length ? 'Скласти вправи' : 'Далі'));
}
function bldS3(box) {
  const J = BLDJOB, name = i => i === 5 ? 'День 5 · текст і питання' : i === 6 ? 'Перевірка словацької' : 'День ' + i + (BLD.days[i - 1] ? ' · ' + BLD.days[i - 1] : '');
  box.append(h('div', { class: 'card', style: 'gap:0' }, [1, 2, 3, 4, 5, 6].map(i => { const P = BLD.parts[i], cur = J && J.cur === i, ok = i === 6 ? !!BLD.ai : !!P; return h('div', { class: 'wrow' }, h('b', { class: 'grow small' }, name(i)), cur ? h('div', { class: 'orspin' }) : null, h('span', { class: 'small ' + (ok ? 'b' : 'muted'), style: ok ? 'color:var(--green-t)' : null }, ok ? (P ? P.tasks.length + ' ' + plural(P.tasks.length, 'вправа', 'вправи', 'вправ') : 'готово') : cur ? 'пише…' : 'далі')); })),
    h('p', { class: 'small muted' }, J ? 'Зазвичай це кілька хвилин. Можна ходити по застосунку, але не закривай його. Готові дні зберігаються.' : 'Готові дні збережено на цьому пристрої.'), BLD.err && !J ? h('div', { class: 'note' }, BLD.err) : null,
    J ? h('button', { class: 'btn ghost', type: 'button', onclick: e => { J.stop = true; e.currentTarget.disabled = true; e.currentTarget.textContent = 'Зупиняю після цього дня…'; } }, 'Зупинити') : h('button', { class: 'btn wide', type: 'button', onclick: () => { BLD.err = ''; if (bldLeft().length) bldRun(); else { BLD.step = 3; bldSave(); render(); } } }, bldLeft().length ? 'Продовжити' : 'До перевірки'));
}
const BLD_T = { choice: 'вибір', input: 'вписати', tr: 'переклад', build: 'скласти речення', dict: 'диктант', speak: 'вголос', match: 'пари', rule: 'правило', read: 'читання', learn: 'нові слова', tf: 'перетворити' };
/** форма правки одного завдання: лише ті поля, які в ньому є. Для вибору перший варіант — правильний */
function bldEdit(t, done, del) {
  const F = [['q', 'Завдання'], ['sk', 'Словацькою'], ['hint', 'Підказка'], ['uk', 'Українською'], ['o', 'Варіанти, кожен з нового рядка. Перший — правильний'], ['a', 'Правильні відповіді, кожна з нового рядка'], ['why', 'Пояснення']].filter(([k]) => k in t && !(k === 'a' && t.o)), el = {};
  if (t.t === 'rule') { el.title = h('input', { class: 'txt', value: t.title }); el.items = h('textarea', { class: 'txt' }); el.items.value = t.blocks[0].items.join('\n'); }
  F.forEach(([k]) => { const v = Array.isArray(t[k]) ? t[k].join('\n') : String(t[k] == null ? '' : t[k]); el[k] = v.length > 50 || Array.isArray(t[k]) ? h('textarea', { class: 'txt', style: 'min-height:' + (Array.isArray(t[k]) ? 96 : 64) + 'px' }) : h('input', { class: 'txt' }); el[k].value = v; });
  const lab = t.t === 'rule' ? [['title', 'Назва'], ['items', 'Рядки правила']] : F;
  dialog('Виправити вправу', h('div', { class: 'col', style: 'gap:10px' }, lab.map(([k, l]) => h('label', { class: 'col', style: 'gap:3px' }, h('span', { class: 'tiny b muted' }, l), el[k])), h('button', { class: 'link small', type: 'button', style: 'align-self:flex-start;color:var(--orange-t)', onclick: () => { closeDialog(); del(); } }, 'Прибрати вправу')),
    [['Скасувати', () => { }, 'ghost'], ['Готово', () => { const ln = k => el[k].value.split('\n').map(x => x.trim()).filter(Boolean); if (t.t === 'rule') { if (!el.title.value.trim() || !ln('items').length) { toast('Заповни назву й рядки'); return false; } t.title = el.title.value.trim(); t.blocks[0].items = ln('items'); done(); return; }
      if (el.o && (ln('o').length < 2 || new Set(ln('o')).size < ln('o').length)) { toast('Потрібно щонайменше 2 різні варіанти'); return false; } if (el.a && !ln('a').length) { toast('Потрібна хоча б одна правильна відповідь'); return false; }
      F.forEach(([k]) => { if (Array.isArray(t[k])) t[k] = ln(k); else t[k] = el[k].value.trim(); }); done(); }]]);
}
function bldS4(box) {
  const L = bldLesson(), E = validateLesson(L), lint = bldLint(L).map(x => Object.assign({ key: x.d + ':' + x.k + x.i + ':' + x.m }, x)), ai = (BLD.ai || []).map(x => { const m = /^(\d+):(\d+)$/.exec(x.id); return { key: 'ai:' + x.id + ':' + x.m, d: m ? +m[1] : 5, i: m ? +m[2] : +x.id.slice(1), k: m ? 'task' : 'para', m: x.m + (x.fix ? ' → ' + x.fix : ''), ai: 1 }; });
  BLD.seen = BLD.seen || {}; const W = lint.concat(ai).filter(x => !BLD.seen[x.key]), re = () => { bldSave(); render(); };
  /* у чернетці немає завдання «нові слова», тож індекс дня зсунуто на 1 */
  const src = x => { if (x.k === 'day') return null; if (x.k === 'para') return { a: BLD.parts[5].text.paras, i: x.i }; if (x.k === 'qs') return { a: BLD.parts[5].text.qs, i: x.i }; if (x.k === 'tf') { const t = (L.tf || [])[x.i]; for (let d = 1; d <= 4; d++) { const j = (BLD.parts[d] ? BLD.parts[d].tf : []).findIndex(y => y.sk === t.sk && y.q === t.q); if (j >= 0) return { a: BLD.parts[d].tf, i: j }; } return null; } const off = L.days[x.d - 1].tasks[0] && L.days[x.d - 1].tasks[0].t === 'learn' ? 1 : 0; return { a: BLD.parts[x.d].tasks, i: x.i - off }; };
  const edit = (s, key) => bldEdit(s.a[s.i], () => { if (key) BLD.seen[key] = 1; re(); }, () => { s.a.splice(s.i, 1); if (key) BLD.seen[key] = 1; BLD.ai = (BLD.ai || []).filter(y => !key || !key.startsWith('ai:' + y.id)); re(); });
  const nW = L.cards.length, nT = L.days.reduce((n, d) => n + d.tasks.filter(t => t.t !== 'learn').length, 0) + L.tf.length, early = L.days.reduce((n, d) => n + (d.early || []).length, 0);
  box.append(h('div', { class: 'card', style: 'gap:6px' }, h('span', { class: 'kicker v' }, 'Лексика · урок ' + L.num), h('h2', { lang: 'sk' }, L.title), L.topic ? h('p', { class: 'small muted' }, L.topic) : null, h('p', { class: 'small' }, 'Слів: ' + nW + ' · вправ: ' + nT + (L.text ? ' · абзаців тексту: ' + L.text.paras.length : ''))),
    h('div', { class: 'card', style: 'gap:0' }, h('h3', { style: 'margin-bottom:4px' }, W.length || E.length ? 'Зауваження: ' + (W.length + E.length) : 'Зауважень немає ✓'),
      h('div', { class: 'wrow' }, h('span', { class: 'grow small' }, 'Формат уроку'), h('b', { class: 'small', style: 'color:var(' + (E.length ? '--orange-t' : '--green-t') + ')' }, E.length ? 'є помилки' : 'усе гаразд')), E.slice(0, 6).map(x => h('p', { class: 'tiny', style: 'color:var(--orange-t)' }, x)),
      h('div', { class: 'wrow' }, h('span', { class: 'grow small' }, 'Слова не раніше свого дня'), h('b', { class: 'small', style: 'color:var(--green-t)' }, early ? 'перенесено: ' + early : 'усе гаразд')),
      h('div', { class: 'wrow' }, h('span', { class: 'grow small' }, 'Словацька, перевірка ШІ'), BLD.ai ? h('b', { class: 'small', style: 'color:var(--green-t)' }, 'зроблено') : aiButton('Перевірити', async () => { try { await bldAiCheck(); } catch (e) { throw new Error(bldErr(e)); } render(); }, 'btn ghost small')),
      W.map(x => { const s = src(x), can = s && s.a[s.i]; return h('div', { class: 'wrow bldl' }, h('div', { class: 'col grow', style: 'gap:1px;min-width:0' }, h('span', { class: 'small b' }, x.m), h('span', { class: 'tiny muted', style: 'overflow-wrap:anywhere' }, (x.ai ? 'ШІ · ' : '') + 'день ' + x.d + (can ? ' · ' + String(can.sk || can.uk || can.q || can.s || '').slice(0, 70) : ''))), h('div', { class: 'row', style: 'gap:18px' }, x.k === 'day' ? h('button', { class: 'link small', type: 'button', onclick: () => { delete BLD.parts[x.d]; BLD.ai = null; BLD.step = 2; bldSave(); render(); bldRun(); } }, 'перескласти') : can ? h('button', { class: 'link small', type: 'button', onclick: () => edit(s, x.key) }, 'виправити') : null, h('button', { class: 'link small muted', type: 'button', onclick: () => { BLD.seen[x.key] = 1; re(); } }, 'так і має бути'))); })),
    ...L.days.slice(0, 5).map(d => { const P = BLD.parts[d.n], off = d.tasks[0] && d.tasks[0].t === 'learn' ? 1 : 0; return h('details', { class: 'hsec fold' }, h('summary', null, h('span', { class: 'col', style: 'gap:0;min-width:0' }, h('span', null, 'День ' + d.n + ' · ' + d.title), h('span', { class: 'tiny muted' }, d.tasks.length + ' ' + plural(d.tasks.length, 'завдання', 'завдання', 'завдань'))), icon('back')),
      h('div', { class: 'hbody', style: 'gap:0' }, h('div', { class: 'row wrap', style: 'padding-bottom:8px' }, h('button', { class: 'btn ghost small', type: 'button', onclick: () => tryRun(() => startDay(L, d)) }, 'Спробувати день'), h('button', { class: 'link small', type: 'button', onclick: () => dialog('Перескласти день ' + d.n + '?', h('p', null, 'ШІ напише інші вправи, твої правки цього дня зникнуть.'), [['Скасувати', () => { }, 'ghost'], ['Перескласти', () => { delete BLD.parts[d.n]; BLD.ai = null; BLD.step = 2; bldSave(); render(); bldRun(); }]]) }, 'Перескласти')),
        d.n === 5 && P.text ? P.text.paras.map((p, i) => h('div', { class: 'wrow' }, h('div', { class: 'col grow small', style: 'gap:2px' }, h('span', { lang: 'sk' }, p.sk), h('span', { class: 'muted' }, p.uk)), h('button', { class: 'link small', type: 'button', onclick: () => edit({ a: P.text.paras, i }) }, 'виправити'))).concat(P.text.qs.map((q, i) => h('div', { class: 'wrow' }, h('div', { class: 'col grow small', style: 'gap:0' }, h('span', { lang: 'sk' }, q.q), h('span', { class: 'tiny muted', lang: 'sk' }, '✓ ' + q.o[0])), h('button', { class: 'link small', type: 'button', onclick: () => edit({ a: P.text.qs, i }) }, 'виправити')))) : null,
        P.tasks.map((t, i) => t.t === 'read' ? null : h('div', { class: 'wrow' }, h('div', { class: 'col grow', style: 'gap:0;min-width:0' }, h('span', { class: 'small', style: 'overflow-wrap:anywhere' }, String(t.sk || t.uk || t.title || (t.pairs || []).map(x => x[0]).join(', '))), h('span', { class: 'tiny muted' }, BLD_T[t.t] + (t.o ? ' · ✓ ' + t.o[0] : Array.isArray(t.a) ? ' · ✓ ' + t.a[0] : ''))), t.t === 'match' ? h('button', { class: 'link small', type: 'button', onclick: () => { P.tasks.splice(i, 1); re(); } }, 'прибрати') : h('button', { class: 'link small', type: 'button', onclick: () => edit({ a: P.tasks, i }) }, 'виправити'))),
        (P.tf || []).map((t, i) => h('div', { class: 'wrow' }, h('div', { class: 'col grow', style: 'gap:0;min-width:0' }, h('span', { class: 'small', lang: 'sk' }, t.sk + ' → ' + t.a[0]), h('span', { class: 'tiny muted' }, 'перетворити · ' + t.q)), h('button', { class: 'link small', type: 'button', onclick: () => edit({ a: P.tf, i }) }, 'виправити'))))); }),
    h('button', { class: 'btn wide', type: 'button', disabled: !!E.length, onclick: e => { const b = e.currentTarget, save2 = () => { b.disabled = true; b.textContent = 'Зберігаю…'; saveLessonEverywhere(L).then(() => { track('bld', { a: 'save', n: L.num, w: nW, t: nT }); toast('Урок збережено'); BLD = null; Store.del(bldKey()); go('lesson-' + L.id); }, er => { b.disabled = false; b.textContent = 'Зберегти урок'; toast('Не вдалося зберегти: ' + (er.code || er.message)); }); };
      if (W.length || C.lessons[L.id]) dialog(C.lessons[L.id] ? 'Замінити урок ' + L.num + '?' : 'Зберегти із зауваженнями?', h('p', null, (W.length ? 'Лишилося зауважень: ' + W.length + '. ' : '') + (C.lessons[L.id] ? 'Урок ' + L.num + ' уже є, його вміст буде замінено. Прогрес залишиться.' : 'Урок побачать усі учасники.')), [['Скасувати', () => { }, 'ghost'], ['Зберегти', save2]]); else save2(); } }, 'Зберегти урок'));
}

/* =====================================================================
   АВТОМАТИЧНА КОПІЯ (4.18): воркер щонеділі складає в KV прогрес усіх, доступи й уроки. Тут адмін бачить список, завантажує й відновлює своє
   ===================================================================== */
async function bakCall(body) {
  const tok = await window.Cloud.idToken(), r = await fetch(AI.url.replace(/\/$/, '') + '/backup', { method: 'POST', headers: { authorization: 'Bearer ' + tok, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (body.a === 'get' && r.ok) return r.text(); const j = await r.json(); if (!j.ok) throw Object.assign(new Error(j.error === 'no-kv' ? 'До воркера не прив\'язано KV з назвою NOTIFY_CACHE' : 'Воркер відповів: ' + (j.error || r.status)), { code: j.error }); return j;
}
/** документи Firestore REST → [{email, name, json}] */
const bakDocs = txt => (JSON.parse(txt).documents || []).map(d => { const f = d.fields || {}, s = k => f[k] && f[k].stringValue || ''; return { id: d.name.split('/').pop(), email: s('email'), name: s('name'), json: s('json'), at: d.updateTime }; });
function saveFile(name, text) { const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: name, style: 'display:none' }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
function bakCard() {
  if (!CLOUD || !isAdmin() || !AI.url) return null;
  const list2 = h('div', null, h('p', { class: 'small muted' }, 'Читаю список…')), now = h('button', { class: 'btn ghost small', type: 'button' }, 'Зробити копію зараз');
  const get = async (x, kind) => { let out = []; for (const p of x.parts.filter(q => q.k === kind)) out = out.concat(bakDocs(await bakCall({ a: 'get', key: p.key }))); return out; };
  const busy = (b, fn) => async () => { b.disabled = true; try { await fn(); } catch (e) { toast(e.message || 'Не вдалося'); } b.disabled = false; };
  const row = x => {
    const dl = h('button', { class: 'link small', type: 'button' }, 'прогрес'), dl2 = h('button', { class: 'link small', type: 'button' }, 'уроки'), rs = h('button', { class: 'link small', type: 'button' }, 'відновити');
    dl.onclick = busy(dl, async () => { const D = await get(x, 'progress'); D.forEach(d => { if (d.json) saveFile('prohres-' + (d.name ? bldPlain(uaLat(d.name)).replace(/ /g, '-') : d.id) + '-' + x.d + '.json', JSON.stringify({ profile: EMAIL_KEY[d.email.toLowerCase()] || '', state: JSON.parse(d.json) })); }); toast('Файлів: ' + D.filter(d => d.json).length); });
    dl2.onclick = busy(dl2, async () => { const D = (await get(x, 'lessons')).map(d => JSON.parse(d.json)); saveFile('slovencina-uroky-' + x.d + '.json', JSON.stringify({ kind: LESSON_BACKUP, v: 1, at: x.d, app: APP_VERSION, n: D.length, lessons: D })); toast('Уроків: ' + D.length); });
    rs.onclick = busy(rs, async () => { const me = (await get(x, 'progress')).find(d => EMAIL_KEY[d.email.toLowerCase()] === PROFILE); if (!me || !me.json) { toast('У цій копії немає твого прогресу'); return; } const st = JSON.parse(me.json), n = Object.keys(st.done || {}).length;
      dialog('Відновити свій прогрес?', h('p', null, 'Копія від ' + fmtDate(x.d) + ': пройдено днів ' + n + ' (зараз ' + Object.keys(S.done).length + '). Усе, що зроблено після цієї дати, зникне.'), [['Скасувати', () => { }, 'ghost'], ['Відновити', () => { S = Object.assign(newState(), st); S.wipe = Date.now(); save(); render(); toast('Прогрес відновлено'); }, 'orange']]); });
    return h('div', { class: 'wrow' }, h('div', { class: 'col grow', style: 'gap:0' }, h('b', { class: 'small' }, fmtDate(x.d)), h('span', { class: 'tiny muted' }, Math.round(x.parts.reduce((n, p) => n + p.size, 0) / 1024) + ' КБ' + (x.err ? ' · неповна' : ''))), h('div', { class: 'row wrap', style: 'gap:12px' }, dl, x.parts.some(p => p.k === 'lessons') ? dl2 : null, rs));
  };
  const load = async () => { try { const j = await bakCall({ a: 'list' }); list2.replaceChildren(...(j.list.length ? j.list.map(row) : [h('p', { class: 'small muted' }, 'Копій ще немає. Перша з\'явиться в неділю вночі.')])); now.hidden = false; } catch (e) { now.hidden = e.code === 'no-kv'; list2.replaceChildren(h('p', { class: 'small muted' }, e.code ? e.message : 'Онови worker.js: ця версія ще не вміє робити копії.')); } };
  now.onclick = busy(now, async () => { let n = 0, j; do { now.textContent = 'Копіюю… ' + (++n); j = await bakCall({ a: 'step', n: n - 1, cur: j && j.cur }); } while (!j.done && n < 30); now.textContent = 'Зробити копію зараз'; toast('Копію зроблено'); await load(); });
  setTimeout(load, 50);
  return h('div', { class: 'card' }, h('h3', null, 'Автоматичні копії'), h('p', { class: 'small muted' }, 'Щонеділі вночі воркер зберігає прогрес усіх учасників і всі уроки окремо від бази. Лишаються 8 останніх копій прогресу й 3 копії уроків.'), list2, now);
}
/** проста транслітерація імені для назви файлу */
const uaLat = s => String(s).toLowerCase().replace(/[а-яіїєґ]/g, c => ({ а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z', и: 'y', і: 'i', ї: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ю: 'iu', я: 'ia' })[c] || '');

/** «Живі голоси»: стан, проба на одному діалозі, вимикач */
function voicesCard() {
  const body = h('div', { class: 'col', style: 'gap:10px' }, h('p', { class: 'small muted' }, 'Дивлюся стан…'));
  const load = async () => {
    let j; try { j = await auCall({ a: 'idx' }); } catch (e) { body.replaceChildren(h('p', { class: 'small muted' }, e.code === 'no-kv' ? 'Для голосів потрібне сховище NOTIFY_CACHE у воркері.' : 'Онови worker.js: ця версія ще не вміє живих голосів.')); return; }
    auSet(j);
    const q = auWanted(), have = new Set(j.i), n = q.filter(x => have.has(x.h)).length, st = j.st || {}, wait = st.wait > Date.now();
    if (!j.key) { body.replaceChildren(h('p', { class: 'small' }, 'Ще немає ключа Gemini, тому читає голос пристрою.'), h('ol', { class: 'small', style: 'margin:0;padding-left:20px;line-height:1.7' }, ['Відкрий aistudio.google.com/apikey і створи ключ (Create API key).', 'Cloudflare → воркер slovencina-push → Settings → Variables and Secrets → Add.', 'Тип Secret, назва GEMINI_API_KEY, значення — цей ключ. Натисни Deploy.', 'Онови цю сторінку.'].map(x => h('li', null, x)))); return; }
    const tryB = h('button', { class: 'btn small', type: 'button' }, 'Спробувати один діалог'), res = h('div', { class: 'col', style: 'gap:8px' });
    const err = st.err && st.errAt > (st.last || 0) ? (st.code === 'full' ? 'Записи зайняли 750 МБ, і сервер зупинив озвучку, щоб лишити місце резервним копіям.' : st.code === 'key' ? 'Google не прийняв ключ. Перевір секрет GEMINI_API_KEY.' : st.code === 'day' ? 'На сьогодні безкоштовний ліміт Google вичерпано, далі завтра.' : st.code === 'loc' ? 'Cloudflare щойно запустив озвучку з країни, де Gemini не працює. Сервер спробує ще раз за кілька хвилин.' : st.code === 'rate' ? 'Google просить зачекати, сервер спробує ще раз за кілька хвилин.' : 'Остання спроба не вдалася: ' + st.err) : '';
    tryB.onclick = async () => {
      const c = courseNum() || 1, D = Object.values(C.lessons).filter(L => (L.track === 'v' || L.track === 'g') && L.text).sort((a, b) => Math.abs(a.num - c) - Math.abs(b.num - c)).flatMap(L => L.text.paras.map(p => p.sk)).filter(t => sayParts(auNorm(t)).p.length > 3), t = D.find(x => !AU.i.has(auKey(x))) || D[0]; if (!t) { toast('Діалогів у уроках немає'); return; }
      const show = () => res.replaceChildren(h('p', { class: 'small', lang: 'sk', style: 'line-height:1.6' }, t), h('div', { class: 'row wrap' }, h('button', { class: 'btn small spk', type: 'button', onclick: e => sayToggle(t, 0.9, e.currentTarget) }, icon('speak'), 'Живі голоси'), SK_VOICE ? h('button', { class: 'btn ghost small spk', type: 'button', onclick: () => { stopSpeech(); sayRun(auNorm(t), 0.9, audStart, audStop, true); } }, icon('speak'), 'Як було') : null));
      if (auHas(t)) { show(); return; }
      tryB.disabled = true; tryB.textContent = 'Озвучую, до хвилини…';
      try { const x = await auCall({ a: 'run', it: auItem(t) }); AU.i.add(x.h); Store.set('au.idx', [...AU.i]); show(); } catch (e) { res.replaceChildren(h('p', { class: 'small', style: 'color:var(--orange-t)' }, e.code === 'key' ? 'Google не прийняв ключ. Перевір секрет GEMINI_API_KEY.' : e.code === 'day' || e.code === 'wait' ? 'На сьогодні ліміт Google вичерпано. Спробуй завтра.' : e.code === 'no-key' ? 'Воркер не бачить ключа GEMINI_API_KEY.' : 'Не вдалося: ' + (e.message || 'немає зв\'язку'))); }
      tryB.disabled = false; tryB.textContent = 'Спробувати один діалог';
    };
    const sw = h('button', { class: 'btn ghost small', type: 'button', onclick: async () => { sw.disabled = true; try { await auCall({ a: 'set', on: j.off }); await auLoad(true); await load(); } catch (e) { toast('Не вдалося: ' + (e.message || e.code)); sw.disabled = false; } } }, j.off ? 'Увімкнути' : 'Вимкнути для всіх');
    body.replaceChildren(h('p', { class: 'small b' }, j.off ? 'Вимкнено: усюди читає голос пристрою.' : 'Озвучено ' + n + ' з ' + q.length + (n < q.length ? (wait ? ' · продовжить завтра' : ' · додає потроху щодня') : ' ✓')), h('div', { class: 'bar', role: 'img', 'aria-label': 'Озвучено ' + n + ' з ' + q.length }, h('i', { style: 'width:' + Math.round(100 * n / Math.max(1, q.length)) + '%' })),
      err && !j.off ? h('p', { class: 'small muted' }, err) : null, st.n ? h('p', { class: 'tiny muted' }, 'Записів зроблено: ' + st.n + ' · аудіо-токенів: ' + Number(st.tok).toLocaleString('uk-UA') + ' · місця зайнято: ' + Math.round(st.kb / 1024) + ' МБ') : null, h('div', { class: 'row wrap' }, h('button', { class: 'btn small', type: 'button', onclick: () => go('voices') }, 'Усі записи'), j.off || n ? null : tryB, sw), res);
  };
  setTimeout(load, 60);
  return h('div', { class: 'card', id: 'voices' }, h('h3', null, 'Живі голоси'), h('p', { class: 'small muted' }, 'Тексти, діалоги, аудіювання й диктанти читають природні голоси Google. Сервер озвучує їх потроху, починаючи з поточних уроків. Де запису ще немає, читає голос пристрою.'), body);
}

/* ---------- «Озвучка» (4.28, адмін): що вже озвучено, прослухати, позначити перевіреним, переозвучити ---------- */
const AUV = { tab: 'new', n: 30, open: '', all: 0, ok: {}, tm: 0 };
const auRow = x => (Array.isArray(x) ? x : [+x || 0, 0, 0]), auMb = kb => { const m = kb / 1024; return (m < 10 ? m.toFixed(1).replace('.', ',').replace(',0', '') : Math.round(m)) + ' МБ'; };
const auSrc = L => (!L ? '' : L.track === 'g' || L.track === 'v' ? TR_NAME[L.track] + ' · урок ' + L.num : L.title || 'Іспит');
const auMale = v => ['Iapetus', 'Achird', 'Charon'].includes(v);
/** позначки «перевірено» збираємо й надсилаємо разом */
function auOkSend(h1, on, F) {
  const t = on ? Date.now() : 0; if (on) F.ok[h1] = t; else delete F.ok[h1]; AUV.ok[h1] = t; clearTimeout(AUV.tm);
  AUV.tm = setTimeout(async () => { const p = AUV.ok; AUV.ok = {}; try { await auCall({ a: 'ok', ok: p }); } catch (e) { AUV.ok = Object.assign({}, p, AUV.ok); toast('Позначку не збережено: немає зв\'язку'); } }, 1500);
}
VIEWS.voices = main => {
  const wrap = h('div', { class: 'stack', style: 'max-width:900px' }, h('a', { href: '#more', class: 'small b' }, '← Налаштування'), h('h1', null, 'Озвучка')); main.append(wrap);
  if (!CLOUD || !isAdmin()) { wrap.append(h('p', null, 'Лише для адміна.')); return; }
  const top = h('div', { class: 'card' }, h('p', { class: 'small muted' }, 'Дивлюся, що вже готово…')), wbox = h('div', { class: 'card', hidden: true }), seg = h('div', { class: 'seg', role: 'tablist' }), list = h('div', { class: 'col', style: 'gap:10px' }); wrap.append(top, wbox, seg, list); AUV.n = 30; AUV.all = 0;
  const load = async () => {
    let j; try { j = await auCall({ a: 'idx', full: 1 }); } catch (e) { top.replaceChildren(h('p', { class: 'small' }, 'Не вдалося завантажити перелік: немає зв\'язку з сервером.'), h('div', null, h('button', { class: 'btn ghost small', type: 'button', onclick: load }, 'Ще раз'))); return; }
    if (!j.full) { top.replaceChildren(h('p', { class: 'small' }, 'Онови worker.js: ця версія ще не вміє показувати записи.')); return; }
    if (!wrap.isConnected) return; auSet(j); const F = j.full; F.why = F.why || {}; F.w = F.w || {}; F.p = F.p || []; const q = auWanted(), at = x => auRow(F.i[x.h] || F.w[x.h]), len = x => x.s.reduce((n, y) => n + y[1].length, 0), waits = x => F.r[x.h] && F.r[x.h].at > at(x)[1];
    Object.entries(AUV.ok).forEach(([k, t]) => { if (t) F.ok[k] = t; else delete F.ok[k]; });
    const seen = x => (F.ok[x.h] || 0) > at(x)[1], have = q.filter(x => F.i[x.h]).sort((a, b) => at(b)[1] - at(a)[1]), todo = q.filter(x => !F.i[x.h]);
    const kb = have.reduce((n, x) => n + at(x)[0], 0), ch = have.reduce((n, x) => n + len(x), 0), est = ch ? kb / ch * q.reduce((n, x) => n + len(x), 0) : 0;
    top.replaceChildren(h('p', { class: 'b' }, 'Озвучено ' + have.length + ' з ' + q.length), h('div', { class: 'bar', role: 'img', 'aria-label': 'Озвучено ' + have.length + ' з ' + q.length }, h('i', { style: 'width:' + Math.round(100 * have.length / Math.max(1, q.length)) + '%' })),
      h('p', { class: 'tiny muted' }, 'Зайнято ' + auMb(kb) + (est && todo.length ? ', разом вийде приблизно ' + auMb(Math.round(est / 10240) * 10240 || est) : '') + '. Безплатного місця на сервері 1 ГБ.'), j.off ? h('p', { class: 'small', style: 'color:var(--orange-t)' }, 'Живі голоси вимкнено в налаштуваннях, усюди читає голос пристрою.') : null);
    const tabs = () => { const n = { new: have.filter(x => !seen(x)).length, all: have.length, todo: todo.length };
      seg.replaceChildren(...[['new', 'Перевірити'], ['all', 'Готові'], ['todo', 'У черзі']].map(([k, l]) => h('button', { type: 'button', role: 'tab', class: AUV.tab === k ? 'on' : '', 'aria-selected': AUV.tab === k ? 'true' : 'false', onclick: () => { stopSpeech(); AUV.tab = k; AUV.n = 30; AUV.open = ''; draw(); } }, l + ' · ' + n[k]))); };
    const play = (x, btn, next) => {
      if (SPK && SPK.btn === btn) { AUV.all = 0; stopSpeech(); return; } stopSpeech(); const me = { t: x.t, btn }; SPK = me; btn.classList.add('speaking'); btn.setAttribute('aria-pressed', 'true');
      auRun(x.t, 0.9, null, () => { if (SPK !== me) return; spkDone(); mark(x, true); if (next) next(); }, () => { if (SPK === me) { spkDone(); AUV.all = 0; } toast('Запис не відкрився. Спробуй ще раз за хвилину.'); });
    };
    const mark = (x, on) => { auOkSend(x.h, on, F); tabs(); const b = wrap.querySelector('[data-ok="' + x.h + '"]'); if (b) paint(b, on); };
    const paint = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.title = on ? 'Перевірено' : 'Позначити перевіреним'; };
    const redo = async (x, v, off) => { try { const z = await auCall(Object.assign({ a: 'redo', h: x.h }, v ? { v } : {}, off ? { off: 1 } : {})); F.r = z.r; draw(); toast(off ? 'Скасовано' : 'Переозвучу найближчим часом. Поки грає старий запис.'); } catch (e) { toast('Не вдалося: ' + (e.message || 'немає зв\'язку')); } };
    const row = (x, i) => {
      const r = at(x), got = !!F.i[x.h], v = r[3] || x.v, two = x.s.some(y => y[0]), open = AUV.open === x.h, who = k => (auMale(v[k]) ? 'Чоловік' : 'Жінка'), same = two && auMale(v[0]) === auMale(v[1]);
      const okb = got ? h('button', { class: 'iconbtn auok', type: 'button', 'data-ok': x.h, 'aria-label': 'Перевірено', onclick: () => mark(x, !seen(x)) }, icon('check')) : null; if (okb) paint(okb, seen(x));
      const pb = got ? h('button', { class: 'iconbtn spk', type: 'button', 'data-au': i, 'aria-label': 'Слухати (ще раз — зупинити)', 'aria-pressed': 'false', onclick: e => { AUV.all = 0; play(x, e.currentTarget); } }, icon('speak')) : null; if (pb && SPK && SPK.t === x.t) { SPK.btn = pb; pb.classList.add('speaking'); pb.setAttribute('aria-pressed', 'true'); }
      return h('div', { class: 'aurow' }, pb || h('span', { class: 'aunum tiny muted' }, i + 1),
        h('div', { class: 'col grow', style: 'gap:4px;min-width:0' },
          h('button', { class: 'autxt', type: 'button', 'aria-expanded': open ? 'true' : 'false', onclick: () => { AUV.open = open ? '' : x.h; draw(); } }, open ? x.s.map(([w, t]) => h('span', { style: 'display:block' }, two ? h('span', { class: 'tiny muted' }, who(w) + (same ? ' ' + (w + 1) : '') + ': ') : null, h('span', { lang: 'sk' }, t))) : h('span', { class: 'clamp', lang: 'sk' }, x.t)),
          h('span', { class: 'tiny muted' }, [auSrc(x.L), x.kd, got ? fmtSec(r[0] * 1024 * 0.75 / 48000) : '', r[2] ? 'переозвучено' : ''].filter(Boolean).join(' · ')),
          waits(x) && !got ? h('span', { class: 'tiny muted' }, 'Спробую ще раз найближчим часом.') : waits(x) ? h('span', { class: 'tiny', style: 'color:var(--orange-t)' }, 'Чекає на переозвучення. ', h('button', { class: 'link tiny', type: 'button', onclick: () => redo(x, null, true) }, 'Скасувати')) : !got && F.bad[x.h] && !auLoc(F.why[x.h]) ? h('span', { class: 'tiny', style: 'color:var(--orange-t)' }, (F.bad[x.h] >= 3 ? 'Тричі не вдалося, читає голос пристрою. ' : 'Не вдалося, спробую ще раз за кілька годин. ') + auWhy(F.why[x.h]), F.bad[x.h] >= 3 ? h('button', { class: 'link tiny', type: 'button', onclick: async () => { try { await auCall({ a: 'redo', h: x.h }); delete F.bad[x.h]; draw(); toast('Добре, спробую ще раз'); } catch (e) { toast('Не вдалося: ' + (e.message || 'немає зв\'язку')); } } }, 'Спробувати ще раз') : null) : null,
          open && got && !waits(x) ? redoRow(x, v, two) : null), okb);
    };
    /* хто говорить: можна виправити, якщо голос не пасує, і переозвучити */
    const redoRow = (x, v, two) => {
      const sel = k => h('select', { class: 'txt', 'aria-label': two ? (k ? 'Другий голос' : 'Перший голос') : 'Голос', style: 'width:auto;padding:7px 10px' }, [['f', two ? (k ? 'Другий: жінка' : 'Перший: жінка') : 'Жінка'], ['m', two ? (k ? 'Другий: чоловік' : 'Перший: чоловік') : 'Чоловік']].map(([g, t]) => h('option', { value: g, selected: auMale(v[k]) === (g === 'm') }, t))), S1 = [sel(0)].concat(two ? [sel(1)] : []);
      const pickV = () => { const P = { f: ['Sulafat', 'Kore', 'Leda'], m: ['Iapetus', 'Achird', 'Charon'] }, o = v.slice(); S1.forEach((e, k) => { if (auMale(v[k]) !== (e.value === 'm')) o[k] = P[e.value].find(n => n !== o[1 - k]); }); return o; };
      return h('div', { class: 'row wrap', style: 'gap:8px;margin-top:4px' }, S1, h('button', { class: 'btn ghost small', type: 'button', onclick: () => redo(x, pickV()) }, 'Переозвучити'));
    };
    let L = [];
    const draw = () => {
      tabs(); L = AUV.tab === 'todo' ? todo : AUV.tab === 'all' ? have : have.filter(x => !seen(x) || x.h === AUV.open); const more = L.length - AUV.n;
      const seq = i => { const b = list.querySelector('[data-au="' + i + '"]'); if (!AUV.all || !b || !list.isConnected) { AUV.all = 0; return; } b.scrollIntoView({ block: 'center', behavior: 'smooth' }); play(L[i], b, () => setTimeout(() => { if (AUV.all) seq(i + 1); }, 700)); };
      list.replaceChildren(...[AUV.tab !== 'todo' && L.length > 1 ? h('div', null, h('button', { class: 'btn small', type: 'button', onclick: () => { AUV.all = 1; seq(0); } }, 'Слухати підряд')) : null,
        L.length ? h('div', { class: 'card', style: 'gap:0;padding-top:4px;padding-bottom:4px' }, L.slice(0, AUV.n).map(row)) : h('div', { class: 'note' }, AUV.tab === 'todo' ? 'Усе озвучено.' : AUV.tab === 'new' && have.length ? 'Усе готове ти вже перевірив. Нові записи з\'являться тут.' : 'Записів ще немає.'),
        more > 0 ? h('button', { class: 'btn ghost', type: 'button', onclick: () => { AUV.n += 50; draw(); } }, 'Показати ще ' + Math.min(50, more)) : null].filter(Boolean));
    };
    draw();
    /* окремі слова */
    const words = auWords(), ready = words.filter(x => F.w[x.h]), inP = new Set(F.p.flatMap(p => p.w.map(auKey))), pool = words.filter(x => !F.w[x.h] && !F.i[x.h] && !inP.has(x.h)), nP = F.p.reduce((n, p) => n + p.w.length, 0), wAt = (j.st && (j.st.wf || j.st.wait)) || 0, wait = wAt > Date.now();
    const order = async (packs, pri) => { try { await auCall({ a: 'words', p: packs, pri }); Store.set('au.cutbad', 0); await load(); toast('Слова в черзі'); } catch (e) { toast(e.code === 'kind' || e.code === 'body' ? 'Спершу онови worker.js' : 'Не вдалося: ' + (e.message || 'немає зв\'язку')); } };
    const chunk = W => { const o = []; for (let i = 0; i < W.length; i += 20) o.push(auPack(W.slice(i, i + 20), o.length)); return o; }, busy = b => { b.disabled = true; };
    const wrow = (x, i) => { const okb = h('button', { class: 'iconbtn auok', type: 'button', 'data-ok': x.h, 'aria-label': 'Перевірено', onclick: () => mark(x, !seen(x)) }, icon('check')); paint(okb, seen(x));
      return h('div', { class: 'aurow' }, h('button', { class: 'iconbtn spk', type: 'button', 'data-aw': i, 'aria-label': 'Слухати', 'aria-pressed': 'false', onclick: e => { AUV.all = 0; play(x, e.currentTarget); } }, icon('speak')), h('div', { class: 'col grow', style: 'gap:2px;min-width:0' }, h('span', { class: 'b', lang: 'sk' }, x.t), h('span', { class: 'tiny muted' }, x.uk + ' · ' + fmtSec(at(x)[0] * 768 / 48000))), h('button', { class: 'iconbtn', type: 'button', style: 'color:var(--muted)', 'aria-label': 'Прибрати запис', title: 'Прибрати запис', onclick: () => dialog('Прибрати запис?', h('p', null, h('b', { lang: 'sk' }, x.t), ' знову читатиме голос пристрою. Слово потрапить у наступну пачку.'), [['Прибрати', () => drop(x), 'orange'], ['Ні', () => { }, 'ghost']]) }, icon('x')), okb); };
    const drop = async x => { try { await auCall({ a: 'drop', h: x.h }); if (AU.i) AU.i.delete(x.h); delete F.w[x.h]; try { await (await caches.open('sk-audio-w')).delete('./au/' + x.h); } catch (e) { } AU.mem.delete(x.h); await load(); toast('Прибрано'); } catch (e) { toast('Не вдалося: ' + (e.message || 'немає зв\'язку')); } };
    const wseq = i => { const b = wbox.querySelector('[data-aw="' + i + '"]'); if (!AUV.all || !b || !wbox.isConnected) { AUV.all = 0; return; } play(ready[i], b, () => setTimeout(() => { if (AUV.all) wseq(i + 1); }, 500)); };
    const bad = F.p.find(p => F.bad[p.id] && !auLoc(F.why[p.id])), days = Math.max(1, Math.ceil(Math.ceil(pool.length / 20) / 10)), cutting = F.p.some(p => p.done);
    wbox.hidden = false; wbox.replaceChildren(h('h3', null, 'Окремі слова'),
      h('p', { class: 'small muted' }, ready.length ? 'Живим голосом звучать ' + ready.length + ' ' + plural(ready.length, 'слово', 'слова', 'слів') + ' з ' + words.length + ': у картках, словнику й підказках. Перевірено: ' + ready.filter(seen).length + '.' : 'Зараз слова в картках і словнику читає голос пристрою. Спробуймо живий: 20 слів із поточних уроків одним запитом.'),
      cutting ? h('p', { class: 'small b' }, 'Запис готовий, розрізаю його на слова…') : null,
      nP && !cutting ? h('p', { class: 'small' }, 'У черзі ' + nP + ' ' + plural(nP, 'слово', 'слова', 'слів') + '. ' + (F.p.some(p => p.pri) ? (wait ? 'Озвучу ' + (dstr(new Date(wAt)) === today() ? 'сьогодні' : 'завтра') + ' після ' + new Date(wAt).toTimeString().slice(0, 5) + ', бо денний ліміт основної моделі Google вже вичерпано.' : 'Озвучу за кілька хвилин.') : 'Дійде до них, коли закінчиться основна черга.') + ' ', h('button', { class: 'link small', type: 'button', onclick: async () => { try { await auCall({ a: 'words', p: [], off: 1 }); await load(); } catch (e) { toast('Не вдалося: ' + (e.message || '')); } } }, 'Скасувати')) : null,
      bad ? h('p', { class: 'small', style: 'color:var(--orange-t)' }, (F.bad[bad.id] >= 3 ? 'Тричі не вдалося озвучити слова. ' : 'Не вдалося озвучити слова, спробую ще раз за кілька годин. ') + auWhy(F.why[bad.id])) : null,
      Store.get('au.cutbad', 0) && !F.p.length ? h('p', { class: 'small', style: 'color:var(--orange-t)' }, 'Одну пачку не вдалося точно розрізати на слова, тому я її не зберіг. Ці слова знову доступні для озвучки.') : null,
      ready.length ? h('div', null, h('button', { class: 'btn ghost small', type: 'button', onclick: () => { const d = wbox.querySelector('details'); if (d) d.open = true; setTimeout(() => { AUV.all = 1; wseq(0); }, 80); } }, 'Слухати слова підряд')) : null,
      ready.length ? wordFold('auw', 'Готові слова', ready.length + ' ' + plural(ready.length, 'слово', 'слова', 'слів'), () => h('div', null, ready.map(wrow))) : null,
      !F.p.length && pool.length ? h('div', { class: 'col', style: 'gap:6px' }, h('div', null, h('button', { class: 'btn small', type: 'button', onclick: e => { busy(e.currentTarget); order([auPack(auPick(pool), 0)], 1); } }, ready.length ? 'Ще 20 слів' : 'Озвучити 20 слів')),
        ready.length ? h('p', { class: 'small' }, 'Якщо слова звучать добре: ', h('button', { class: 'link small', type: 'button', onclick: () => dialog('Озвучити решту слів?', h('p', null, 'Це ' + pool.length + ' ' + plural(pool.length, 'слово', 'слова', 'слів') + ', тобто ' + Math.ceil(pool.length / 20) + ' ' + plural(Math.ceil(pool.length / 20), 'запит', 'запити', 'запитів') + '. Почнуться після діалогів і текстів і займуть приблизно ' + days + ' ' + plural(days, 'день', 'дні', 'днів') + '.'), [['Поставити в чергу', () => order(chunk(pool), 0)], ['Не зараз', () => { }, 'ghost']]) }, 'озвучити решту')) : null) : null);
    if (cutting) auCutAll(F.p.filter(p => p.done)).then(() => { if (wrap.isConnected) load(); }).catch(() => { if (wrap.isConnected) toast('Не вдалося зберегти слова: немає зв\'язку'); });
  };
  load();
};
/** пробна пачка: слова поточних уроків, серед них і складні для вимови */
const auPick = P0 => { const P = Store.get('au.cutbad', 0) ? P0.filter(x => !x.say.includes(',')) : P0, near = P.slice(0, 60), hard = near.filter(x => /[ľĺŕôäď]|dz|\//i.test(x.t)).slice(0, 9), S1 = new Set(hard); near.forEach(x => { if (S1.size < 20) S1.add(x); }); return P.filter(x => S1.has(x)).slice(0, 20); };
/** чому Google не озвучив: коротко українською */
const auLoc = t => /location is not supported/i.test(String(t || ''));
const auWhy = t => { const x = String(t || ''); return !x ? '' : /guideline|safety|blocked|prohibited|sensitive/i.test(x) ? 'Google вважає цей текст неприйнятним. ' : /gemini 400/i.test(x) ? 'Google відхилив запит: «' + x.replace(/^gemini 400\s*/i, '').replace(/[.\s]+$/, '').slice(0, 110) + '». ' : /gemini 5\d\d/.test(x) ? 'Збій на боці Google. ' : /дивної довжини/.test(x) ? 'Запис вийшов обірваний або задовгий. ' : 'Причина: ' + x.slice(0, 90) + '. '; };
const fmtSec = x => { const n = Math.max(1, Math.round(x)); return n < 60 ? n + ' с' : Math.floor(n / 60) + ' хв ' + (n % 60) + ' с'; };

/* ---------- живі голоси для окремих слів (4.29): два десятки слів за один запит, запис ріжемо на слова за тишею тут, у браузері адміна ---------- */
/** як слово прочитати: без дужок, «/» — пауза; слова з пропуском посередині не беремо */
const auSay = t => { const x = auNorm(t).replace(/\s*(…|\.\.\.)\s*$/, '').replace(/\s*\/\s*/g, ', ').replace(/[\s,;]+$/, ''); return /…|\.\.\.|\d|[+=]/.test(x) || !/\p{L}{2}/u.test(x) || x.length > 60 ? '' : x; };
/** слова карток: поточні уроки спершу */
function auWords() {
  const c = courseNum() || 1, seen = new Set(), out = [];
  Object.values(C.lessons).filter(L => L.track === 'g' || L.track === 'v').sort((a, b) => Math.abs(a.num - c - 0.4) - Math.abs(b.num - c - 0.4)).forEach(L => (L.cards || []).forEach(k => { const t = auNorm(k.sk), h1 = auHash(t), say = auSay(k.sk); if (say && !seen.has(h1)) { seen.add(h1); out.push({ h: h1, t, say, uk: k.uk, L }); } }));
  return out;
}
const auPack = (W, i) => { const s = W.map(x => x.say.replace(/[.!?]?$/, m => m || '.')).join(' <long pause> '); return { id: auHash('w:' + Date.now() + s), s, w: W.map(x => x.t), v: i % 2 ? ['Iapetus', 'Sulafat'] : ['Sulafat', 'Iapetus'] }; };
/** запис пачки → окремі слова (Int16). null — межі неясні: краще не зберігати нічого, ніж переплутати слова */
function auCut(b64, lens) {
  const bin = atob(b64.replace(/\s+/g, '')), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  let at = 0, end = u.length; if (bin.startsWith('RIFF')) { at = 12; while (at + 8 <= u.length) { const n = u[at + 4] | u[at + 5] << 8 | u[at + 6] << 16 | u[at + 7] << 24; if (bin.substr(at, 4) === 'data') { at += 8; end = Math.min(u.length, n > 0 ? at + n : u.length); break; } at += 8 + n + (n & 1); } }
  const a = new Int16Array(u.slice(at, end - ((end - at) & 1)).buffer), F = 240, N = Math.floor(a.length / F), e = new Float32Array(N), n = lens.length; if (N < 20) return null;
  for (let i = 0; i < N; i++) { let x = 0; for (let j = i * F; j < (i + 1) * F; j++) x += a[j] * a[j]; e[i] = Math.sqrt(x / F); }
  const so = Float32Array.from(e).sort(), thr = Math.max(40, so[Math.floor(N * 0.05)] * 3, so[Math.floor(N * 0.95)] * 0.03);
  /* звук коротший за 40 мс — клацання, не слово */
  const v = Array.from(e, x => x > thr), runs = []; for (let i = 0; i < N;) { let j = i; while (j < N && v[j] === v[i]) j++; if (v[i] && j - i >= 4) runs.push([i, j]); i = j; }
  if (runs.length < n) return null;
  const gaps = runs.slice(1).map((x, i) => [x[0] - runs[i][1], i]).sort((x, y) => y[0] - x[0]), cut = gaps.slice(0, n - 1), rest = gaps[n - 1];
  if (n > 1 && (cut[n - 2][0] < 30 || (rest && cut[n - 2][0] < rest[0] * 1.3) || cut[n - 2][0] < cut[n - 1 >> 1][0] * 0.45)) return null;
  const br = cut.map(x => x[1]).sort((x, y) => x - y), seg = []; let st = 0; br.concat([runs.length - 1]).forEach(b => { seg.push([runs[st][0], runs[b][1]]); st = b + 1; });
  /* довші слова мають звучати довше: інакше якесь слово пропущено або прочитано двічі */
  const d = seg.map(x => (x[1] - x[0]) / 100), mean = z => z.reduce((x, y) => x + y, 0) / z.length, ml = mean(lens), md = mean(d);
  if (d.some((x, i) => x < 0.12 || x > 1.2 + lens[i] * 0.22)) return null;
  if (n >= 8) { let xy = 0, xx = 0, yy = 0; lens.forEach((x, i) => { xy += (x - ml) * (d[i] - md); xx += (x - ml) ** 2; yy += (d[i] - md) ** 2; }); if (xx > n && xy / Math.sqrt(xx * yy || 1) < 0.5) return null; const q = d.map((x, i) => x / (0.28 + 0.07 * lens[i])), m = q.slice().sort((x, y) => x - y)[n >> 1]; if (q.some(x => x < m * 0.45 || x > m * 2.2)) return null; }
  return seg.map(([x, y], i) => { const lo = i ? Math.ceil((seg[i - 1][1] + x) / 2) : 0, hi = i < n - 1 ? Math.floor((y + seg[i + 1][0]) / 2) : N, c = a.slice(Math.max(lo, x - 8) * F, Math.min(hi, y + 16) * F); for (let j = 0; j < 200 && j < c.length; j++) { c[j] = c[j] * j / 200; c[c.length - 1 - j] = c[c.length - 1 - j] * j / 200; } return c; });
}
function auWav(c) {
  const u = new Uint8Array(44 + c.length * 2), d = new DataView(u.buffer), W = (o, x) => [...x].forEach((q, i) => { u[o + i] = q.charCodeAt(0); }); W(0, 'RIFF'); d.setUint32(4, 36 + c.length * 2, true); W(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, 24000, true); d.setUint32(28, 48000, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); W(36, 'data'); d.setUint32(40, c.length * 2, true); u.set(new Uint8Array(c.buffer, c.byteOffset, c.length * 2), 44);
  let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s);
}
let AU_CUT = null;
/** розрізає готові пачки по черзі. Повертає {ok, bad}: скільки слів збережено й скільки пачок не вийшло */
function auCutAll(list) {
  if (AU_CUT) return AU_CUT; if (!CLOUD || !isAdmin()) return Promise.resolve({ ok: 0, bad: 0 });
  AU_CUT = (async () => {
    const R = { ok: 0, bad: 0 };
    for (const p of list) {
      let raw; try { raw = await auCall({ a: 'get', h: p.id, p: 1 }, true); } catch (e) { if (e.code === 'gone') await auCall({ a: 'put', id: p.id, c: [] }); else throw e; continue; }
      const c = auCut(raw, p.w.map(t => auSay(t).length)); await auCall({ a: 'put', id: p.id, c: c ? c.map((x, i) => ({ h: auHash(auNorm(p.w[i])), d: auWav(x) })) : [] });
      if (c) { p.w.forEach(t => AU.i && AU.i.add(auKey(t))); if (AU.i) Store.set('au.idx', [...AU.i]); R.ok += c.length; } else { R.bad++; Store.set('au.cutbad', Date.now()); }
      await new Promise(z => setTimeout(z, 300));
    }
    return R;
  })().finally(() => { AU_CUT = null; }); return AU_CUT;
}
const LESSON_BACKUP = 'slovencina-lessons';
/** «Резервна копія уроків»: усі уроки, тренажери й словники з бази одним файлом .json. Відновлення — тим самим файлом через «Вибрати файл» вище */
function lessonBackupCard() {
  const btn = h('button', { class: 'btn ghost small', onclick: async () => {
    btn.disabled = true; btn.textContent = 'Збираю…';
    try {
      const raw = CLOUD ? (await window.Cloud.loadLessons()).map(d => { try { return JSON.parse(d.json); } catch (e) { return null; } }) : (Store.get('lessons.local', []) || []);
      const lessons = raw.filter(L => L && typeof L === 'object' && L.id).sort((a, b) => String(a.id).localeCompare(String(b.id)));
      if (!lessons.length) { toast('Уроків для копії немає'); return; }
      const name = 'slovencina-uroky-' + today() + '.json';
      const blob = new Blob([JSON.stringify({ kind: LESSON_BACKUP, v: 1, at: new Date().toISOString(), app: APP_VERSION, n: lessons.length, lessons }, null, 1)], { type: 'application/json' });
      const a = h('a', { href: URL.createObjectURL(blob), download: name, style: 'display:none' }); document.body.append(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      S.settings.lbak = Date.now(); save(); when.textContent = 'Остання копія: сьогодні';
      track('lbak', { n: lessons.length });
      toast('Завантажено: ' + name + ' (' + lessons.length + ')');
    } catch (e) { toast('Не вдалося зібрати копію: ' + ((e && e.message) || e)); }
    finally { btn.disabled = false; btn.textContent = 'Завантажити всі уроки'; }
  } }, 'Завантажити всі уроки');
  const last = S.settings && S.settings.lbak;
  const when = h('span', { class: 'tiny muted' }, last ? 'Остання копія: ' + fmtDate(dstr(new Date(last))) : 'Копій ще не було');
  return h('div', { class: 'card' }, h('h3', null, 'Резервна копія уроків'),
    h('p', { class: 'small muted', style: 'margin:0' }, 'Уроки лежать лише в базі. Раз на тиждень-два завантажуй копію й зберігай у себе на диску. Відновити: вибери цей файл кнопкою «Вибрати файл» вище й натисни «Зберегти всі».'),
    h('div', { class: 'row wrap', style: 'align-items:center;gap:10px' }, btn, when));
}


/* ---------- як додати урок: шаблони для безкоштовного чату Claude ---------- */
const BOOK_START = [11, 22, 31, 39, 45, 51, 62, 74, 88, 101, 114, 126, 138, 150, 164, 179, 192, 203, 216, 227, 238, 253, 264, 277, 289, 302, 314, 327, 339, 353, 364, 376, 390, 403, 416, 429];
const pdfPage = b => Math.floor((b + 6) / 2);
function pdfRange(n) { const a = BOOK_START[n - 1], b = BOOK_START[n] - 1; return [pdfPage(a), pdfPage(b), a, b]; }
const SCHEMA_TXT = `СХЕМА (строго дотримуйся):
{"schema":1,"id":"ID","track":"TRACK","num":NUM,"title":"назва уроку словацькою","topic":"коротко українською, про що урок","source":"звідки матеріал",
 "cheats":[{"id":"латиницею","title":"...","blocks":[{"t":"p","x":"абзац"},{"t":"h","x":"підзаголовок"},{"t":"list","items":["..."]},{"t":"table","head":["...","..."],"rows":[["...","..."]]},{"t":"trap","x":"пастка для українця"}]}],
 "cards":[{"id":"латиницею","sk":"слово або вираз","uk":"переклад","ex":"приклад речення словацькою (необов'язково)"}],
 "forms":[{"lemma":"іменник","uk":"переклад","vzor":"dub","sg":["N","G","D","A","L","I"],"pl":["N","G","D","A","L","I"]}],
 "verbs":[{"lemma":"дієслово","uk":"переклад","pres":["ja","ty","on","my","vy","oni"],"past":["6 форм, чол. рід, напр. robil som"],"pastf":["6 форм, жін. рід"],"fut":["6 форм"]}],
 "text":{"title":"...","paras":[{"sk":"абзац","uk":"переклад абзацу"}],"gloss":{"слово з тексту в нижньому регістрі":"переклад (для форм: «зуби (A pl від zub)»)"},"qs":[{"q":"питання словацькою","uk":"переклад питання","o":["правильна відповідь","хибна","хибна","хибна"],"a":0,"why":"пояснення"}]},
 "days":[{"n":1,"kind":"new","title":"...","tasks":[...]}, ... {"n":6,"kind":"review","title":"Повторення 1","count":12,"tasks":[]},{"n":7,"kind":"review","title":"Повторення 2","count":12,"tasks":[]}]}

ТИПИ ЗАВДАНЬ (поле "t"):
{"t":"learn","cards":["id картки","..."]}  — нові слова (5–9 на день)
{"t":"rule","title":"...","cheat":"id шпаргалки","blocks":[як у cheats]}  — коротке правило перед вправами. Завдання «напиши текст / домашнє» — теж rule, але з "opt":true (необов'язкове)
{"t":"choice","q":"інструкція українською","sk":"речення з ___ на місці пропуску","hint":"слово в початковій формі","uk":"переклад речення","o":["правильна","хибна","хибна","хибна"],"a":0,"why":"чому так","cheat":"id шпаргалки"}
{"t":"input","q":"...","sk":"речення з ___","hint":"...","uk":"...","a":["правильна відповідь","інший допустимий варіант"],"why":"...","cheat":"..."}
{"t":"match","q":"З'єднай пари","pairs":[["словацькою","українською"], 4–6 пар]}
{"t":"read","p":[номери абзаців з 0],"qs":[номери питань з 0]}
{"t":"det","sk":"речення з ___","uk":"переклад","word":"іменник у N sg","wuk":"переклад","g":"m|f|n","anim":false,"vzor":"chlap|hrdina|dub|stroj|žena|ulica|dlaň|kosť|mesto|srdce|vysvedčenie|dievča","case":"G|D|A|L|I","num":"sg|pl","prep":"прийменник з речення (якщо є)","a":["правильна форма"],"why":"..."}
{"t":"tr","uk":"речення українською","a":["переклад словацькою","інший правильний варіант"],"hint":"(необов'язково) ключове слово","why":"..."}  — переклад речення
{"t":"build","sk":"речення словацькою (4–10 слів)","uk":"переклад","extra":["(необов'язково) зайве слово-пастка"],"why":"..."}  — скласти речення з перемішаних слів
{"t":"dict","sk":"речення словацькою","uk":"переклад"}  — диктант через озвучку
{"t":"speak","sk":"речення словацькою","uk":"переклад","mode":"read|repeat"}  — прочитати / повторити вголос
СХОДИНКИ: у кожен новий день (1–5) наприкінці додай 1–2 "tr" на граматику дня, 1 "build", 1 "dict", 1 "speak" (у дні з діалогом — "mode":"repeat"). Для build, dict і speak бери речення з тексту уроку.

ТЕХНІЧНІ ПРАВИЛА:
- "a" у choice — номер правильного варіанта, рахуючи з 0. Платформа сама перемішує варіанти.
- id карток і шпаргалок — лише малі латинські літери й цифри (напр. "kupelna", "dub"). Кожен id з "learn" має бути в "cards", кожен "cheat" — у "cheats".
- Рівно 7 днів, "n" від 1 до 7. Дні 6–7: "kind":"review", "count":12, "tasks" порожні або 1–2 завдання "read".
- У текстах можна виділяти **жирним**. Жодного HTML.
- Відповідай ТІЛЬКИ JSON у блоці коду, без пояснень до чи після.
- Якщо все не вміщується в одне повідомлення: частина 1 = {"schema":1,"part":1,"id":"ID", ... усе, крім "days"}; потім зупинись і напиши «Напиши: далі». Частина 2 = {"schema":1,"part":2,"id":"ID","days":[...]}.`;
function templateGrammar(n) {
  const [p1, p2, b1, b2] = pdfRange(n);
  return `Ти допомагаєш двом українцям (Дімі й Наташі) вчити словацьку на рівень B1. Рідна мова українська. Прикріплено скан уроку ${n} з підручника Пахомова, Джоґанік «Словацька мова» (с. ${b1}–${b2}). На кожній сторінці PDF два книжкові розвороти.

Зроби з нього урок для нашої навчальної платформи у форматі JSON (схема нижче).

ЗМІСТ:
- 7 днів по ~10 хв. Дні 1–5 "new": день 1 — нові слова + перші абзаци тексту уроку з питаннями; дні 2–5 — граматика уроку по частинах: спочатку коротке "rule", потім 8–11 вправ від простих до складніших (choice, input, match, det). Решту абзаців тексту розподіли по днях 2–7 через "read".
- Нові слова з розділу «Слова і вирази» та з тексту розподіли по днях 1–5 (learn, 5–8 на день).
- "cheats": кожне правило уроку на одному екрані: таблиця закінчень, порівняння з українською, пастки (типові помилки українців). Стиль коротко і по суті.
- "why" — коротке пояснення українською, ключове закінчення **жирним**.
- "text": текст уроку з підручника абзацами (дослівно, з правильною діакритикою) + переклад; "gloss" — КОЖНЕ слово тексту в нижньому регістрі з перекладом; "qs" — 6–10 питань на розуміння.
- "forms": 8–12 іменників уроку з усіма формами; "verbs": дієслова уроку з таблицями (якщо в уроці є дієслова).
- Словацька має бути бездоганною: перевір діакритику (á ä č ď é í ĺ ľ ň ó ô ŕ š ť ú ý ž) і всі форми. Скан може бути нечітким — обирай правильну словацьку форму.
- Не вигадуй правил, яких немає в уроці. Приклади речень можна свої, прості, побутові.

ID = "g${pad(n)}", TRACK = "g", NUM = ${n}, source = "Пахомова, Джоґанік, с. ${b1}–${b2}".

${SCHEMA_TXT}`;
}
function templateVocab(n) {
  return `Ти допомагаєш двом українцям (Дімі й Наташі) вчити словацьку на рівень B1. Рідна мова українська. Прикріплено презентацію викладачки до заняття з лексики №${n} (таблиці слів, картинки, вправи).

Зроби з неї лексичний урок для нашої навчальної платформи у форматі JSON (схема нижче).

ЗМІСТ:
- "cards": УСІ слова й вирази з презентації — і з таблиць, і з картинок/скриншотів, — з правильним перекладом українською. Якщо слово на слайді без перекладу, переклади сам.
- 7 днів по ~5 хв. Дні 1–5 "new": кожен день = одна тема з презентації: "learn" (6–10 карток) + "match" (5 пар) + 2–3 "choice" (значення слова / як сказати словацькою) + 1–2 "input" (напиши словацькою; "sk" = українське слово, без ___). Дні 6–7 "review", "count":8, "tasks":[].
- Якщо в презентації є граматика або розмовні фрази — додай "cheats" і короткий "rule" у відповідний день.
- "why" — коротке пояснення українською (пастки на кшталт «byt = квартира, а не "бути"»).
- Якщо в презентації згадано блоки e-slovak, додай "eslovak":[{"title":"назва блоку і вправи","url":"https://www.e-slovak.sk/"}].
- "text": 2–3 короткі діалоги або текст (по 4–8 речень) зі словами уроку, простою мовою, з "gloss" для КОЖНОГО слова тексту і 4–6 "qs". У день 5 додай {"t":"read","p":[0,1,2],"qs":[...]}. "forms" і "verbs" для лексики не потрібні.
- Сходинки (див. нижче) теж додай: 1 "tr", 1 "build", 1 "dict", 1 "speak" на день, речення з цими словами.
- Словацька має бути бездоганною: перевір діакритику.

ID = "v${pad(n)}", TRACK = "v", NUM = ${n}, source = "Презентація викладачки, заняття ${n}".

${SCHEMA_TXT}`;
}
function copyText(txt, okMsg) {
  try { navigator.clipboard.writeText(txt).then(() => toast(okMsg || 'Скопійовано'), () => showCopy(txt)); } catch (e) { showCopy(txt); }
}
function showCopy(txt) { const ta = h('textarea', { class: 'txt', readonly: true, 'aria-label': 'Текст для копіювання' }); ta.value = txt; dialog('Скопіюй вручну', h('div', { class: 'col' }, h('p', { class: 'small' }, 'Виділи весь текст (Ctrl+A) і скопіюй (Ctrl+C).'), ta), [['Готово', () => { }]]); setTimeout(() => { ta.focus(); ta.select(); }, 50); }

VIEWS.howto = main => {
  if (CLOUD && !canEdit()) { location.hash = '#today'; return; }
  const gSel = h('select', { class: 'txt', id: 'gnum', style: 'max-width:200px' }, Array.from({ length: 35 }, (_, i) => h('option', { value: i + 1, selected: i + 1 === Math.min(35, courseNum() + 1) }, 'Урок ' + (i + 1))));
  const rangeOut = h('p', { class: 'b' });
  const upd = () => { const n = +gSel.value; const [p1, p2, b1, b2] = pdfRange(n); rangeOut.textContent = 'Книжкові сторінки ' + b1 + '–' + b2 + ' → сторінки PDF: ' + p1 + '–' + p2; };
  gSel.addEventListener('change', upd); upd();
  const vNum = h('input', { class: 'txt', id: 'vnum', type: 'number', min: '1', max: '40', value: String(courseNum()), style: 'max-width:200px' });
  const step = (n, title, ...body) => h('div', { class: 'li', style: 'align-items:flex-start' }, h('span', { class: 'ico g', style: 'font-weight:900' }, n), h('div', { class: 'col grow', style: 'gap:4px' }, h('span', { class: 'b' }, title), ...body.map(x => typeof x === 'string' ? h('span', { class: 'small' }, rich(x)) : x)));
  main.append(h('div', { class: 'stack', style: 'max-width:820px' },
    h('a', { href: '#add', class: 'small b' }, '← Додати урок'),
    h('h1', null, 'Як додати урок'),
    h('p', { class: 'muted' }, 'Працює з безкоштовним Claude. Один урок займає ~10 хвилин. Робить будь-хто з вас: урок одразу з\'явиться в обох.'),
    h('div', { class: 'card' }, h('h2', null, 'Граматика (з підручника)'),
      h('div', { class: 'row wrap' }, h('label', { for: 'gnum', class: 'b' }, 'Номер уроку:'), gSel), rangeOut,
      h('div', { class: 'list' },
        step(1, 'Виріж сторінки з PDF', 'Відкрий PDF підручника в Chrome → **Ctrl+P** → Принтер: **«Зберегти як PDF»** → Сторінки: **«Власні»** → впиши діапазон сторінок PDF, показаний вище → **Зберегти**.'),
        step(2, 'Новий чат з Claude', 'На claude.ai почни **новий чат**, прикріпи збережений PDF.'),
        step(3, 'Встав шаблон', h('button', { class: 'btn small', style: 'align-self:flex-start', onclick: () => copyText(templateGrammar(+gSel.value), 'Шаблон скопійовано: встав у чат') }, 'Скопіювати шаблон'), 'Номер уроку вже підставлено. Встав (**Ctrl+V**) і надішли.'),
        step(4, 'Якщо відповідь з двох частин', 'Після першої частини напиши **далі**. Скопіюй обидві частини (кнопка Copy під кожним повідомленням).'),
        step(5, 'Перевір на платформі', 'Розділ **«Додати урок»** → встав відповідь (обидві частини в одне поле) → **Перевірити**.'),
        step(6, 'Якщо є помилки', 'Натисни **«Скопіювати помилки»** і надішли їх у той самий чат: Claude виправить. Потім знову крок 5.'),
        step(7, 'Збережи', 'Натисни **«Спробувати»** на одному дні, і якщо все гаразд, **«Зберегти урок»**.'))),
    h('div', { class: 'card' }, h('h2', null, 'Лексика (з презентації)'),
      h('div', { class: 'row wrap' }, h('label', { for: 'vnum', class: 'b' }, 'Номер заняття:'), vNum),
      h('div', { class: 'list' },
        step(1, 'Перетвори презентацію на PDF', 'Відкрий .pptx у PowerPoint або Google Slides → **Файл → Зберегти як / Завантажити → PDF**.'),
        step(2, 'Новий чат з Claude', 'Почни **новий чат**, прикріпи PDF презентації.'),
        step(3, 'Встав шаблон', h('button', { class: 'btn small blue', style: 'align-self:flex-start', onclick: () => copyText(templateVocab(Math.max(1, Math.min(40, +vNum.value || 1))), 'Шаблон скопійовано: встав у чат') }, 'Скопіювати шаблон'), 'Встав і надішли.'),
        step(4, 'Далі як для граматики', 'Кроки 4–7 вище: «Додати урок» → Перевірити → Зберегти.'))),
    h('div', { class: 'card' }, h('h3', null, 'Підказки'), h('ul', { style: 'margin:0;padding-left:20px;line-height:1.6' },
      h('li', null, 'Один урок = один новий чат. Так Claude не плутається і менше витрачає ліміт.'),
      h('li', null, 'Якщо ліміт безкоштовного чату закінчився посеред уроку, продовж наступного дня в тому самому чаті: «далі».'),
      h('li', null, 'Якщо урок із таким номером уже є, нова версія замінить його вміст, а прогрес залишиться.'),
      h('li', null, 'Перевіряй словацьку в уроці на занятті: якщо викладачка каже інакше, виправ урок у чаті й збережи ще раз.')))));
};

/* ---------- старт ---------- */
/** вхід через Google. На iPhone у застосунку з Початкового екрана вікно входу іноді не повертає результат —
   тоді після невдачі показуємо, що робити (і рахуємо це в аналітиці, щоб знати, як часто таке буває) */
let SIGN_FAILS = 0;
function signInFlow(Cl) {
  const t0 = Date.now();
  Cl.signIn().catch(e => {
    const code = e && e.code || '', quick = Date.now() - t0 < 1500;
    const closed = code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request';
    if (closed && !(IS_IOS && isStandalone())) return;
    SIGN_FAILS++;
    try { const q = JSON.parse(localStorage.getItem('sk.signFails') || '[]'); q.push({ t: Date.now(), code, ios: iosVer(), pwa: isStandalone() ? 1 : 0 }); localStorage.setItem('sk.signFails', JSON.stringify(q.slice(-10))); } catch (x) { }
    const hint = $('#gate-hint'); if (!hint) { if (!closed) toast('Вхід не вдався: ' + (code || e.message)); return; }
    hint.hidden = false;
    if (IS_IOS && isStandalone() && (SIGN_FAILS > 1 || !closed || quick)) hint.replaceChildren(h('b', null, 'Не виходить увійти тут? '), 'Відкрий у Safari адресу ' + location.host + location.pathname.replace(/index\.html$/, '') + ' й увійди там — усе працює, крім сповіщень. І напиши Дімі (iOS ' + iosVerS() + ', ' + (code || 'без коду') + ').');
    else if (!closed) hint.textContent = 'Вхід не вдався: ' + (code || e.message) + '. Спробуй ще раз.';
  });
}
function gate(...kids) {
  let g = $('#gate'); if (!g) { g = h('div', { class: 'picker', id: 'gate' }); document.body.append(g); }
  $('#app').hidden = true; $('#bottom').hidden = true;
  g.replaceChildren(h('div', { class: 'box' }, h('div', { class: 'logo', style: 'font-size:30px' }, 'slovenčina'), ...kids));
}
function ungate() { const g = $('#gate'); if (g) g.remove(); $('#app').hidden = false; $('#bottom').hidden = false; }
function waitCloud(ms) {
  return new Promise((res, rej) => {
    if (window.Cloud) return res(window.Cloud);
    const t = setTimeout(() => rej(new Error('timeout')), ms);
    window.addEventListener('cloud-ready', () => { clearTimeout(t); res(window.Cloud); }, { once: true });
  });
}
function profilePicker() {
  gate(h('h1', null, 'Хто вчиться?'), h('p', { class: 'muted' }, 'У кожного свій прогрес.'),
    h('button', { class: 'btn wide', onclick: () => pickP('dima') }, 'Діма'), h('button', { class: 'btn blue wide', onclick: () => pickP('natasha') }, 'Наташа'), h('button', { class: 'btn ghost wide', onclick: () => pickP('marina') }, 'Марина'), h('button', { class: 'btn ghost wide', onclick: () => pickP('vlad') }, 'Влад'));
  function pickP(p) { ungate(); loadProfile(p); render(); }
}
async function cloudBoot() {
  gate(h('p', { class: 'muted' }, 'Завантаження…'));
  const sc = document.createElement('script'); sc.type = 'module'; sc.src = 'cloud.js'; document.head.append(sc);
  let Cl;
  try { Cl = await waitCloud(20000); } catch (e) { gate(h('h2', null, 'Не вдалося завантажити Firebase'), h('p', { class: 'muted' }, 'Перевір інтернет і онови сторінку.')); return; }
  if ('serviceWorker' in navigator) { const hadCtrl = !!navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => { }); let rl = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadCtrl && !rl && $('#player').hidden) { rl = true; location.reload(); } }); }
  let started = false;
  Cl.onUser(async user => {
    if (!user) {
      UID = null; started = false;
      gate(h('h1', null, 'Вхід'),
        h('button', { class: 'btn wide', onclick: () => signInFlow(Cl) }, 'Увійти через Google'),
        IS_IOS && isStandalone() ? h('p', { class: 'small muted', id: 'gate-hint' }, 'Відкриється вікно Google поверх застосунку. Після входу воно закриється саме.') : h('p', { class: 'small muted', id: 'gate-hint', hidden: true }));
      return;
    }
    /* список учасників і ролей з бази; адмін при першому вході після оновлення створює його сам */
    const email = String(user.email || '').toLowerCase();
    let acc = null;
    try { acc = await Cl.loadAccess(); } catch (e) { acc = null; }
    if (!acc && email === Cl.ADMIN && user.emailVerified) { acc = Cl.seedAccess(); try { await Cl.saveAccess(acc); } catch (e) { toast('Не вдалося створити список учасників: ' + (e.code || e.message)); } }
    applyAccess(acc || Cl.seedAccess());
    const prof = EMAIL_KEY[email];
    if (!prof || !user.emailVerified) {
      gate(h('h2', null, 'Немає доступу'), h('p', null, 'Акаунт ' + (user.email || '') + ' не має доступу до платформи.'), h('button', { class: 'btn ghost wide', onclick: () => Cl.signOut() }, 'Увійти іншим акаунтом'));
      return;
    }
    if (started) return; started = true;
    gate(h('p', { class: 'muted' }, 'Завантажую прогрес…'));
    UID = user.uid; Cl.email = user.email; PROFILE = prof;
    const local = Store.get('p.' + prof, null);
    let remote = null, remoteOk = true;
    try { const d = await Cl.loadProgress(UID); if (d && d.json) remote = JSON.parse(d.json); } catch (e) { remoteOk = false; }
    S = Object.assign(newState(), mergeState(local ? Object.assign(newState(), local) : null, remote ? Object.assign(newState(), remote) : null) || {});
    Store.set('p.' + prof, S);
    if (remoteOk) oneTimeFixes();
    if (remoteOk) nbInit(!remote || pristine(Object.assign(newState(), remote)));
    if (remoteOk) { txAdopt(); txPush(0); }
    if (remoteOk && (!remote || progressSig(S) !== progressSig(Object.assign(newState(), remote)))) pushCloud();
    SYNC.state = remoteOk ? 'ok' : 'err';
    try { await loadContent(); } catch (e) { C.errors.push('уроки: ' + (e.code || e.message)); }
    const onProg = list => {
      let changed = false;
      list.forEach(d => {
        const p2 = EMAIL_KEY[String(d.email || '').toLowerCase()]; if (!p2) return;
        let st; try { st = Object.assign(newState(), JSON.parse(d.json)); } catch (e) { return; }
        if (p2 !== PROFILE) { if (isAdmin()) { OTHER[p2] = st; OTHER_UID[p2] = d.id; ntSync(); } return; }
        if (d.id !== UID) return;
        if (TRY) { TRY.s = mergeState(TRY.s, st); if (!testOn()) Store.set('p.' + PROFILE, TRY.s); return; }
        const before = progressSig(S); S = mergeState(S, st); if (!testOn()) Store.set('p.' + PROFILE, S); if (S.texts && S.texts.length) txAdopt();
        if (progressSig(S) !== before) changed = true;
        if (progressSig(S) !== progressSig(st)) { clearTimeout(cloudT); cloudT = setTimeout(pushCloud, 1500); }
      });
      const first = !OTHERS_IN; OTHERS_IN = true; if (list.length) seedStreaks();
      if (!changed && !list.length) return;
      if ($('#player').hidden && (['today', ''].includes(ROUTE) || (first && ['more', 'people', 'analytics'].includes(ROUTE)))) render();
    };
    /* адмін бачить прогрес усіх; решта — лише свій документ і чужі вогники */
    let unP = null, wasAdm = null;
    const seedStreaks = () => { if (!isAdmin() || testOn() || seedStreaks.on || (S.news && S.news.pub1)) return; seedStreaks.on = true; Promise.all(Object.entries(EMAIL_KEY).filter(([, k]) => k !== PROFILE).map(([em, k]) => pubFor(k, em)).filter(Boolean)).then(r => { if (r.length && r.every(Boolean)) { S.news = Object.assign({}, S.news, { pub1: today() }); save(); } }); };
    const watchAll = () => {
      if (wasAdm === isAdmin()) return; wasAdm = isAdmin(); if (unP) unP.forEach(f => { if (typeof f === 'function') f(); }); Object.keys(OTHER).forEach(k => delete OTHER[k]);
      if (isAdmin()) { unP = [Cl.watchProgress(onProg, () => { })]; return; }
      unP = [Cl.watchOwn(UID, onProg, () => { }), Cl.watchStreaks(list => {
        list.forEach(d => { const p2 = EMAIL_KEY[String(d.email || '').toLowerCase()]; if (!p2 || p2 === PROFILE) return; const st = pubState(d.json); if (st) OTHER[p2] = st; });
        ntSync(); if ($('#player').hidden && ['today', ''].includes(ROUTE)) render();
      }, () => { })];
    };
    watchAll();
    /* зміни ролей, імен і номера уроку курсу приходять одразу; якщо доступ забрали — вихід */
    Cl.watchAccess(a => {
      if (!a) return; const before = JSON.stringify([NAMES, ROLES, ACC && ACC.course]);
      applyAccess(a); watchAll(); pubSync();
      if (!EMAIL_KEY[email]) { gate(h('h2', null, 'Доступ закрито'), h('p', null, 'Адмін забрав доступ для ' + email + '.'), h('button', { class: 'btn ghost wide', onclick: () => Cl.signOut() }, 'Вийти')); return; }
      if (JSON.stringify([NAMES, ROLES, ACC.course]) !== before && $('#player').hidden) render();
    }, () => { });
    ungate(); render(); pubSync();
    track('open', Object.assign(devInfo(), { role: roleOf(PROFILE), d: DEV })); ttsReport();
    updDone(); setTimeout(() => checkUpdate(true), 30000);
    /* невдалі спроби входу (до входу аналітика ще не пишеться) — відправляємо тепер */
    try { const q = JSON.parse(localStorage.getItem('sk.signFails') || '[]'); q.forEach(x => track('signfail', x)); localStorage.removeItem('sk.signFails'); } catch (e) { }
    const ntP = ntLoad().then(() => { if (ROUTE === 'more') render(); });
    repWatch(); aiWatch();
    if (remoteOk) { cut10(); syncNewCards(); }
    /* знайомство для нового учасника: один раз, коли ще немає жодного прогресу */
    if (remoteOk && onbNeeded()) Promise.race([ntP, new Promise(r => setTimeout(r, 2500))]).then(() => { if (onbNeeded() && $('#player').hidden) onboarding(); });
    /* «Що нового»: один раз тим, хто вже займався до цієї версії */
    else if (remoteOk && wnNeeded()) setTimeout(() => { if (wnNeeded() && $('#player').hidden && !ONB && !$('#exam:not([hidden])')) whatsNew(); }, 1200);
    slotPull(true);
  });
}
async function boot() {
  $('#pl-close').addEventListener('click', askExit);
  $('#pl-report').addEventListener('click', () => reportDialog(PL.cur));
  $('#pl-scrim').addEventListener('click', closeCheat);
  window.addEventListener('hashchange', () => { if ($('#player').hidden && PROFILE) render(); });
  if (CLOUD) return cloudBoot();
  await loadContent();
  const p = Store.get('profile', null);
  if (p && NAMES[p]) { loadProfile(p); render(); } else profilePicker();
}
boot();
