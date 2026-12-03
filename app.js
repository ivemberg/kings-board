'use strict';

const FILES = ['codes', 'missions', 'trophies', 'cheats', 'checklist', 'controls', 'characters', 'properties', 'radio', 'gangs', 'map'];
const DB_SECTIONS = [
  { key: 'vehicles', label: 'Veicoli', url: 'https://www.gtabase.com/it/gta-6/veicoli/', linkOnly: '599 veicoli con classi, prezzi e velocità, più i 281 veicoli eccezionali.' },
  { key: 'weapons', label: 'Armi', url: 'https://www.gtabase.com/it/gta-6/armi/', linkOnly: 'Tutte le armi con statistiche, prezzi Ammu-Nation e dove trovarle.' },
  { key: 'characters', label: 'Personaggi', one: 'Personaggio', url: 'https://www.gtabase.com/it/gta-6/personaggi/' },
  { key: 'properties', label: 'Proprietà', one: 'Proprietà', url: 'https://www.gtabase.com/it/gta-6/proprieta/' },
  { key: 'radio', label: 'Radio', one: 'Radio', url: 'https://www.gtabase.com/it/gta-6/colonna-sonora' },
  { key: 'gangs', label: 'Bande', one: 'Banda', url: 'https://www.gtabase.com/it/gta-6/bande/' },
  { key: 'animals', label: 'Animali', url: 'https://www.gtabase.com/it/gta-6/animali/', linkOnly: '255 animali di Leonida, utili per i trofei di caccia e foto.' }
];
const LINKS = {
  map: 'https://www.gtabase.com/it/gta-6/mappa/',
  locations: 'https://www.gtabase.com/it/gta-6/posizioni-sulla-mappa/',
  missions: 'https://www.gtabase.com/it/gta-6/missioni/',
  strangers: 'https://www.gtabase.com/it/gta-6/strangers-missions/',
  activities: 'https://www.gtabase.com/it/gta-6/missioni-secondarie/',
  trophies: 'https://www.gtabase.com/it/articoli/gta-6/elenco-trofei-e-obiettivi-di-gta-6-ps5-xbox-series',
  checklist: 'https://www.gtabase.com/it/articoli/gta-6/gta-6-guida-al-completamento-al-100-checklist-interattiva',
  cheats: 'https://www.gtabase.com/it/gta-6/trucchi-gta-6-ps5-codici-cheat',
  controls: 'https://www.gtabase.com/it/articoli/gta-6/guida-ai-comandi-di-gta-6-per-ps5-e-xbox',
  hub: 'https://www.gtabase.com/it/gta-6/'
};
const START_CHAPTER = 3;
const STORE_KEY = 'kingsboard.v1';

const D = {};
let S = loadState();
const ui = { tipIds: null, storia: 'main', trofei: 'todo', db: 'characters', dbq: '', openCh: null, cheat: 'all' };

/* ---------- utils ---------- */
const $ = (sel, el = document) => el.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slug = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const arr = (x) => (Array.isArray(x) ? x : []);

function loadState() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY));
    if (s && typeof s === 'object') return { missions: {}, trophies: {}, checklist: {}, stamps: {}, ...s };
  } catch (e) { /* storage unavailable */ }
  return { missions: {}, trophies: {}, checklist: {}, stamps: {}, seeded: false, updatedAt: 0 };
}
function save(touch = true) {
  if (touch) S.updatedAt = Date.now();
  try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) { /* storage unavailable */ }
  if (touch) cloudSchedule();
}
const KINDS = ['missions', 'trophies', 'checklist'];
const emptyState = () => ({ missions: {}, trophies: {}, checklist: {}, stamps: {}, seeded: false, updatedAt: 0 });
// Every user change records when it happened, so two devices can be merged key by key.
function setVal(kind, id, v) {
  if (v) S[kind][id] = v; else delete S[kind][id];
  (S.stamps ||= {})[`${kind}/${id}`] = Date.now();
  save();
}
function replaceState(next) {
  const t = Date.now();
  const stamps = { ...(S.stamps || {}), ...(next.stamps || {}) };
  KINDS.forEach((kind) => {
    new Set([...Object.keys(S[kind] || {}), ...Object.keys(next[kind] || {})]).forEach((id) => { stamps[`${kind}/${id}`] = t; });
  });
  S = { ...emptyState(), ...next, stamps };
  save();
}
function mergeState(a, b) {
  const out = { ...emptyState(), ...a, stamps: { ...(a.stamps || {}) }, seeded: !!(a.seeded || b.seeded), updatedAt: Math.max(a.updatedAt || 0, b.updatedAt || 0) };
  KINDS.forEach((kind) => { out[kind] = { ...(a[kind] || {}) }; });
  const bs = b.stamps || {};
  // Values nobody stamped (defaults, PSN-derived, older saves) are simply unioned.
  KINDS.forEach((kind) => Object.entries(b[kind] || {}).forEach(([id, v]) => {
    const k = `${kind}/${id}`;
    if (!(k in out.stamps) && !(k in bs) && !out[kind][id]) out[kind][id] = v;
  }));
  Object.entries(bs).forEach(([k, t]) => {
    if (t <= (out.stamps[k] || 0)) return;
    const i = k.indexOf('/');
    const kind = k.slice(0, i);
    const id = k.slice(i + 1);
    if (!KINDS.includes(kind)) return;
    const v = b[kind]?.[id];
    if (v) out[kind][id] = v; else delete out[kind][id];
    out.stamps[k] = t;
  });
  return out;
}
function canon(st) {
  const sort = (o) => Object.keys(o || {}).sort().map((k) => [k, o[k]]);
  return JSON.stringify([sort(st.missions), sort(st.trophies), sort(st.checklist), sort(st.stamps), !!st.seeded]);
}
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), 1800);
}
function img(src, cls = 'thumb', alt = '') {
  if (!src) return '';
  return `<img class="${cls}" src="${esc(src)}" alt="${esc(alt)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'">`;
}
const CHECK_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#0b1a12" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function checkBtn(kind, id, on, label) {
  return `<button class="check ${on ? 'on' : ''}" data-toggle="${kind}" data-id="${esc(id)}" aria-pressed="${on}" aria-label="${esc(label)}">${CHECK_SVG}</button>`;
}
const extLink = (url) => (url ? `<a class="ext" href="${esc(url)}" target="_blank" rel="noopener" aria-label="Apri su GTABase">↗</a>` : '');

/* ---------- data model ---------- */
function missionId(m, prefix = 'm') {
  return m.n != null && prefix === 'm' && !m.optional ? `m${m.n}` : `${prefix}-${slug(m.name)}`;
}
function mainMissions() { return arr(D.missions?.main).filter((m) => !m.optional); }
function optMissions() { return arr(D.missions?.main).filter((m) => m.optional); }
function chapters() {
  const ch = arr(D.missions?.chapters);
  return ch.length ? ch : [0, 1, 2, 3, 4, 5].map((n) => ({ n, title: n ? `Capitolo ${n}` : 'Prologo' }));
}
function chapterLabel(n) { return n === 0 ? 'Prologo' : `Capitolo ${n}`; }

function seed() {
  if (S.seeded || !D.missions) return;
  // Unstamped on purpose: an explicit choice made on another device always wins over the default.
  mainMissions().forEach((m) => { if (m.chapter < START_CHAPTER) S.missions[missionId(m)] = true; });
  S.seeded = true;
  save();
}
function currentChapter() {
  for (const c of chapters()) {
    const list = mainMissions().filter((m) => m.chapter === c.n);
    if (list.some((m) => !S.missions[missionId(m)])) return c.n;
  }
  return chapters().at(-1)?.n ?? START_CHAPTER;
}
function nextMissions(k = 3) {
  return mainMissions().filter((m) => !S.missions[missionId(m)]).slice(0, k);
}
function trophyId(t) { return `t-${slug(t.name)}`; }
const key = (s) => norm(s).replace(/[^a-z0-9]/g, '');
function psnFor(t) {
  if (!PSN?.found) return null;
  PSN._map ||= new Map(arr(PSN.trophies).map((x) => [key(x.nameEn), x]));
  return PSN._map.get(key(t.nameEn)) || null;
}
const trophyEarned = (t) => !!(S.trophies[trophyId(t)] || psnFor(t)?.earned);
function trophyList() { return arr(D.trophies); }
function checklistList() { return arr(D.checklist); }
const isMoney = (c) => /\(\$\)/.test(c.cat);
const isStory = (c) => /storia principale/i.test(c.cat);
function clValue(c) {
  if (isStory(c)) return mainMissions().filter((m) => S.missions[missionId(m)]).length;
  return Number(S.checklist[slug(c.cat)]) || 0;
}
const money = (n) => `$${Number(n).toLocaleString('it-IT')}`;

/* ---------- art ---------- */
function sunsetArt(cls = 'scene') {
  // Original illustration: striped sun, skyline, palms and ocean.
  return `
<svg class="${cls}" viewBox="0 0 400 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <defs>
    <linearGradient id="sun" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffe680"/><stop offset=".5" stop-color="#ff9a52"/><stop offset="1" stop-color="#ff3d9a"/>
    </linearGradient>
    <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ff5f9e" stop-opacity=".55"/><stop offset="1" stop-color="#2a0f45" stop-opacity="0"/>
    </linearGradient>
    <clipPath id="sunclip"><rect x="0" y="0" width="400" height="150"/></clipPath>
  </defs>
  <g clip-path="url(#sunclip)">
    <circle cx="280" cy="140" r="78" fill="url(#sun)"/>
    <g fill="#3a1350">
      <rect x="190" y="112" width="180" height="4"/><rect x="190" y="124" width="180" height="6"/>
      <rect x="190" y="137" width="180" height="8"/>
    </g>
  </g>
  <g fill="#1f0a33">
    <rect x="20" y="104" width="16" height="46"/><rect x="40" y="88" width="12" height="62"/><rect x="56" y="110" width="18" height="40"/>
    <rect x="78" y="76" width="10" height="74"/><rect x="92" y="98" width="20" height="52"/><rect x="116" y="118" width="14" height="32"/>
    <rect x="132" y="92" width="11" height="58"/><rect x="146" y="108" width="22" height="42"/>
  </g>
  <rect x="0" y="150" width="400" height="70" fill="url(#sea)"/>
  <g stroke="#ffd1a6" stroke-opacity=".5" stroke-width="2" stroke-linecap="round">
    <path d="M230 160h100"/><path d="M245 172h70"/><path d="M262 184h36"/>
  </g>
  <g fill="#14061f">
    <path d="M352 220c-2-50 2-92 14-130l4 1c-10 38-13 80-11 129z"/>
    <path d="M368 92c-20-14-44-12-60 2 18-6 38-4 56 4z"/>
    <path d="M368 92c-4-22-22-36-42-38 16 8 30 20 38 40z"/>
    <path d="M368 92c14-18 38-22 56-12-18 0-38 6-52 16z"/>
    <path d="M368 92c20-4 40 6 50 24-14-10-32-16-48-18z"/>
    <path d="M368 92c-14 4-26 18-30 34 8-14 18-24 32-30z"/>
    <path d="M312 220c-1-36 2-64 10-92l3 1c-7 27-9 55-8 91z"/>
    <path d="M323 130c-14-10-32-9-44 1 13-4 28-3 41 3z"/>
    <path d="M323 130c10-12 28-15 40-8-12 0-27 4-38 11z"/>
    <path d="M323 130c-2-16-16-26-30-27 11 6 22 14 28 29z"/>
    <path d="M323 130c14-2 28 5 34 18-10-7-22-11-33-13z"/>
  </g>
</svg>`;
}

