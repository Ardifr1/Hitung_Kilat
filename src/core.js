// Core: DOM builder, number helpers, icons, art, storage, sound.

export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

export const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const nf = (n) => Number(n).toLocaleString('id-ID');

// ---------- Icons (custom, functional only) ----------
const boltPath = 'M13 1 4 14h6l-1 9 10-13h-6z';
export const ICO = {
  bolt: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${boltPath}" fill="currentColor"/></svg>`,
  back: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 7 12l8 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.4"/><rect x="5" y="10" width="14" height="10" rx="2" fill="currentColor"/></svg>`,
  speakerOn: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.6 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  speakerOff: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16.5 9.5l5 5m0-5l-5 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  fuse: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="7" width="19" height="10" rx="3" fill="currentColor"/><path d="M13.2 7.8 8.6 13h3l-.8 3.8 4.7-5.8h-3z" fill="var(--volt)"/></svg>`,
  star: (on) => `<svg class="star${on ? ' on' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2l3 6.2 6.8.9-5 4.8 1.3 6.8L12 17.7 5.9 20.9 7.2 14.1 2.2 9.3l6.8-.9z" fill="${on ? 'var(--volt)' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`,
  check: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13l5 5L20 6" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
};

// ---------- Value dial: coarse slider + fine buttons ----------
export function ValueDial(opts) {
  const { min = 0, max = 10, step = 1, value = min, unit = '', name = '', label = 'Nilai', onInput } = opts;
  let v = value;
  const round = (n) => +(clamp(Math.round((n - min) / step) * step + min, min, max)).toFixed(4);
  const range = h('input', { type: 'range', class: 'dial-range', min, max, step, value: v, 'aria-label': label });
  const outNum = h('b', {}, nf(v));
  const out = h('output', { class: 'dial-value' }, name ? h('span', { class: 'dial-name' }, name + ' =') : null, outNum, unit ? h('small', {}, unit) : null);
  const paint = () => {
    outNum.textContent = nf(v);
    if (Number(range.value) !== v) range.value = v;
  };
  const emit = () => { paint(); onInput?.(v); };
  const dec = h('button', { type: 'button', class: 'dial-btn', 'aria-label': 'Kurangi 1', onClick: () => { v = round(v - step); sfx.tap(); emit(); } }, '−');
  const inc = h('button', { type: 'button', class: 'dial-btn', 'aria-label': 'Tambah 1', onClick: () => { v = round(v + step); sfx.tap(); emit(); } }, '+');
  range.addEventListener('input', () => { v = round(Number(range.value)); emit(); });
  const el = h('div', { class: 'dial' }, h('div', { class: 'dial-top' }, dec, out, inc), range);
  return { el, set(n) { v = round(n); paint(); }, get value() { return v; } };
}

// ---------- Art (inline SVG, procedural where useful) ----------
const polar = (cx, cy, r, deg) => {
  const a = (deg * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
};
const f1 = (n) => n.toFixed(1);

function heroArt() {
  const cx = 230, cy = 126;
  let rays = '';
  for (let a = 165; a <= 375; a += 21) {
    const [x1, y1] = polar(cx, cy, 114, a);
    const [x2, y2] = polar(cx, cy, 140, a);
    rays += `<path d="M${f1(x1)} ${f1(y1)}L${f1(x2)} ${f1(y2)}"/>`;
  }
  let ticks = '';
  for (let i = 0; i < 12; i++) {
    const a = 180 + i * 20;
    const [x1, y1] = polar(cx, cy, 88, a);
    const [x2, y2] = polar(cx, cy, 98, a);
    ticks += `<path d="M${f1(x1)} ${f1(y1)}L${f1(x2)} ${f1(y2)}"/>`;
  }
  let dots = '';
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) dots += `<circle cx="${16 + i * 13}" cy="${12 + j * 13}" r="2.4"/>`;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) dots += `<circle cx="${392 + i * 13}" cy="${268 + j * 13}" r="2.4"/>`;
  return `<svg class="hero-art" viewBox="0 0 460 330" width="460" height="330" role="img" aria-label="Lencana petir Hitung Kilat dengan tiga ubin: peti SD, menara air SMP, dan reaktor SMA">
  <g fill="#17212B" opacity=".2">${dots}</g>
  <g stroke="#FFC42E" stroke-width="9" stroke-linecap="round">${rays}</g>
  <g stroke="#17212B" stroke-width="7" stroke-linecap="round"><path d="M26 92h28M12 118h34M30 144h22"/></g>
  <circle cx="${cx}" cy="${cy}" r="104" fill="#FFC42E" stroke="#17212B" stroke-width="8"/>
  <g stroke="#17212B" stroke-width="5" stroke-linecap="round">${ticks}</g>
  <circle cx="${cx}" cy="${cy}" r="78" fill="#F3E7CF" stroke="#17212B" stroke-width="6"/>
  <path d="M13 1 4 14h6l-1 9 10-13h-6z" transform="translate(198 96) scale(2.75)" fill="#17212B"/>
  <g font-family="Anton, Impact, sans-serif" font-size="17" fill="#F3E7CF" letter-spacing="1">
    <g transform="translate(16 258)">
      <rect width="132" height="58" rx="8" fill="#17212B"/>
      <rect x="12" y="17" width="24" height="24" fill="none" stroke="#F3E7CF" stroke-width="3"/>
      <path d="M12 17l24 24M36 17L12 41" stroke="#F3E7CF" stroke-width="2.4"/>
      <text x="50" y="36">SD</text>
    </g>
    <g transform="translate(164 258)">
      <rect width="132" height="58" rx="8" fill="#17212B"/>
      <rect x="12" y="12" width="24" height="16" fill="#17808C" stroke="#F3E7CF" stroke-width="2.6"/>
      <path d="M16 28v14M32 28v14M12 42h24" stroke="#F3E7CF" stroke-width="2.6" fill="none"/>
      <text x="50" y="36">SMP</text>
    </g>
    <g transform="translate(312 258)">
      <rect width="132" height="58" rx="8" fill="#17212B"/>
      <path d="M14 44V24h8v20zM28 44V16h8v28zM18 16h4v-4h-4z" fill="#FFC42E"/>
      <path d="M34 8l-5 7h3l-1 5 6-8h-3z" fill="#FFC42E"/>
      <text x="50" y="36">SMA</text>
    </g>
  </g>
  </svg>`;
}