/* ---------- PS buttons ---------- */
const BTN_MAP = {
  x: ['✕', 'x'], cross: ['✕', 'x'], croce: ['✕', 'x'], '✕': ['✕', 'x'],
  o: ['○', 'o'], circle: ['○', 'o'], cerchio: ['○', 'o'], '○': ['○', 'o'],
  triangle: ['△', 't'], triangolo: ['△', 't'], '△': ['△', 't'],
  square: ['□', 's'], quadrato: ['□', 's'], '□': ['□', 's'],
  'freccia su': ['↑', 'dp'], 'freccia giù': ['↓', 'dp'], 'freccia giu': ['↓', 'dp'], 'freccia sinistra': ['←', 'dp'], 'freccia destra': ['→', 'dp'],
  up: ['↑', 'dp'], su: ['↑', 'dp'], '↑': ['↑', 'dp'],
  down: ['↓', 'dp'], giu: ['↓', 'dp'], 'giù': ['↓', 'dp'], '↓': ['↓', 'dp'],
  left: ['←', 'dp'], sinistra: ['←', 'dp'], '←': ['←', 'dp'],
  right: ['→', 'dp'], destra: ['→', 'dp'], '→': ['→', 'dp']
};
function psButton(b) {
  const k = String(b).trim();
  const m = BTN_MAP[k.toLowerCase()];
  if (m) return `<span class="psb ${m[1]}">${m[0]}</span>`;
  if (/^[LR][123]$/i.test(k)) return `<span class="psb sh">${esc(k.toUpperCase())}</span>`;
  return `<span class="psb sh">${esc(k)}</span>`;
}
function psSeq(seq) {
  const list = Array.isArray(seq) ? seq : String(seq || '').split(/[\s,]+/).filter(Boolean);
  return `<div class="seq">${list.map(psButton).join('')}</div>`;
}

/* ---------- views ---------- */
function viewHome() {
  const main = mainMissions();
  const doneMain = main.filter((m) => S.missions[missionId(m)]).length;
  const tro = trophyList();
  const doneTro = tro.filter(trophyEarned).length;
  const cl = checklistList();
  // Weighted by the in-game 100% percentages when present.
  const w = (c) => parseFloat(c.pct) || 0;
  const wTot = cl.reduce((a, c) => a + w(c), 0);
  const clTotal = (c) => (isStory(c) ? mainMissions().length : Number(c.count) || 0);
  const wDone = cl.reduce((a, c) => a + (clTotal(c) ? w(c) * Math.min(clValue(c) / clTotal(c), 1) : 0), 0);
  const cur = currentChapter();
  const curInfo = chapters().find((c) => c.n === cur) || { n: cur, title: '' };
  const curList = main.filter((m) => m.chapter === cur);
  const curDone = curList.filter((m) => S.missions[missionId(m)]).length;
  const next = nextMissions(4);
  const missable = tro.filter((t) => t.missable && !trophyEarned(t));

  return `
  <section class="hero">
    ${sunsetArt('scene')}
    <div class="eyebrow">Sei qui · ${esc(chapterLabel(cur))}</div>
    <h2>${esc(curInfo.title || chapterLabel(cur))}</h2>
    <p>${curDone} di ${curList.length} missioni principali completate in questo capitolo.</p>
    <div class="bar"><span style="width:${pct(curDone, curList.length)}%"></span></div>
  </section>

  <div class="stats">
    <a class="card stat" href="#storia"><div class="num">${pct(doneMain, main.length)}%</div><div class="lbl">Storia · ${doneMain}/${main.length}</div><div class="bar"><span style="width:${pct(doneMain, main.length)}%"></span></div></a>
    <a class="card stat" href="#trofei"><div class="num">${doneTro}<span class="muted" style="font-size:18px">/${tro.length}</span></div><div class="lbl">Trofei PS5</div><div class="bar"><span style="width:${pct(doneTro, tro.length)}%"></span></div></a>
    <a class="card stat" href="#mappa"><div class="num">${wTot ? Math.floor((wDone / wTot) * 100) : 0}%</div><div class="lbl">Completamento 100%</div><div class="bar"><span style="width:${wTot ? (wDone / wTot) * 100 : 0}%"></span></div></a>
  </div>

  ${playCard()}
  ${claudioHomeCard()}
  <h2 class="section-title">Prossime missioni</h2>
  <div class="card" style="padding:0">
    <div class="list" style="border-top:0">${next.length ? next.map((m) => missionRow(m, 'm')).join('') : '<div class="empty">Storia completata. Re di Leonida.</div>'}</div>
  </div>

  <div class="grid grid-2" style="margin-top:16px">
    <a class="card neon-card" href="${LINKS.map}" target="_blank" rel="noopener">
      <div class="eyebrow-s">Mappa interattiva</div>
      <h3>Apri la mappa di Leonida ↗</h3>
      <p class="muted small">Oltre 7.000 punti su GTABase: collezionabili, attività, negozi, segreti.</p>
    </a>
    <a class="card neon-card teal" href="#trofei" data-trofei="missable">
      <div class="eyebrow-s">Occhio</div>
      <h3>${missable.length} trofei mancabili da fare</h3>
      <p class="muted small">Controllali prima di andare avanti con la storia.</p>
    </a>
  </div>

  ${diaryHtml()}
  <h2 class="section-title" style="margin-top:22px">Memoria</h2>
  ${cloudCard()}
  ${foot()}`;
}