function regionArt(tier) {
  const common = `viewBox="0 0 460 110" width="460" height="110" aria-hidden="true" preserveAspectRatio="xMidYMid slice"`;
  if (tier === 'SD') {
    return `<svg class="region-art" ${common}>
      <rect x="0" y="0" width="460" height="110" fill="#EADBBE"/>
      <g fill="#17212B"><rect x="0" y="84" width="460" height="26"/></g>
      <g stroke="#17212B" stroke-width="3"><path d="M0 70h460" stroke-width="5"/><circle cx="40" cy="82" r="7" fill="#F3E7CF"/><circle cx="120" cy="82" r="7" fill="#F3E7CF"/><circle cx="200" cy="82" r="7" fill="#F3E7CF"/></g>
      <g fill="#FFC42E" stroke="#17212B" stroke-width="4" stroke-linejoin="round">
        <rect x="52" y="34" width="50" height="36"/><rect x="110" y="46" width="42" height="24"/><rect x="286" y="40" width="46" height="30"/>
      </g>
      <path d="M52 34l50 36M102 34L52 70M110 46l42 24M152 46l-42 24" stroke="#17212B" stroke-width="2.4" fill="none"/>
      <g stroke="#17212B" stroke-width="4" fill="none"><path d="M360 6v22M348 28h24l-3 14h-18z"/><path d="M360 42v18"/></g>
      <path d="M366 44l-8 10h5l-1 8 9-12h-5z" fill="#17212B"/>
      <g stroke="#17212B" stroke-width="4"><path d="M200 46h46M186 58h70"/></g>
    </svg>`;
  }
  if (tier === 'SMP') {
    return `<svg class="region-art" ${common}>
      <rect x="0" y="0" width="460" height="110" fill="#EADBBE"/>
      <path d="M0 92h460v18H0z" fill="#17212B"/>
      <g stroke="#17212B" stroke-width="4" fill="none">
        <rect x="52" y="26" width="78" height="64" rx="8" fill="#F3E7CF"/>
        <rect x="60" y="50" width="62" height="32" fill="#17808C" stroke="none"/>
        <path d="M60 50h62" stroke="#17212B" stroke-width="3"/>
        <path d="M130 46h120M130 62h70" stroke-linecap="round"/>
        <path d="M250 62v-30a18 18 0 0 1 36 0v30z" fill="#F3E7CF"/>
        <path d="M286 62h110" stroke-linecap="round"/>
        <rect x="330" y="20" width="60" height="42" rx="6" fill="#17808C"/>
      </g>
      <g fill="#17808C"><path d="M196 74c5 8 5 12 0 16-5-4-5-8 0-16zM216 78c4 6 4 9 0 12-4-3-4-6 0-12z"/></g>
      <path d="M62 38h58M62 44h58" stroke="#17212B" stroke-width="2.4"/>
    </svg>`;
  }
  return `<svg class="region-art" ${common}>
    <rect x="0" y="0" width="460" height="110" fill="#EADBBE"/>
    <rect x="0" y="92" width="460" height="18" fill="#17212B"/>
    <g stroke="#17212B" stroke-width="4">
      <path d="M70 92V60l-14 0 22-46 22 46H86v32z" fill="#F3E7CF"/>
      <rect x="160" y="30" width="56" height="62" rx="10" fill="#17212B"/>
      <rect x="168" y="42" width="40" height="8" fill="#FFC42E" stroke="none"/>
      <rect x="168" y="60" width="40" height="8" fill="#FFC42E" stroke="none"/>
      <path d="M188 30V12" />
      <circle cx="188" cy="12" r="6" fill="#FFC42E"/>
      <path d="M320 92V56l-12 0 20-40 20 40h-12v36z" fill="#F3E7CF"/>
      <path d="M362 92V64h44v28" fill="#F3E7CF"/>
    </g>
    <g fill="none" stroke="#FFC42E" stroke-width="4" stroke-linecap="round">
      <path d="M202 22c8-8 14 8 22 0M216 36c8-8 14 8 22 0M334 10c6-6 10 6 16 0"/>
    </g>
    <path d="M390 30l-8 11h5l-1 8 10-13h-6z" fill="#17212B"/>
    <circle cx="100" cy="26" r="4" fill="#17212B"/><circle cx="128" cy="40" r="3" fill="#17212B"/><circle cx="250" cy="24" r="4" fill="#17212B"/>
  </svg>`;
}

export const ART = {
  token: `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="#17212B"/><path d="M9.3 3.2 5.5 8.5h2.4l-.4 4.3 4-5.6H9z" fill="#FFC42E"/></svg>`,
  basket: `<svg viewBox="0 0 48 40" aria-hidden="true"><path d="M8 13h32l-4 24H12z" fill="#FFC42E" stroke="#17212B" stroke-width="3.4" stroke-linejoin="round"/><path d="M4 13h40" stroke="#17212B" stroke-width="3.6" stroke-linecap="round"/><path d="M18 13l4-7M30 13l-4-7" stroke="#17212B" stroke-width="2.8" stroke-linecap="round"/></svg>`,
  hero: heroArt,
  region: regionArt,
};

// ---------- Progress store (localStorage, versioned, safe on bad data) ----------
const KEY = 'hitungkilat.v1';
const TIER_IDS = ['SD', 'SMP', 'SMA'];
const MISSION_IDS = ['1', '2', '3', 'special'];
const freshState = () => ({ v: 1, sound: true, xp: 0, bestScore: 0, progress: {}, stats: {} });