/* ---------- play time + diary ---------- */
const dtShort = (d) => new Date(d).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' });
function ago(d) {
  const m = Math.round((Date.now() - new Date(d)) / 60000);
  if (m < 60) return `${Math.max(m, 1)} min fa`;
  if (m < 1440) return `${Math.round(m / 60)} ore fa`;
  const g = Math.round(m / 1440);
  return g === 1 ? 'ieri' : `${g} giorni fa`;
}
function playCard() {
  const p = PSN?.play;
  const pr = PSN?.presence;
  if (!p && !pr) return '';
  // Presence is only as fresh as the last hourly sync.
  const fresh = pr && Date.now() - new Date(pr.checkedAt) < 90 * 60000;
  const status = !pr ? '' : pr.playing && fresh
    ? '<span class="live-pill on"><span class="cloud-dot" data-s="ok"></span>In gioco su GTA VI</span>'
    : pr.online && fresh
      ? `<span class="live-pill"><span class="cloud-dot" data-s="sync"></span>Online${pr.game ? ` · ${esc(pr.game)}` : ''}</span>`
      : `<span class="live-pill"><span class="cloud-dot"></span>Offline${pr.lastOnline ? ` · visto ${ago(pr.lastOnline)}` : ''}</span>`;
  const h = p ? Math.floor(p.seconds / 3600) : 0;
  const mm = p ? Math.round((p.seconds % 3600) / 60) : 0;
  return `
  <div class="card play-card">
    <div class="play-head"><span class="psn-logo">PSN</span>${status}</div>
    ${p ? `<div class="play-stats">
      <div><div class="num">${h}<small>h</small> ${mm}<small>m</small></div><div class="lbl">Tempo di gioco</div></div>
      <div><div class="num">${p.sessions ?? '–'}</div><div class="lbl">Sessioni</div></div>
      <div><div class="num sm">${p.last ? ago(p.last) : '–'}</div><div class="lbl">Ultima partita</div></div>
    </div>
    <div class="small muted">Prima partita ${p.first ? new Date(p.first).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' }) : '–'} · media ${p.sessions ? Math.round(p.seconds / p.sessions / 60) : 0} min a sessione · aggiornato ${dtShort(PSN.updated)}</div>` : ''}
  </div>`;
}
// A "serata" runs until 6am, so late-night sessions stay with the evening they started in.
const nightKey = (t) => { const d = new Date(new Date(t).getTime() - 6 * 3600000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function diaryHtml() {
  const nights = {};
  const add = (t, item) => { (nights[nightKey(t)] ||= []).push({ t: new Date(t).getTime(), ...item }); };
  trophyList().forEach((t) => { const ps = psnFor(t); if (ps?.earned && ps.earnedAt) add(ps.earnedAt, { kind: 'tro', grade: t.grade, name: ps.nameIt || t.name }); });
  const names = {};
  arr(D.missions?.main).forEach((m) => { names[missionId(m)] = m.name; });
  arr(D.missions?.strangers).forEach((m) => { names[missionId(m, 's')] = m.name; });
  arr(D.missions?.activities).forEach((m) => { names[missionId(m, 'a')] = m.name; });
  Object.entries(S.stamps || {}).forEach(([k, t]) => {
    const [kind, id] = [k.slice(0, k.indexOf('/')), k.slice(k.indexOf('/') + 1)];
    if (kind === 'missions' && S.missions[id] && names[id]) add(t, { kind: 'mis', name: names[id] });
  });
  const keys = Object.keys(nights).sort().reverse();
  if (!keys.length) return '';
  const row = (it) => it.kind === 'tro'
    ? `<li><span class="tro-dot g-${it.grade}">★</span>${esc(it.name)}<span class="muted small"> · trofeo</span></li>`
    : `<li><span class="mis-dot">✓</span>${esc(it.name)}</li>`;
  const block = (k, i) => {
    const items = nights[k].sort((a, b) => a.t - b.t);
    const nt = items.filter((x) => x.kind === 'tro').length;
    const nm = items.length - nt;
    const label = new Date(`${k}T12:00:00`).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
    return `<details class="night" ${i === 0 ? 'open' : ''}>
      <summary><span class="night-date">${esc(label)}</span><span class="muted small">${[nm ? `${nm} missioni` : '', nt ? `${nt} trofei` : ''].filter(Boolean).join(' · ')}</span></summary>
      <ul>${items.map(row).join('')}</ul></details>`;
  };
  return `
  <h2 class="section-title" style="margin-top:22px">Diario delle serate</h2>
  <p class="section-sub">Ricostruito dai trofei PSN e dalle missioni che spunti.</p>
  <div class="card diary">${keys.slice(0, ui.diaryAll ? keys.length : 5).map(block).join('')}
    ${keys.length > 5 ? `<button class="btn ghost" data-act="diary" style="margin-top:8px">${ui.diaryAll ? 'Mostra meno' : `Mostra tutte (${keys.length})`}</button>` : ''}
  </div>`;
}

function missionRow(m, prefix) {
  const id = missionId(m, prefix);
  const on = !!S.missions[id];
  const sub = [
    prefix === 'm' ? `<span class="pill ${m.optional ? 'teal' : ''}">${m.optional ? 'Opzionale' : esc(chapterLabel(m.chapter))}</span>` : '',
    m.giver ? `<span>${esc(m.giver)}</span>` : '',
    m.note ? `<span>${esc(m.note)}</span>` : '',
    tipPill(tipsAbout(['mission'], m.name))
  ].filter(Boolean).join('');
  return `
  <div class="row ${on ? 'done' : ''}" id="r-${esc(id)}">
    ${checkBtn('missions', id, on, `Segna ${m.name} come completata`)}
    ${m.n != null && !m.optional ? `<span class="mnum">${m.n}</span>` : ''}
    ${img(m.img, 'thumb', m.name)}
    <div class="rmain"><div class="rname">${esc(m.name)}</div>${sub ? `<div class="rsub">${sub}</div>` : ''}</div>
    ${extLink(m.url)}
  </div>`;
}

function viewStoria() {
  const nTips = arr(KB.tips).length;
  const tabs = [['main', 'Principali'], ['opt', 'Opzionali'], ['strangers', 'Strangers'], ['act', 'Attività'], ['tips', `💡 Dritte${nTips ? ` · ${nTips}` : ''}`]];
  const chips = `<div class="chips">${tabs.map(([k, l]) => `<button class="chip ${ui.storia === k ? 'on' : ''}" data-storia="${k}">${l}</button>`).join('')}</div>`;
  let body = '';
  if (ui.storia === 'tips') {
    body = tipsSection();
  } else if (ui.storia === 'main' || ui.storia === 'opt') {
    const pool = ui.storia === 'main' ? mainMissions() : optMissions();
    const cur = currentChapter();
    body = chapters().map((c) => {
      const list = pool.filter((m) => m.chapter === c.n);
      if (!list.length) return '';
      const done = list.filter((m) => S.missions[missionId(m)]).length;
      const isCur = ui.storia === 'main' && c.n === cur;
      const open = ui.openCh != null ? ui.openCh === c.n : isCur;
      return `
      <details class="chapter ${isCur ? 'current' : ''} ${done === list.length ? 'done' : ''}" data-ch="${c.n}" ${open ? 'open' : ''}>
        <summary>
          <span class="ch-num">${c.n === 0 ? 'P' : c.n}</span>
          <span class="ch-meta"><strong>${esc(c.title || chapterLabel(c.n))}</strong>
            <span class="muted small">${esc(chapterLabel(c.n))}${isCur ? ' · <span style="color:var(--pink)">sei qui</span>' : ''}</span>
            <span class="bar"><span style="width:${pct(done, list.length)}%"></span></span></span>
          <span class="ch-count">${done}/${list.length}</span>
        </summary>
        <div class="list">${list.map((m) => missionRow(m, 'm')).join('')}</div>
      </details>`;
    }).join('') || '<div class="empty">Nessuna missione in elenco.</div>';
  } else {
    const isStr = ui.storia === 'strangers';
    const list = arr(isStr ? D.missions?.strangers : D.missions?.activities);
    const prefix = isStr ? 's' : 'a';
    const done = list.filter((m) => S.missions[missionId(m, prefix)]).length;
    body = `
      <p class="section-sub">${done}/${list.length} completate · <a href="${isStr ? LINKS.strangers : LINKS.activities}" target="_blank" rel="noopener">elenco completo su GTABase ↗</a></p>
      <div class="card" style="padding:0"><div class="list" style="border-top:0">${list.map((m) => missionRow(m, prefix)).join('') || '<div class="empty">Nessuna voce.</div>'}</div></div>`;
  }
  return `
  <h2 class="section-title">Storia</h2>
  <p class="section-sub">Tocca il quadrato per segnare una missione. Fonte: <a href="${LINKS.missions}" target="_blank" rel="noopener">GTABase ↗</a></p>
  ${chips}${body}${foot()}`;
}

function viewTrofei() {
  const list = trophyList();
  const grades = ['platinum', 'gold', 'silver', 'bronze'];
  const gLabel = { platinum: 'Platino', gold: 'Oro', silver: 'Argento', bronze: 'Bronzo' };
  const gIcon = { platinum: '♛', gold: '★', silver: '★', bronze: '★' };
  const counts = grades.map((g) => {
    const all = list.filter((t) => t.grade === g);
    const done = all.filter(trophyEarned).length;
    return `<div class="card"><div class="num g-${g}">${done}/${all.length}</div><div class="small muted">${gLabel[g]}</div></div>`;
  }).join('');
  const filters = [['todo', 'Da fare'], ['done', 'Ottenuti'], ['missable', 'Mancabili'], ['story', 'Storia'], ['all', 'Tutti']];
  const f = ui.trofei;
  const shown = list.filter((t) => {
    const on = trophyEarned(t);
    if (f === 'todo') return !on;
    if (f === 'done') return on;
    if (f === 'missable') return t.missable;
    if (f === 'story') return t.story;
    return true;
  });
  const rows = shown.map((t) => {
    const id = trophyId(t);
    const ps = psnFor(t);
    const on = trophyEarned(t);
    const name = ps?.nameIt || t.name;
    const tags = [
      `<span class="pill g-${t.grade}">${gLabel[t.grade] || t.grade}</span>`,
      t.missable ? '<span class="pill warn">Mancabile</span>' : '',
      t.story ? `<span class="pill">Storia${t.chapter ? ` · cap. ${t.chapter}` : ''}</span>` : '',
      t.hidden ? '<span class="pill">Nascosto</span>' : '',
      ps?.earned ? `<span class="pill ok">PSN${ps.earnedAt ? ` · ${new Date(ps.earnedAt).toLocaleDateString('it-IT')}` : ''}</span>` : '',
      !ps?.earned && ps?.target ? `<span class="pill teal">${Number(ps.progress) || 0}/${ps.target}</span>` : '',
      tipPill(tipsAbout(['trophy'], t.name, t.nameEn, ps?.nameIt))
    ].join('');
    return `
    <div class="row ${on ? 'done' : ''}" id="r-${esc(id)}">
      ${ps?.earned ? `<span class="check on psn" title="Ottenuto su PSN${ps.earnedAt ? ` il ${new Date(ps.earnedAt).toLocaleDateString('it-IT')}` : ''}">${CHECK_SVG}</span>` : checkBtn('trophies', id, on, `Segna ${name} come ottenuto`)}
      <span class="tro-ico g-${t.grade}">${ps?.icon ? img(ps.icon, '', name) : t.img ? img(t.img, '', name) : gIcon[t.grade] || '★'}</span>
      <div class="rmain">
        <div class="rname">${esc(name)}${t.nameEn && t.nameEn !== name ? ` <span class="en">${esc(t.nameEn)}</span>` : ''}</div>
        <div class="small" style="margin-top:2px">${esc(t.req)}</div>
        ${t.tip ? `<div class="small muted" style="margin-top:2px">💡 ${esc(t.tip)}</div>` : ''}
        <div class="rsub" style="margin-top:6px">${tags}</div>
      </div>
    </div>`;
  }).join('');
  return `
  <h2 class="section-title">Trofei PS5</h2>
  <p class="section-sub">${list.filter(trophyEarned).length} di ${list.length} ottenuti · <a href="${LINKS.trophies}" target="_blank" rel="noopener">guida GTABase ↗</a></p>
  ${psnBadge()}
  <div class="tro-counts">${counts}</div>
  <div class="chips">${filters.map(([k, l]) => `<button class="chip ${f === k ? 'on' : ''}" data-trofei="${k}">${l}</button>`).join('')}</div>
  <div class="card" style="padding:0"><div class="list" style="border-top:0">${rows || '<div class="empty">Niente qui.</div>'}</div></div>
  ${foot()}`;
}

function clGrouped(cl, rowFn) {
  const groups = {};
  cl.forEach((c) => { (groups[c.group || 'Altro'] ||= []).push(c); });
  return Object.entries(groups).map(([g, list]) => {
    const p = list.reduce((a, c) => a + (parseFloat(c.pct) || 0), 0);
    return `<div class="map-group"><h3>${esc(g)}${p ? ` · ${Math.round(p)}%` : ''}</h3>
      <div class="card" style="padding:0"><div class="list" style="border-top:0">${list.map(rowFn).join('')}</div></div></div>`;
  }).join('') || '<div class="empty">Nessuna categoria.</div>';
}

function viewMappa() {
  const cats = arr(D.map?.categories);
  const groups = {};
  cats.forEach((c) => { (groups[c.group || 'Altro'] ||= []).push(c); });
  const groupHtml = Object.entries(groups).map(([g, list]) => `
    <div class="map-group">
      <h3>${esc(g)}</h3>
      <div class="map-links">${list.map((c) => `<a href="${esc(c.url || LINKS.map)}" target="_blank" rel="noopener">${esc(c.name)}${c.count ? ` <span class="n">${c.count}</span>` : ''}</a>`).join('')}</div>
    </div>`).join('');

  const cl = checklistList();
  const clRows = (c) => {
    const k = slug(c.cat);
    const tot = isStory(c) ? mainMissions().length : Number(c.count) || 0;
    const v = Math.min(clValue(c), tot || Infinity);
    const step = isMoney(c) ? 5000 : 1;
    const fmt = (n) => (isMoney(c) ? money(n) : n);
    return `
    <div class="row ${tot && v >= tot ? 'done' : ''}">
      <div class="rmain"><div class="rname">${esc(c.cat)}</div>
        <div class="rsub">${c.pct ? `<span class="pill">${esc(c.pct)}${/%/.test(c.pct) ? '' : '%'} del 100%</span>` : ''}${c.note ? `<span>${esc(c.note)}</span>` : ''}</div>
        ${tot ? `<div class="bar" style="height:5px;margin-top:6px"><span style="width:${pct(v, tot)}%"></span></div>` : ''}
      </div>
      ${isStory(c) ? `<div class="counter"><span class="val">${v}/${tot}</span></div>` : `<div class="counter">
        <button data-cl="${esc(k)}" data-d="-${step}" aria-label="Meno">−</button>
        <span class="val">${fmt(v)}${tot ? `<br><span class="muted small">di ${fmt(tot)}</span>` : ''}</span>
        <button data-cl="${esc(k)}" data-d="${step}" data-max="${tot}" aria-label="Più">+</button>
      </div>`}
    </div>`;
  };

  return `
  <section class="map-hero">
    ${sunsetArt('scene map-scene')}
    <div class="eyebrow">Leonida · Vice City</div>
    <h2>Mappa interattiva</h2>
    <p class="muted" style="max-width:520px">La mappa completa di GTABase, con filtri per ogni categoria. Si apre in una nuova scheda.</p>
    <div class="btn-row" style="margin-top:14px">
      <a class="btn primary" href="${LINKS.map}" target="_blank" rel="noopener">Apri la mappa ↗</a>
      <a class="btn" href="${LINKS.locations}" target="_blank" rel="noopener">Guida alle posizioni ↗</a>
    </div>
  </section>
  ${cats.length ? `<h2 class="section-title" style="margin-top:22px">Filtri diretti</h2><p class="section-sub">Ogni bottone apre la mappa già filtrata.</p>${groupHtml}` : ''}
  <h2 class="section-title" style="margin-top:22px">Checklist 100%</h2>
  <p class="section-sub">Conta quello che trovi. <a href="${LINKS.checklist}" target="_blank" rel="noopener">Checklist GTABase ↗</a></p>
  ${clGrouped(cl, clRows)}
  ${foot()}`;
}

const FACT_SKIP = new Set(['name', 'cat', 'url', 'img', 'note', 'id']);
const FACT_LABEL = { manufacturer: 'Marca', price: 'Prezzo', topSpeed: 'Vel. max', top_speed: 'Vel. max', speed: 'Vel.', seats: 'Posti', genre: 'Genere', host: 'DJ', dj: 'DJ', type: 'Tipo', location: 'Zona', class: 'Classe', damage: 'Danno', capacity: 'Capienza', income: 'Rendita', affiliation: 'Gruppo', role: 'Ruolo', voice: 'Doppiatore', territory: 'Territorio', color: 'Colore' };
const hue = (s) => ([...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7) % 110) - 55;
const initials = (s) => String(s || '?').split(/\s+/).filter((w) => /^[A-Za-zÀ-ÿ]/.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';
function facts(o) {
  return Object.entries(o)
    .filter(([k, v]) => !FACT_SKIP.has(k) && v !== '' && v != null && typeof v !== 'object')
    .slice(0, 3)
    .map(([k, v]) => `${esc(FACT_LABEL[k] || k)}: ${esc(v)}`)
    .join(' · ');
}

function viewDb() {
  const sec = DB_SECTIONS.find((s) => s.key === ui.db) || DB_SECTIONS[0];
  const chipsHtml = `<div class="chips">${DB_SECTIONS.map((s) => `<button class="chip ${s.key === sec.key ? 'on' : ''}" data-db="${s.key}">${s.label}${s.linkOnly ? ' ↗' : ` <span class="muted">${arr(D[s.key]).length}</span>`}</button>`).join('')}</div>`;
  if (sec.linkOnly) {
    const mapCats = arr(D.map?.categories).filter((c) => c.group === (sec.key === 'weapons' ? 'Armi e oggetti' : 'Veicoli'));
    return `
  <h2 class="section-title">Database</h2>
  <p class="section-sub">${esc(sec.label)} · consultabili su GTABase</p>
  ${chipsHtml}
  <a class="card poster" href="${sec.url}" target="_blank" rel="noopener">
    ${sunsetArt('scene')}
    <div class="eyebrow">GTABase</div>
    <h2>${esc(sec.label)}</h2>
    <p>${esc(sec.linkOnly)}</p>
    <span class="btn primary" style="margin-top:12px">Apri il database ↗</span>
  </a>
  ${mapCats.length && sec.key !== 'animals' ? `<div class="map-group"><h3>Sulla mappa</h3><div class="map-links">${mapCats.map((c) => `<a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.name)}${c.count ? ` <span class="n">${c.count}</span>` : ''}</a>`).join('')}</div></div>` : ''}
  ${foot()}`;
  }
  const all = arr(D[sec.key]);
  const q = ui.dbq.trim().toLowerCase();
  const cats = [...new Set(all.map((x) => x.cat).filter(Boolean))];
  const list = all.filter((x) => !q || `${x.name} ${x.cat} ${x.note || ''} ${x.manufacturer || ''}`.toLowerCase().includes(q));
  const cards = list.map((x) => `
    <article class="card mcard">
      <div class="mimg cover" style="--h:${hue(x.name)}">${sunsetArt('scene')}<span class="ph">${esc(initials(x.name))}</span>${img(x.img, '', x.name)}</div>
      <div class="mbody">
        <div class="mname">${esc(x.name)}</div>
        ${x.cat ? `<div><span class="pill pink">${esc(x.cat)}</span></div>` : ''}
        <div class="facts">${facts(x)}</div>
        ${x.note ? `<div class="facts">${esc(x.note)}</div>` : ''}
        ${tipPill(tipsAbout(['character', 'place'], x.name))}
        ${x.url ? `<a class="mlink" href="${esc(x.url)}" target="_blank" rel="noopener">Scheda GTABase ↗</a>` : ''}
      </div>
    </article>`).join('');
  return `
  <h2 class="section-title">Database</h2>
  <p class="section-sub">${all.length} voci in ${esc(sec.label.toLowerCase())}${cats.length ? ` · ${cats.length} categorie` : ''} · <a href="${sec.url}" target="_blank" rel="noopener">GTABase ↗</a></p>
  ${chipsHtml}
  <input class="filter-input" id="dbFilter" type="search" placeholder="Filtra ${esc(sec.label.toLowerCase())}…" value="${esc(ui.dbq)}">
  <div class="grid grid-3" id="dbGrid" style="margin-top:12px">${cards || '<div class="empty">Nessun risultato.</div>'}</div>
  ${foot()}`;
}

function viewTrucchi() {
  const c = D.cheats || {};
  const all = arr(c.list || c);
  const cats = [...new Set(all.map((x) => x.cat).filter(Boolean))];
  const list = all.filter((x) => ui.cheat === 'all' || x.cat === ui.cheat);
  const ctl = D.controls || {};
  const table = (rows) => `<table class="ctl">${arr(rows).map((r) => `<tr><td>${esc(r.action)}</td><td>${psSeq(String(r.button).split(/\s*\+\s*|\s*\/\s*/))}</td></tr>`).join('')}</table>`;
  return `
  ${codesBlock()}
  <h2 class="section-title" style="margin-top:22px">Trucchi PS5</h2>
  <p class="section-sub">Inserisci la sequenza durante il gioco. <a href="${LINKS.cheats}" target="_blank" rel="noopener">GTABase ↗</a></p>
  ${c.note ? `<div class="card warn-card" style="margin-bottom:12px"><strong>⚠ Attenzione</strong><p class="small" style="margin:4px 0 0">${esc(c.note)}</p></div>` : ''}
  <div class="chips">${[['all', 'Tutti'], ...cats.map((k) => [k, k])].map(([k, l]) => `<button class="chip ${ui.cheat === k ? 'on' : ''}" data-cheat="${esc(k)}">${esc(l)}</button>`).join('')}</div>
  <div class="grid grid-2">
    ${list.map((x) => `
      <div class="card">
        <h3>${esc(x.name)}</h3>
        ${x.effect ? `<div class="small muted">${esc(x.effect)}</div>` : ''}
        ${x.ps5 && arr(x.ps5).length ? psSeq(x.ps5) : ''}
        ${x.unlock ? `<div class="small muted" style="margin-top:8px">🔓 ${esc(x.unlock)}</div>` : ''}
      </div>`).join('') || '<div class="empty">Nessun trucco in elenco.</div>'}
  </div>
  ${arr(ctl.onfoot).length || arr(ctl.vehicle).length ? `
  <h2 class="section-title" style="margin-top:22px">Comandi</h2>
  <p class="section-sub"><a href="${LINKS.controls}" target="_blank" rel="noopener">Guida completa ai comandi ↗</a></p>
  <div class="grid grid-2">
    <div class="card"><h3>A piedi</h3>${table(ctl.onfoot)}</div>
    <div class="card"><h3>Alla guida</h3>${table(ctl.vehicle)}</div>
  </div>` : ''}
  ${foot()}`;
}

function codesBlock() {
  const c = D.codes;
  if (!c) return '';
  const safe = arr(D.map?.categories).find((m) => /feature=safe$/.test(m.url));
  return `
  <h2 class="section-title">Codici casseforti</h2>
  <p class="section-sub">${esc(c.note)}</p>
  <div class="grid grid-2">
    ${arr(c.list).map((x) => `
      <div class="card code-card" id="code-${slug(x.name)}">
        <div><div class="small muted">${esc(x.type)}</div><h3>${esc(x.name)}</h3></div>
        <div class="code">${esc(x.code)}</div>
      </div>`).join('')}
    ${arr(KB.tips).filter((t) => t.code).map((t) => `
      <button class="card code-card tip-code" id="code-${slug(t.id)}" data-tips="${esc(t.id)}">
        <div><div class="small muted">💡 Dritta di Claudio${t.status ? ` · ${esc(t.status)}` : ''}</div><h3>${esc(t.title)}</h3></div>
        <div class="code">${esc(t.code)}</div>
      </button>`).join('')}
  </div>
  <div class="btn-row" style="margin-top:10px">
    ${safe ? `<a class="btn" href="${esc(safe.url)}" target="_blank" rel="noopener">Casseforti sulla mappa${safe.count ? ` (${safe.count})` : ''} ↗</a>` : ''}
    ${arr(c.sources).map((u, i) => `<a class="btn ghost" href="${esc(u)}" target="_blank" rel="noopener">Fonte ${i + 1} ↗</a>`).join('')}
  </div>`;
}

const APP_VERSION = 'v16';
function foot() {
  return `<p class="foot">Dati e immagini: <a href="${LINKS.hub}" target="_blank" rel="noopener">GTABase.com</a> · App personale non ufficiale, non affiliata a Rockstar Games. · ${APP_VERSION}</p>`;
}

/* ---------- cloud memory (GitHub) + PSN ---------- */
const CLOUD = { owner: 'ivemberg', repo: 'kings-board-save', branch: 'main' };
const TOKEN_KEY = 'kingsboard.token';
let PSN = null;
let cloud = { status: 'off', sha: null, timer: null, err: '' };
function getToken() { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; } }
function setToken(t) { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch (e) { /* storage unavailable */ } }
const b64dec = (c) => new TextDecoder().decode(Uint8Array.from(atob(c.replace(/\s/g, '')), (ch) => ch.charCodeAt(0)));
function b64enc(str) {
  let bin = '';
  new TextEncoder().encode(str).forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin);
}
async function ghFile(path, init = {}) {
  const r = await fetch(`https://api.github.com/repos/${CLOUD.owner}/${CLOUD.repo}/contents/${path}${init.method ? '' : `?ref=${CLOUD.branch}`}`, {
    cache: 'no-store',
    ...init,
    headers: { Authorization: `Bearer ${getToken()}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(init.headers || {}) }
  });
  if (!r.ok) { const e = new Error(String(r.status)); e.status = r.status; throw e; }
  return r.json();
}
function setCloud(status, err = '') {
  cloud.status = status;
  cloud.err = err;
  const dot = $('#cloudDot');
  if (dot) { dot.dataset.s = status; dot.title = { off: 'Memoria solo locale', sync: 'Sincronizzo…', ok: 'Salvato su GitHub', err: `Errore: ${err}` }[status]; }
  const box = $('#cloudState');
  if (box) box.innerHTML = cloudStateText();
}
function cloudStateText() {
  return {
    off: 'Solo su questo dispositivo.',
    sync: 'Sincronizzo…',
    ok: `Salvato su GitHub${S.updatedAt ? ` · ${new Date(S.updatedAt).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' })}` : ''}.`,
    err: `Errore di sincronizzazione (${esc(cloud.err)}). ${{
      401: 'Token non valido o scaduto: creane uno nuovo.',
      403: 'Il token non può scrivere: metti Contents su Read and write.',
      404: `Il token non vede il repo: in Repository access scegli Only select repositories e aggiungi ${CLOUD.repo}.`
    }[cloud.err] || 'Riprova tra poco.'}`
  }[cloud.status];
}
function cloudSchedule() {
  if (!getToken()) return;
  cloud.dirty = true;
  clearTimeout(cloud.timer);
  setCloud('sync');
  cloud.timer = setTimeout(cloudSync, 600);
}
async function fetchJson(path, tagKey) {
  const r = await fetch(`https://api.github.com/repos/${CLOUD.owner}/${CLOUD.repo}/contents/${path}?ref=${CLOUD.branch}`, {
    cache: 'no-store',
    headers: { Authorization: `Bearer ${getToken()}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(cloud[tagKey] ? { 'If-None-Match': cloud[tagKey] } : {}) }
  });
  if (r.status === 304) return undefined;
  if (r.status === 404) return { sha: null, data: null };
  if (!r.ok) { const e = new Error(String(r.status)); e.status = r.status; throw e; }
  cloud[tagKey] = r.headers.get('ETag');
  const j = await r.json();
  return { sha: j.sha, data: JSON.parse(b64dec(j.content)) };
}
// Pull, merge, and push back only what the other side is missing. Runs one at a time.
async function cloudSync() {
  if (!getToken()) { setCloud('off'); return; }
  if (cloud.running) { cloud.again = true; return; }
  cloud.running = true;
  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      cloud.dirty = false;
      const rem = await fetchJson('progress.json', 'etag');
      if (rem) { cloud.sha = rem.sha; cloud.remote = rem.data; }
      const remote = cloud.remote || emptyState();
      const merged = mergeState(S, remote);
      if (canon(merged) !== canon(S)) {
        S = merged;
        save(false);
        if (rem && cloud.synced) toast('Aggiornato da un altro dispositivo');
        rerenderSoon();
      }
      if (canon(merged) !== canon(remote)) {
        try {
          const body = { message: 'Salvataggio King\'s Board', content: b64enc(JSON.stringify(S, null, 1)), branch: CLOUD.branch };
          if (cloud.sha) body.sha = cloud.sha;
          const r = await ghFile('progress.json', { method: 'PUT', body: JSON.stringify(body) });
          cloud.sha = r.content.sha;
          cloud.remote = JSON.parse(JSON.stringify(S));
          cloud.etag = null;
        } catch (e) {
          if (e.status === 409 || e.status === 422) { cloud.etag = null; continue; } // someone saved first: merge again
          throw e;
        }
      }
      cloud.synced = true;
      if (!cloud.dirty) break;
    }
    setCloud(cloud.dirty ? 'sync' : 'ok');
  } catch (e) {
    setCloud('err', e.message);
  } finally {
    cloud.running = false;
    if (cloud.again) { cloud.again = false; cloudSync(); }
  }
}
// GitHub's hourly schedule is best effort (it once skipped a day and a half), so the app asks for a
// trophy sync itself when it comes on screen, at most every half hour. Needs only Contents: write.
const PSN_KICK_KEY = 'kingsboard.psnKick';
async function psnKick() {
  if (!getToken()) return;
  let last = 0;
  try { last = Number(localStorage.getItem(PSN_KICK_KEY)) || 0; } catch (e) { /* storage unavailable */ }
  if (Date.now() - last < 30 * 60 * 1000) return;
  try {
    await ghApi('dispatches', { method: 'POST', body: JSON.stringify({ event_type: 'psn-sync' }) });
    try { localStorage.setItem(PSN_KICK_KEY, String(Date.now())); } catch (e) { /* storage unavailable */ }
    setTimeout(psnSync, 75 * 1000); // the sync takes ~20 s plus queueing
  } catch (e) { /* the hourly schedule still runs */ }
}
async function psnSync() {
  if (!getToken()) return;
  try {
    const r = await fetchJson('psn.json', 'psnEtag');
    if (r === undefined || !r.data) return;
    PSN = r.data;
    applyPsn();
    rerenderSoon();
  } catch (e) { /* trophies are optional */ }
}
function cloudPull() {
  cloud.etag = null;
  cloud.psnEtag = null;
  psnSync().then(() => cloudSync());
  psnKick();
  kbSync();
  chatLoad();
}
// Live sync: check every few seconds while the app is on screen.
const LIVE_MS = 6000;
setInterval(() => { if (document.visibilityState === 'visible' && getToken()) cloudSync(); }, LIVE_MS);
setInterval(() => { if (document.visibilityState === 'visible') psnSync(); }, 5 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && getToken()) { cloudSync(); psnSync(); psnKick(); } });
window.addEventListener('online', () => { if (getToken()) cloudSync(); });
let pendingRender = false;
function rerenderSoon() {
  const a = document.activeElement;
  if (a && /INPUT|TEXTAREA/.test(a.tagName) && a.id !== 'searchInput') { pendingRender = true; return; }
  if (D.missions) rerender();
}
document.addEventListener('focusout', () => { if (pendingRender) { pendingRender = false; setTimeout(rerenderSoon, 0); } });
// Earned story trophies tell us how far the story is: everything before them is done.
function applyPsn() {
  if (!PSN?.found || !D.missions) return;
  const main = mainMissions();
  let upTo = 0;
  trophyList().filter((t) => t.story && t.chapter != null && psnFor(t)?.earned).forEach((t) => {
    let last;
    if (/ultima missione/i.test(t.req)) last = main.at(-1);
    else if (/termine il capitolo/i.test(t.req)) last = main.filter((m) => m.chapter <= t.chapter).at(-1);
    else {
      const named = (t.req.match(/missione (.+?) nel capitolo/i) || [])[1];
      last = named && main.find((m) => m.chapter === t.chapter && key(m.name) === key(named));
      last ||= main.filter((m) => m.chapter < t.chapter).at(-1);
    }
    if (last?.n > upTo) upTo = last.n;
  });
  let changed = false;
  main.forEach((m) => {
    const id = missionId(m);
    if (m.n <= upTo && !S.missions[id] && !S.stamps?.[`missions/${id}`]) { S.missions[id] = true; changed = true; }
  });
  if (changed) { save(); toast('Missioni aggiornate dai trofei PSN'); }
}
function psnBadge() {
  if (!getToken()) return '';
  if (!PSN) return '<p class="small muted">Trofei PSN: in attesa della prima sincronizzazione.</p>';
  if (!PSN.found) return `<div class="card small" style="margin-bottom:12px">PSN collegato, ma GTA VI non risulta ancora nel profilo${PSN.updated ? ` (controllo del ${new Date(PSN.updated).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' })})` : ''}.</div>`;
  return `<div class="card psn-card"><span class="psn-logo">PSN</span><div><strong>${PSN.progress ?? 0}% sul tuo account</strong>
    <div class="small muted">Sincronizzato ${new Date(PSN.updated).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' })} · si aggiorna ogni ora</div></div></div>`;
}
function cloudCard() {
  const has = !!getToken();
  return `
  <div class="card">
    <div class="cloud-row"><span class="cloud-dot" data-s="${cloud.status}"></span><span id="cloudState">${cloudStateText()}</span></div>
    ${has ? `
      <p class="muted small">Missioni, trofei e checklist si salvano da soli nel repo privato <strong>${CLOUD.repo}</strong> e si sincronizzano dal vivo: una spunta su un dispositivo compare sugli altri entro pochi secondi.</p>
      <div class="btn-row">
        <button class="btn" data-act="pull">Sincronizza ora</button>
        <button class="btn ghost" data-act="logout">Scollega questo dispositivo</button>
      </div>` : `
      <p class="muted small">Collega GitHub per avere i progressi su tutti i tuoi dispositivi e i trofei presi in automatico dal tuo account PSN. Serve un token che puoi creare solo tu, con accesso al solo repo <strong>${CLOUD.repo}</strong>. Resta salvato solo su questo dispositivo.</p>
      <div class="token-row">
        <input class="filter-input" id="tokenInput" type="password" placeholder="Token GitHub (github_pat_…)" autocomplete="off">
        <button class="btn primary" data-act="login">Collega</button>
      </div>
      <a class="small" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">Crea il token su GitHub ↗</a>`}
    <div class="btn-row" style="margin-top:12px">
      <button class="btn ghost" data-act="export">Esporta backup</button>
      <label class="btn ghost">Importa backup<input type="file" accept="application/json" data-act="import" hidden></label>
      <button class="btn ghost" data-act="reset">Riparti dal capitolo 3</button>
    </div>
  </div>`;
}

/* ---------- Claudio: chat on a GitHub issue, tips in kb.json ---------- */
// Each message is a comment on the issue labelled "claudio"; a GitHub Action wakes Claude, who replies there.
const CHAT_LABEL = 'claudio';
const SEEN_KEY = 'kingsboard.claudioSeen';
let KB = { tips: [] };
const chat = { issue: null, comments: [], etag: null, page: 1, err: '', open: false, tab: 'chat', filter: null, sending: false, img: null, vid: null, openedAt: 0, blobs: {}, stick: true };
const ABOUT = { mission: 'Missione', trophy: 'Trofeo', character: 'Personaggio', place: 'Luogo' };
const isBot = (c) => c.user?.type === 'Bot';

async function ghApi(path, init = {}) {
  const r = await fetch(`https://api.github.com/repos/${CLOUD.owner}/${CLOUD.repo}/${path}`, {
    cache: 'no-store',
    ...init,
    headers: { Authorization: `Bearer ${getToken()}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(init.headers || {}) }
  });
  if (!r.ok && r.status !== 304) { const e = new Error(String(r.status)); e.status = r.status; throw e; }
  return r;
}
async function kbSync() {
  if (!getToken()) return;
  try {
    const r = await fetchJson('kb.json', 'kbEtag');
    if (r === undefined || !r.data) return;
    KB = { tips: arr(r.data.tips) };
    IDX = searchIndex();
    rerenderSoon();
    if (chat.open && chat.tab === 'tips') renderChat();
  } catch (e) { /* tips are optional */ }
}
function tipsAbout(types, ...names) {
  const ks = names.filter(Boolean).map(key);
  return arr(KB.tips).filter((t) => arr(t.about).some((a) => types.includes(a.type) && ks.includes(key(a.name))));
}
function tipPill(list) {
  if (!list.length) return '';
  return `<button class="pill tip-pill" data-tips="${esc(list.map((t) => t.id).join(','))}">💡 ${list.length} ${list.length > 1 ? 'dritte' : 'dritta'}</button>`;
}
function embedUrl(u) {
  let m;
  if ((m = String(u).match(/youtu\.be\/([\w-]{11})|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)([\w-]{11})/))) return `https://www.youtube-nocookie.com/embed/${m[1] || m[2]}`;
  if ((m = String(u).match(/tiktok\.com\/@[^/]+\/video\/(\d+)/))) return `https://www.tiktok.com/embed/v2/${m[1]}`;
  if ((m = String(u).match(/instagram\.com\/(?:reels?|p)\/([\w-]+)/))) return `https://www.instagram.com/reel/${m[1]}/embed`;
  return null;
}
function tipCard(t, hl = false) {
  const emb = t.url && embedUrl(t.url);
  return `
  <article class="card tip ${hl ? 'hl' : ''}" id="tip-${esc(t.id)}">
    <div class="tip-head">
      <img src="icons/claudio.svg" alt="" class="tip-av">
      <div class="rmain"><div class="tip-title">${esc(t.title)}</div>
        <div class="small muted">${esc(t.source || 'Claudio')}${t.added ? ` · ${dtShort(t.added)}` : ''}</div></div>
      ${t.status ? `<span class="pill ${t.status === 'verificato' ? 'ok' : t.status === 'da verificare' ? 'warn' : 'teal'}">${esc(t.status)}</span>` : ''}
    </div>
    <p class="tip-text">${esc(t.text)}</p>
    ${t.why ? `<p class="tip-why"><strong>Il ragionamento di Claudio:</strong> ${esc(t.why)}</p>` : ''}
    ${t.code ? `<div class="code">${esc(t.code)}</div>` : ''}
    ${arr(t.about).length ? `<div class="rsub">${t.about.map((a) => `<span class="pill">${esc(ABOUT[a.type] || '')} · ${esc(a.name)}</span>`).join('')}</div>` : ''}
    ${/^inbox\/[\w.-]+$/.test(t.img || '') ? `<img class="chat-img" data-gh="${esc(t.img)}" alt="Screenshot">` : ''}
    ${t.url ? `<div class="btn-row">${emb ? '<button class="btn primary" data-cact="embed">▶ Guarda qui</button>' : ''}<a class="btn ghost" href="${esc(t.url)}" target="_blank" rel="noopener">Apri originale ↗</a></div>` : ''}
    ${emb ? `<div class="embed" data-embed="${esc(emb)}"></div>` : ''}
  </article>`;
}
// Storia › Dritte: every tip, readable without opening the chat.
function tipsSection() {
  const tips = arr(KB.tips).slice().reverse();
  const shown = ui.tipIds ? tips.filter((t) => ui.tipIds.includes(t.id)) : tips;
  if (!tips.length) {
    return `<div class="card empty">${getToken() ? 'Ancora nessuna dritta. Manda a Claudio un TikTok, un reel o uno screenshot e la trovi qui.' : 'Collega la Memoria in Home per vedere le dritte di Claudio.'}
      ${getToken() ? '<div class="btn-row" style="justify-content:center;margin-top:12px"><button class="btn primary" data-cact="open">Scrivi a Claudio</button></div>' : ''}</div>`;
  }
  return `
    <p class="section-sub">Salvate da Claudio dai video e dagli screenshot che gli mandi. Le trovi anche sulla missione o sul trofeo collegato.</p>
    ${ui.tipIds ? `<div class="btn-row" style="margin-bottom:10px"><button class="btn ghost" data-cact="allTipsPage">← Tutte le dritte (${tips.length})</button></div>` : ''}
    ${shown.map((t) => tipCard(t, !!ui.tipIds)).join('')}`;
}
function goTips(ids = null) {
  ui.storia = 'tips';
  ui.tipIds = ids;
  if (location.hash !== '#storia') location.hash = 'storia'; else rerender();
  setTimeout(() => (ids ? $(`#tip-${CSS.escape(ids[0])}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }) : window.scrollTo(0, 0)), 80);
}
function claudioHomeCard() {
  const tips = arr(KB.tips);
  const last = tips.slice(-2).reverse();
  return `
  <button class="card claudio-card" data-cact="${tips.length ? 'tipsPage' : 'open'}">
    <img src="icons/claudio.svg" alt="" class="tip-av lg">
    <div class="rmain">
      <div class="eyebrow-s">Claudio</div>
      <h3>${tips.length ? `${tips.length} ${tips.length > 1 ? 'dritte salvate' : 'dritta salvata'}` : 'Mandami le tue fonti'}</h3>
      <p class="muted small">${last.length ? last.map((t) => esc(t.title)).join(' · ') : 'TikTok, reel, video, screenshot o domande: li trasformo in dritte sulle missioni giuste.'}</p>
    </div>
    <span class="muted">›</span>
  </button>`;
}

/* chat data */
async function chatIssue() {
  if (chat.issue) return chat.issue;
  const list = await (await ghApi(`issues?labels=${CHAT_LABEL}&state=all&per_page=1`)).json();
  if (list[0]) return (chat.issue = list[0].number);
  const made = await (await ghApi('issues', { method: 'POST', body: JSON.stringify({ title: '💬 Chat con Claudio', labels: [CHAT_LABEL], body: 'Chat di King\'s Board.' }) })).json();
  return (chat.issue = made.number);
}
// Only the newest page of comments is kept: older history lives on GitHub.
async function chatLoad() {
  if (!getToken() || chat.loading) return;
  chat.loading = true;
  const errBefore = chat.err;
  let changed = false;
  try {
    const n = await chatIssue();
    const r = await ghApi(`issues/${n}/comments?per_page=100&page=${chat.page}`, { headers: chat.etag ? { 'If-None-Match': chat.etag } : {} });
    chat.err = '';
    if (r.status !== 304) {
      changed = true;
      const last = Number(((r.headers.get('Link') || '').match(/[?&]page=(\d+)>;\s*rel="last"/) || [])[1]);
      if (last > chat.page) { chat.page = last; chat.etag = null; chat.loading = false; return chatLoad(); }
      const before = chat.comments.filter(isBot).length;
      chat.etag = r.headers.get('ETag');
      chat.comments = await r.json();
      if (!seenAt()) { try { localStorage.setItem(SEEN_KEY, String(Date.now())); } catch (e) { /* storage unavailable */ } }
      if (chat.comments.filter(isBot).length > before) { kbSync(); chatSeen(); }
    }
  } catch (e) {
    chat.err = String(e.status || 'rete');
  } finally {
    chat.loading = false;
  }
  claudioBadge();
  // Rebuilding the thread costs a full re-layout: only when something actually changed.
  if (chat.open && chat.tab === 'chat' && (changed || chat.err !== errBefore)) renderChat();
}
function seenAt() { try { return Number(localStorage.getItem(SEEN_KEY)) || 0; } catch (e) { return 0; } }
function chatSeen() {
  if (!chat.open || chat.tab !== 'chat') return;
  try { localStorage.setItem(SEEN_KEY, String(Date.now())); } catch (e) { /* storage unavailable */ }
}
function claudioBadge() {
  const b = $('#claudioBadge');
  if (!b) return;
  const n = chat.comments.filter((c) => isBot(c) && new Date(c.created_at).getTime() > seenAt()).length;
  b.hidden = !n || chat.open;
  b.textContent = n > 9 ? '9+' : String(n);
  $('#claudioFab')?.classList.toggle('busy', !!chatPending());
}
// Messages still waiting for Claudio. His replies end with <!-- re: id,id -->; older replies had
// no marker, so everything before the last unmarked one counts as answered.
function chatPendingList() {
  const bots = chat.comments.filter(isBot);
  const answered = new Set(bots.flatMap((c) => ((c.body || '').match(/<!--\s*re:\s*([\d,]+)\s*-->/) || [])[1]?.split(',') || []));
  const legacy = bots.filter((c) => !/<!--\s*re:/.test(c.body || '')).map((c) => c.created_at).sort().at(-1) || '';
  return chat.comments.filter((c) => !isBot(c) && c.created_at > legacy && !answered.has(String(c.id)));
}
function chatPending() {
  return chatPendingList()[0] || null;
}
function chatErrText(code) {
  return {
    401: 'Il token GitHub non è valido o è scaduto: ricollegalo nella Memoria in Home.',
    403: 'Al token GitHub manca un permesso: aggiungi <strong>Issues: Read and write</strong> (e Contents: Read and write) al token su GitHub.',
    404: `Il token non vede il repo ${CLOUD.repo}.`,
    rete: 'Sei offline: riprovo appena torna la connessione.'
  }[code] || `Errore ${esc(code)}: riprova tra poco.`;
}

/* tiny, safe markdown: escape first, then format */
function mdInline(t) {
  return t
    .replace(/!\[[^\]]*\]\((inbox\/[\w.-]+)\)/g, '<img class="chat-img" data-gh="$1" alt="Screenshot">')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}
function md(s) {
  let html = '';
  let list = false;
  esc(s).split('\n').forEach((line) => {
    const li = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)/);
    if (li) { if (!list) { html += '<ul>'; list = true; } html += `<li>${mdInline(li[1])}</li>`; return; }
    if (list) { html += '</ul>'; list = false; }
    if (line.trim()) html += `<p>${mdInline(line)}</p>`;
  });
  return html + (list ? '</ul>' : '');
}
async function ghBlob(path) {
  if (!chat.blobs[path]) {
    chat.blobs[path] = ghApi(`contents/${path}?ref=${CLOUD.branch}`, { headers: { Accept: 'application/vnd.github.raw' } })
      .then((r) => r.blob()).then((b) => URL.createObjectURL(b))
      .catch((e) => { delete chat.blobs[path]; throw e; });
  }
  return chat.blobs[path];
}
function hydrateImages(root) {
  root.querySelectorAll('img[data-gh]:not([src])').forEach((im) => {
    im.onload = () => { const b = $('#claudioBody'); if (chat.pinned && b?.contains(im)) b.scrollTop = b.scrollHeight; };
    ghBlob(im.dataset.gh).then((u) => { im.src = u; }).catch(() => { im.replaceWith(Object.assign(document.createElement('span'), { className: 'small muted', textContent: '(screenshot non disponibile)' })); });
  });
}

/* chat UI */
const CLAUDIO_HELLO = 'Ehi, sono **Claudio**. Mandami link a TikTok, reel, video YouTube o articoli, oppure uno screenshot: li trasformo in dritte e le attacco alla missione, al trofeo o al luogo giusto. Puoi anche chiedermi qualsiasi cosa sul gioco.\n\nI video me li guardo: ascolto cosa dicono e ne vedo i fotogrammi. Se Instagram o YouTube non me li fanno scaricare, registra lo schermo e allegami la registrazione con la graffetta.\n\nLe dritte che salvo le trovi nella scheda **Dritte** qui sopra, e sulla missione o sul trofeo a cui servono.';
const CLAUDIO_IDEAS = ['Cosa mi manca per finire il capitolo 3?', 'Quali trofei mancabili ho davanti?', 'Dove trovo i soldi facili adesso?'];
function bubble(c) {
  const bot = isBot(c);
  const raw = c.body || '';
  // Hidden markers: <!-- tips: ids --> from the workflow, <!-- video: shas ext=… --> from chatSend.
  const tips = ((raw.match(/<!--\s*tips:\s*([\w,.-]+)\s*-->/) || [])[1] || '').split(',').filter(Boolean);
  const vid = /<!--\s*video:/.test(raw);
  const when = c.created_at ? `<time>${new Date(c.created_at).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time>` : '';
  return `<div class="msg ${bot ? 'bot' : 'me'}">${bot ? '<img src="icons/claudio.svg" alt="" class="msg-av">' : ''}<div class="bub">${vid ? '<div class="vid-chip">🎬 Registrazione allegata</div>' : ''}${md(raw.replace(/<!--[\s\S]*?-->/g, '').trim())}${tips.length ? `<button class="btn primary tip-open" data-tips="${esc(tips.join(','))}">💡 Apri ${tips.length > 1 ? `le ${tips.length} dritte` : 'la dritta'}</button>` : ''}${when}</div></div>`;
}
function renderChat() {
  const body = $('#claudioBody');
  if (!body) return;
  document.querySelectorAll('[data-ctab]').forEach((b) => b.classList.toggle('on', b.dataset.ctab === chat.tab));
  const nTips = arr(KB.tips).length;
  $('[data-ctab="tips"]').textContent = nTips ? `Dritte · ${nTips}` : 'Dritte';
  $('#claudioForm').hidden = chat.tab !== 'chat' || !getToken();
  const pend = chatPending();
  const status = $('#claudioStatus');
  const mins = pend ? (Date.now() - new Date(pend.created_at).getTime()) / 60000 : 0;
  const waiting = chatPendingList();
  status.textContent = !pend ? 'risponde in 1-3 min'
    : waiting.some((c) => c.reactions?.eyes) ? `sta scrivendo…${waiting.length > 1 ? ` (${waiting.length} messaggi)` : ''}`
    : 'si sta svegliando…';
  if (chat.tab === 'tips') {
    const tips = arr(KB.tips).slice().reverse();
    const shown = chat.filter ? tips.filter((t) => chat.filter.includes(t.id)) : tips;
    body.innerHTML = `
      ${chat.filter ? `<div class="btn-row" style="margin-bottom:10px"><button class="btn ghost" data-cact="allTips">← Tutte le dritte (${tips.length})</button></div>` : ''}
      ${shown.map((t) => tipCard(t, !!chat.filter)).join('') || '<div class="empty">Ancora nessuna dritta. Mandami un link o uno screenshot nella chat.</div>'}`;
    hydrateImages(body);
    return;
  }
  if (!getToken()) {
    body.innerHTML = `<div class="msg bot"><img src="icons/claudio.svg" alt="" class="msg-av"><div class="bub">${md('Per parlarmi collega prima la **Memoria** in Home con il tuo token GitHub: i messaggi passano da lì.')}</div></div>
      <div class="btn-row" style="justify-content:center"><button class="btn primary" data-cact="toMemory">Vai alla Memoria</button></div>`;
    return;
  }
  const atBottom = body.scrollHeight - body.scrollTop - body.clientHeight < 80;
  body.innerHTML = `
    ${bubble({ user: { type: 'Bot' }, body: CLAUDIO_HELLO })}
    ${chat.comments.length ? '' : `<div class="ideas">${CLAUDIO_IDEAS.map((q) => `<button class="chip" data-idea="${esc(q)}">${esc(q)}</button>`).join('')}</div>`}
    ${chat.comments.map(bubble).join('')}
    ${pend ? `<div class="msg bot"><img src="icons/claudio.svg" alt="" class="msg-av"><div class="bub typing">${mins > 20 ? md('Non mi è arrivato niente da GitHub. Controlla che il secret **CLAUDE_CODE_OAUTH_TOKEN** sia impostato nel repo.') : '<span></span><span></span><span></span>'}</div></div>` : ''}
    ${chat.err ? `<div class="card warn-card small">${chatErrText(chat.err)}</div>` : ''}`;
  chat.pinned = atBottom || chat.stick;
  hydrateImages(body);
  if (chat.pinned) { body.scrollTop = body.scrollHeight; chat.stick = false; }
  chatSeen();
}
function openClaudio(tab = 'chat', filter = null) {
  Object.assign(chat, { tab, filter, stick: true });
  if (!chat.open) {
    chat.open = true;
    history.pushState({ claudio: 1 }, '');
  }
  const sheet = $('#claudioSheet');
  renderChat();
  claudioBadge();
  if (filter) $(`#tip-${CSS.escape(filter[0])}`)?.scrollIntoView({ block: 'start' });
  sheet.inert = false;
  sheet.removeAttribute('aria-hidden');
  lockPage(true);
  chat.openedAt = performance.now();
  requestAnimationFrame(() => sheet.classList.add('open'));
  // Network refreshes re-render the chat: let the slide-in finish first.
  setTimeout(() => { if (chat.open) { chatLoad(); kbSync(); } }, 380);
  setTimeout(() => window.dispatchEvent(new Event('claudio-fit')), 420);
}
function closeClaudio(fromHistory = false) {
  if (!chat.open) return;
  chat.open = false;
  const sheet = $('#claudioSheet');
  sheet.classList.remove('open');
  sheet.inert = true;
  sheet.setAttribute('aria-hidden', 'true');
  lockPage(false);
  document.activeElement?.blur();
  claudioBadge();
  if (!fromHistory && history.state?.claudio) history.back();
}
window.addEventListener('popstate', () => closeClaudio(true));
// While the chat is open iOS may scroll the page behind it (e.g. to make room for the keyboard):
// harmless under the sheet, but put the page back where it was on close. Pinning the body with
// position:fixed instead made iOS pan the whole screen, leaving the sheet stranded above the keyboard.
let lockedY = 0;
function lockPage(on) {
  document.body.classList.toggle('sheet-open', on);
  if (on) lockedY = window.scrollY;
  else if (Math.abs(window.scrollY - lockedY) > 1) window.scrollTo(0, lockedY);
}
function shrinkImage(file) {
  return new Promise((resolve, reject) => {
    const im = new Image();
    const url = URL.createObjectURL(file);
    im.onload = () => {
      const k = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(im.naturalWidth * k);
      c.height = Math.round(im.naturalHeight * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const data = c.toDataURL('image/jpeg', 0.82);
      resolve({ data, b64: data.split(',')[1] });
    };
    im.onerror = () => { URL.revokeObjectURL(url); reject(new Error('img')); };
    im.src = url;
  });
}
const VID_MAX_MB = 200;
const VID_CHUNK = 15 * 1024 * 1024; // GitHub refuses blobs much over 20 MB, so videos go up in pieces
function renderAttach() {
  const box = $('#claudioAttach');
  box.hidden = !chat.img && !chat.vid;
  const v = chat.vid;
  box.innerHTML = chat.img ? `<img src="${chat.img.data}" alt="Screenshot da inviare"><button type="button" data-cact="unattach" aria-label="Togli allegato">✕</button>`
    : v ? `<video src="${v.url}#t=0.5" muted playsinline preload="metadata"></video><span class="att-size">${v.progress != null ? `${v.progress}%` : `${Math.max(1, Math.round(v.file.size / 1048576))} MB`}</span>${v.progress != null ? '' : '<button type="button" data-cact="unattach" aria-label="Togli allegato">✕</button>'}`
    : '';
}
function readB64(blob) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result).split(',')[1]);
    fr.onerror = () => reject(fr.error);
    fr.readAsDataURL(blob);
  });
}
// The pieces stay as loose git blobs (never committed): the workflow joins them back together.
async function uploadVideo(v) {
  const shas = [];
  for (let at = 0; at < v.file.size; at += VID_CHUNK) {
    v.progress = Math.round((at / v.file.size) * 100);
    renderAttach();
    const content = await readB64(v.file.slice(at, at + VID_CHUNK));
    const r = await ghApi('git/blobs', { method: 'POST', body: JSON.stringify({ content, encoding: 'base64' }) });
    shas.push((await r.json()).sha);
  }
  return `<!-- video: ${shas.join(',')} ext=${v.ext} -->`;
}
function dropVideo() {
  if (chat.vid) URL.revokeObjectURL(chat.vid.url);
  chat.vid = null;
}
async function chatSend() {
  const ta = $('#claudioText');
  const text = ta.value.trim();
  if ((!text && !chat.img && !chat.vid) || chat.sending) return;
  chat.sending = true;
  $('#claudioForm').classList.add('sending');
  try {
    let body = text;
    if (chat.img) {
      const path = `inbox/${new Date().toISOString().replace(/[:.]/g, '-')}.jpg`;
      await ghFile(path, { method: 'PUT', body: JSON.stringify({ message: 'Screenshot per Claudio', content: chat.img.b64, branch: CLOUD.branch }) });
      chat.blobs[path] = Promise.resolve(chat.img.data);
      body += `${body ? '\n\n' : ''}![screenshot](${path})`;
    }
    if (chat.vid) body += `${body ? '\n\n' : ''}${await uploadVideo(chat.vid)}`;
    const n = await chatIssue();
    const c = await (await ghApi(`issues/${n}/comments`, { method: 'POST', body: JSON.stringify({ body }) })).json();
    chat.comments.push(c);
    chat.etag = null;
    chat.err = '';
    ta.value = '';
    ta.style.height = '';
    chat.img = null;
    dropVideo();
    renderAttach();
    chat.stick = true;
  } catch (e) {
    chat.err = String(e.status || 'rete');
    if (chat.vid) { chat.vid.progress = null; renderAttach(); }
  } finally {
    chat.sending = false;
    $('#claudioForm').classList.remove('sending');
    renderChat();
    claudioBadge();
  }
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-cact],[data-tips],[data-ctab],[data-idea],#claudioFab');
  if (!el) return;
  if (el.id === 'claudioFab') { openClaudio(); return; }
  if (el.dataset.tips) {
    e.preventDefault(); e.stopPropagation();
    const ids = el.dataset.tips.split(',');
    if (el.closest('#claudioSheet')) openClaudio('tips', ids); else goTips(ids);
    return;
  }
  if (el.dataset.ctab) { chat.tab = el.dataset.ctab; chat.filter = null; chat.stick = true; $('#claudioBody').scrollTop = 0; renderChat(); return; }
  if (el.dataset.idea) { const ta = $('#claudioText'); ta.value = el.dataset.idea; ta.focus(); return; }
  const a = el.dataset.cact;
  if (a === 'open') openClaudio();
  else if (a === 'close') closeClaudio();
  else if (a === 'toMemory') { closeClaudio(); setTimeout(() => { location.hash = 'home'; setTimeout(() => $('#cloudState')?.scrollIntoView({ block: 'center' }), 120); }, 150); }
  else if (a === 'allTips') { chat.filter = null; renderChat(); }
  else if (a === 'tipsPage') goTips();
  else if (a === 'allTipsPage') { ui.tipIds = null; rerender(); }
  else if (a === 'unattach') { chat.img = null; dropVideo(); renderAttach(); }
  else if (a === 'embed') {
    const box = el.closest('.tip').querySelector('[data-embed]');
    el.remove();
    box.innerHTML = `<iframe src="${esc(box.dataset.embed)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy" title="Video"></iframe>`;
    box.classList.add('on');
  }
}, true);
$('#claudioBody').addEventListener('scroll', (e) => { const b = e.target; if (chat.tab === 'chat') chat.pinned = b.scrollHeight - b.scrollTop - b.clientHeight < 80; }, { passive: true });
$('#claudioForm').addEventListener('submit', (e) => { e.preventDefault(); chatSend(); });
$('#claudioText').addEventListener('input', (e) => { const t = e.target; t.style.height = ''; t.style.height = `${Math.min(t.scrollHeight, 140)}px`; });
$('#claudioText').addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); chatSend(); } });
$('#claudioFile').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  if (f.type.startsWith('video/') || /\.(mov|mp4|m4v|webm)$/i.test(f.name)) {
    if (f.size > VID_MAX_MB * 1048576) { toast(`Video troppo grande (max ${VID_MAX_MB} MB): taglialo sul pezzo che conta`); return; }
    chat.img = null;
    dropVideo();
    chat.vid = { file: f, url: URL.createObjectURL(f), ext: ((f.name.match(/\.(\w+)$/) || [])[1] || f.type.split('/')[1] || 'mp4').toLowerCase().replace('quicktime', 'mov') };
    renderAttach();
    return;
  }
  try { dropVideo(); chat.img = await shrinkImage(f); renderAttach(); } catch (err) { toast('Immagine non leggibile'); }
});
// Keep the sheet above the on-screen keyboard.
if (window.visualViewport) {
  // top and height ease together (same curve in CSS), so the composer stays put while the
  // header slides back into view once the keyboard has opened.
  let raf = 0;
  const fit = () => {
    raf = 0;
    const s = $('#claudioSheet').style;
    // Cover exactly the visible area: iOS pans the visual viewport to keep the field above the
    // keyboard. Right after opening it reports a stale offset for a frame (the page behind was just
    // pinned), so the offset is ignored while the sheet slides in and re-read once it has landed.
    const settling = performance.now() < chat.openedAt + 400;
    s.height = `${Math.round(visualViewport.height)}px`;
    s.top = settling ? '0px' : `${Math.round(visualViewport.offsetTop)}px`;
    if (chat.open && chat.tab === 'chat' && chat.pinned) setTimeout(() => { const b = $('#claudioBody'); b.scrollTop = b.scrollHeight; }, 260);
  };
  const queue = () => { if (!raf) raf = requestAnimationFrame(fit); };
  visualViewport.addEventListener('resize', queue);
  visualViewport.addEventListener('scroll', queue);
  window.addEventListener('claudio-fit', queue);
  // Focus changes can land after the viewport events, so check again once the keyboard settles.
  ['focus', 'blur'].forEach((ev) => $('#claudioText').addEventListener(ev, () => { queue(); setTimeout(queue, 350); }));
  fit();
}
// Poll fast while the chat is open or a reply is on its way, slowly otherwise for the badge.
setInterval(() => { if (document.visibilityState === 'visible' && getToken() && (chat.open || chatPending())) chatLoad(); }, 4000);
setInterval(() => { if (document.visibilityState === 'visible' && getToken()) { chatLoad(); kbSync(); } }, 60000);
setInterval(() => { if (chat.open && chatPending()) renderChat(); }, 30000);

/* ---------- router ---------- */
const VIEWS = { home: viewHome, storia: viewStoria, trofei: viewTrofei, mappa: viewMappa, db: viewDb, trucchi: viewTrucchi };
function route() {
  const [tab] = (location.hash.slice(1) || 'home').split('/');
  const t = VIEWS[tab] ? tab : 'home';
  document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.tab === t));
  render(t);
}
function render(t = (location.hash.slice(1) || 'home').split('/')[0]) {
  const view = $('#view');
  const y = window.scrollY;
  view.innerHTML = (VIEWS[t] || viewHome)();
  hydrateImages(view);
  // Keep the selected chip visible in rows that scroll sideways (e.g. Storia › Dritte).
  view.querySelectorAll('.chips').forEach((row) => {
    const on = row.querySelector('.chip.on');
    const x = on ? on.offsetLeft - row.offsetLeft : 0;
    if (on && x + on.offsetWidth > row.clientWidth) row.scrollLeft = x - 16;
  });
  return y;
}
function rerender() {
  const y = window.scrollY;
  render();
  window.scrollTo(0, y);
}

/* ---------- events ---------- */
document.addEventListener('click', (e) => {
  const tg = e.target.closest('[data-toggle]');
  if (tg) {
    const kind = tg.dataset.toggle;
    const id = tg.dataset.id;
    setVal(kind, id, !S[kind][id]);
    rerender();
    return;
  }
  const el = e.target.closest('[data-storia],[data-trofei],[data-db],[data-cl],[data-act],[data-cheat]');
  if (!el) return;
  if (el.dataset.storia) { ui.storia = el.dataset.storia; ui.openCh = null; ui.tipIds = null; rerender(); }
  else if (el.dataset.trofei) { ui.trofei = el.dataset.trofei; if (location.hash !== '#trofei') return; rerender(); }
  else if (el.dataset.cheat) { ui.cheat = el.dataset.cheat; rerender(); }
  else if (el.dataset.db) { ui.db = el.dataset.db; ui.dbq = ''; rerender(); }
  else if (el.dataset.cl) {
    const k = el.dataset.cl;
    const max = Number(el.dataset.max) || Infinity;
    setVal('checklist', k, Math.max(0, Math.min(max, (Number(S.checklist[k]) || 0) + Number(el.dataset.d))));
    rerender();
  } else if (el.dataset.act === 'export') exportState();
  else if (el.dataset.act === 'login') {
    const t = $('#tokenInput').value.trim();
    if (!t) return;
    setToken(t);
    cloud.synced = false;
    cloudPull();
  } else if (el.dataset.act === 'logout') {
    setToken('');
    PSN = null;
    KB = { tips: [] };
    Object.assign(chat, { issue: null, comments: [], etag: null, page: 1, err: '' });
    IDX = searchIndex();
    claudioBadge();
    Object.assign(cloud, { sha: null, etag: null, psnEtag: null, remote: null, synced: false });
    setCloud('off');
    rerender();
  } else if (el.dataset.act === 'pull') cloudPull();
  else if (el.dataset.act === 'diary') { ui.diaryAll = !ui.diaryAll; rerender(); }
  else if (el.dataset.act === 'reset') {
    if (confirm('Azzerare i progressi e ripartire dall\'inizio del capitolo 3?')) {
      const prev = S;
      S = emptyState();
      seed();
      const next = S;
      S = prev;
      replaceState(next);
      applyPsn();
      rerender();
      toast('Progressi azzerati');
    }
  }
});
document.addEventListener('toggle', (e) => {
  if (e.target.matches?.('details.chapter') && e.target.open) ui.openCh = Number(e.target.dataset.ch);
}, true);
document.addEventListener('input', (e) => {
  if (e.target.id === 'dbFilter') {
    ui.dbq = e.target.value;
    const pos = e.target.selectionStart;
    rerender();
    const f = $('#dbFilter');
    f.focus();
    f.setSelectionRange(pos, pos);
  }
});
document.addEventListener('change', (e) => {
  if (e.target.dataset.act === 'import') importState(e.target.files[0]);
});