function cleanState(d) {
  const s = freshState();
  if (!d || typeof d !== 'object' || d.v !== 1) return s;
  s.sound = typeof d.sound === 'boolean' ? d.sound : true;
  s.xp = Number.isFinite(d.xp) && d.xp >= 0 ? Math.floor(d.xp) : 0;
  s.bestScore = Number.isFinite(d.bestScore) && d.bestScore >= 0 ? Math.floor(d.bestScore) : 0;
  if (d.progress && typeof d.progress === 'object') {
    for (const t of TIER_IDS) {
      const tp = d.progress[t];
      if (!tp || typeof tp !== 'object') continue;
      for (const id of MISSION_IDS) {
        const m = tp[id];
        if (!m || typeof m !== 'object') continue;
        const stars = Number.isInteger(m.stars) ? clamp(m.stars, 0, 3) : 0;
        const score = Number.isFinite(m.score) && m.score > 0 ? Math.floor(m.score) : 0;
        if (stars > 0 || score > 0) (s.progress[t] ||= {})[id] = { stars, score };
      }
    }
  }
  if (d.stats && typeof d.stats === 'object') {
    for (const [k, v] of Object.entries(d.stats)) {
      if (v && typeof v === 'object') s.stats[k] = { solved: Math.max(0, Math.floor(v.solved) || 0), misses: Math.max(0, Math.floor(v.misses) || 0) };
    }
  }
  return s;
}

let state;
try { state = cleanState(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { state = freshState(); }

export const store = {
  get state() { return state; },
  save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: progress stays in memory */ } },
  setSound(on) { state.sound = !!on; this.save(); },
  mission(tier, id) { return state.progress[tier]?.[id] || { stars: 0, score: 0 }; },
  done(tier, id) { return this.mission(tier, id).stars > 0; },
  unlocked(tier, id) {
    if (id === '1') return true;
    if (id === '2') return this.done(tier, '1');
    if (id === '3') return this.done(tier, '2');
    return ['1', '2', '3'].every((m) => this.done(tier, m));
  },
  recordRound(type, ok) {
    const s = (state.stats[type] ||= { solved: 0, misses: 0 });
    if (ok) s.solved++; else s.misses++;
  },
  addXp(n) { state.xp += Math.max(0, Math.floor(n)); },
  completeMission(tier, id, { stars, score }) {
    const prev = this.mission(tier, id);
    const next = { stars: Math.max(prev.stars, stars), score: Math.max(prev.score, score) };
    (state.progress[tier] ||= {})[id] = next;
    state.bestScore = Math.max(state.bestScore, score);
    this.save();
    return next;
  },
  reset() {
    state = freshState();
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
    this.save();
  },
};

// ---------- Sound (Web Audio API, no audio files) ----------
let ac = null;
export function unlockAudio() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ac = new AC();
  }
  if (ac && ac.state === 'suspended') ac.resume();
}
function beep(freq, dur, { type = 'triangle', vol = 0.12, at = 0, to = null } = {}) {
  if (!ac || !state.sound) return;
  try {
    const t0 = ac.currentTime + at;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(ac.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.03);
  } catch { /* audio is optional */ }
}
export const sfx = {
  tap() { beep(170, 0.05, { type: 'square', vol: 0.045, to: 130 }); },
  select() { beep(540, 0.05, { type: 'triangle', vol: 0.07 }); },
  click() { beep(320, 0.05, { type: 'triangle', vol: 0.09 }); },
  correct(combo = 0) {
    const base = 523.25 * Math.pow(2, Math.min(combo, 4) / 12);
    [0, 4, 7].forEach((s, i) => beep(base * Math.pow(2, s / 12), 0.15, { at: i * 0.065, vol: 0.12 }));
  },
  wrong() { beep(185, 0.22, { type: 'sawtooth', vol: 0.08, to: 95 }); },
  star(i = 0) { beep(880 * Math.pow(2, i / 6), 0.22, { type: 'sine', vol: 0.12 }); },
  win() { [[523, 0], [659, 0.1], [784, 0.2], [1047, 0.33]].forEach(([f, t]) => beep(f, 0.3, { at: t, vol: 0.12 })); },
  fail() { [[220, 0], [185, 0.14], [131, 0.28]].forEach(([f, t]) => beep(f, 0.26, { type: 'triangle', at: t, vol: 0.1 })); },
};