function exportState() {
  const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `kings-board-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function importState(file) {
  if (!file) return;
  file.text().then((txt) => {
    const s = JSON.parse(txt);
    if (!s || typeof s !== 'object' || !s.missions) throw new Error('bad');
    replaceState({ missions: {}, trophies: {}, checklist: {}, ...s, stamps: {}, seeded: true });
    rerender();
    toast('Backup importato');
  }).catch(() => toast('File non valido'));
}

/* ---------- search ---------- */
function searchIndex() {
  const out = [];
  const add = (o) => out.push({ ...o, hay: norm(`${o.kind} ${o.name} ${o.extra || ''} ${o.kw || ''}`) });
  arr(D.missions?.main).forEach((m) => add({ kind: m.optional ? 'Missione opz.' : 'Missione', name: m.name, extra: `${chapterLabel(m.chapter)} ${m.giver || ''} ${m.note || ''}`, kw: 'missione storia', go: () => { ui.storia = m.optional ? 'opt' : 'main'; ui.openCh = m.chapter; return ['storia', `r-${missionId(m)}`]; } }));
  arr(D.missions?.strangers).forEach((m) => add({ kind: 'Strangers', name: m.name, extra: `${m.giver || ''} ${m.note || ''}`, kw: 'missione secondaria', go: () => { ui.storia = 'strangers'; return ['storia', `r-${missionId(m, 's')}`]; } }));
  arr(D.missions?.activities).forEach((m) => add({ kind: 'Attività', name: m.name, extra: m.note, kw: 'attivita secondaria', go: () => { ui.storia = 'act'; return ['storia', `r-${missionId(m, 'a')}`]; } }));
  trophyList().forEach((t) => add({ kind: 'Trofeo', name: t.name, extra: `${t.nameEn || ''} · ${t.req}`, kw: 'trofeo trofei', go: () => { ui.trofei = 'all'; return ['trofei', `r-${trophyId(t)}`]; } }));
  arr(D.codes?.list).forEach((c) => add({ kind: 'Codice', name: c.name, code: c.code, extra: `${c.type} ${c.code}`, kw: 'codice codici cassaforte casseforti combinazione safe', go: () => ['trucchi', `code-${slug(c.name)}`] }));
  arr(D.cheats?.list).forEach((c) => add({ kind: 'Trucco', name: c.name, extra: `${c.cat || ''} · ${c.effect || ''}`, kw: 'trucco trucchi cheat codice', go: () => { ui.cheat = 'all'; return ['trucchi', null]; } }));
  arr(D.map?.categories).forEach((c) => add({ kind: 'Mappa', name: c.name, extra: `${c.group}${c.count ? ` · ${c.count} punti` : ''}`, kw: 'mappa luogo luoghi dove posizione', url: c.url }));
  checklistList().forEach((c) => add({ kind: '100%', name: c.cat, extra: c.note, kw: 'collezionabili checklist completamento', go: () => ['mappa', null] }));
  DB_SECTIONS.filter((s) => !s.linkOnly).forEach((s) => arr(D[s.key]).forEach((x) => add({ kind: s.one || s.label, name: x.name, extra: x.note || x.cat, kw: s.label, url: x.url, go: () => { ui.db = s.key; ui.dbq = x.name; return ['db', null]; } })));
  DB_SECTIONS.filter((s) => s.linkOnly).forEach((s) => add({ kind: 'Database', name: `${s.label} (GTABase)`, extra: s.linkOnly, kw: s.key, url: s.url }));
  arr(KB.tips).forEach((t) => add({ kind: 'Dritta', name: t.title, code: t.code, extra: `${arr(t.about).map((a) => a.name).join(' · ')} ${t.text} ${t.why || ''}`, kw: `dritta dritte claudio consiglio ${t.source || ''} ${t.code ? 'codice cassaforte combinazione' : ''}`, go: () => { ui.storia = 'tips'; ui.tipIds = null; return ['storia', `tip-${t.id}`]; } }));
  return out;
}
let IDX = [];
function doSearch(q) {
  const box = $('#searchResults');
  const terms = norm(q).split(/\s+/).filter(Boolean);
  if (!terms.length || norm(q).length < 2) { box.innerHTML = ''; box.hidden = true; return; }
  const scored = [];
  IDX.forEach((r, i) => {
    if (!terms.every((t) => r.hay.includes(t))) return;
    const n = norm(r.name);
    const score = terms.reduce((a, t) => a + (n.startsWith(t) ? 3 : n.includes(t) ? 2 : 0), 0);
    scored.push([score, i]);
  });
  scored.sort((a, b) => b[0] - a[0]);
  box.hidden = false;
  box.innerHTML = scored.slice(0, 50).map(([, i]) => {
    const r = IDX[i];
    const inApp = r.go || r.open;
    const href = inApp ? '#' : r.url;
    return `<a href="${esc(href)}" data-sr="${i}" ${inApp ? '' : 'target="_blank" rel="noopener"'}>
      <span class="kind">${esc(r.kind)}</span>
      <span class="sr-main"><span class="sr-name">${esc(r.name)}</span>${r.extra ? `<span class="sr-extra">${esc(r.extra)}</span>` : ''}</span>
      ${r.code ? `<span class="code sm">${esc(r.code)}</span>` : inApp ? '' : '<span class="muted">↗</span>'}
    </a>`;
  }).join('') || '<div class="empty">Nessun risultato. Prova con un nome di missione, personaggio, luogo o "cassaforte".</div>';
}
const sInput = $('#searchInput');
sInput.addEventListener('input', (e) => doSearch(e.target.value));
sInput.addEventListener('keydown', (e) => { if (e.key === 'Escape') { sInput.value = ''; doSearch(''); sInput.blur(); } });
document.addEventListener('click', (e) => {
  if (!e.target.closest('.search-wrap')) $('#searchResults').hidden = true;
});
sInput.addEventListener('focus', () => doSearch(sInput.value));
$('#searchResults').addEventListener('click', (e) => {
  const a = e.target.closest('[data-sr]');
  if (!a) return;
  const r = IDX[Number(a.dataset.sr)];
  if (r.open) { e.preventDefault(); $('#searchResults').hidden = true; sInput.blur(); r.open(); return; }
  if (!r.go) return; // external link opens normally
  e.preventDefault();
  const [tab, rowId] = r.go();
  $('#searchResults').hidden = true;
  sInput.blur();
  if (location.hash !== `#${tab}`) location.hash = tab; else rerender();
  setTimeout(() => {
    const row = rowId && document.getElementById(rowId);
    if (row) { row.scrollIntoView({ block: 'center', behavior: 'smooth' }); row.classList.add('flash'); }
    else window.scrollTo(0, 0);
  }, 80);
});

/* ---------- boot ---------- */
async function boot() {
  $('#view').innerHTML = '<div class="empty">Caricamento…</div>';
  await Promise.all(FILES.map(async (f) => {
    try {
      const r = await fetch(`data/${f}.json`);
      if (r.ok) D[f] = await r.json();
    } catch (e) { /* missing file: section stays empty */ }
  }));
  seed();
  IDX = searchIndex();
  cloudPull();
  window.addEventListener('hashchange', () => { $('#searchResults').hidden = true; window.scrollTo(0, 0); route(); });
  route();
}
boot();

// No pinch or double-tap zoom: behave like an installed app.
['gesturestart', 'gesturechange', 'gestureend'].forEach((ev) => document.addEventListener(ev, (e) => e.preventDefault(), { passive: false }));
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
