// Curriculum, mission engine, and screens (menu, map, play, result).
import { h, nf, ICO, ART, store, sfx, unlockAudio } from './core.js';
import { ROUNDS } from './rounds.js';

const TIERS = {
  SD: {
    name: 'Number Starter', region: 'Gudang Persediaan',
    missions: {
      '1': { title: 'Bongkar Pagi', level: 1, diff: 'Easy', rounds: ['bagi', 'pola', 'bagi', 'pola', 'bagi'] },
      '2': { title: 'Jalur Rapat', level: 2, diff: 'Normal', rounds: ['pola', 'bagi', 'pola', 'bagi', 'pola'] },
      '3': { title: 'Kirim Kilat', level: 3, diff: 'Advanced', rounds: ['bagi', 'pola', 'bagi', 'pola', 'bagi'] },
      'special': { title: 'Tantangan Kilat', level: 3, diff: 'Kilat', rounds: ['bagi', 'pola', 'bagi', 'pola', 'bagi', 'pola'], sprint: true },
    },
  },
  SMP: {
    name: 'Number Explorer', region: 'Instalasi Air',
    missions: {
      '1': { title: 'Keran Pertama', level: 1, diff: 'Easy', rounds: ['takaran', 'campuran', 'takaran', 'campuran', 'takaran'] },
      '2': { title: 'Adukan Pas', level: 2, diff: 'Normal', rounds: ['campuran', 'takaran', 'campuran', 'takaran', 'campuran'] },
      '3': { title: 'Aliran Penuh', level: 3, diff: 'Advanced', rounds: ['takaran', 'campuran', 'takaran', 'campuran', 'takaran'] },
      'special': { title: 'Tantangan Kilat', level: 3, diff: 'Kilat', rounds: ['takaran', 'campuran', 'takaran', 'campuran', 'takaran', 'campuran'], sprint: true },
    },
  },
  SMA: {
    name: 'Number Strategist', region: 'Reaktor Energi',
    missions: {
      '1': { title: 'Percikan Awal', level: 1, diff: 'Easy', rounds: ['sistem', 'fungsi', 'sistem', 'fungsi', 'sistem'] },
      '2': { title: 'Suhu Inti', level: 2, diff: 'Normal', rounds: ['fungsi', 'sistem', 'fungsi', 'sistem', 'fungsi'] },
      '3': { title: 'Nyalakan Reaktor', level: 3, diff: 'Advanced', rounds: ['sistem', 'fungsi', 'sistem', 'fungsi', 'sistem'] },
      'special': { title: 'Tantangan Kilat', level: 3, diff: 'Kilat', rounds: ['sistem', 'fungsi', 'sistem', 'fungsi', 'sistem', 'fungsi'], sprint: true },
    },
  },
};
const TIER_LIST = ['SD', 'SMP', 'SMA'];
const MISSION_ORDER = ['1', '2', '3', 'special'];
const NEXT = { '1': '2', '2': '3', '3': 'special' };

const multFor = (combo) => Math.min(2, 1 + 0.25 * combo);
const roundSeconds = (level) => [0, 40, 34, 28][level];

const appEl = document.querySelector('#app');
let cleanup = null;
const QA = new URLSearchParams(location.search).has('qa');
const dbg = QA ? (window.__hk = {}) : null;

function go(build) {
  if (typeof cleanup === 'function') { try { cleanup(); } catch { /* ignore */ } }
  cleanup = null;
  appEl.replaceChildren();
  cleanup = build(appEl) || null;
  window.scrollTo(0, 0);
}

// ---------------- Guide dialog ----------------
function openGuide(afterReset) {
  let resetTimer = 0;
  const resetBtn = h('button', { type: 'button', class: 'btn btn-danger', onClick: () => {
    if (resetBtn.dataset.armed === '1') {
      store.reset();
      resetBtn.textContent = 'Progres dihapus';
      resetBtn.disabled = true;
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => { if (dlg.open) dlg.close(); afterReset?.(); }, 500);
      return;
    }
    resetBtn.dataset.armed = '1';
    resetBtn.textContent = 'Tekan lagi untuk hapus progres';
    clearTimeout(resetTimer);
    resetTimer = setTimeout(() => { resetBtn.dataset.armed = '0'; resetBtn.textContent = 'Atur ulang progres'; }, 3200);
  } }, 'Atur ulang progres');
  const dlg = h('dialog', { class: 'modal' },
    h('h2', {}, 'Cara Main'),
    h('ol', { class: 'guide-list' },
      h('li', {}, 'Pilih jenjang, lalu pilih misi di peta. Misi berikutnya terbuka setelah misi sebelumnya selesai.'),
      h('li', {}, 'Selesaikan tiap ronde sesuai perintah. Tombol Petunjuk: tekanan pertama memberi petunjuk, tekanan kedua menampilkan jawaban.'),
      h('li', {}, 'Salah membuat 1 sekring hilang. Sekring habis membuat misi gagal (3 di SD, 4 di SMP dan SMA).'),
      h('li', {}, 'Skor makin besar jika ronde selesai saat meter Kilat masih penuh dan tanpa salah.'),
      h('li', {}, 'Bintang: ★ selesai, ★★ salah paling banyak 1 kali, ★★★ tanpa salah.')),
    h('div', { class: 'modal-actions' },
      resetBtn,
      h('button', { type: 'button', class: 'btn btn-primary', onClick: () => dlg.close() }, 'Tutup')));
  dlg.addEventListener('close', () => { clearTimeout(resetTimer); dlg.remove(); });
  document.body.append(dlg);
  dlg.showModal();
}

// ---------------- Menu ----------------
function renderMenu(root) {
  if (dbg) { dbg.screen = 'menu'; dbg.answer = null; }
  let sel = 'SD';
  const meta = { SD: 'Number Starter', SMP: 'Number Explorer', SMA: 'Number Strategist' };

  const soundLabel = h('span', {});
  const soundIco = h('span', { class: 'tool-ico', html: ICO.speakerOn });
  const soundBtn = h('button', { type: 'button', class: 'tool', id: 'sound', onClick: () => {
    store.setSound(!store.state.sound);
    if (store.state.sound) { unlockAudio(); sfx.click(); }
    paintSound();
  } }, soundIco, soundLabel);
  const paintSound = () => {
    const on = store.state.sound;
    soundIco.innerHTML = on ? ICO.speakerOn : ICO.speakerOff;
    soundLabel.textContent = on ? 'Suara nyala' : 'Suara mati';
    soundBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
  };
  paintSound();

  const guideBtn = h('button', { type: 'button', class: 'tool', id: 'guide', onClick: () => { sfx.click(); openGuide(() => go((r) => renderMenu(r))); } }, 'Panduan');

  const tierBtns = TIER_LIST.map((t) => h('button', {
    type: 'button', class: 'tier-btn' + (t === sel ? ' on' : ''), 'data-tier': t, 'aria-pressed': t === sel ? 'true' : 'false',
    onClick: () => {
      sel = t;
      tierBtns.forEach((b) => { const on = b.dataset.tier === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      sfx.select();
    },
  }, h('b', {}, t), h('span', {}, meta[t])));

  const screen = h('div', { class: 'screen menu' },
    h('header', { class: 'menu-head' }, h('div', { class: 'menu-tools' }, soundBtn, guideBtn)),
    h('main', { class: 'menu-main' },
      h('div', { class: 'hero', html: ART.hero() }),
      h('div', { class: 'menu-panel' },
        h('h1', { class: 'logo', 'aria-label': 'Hitung Kilat' }, h('span', { class: 'logo-a' }, 'HITUNG'), h('span', { class: 'logo-b' }, 'KILAT')),
        h('p', { class: 'tagline' }, 'Misi Cepat, Nalar Tepat.'),
        h('div', { class: 'tiers', role: 'group', 'aria-label': 'Pilih jenjang' }, tierBtns),
        h('button', { type: 'button', class: 'btn btn-primary btn-start', id: 'start', onClick: () => { sfx.click(); go((r) => renderMap(r, sel)); } }, 'Mulai Bermain'))));
  root.replaceChildren(screen);
}

// ---------------- Map ----------------
function renderMap(root, tierId) {
  const tier = TIERS[tierId];
  if (dbg) { dbg.screen = 'map'; dbg.tier = tierId; dbg.missionId = null; dbg.answer = null; }
  const tickets = MISSION_ORDER.map((id) => {
    const m = tier.missions[id];
    const unlocked = store.unlocked(tierId, id);
    const prog = store.mission(tierId, id);
    const special = id === 'special';
    const sub = !unlocked
      ? (special ? 'Selesaikan 3 misi dulu' : 'Terkunci, selesaikan misi sebelumnya')
      : special ? `${m.rounds.length} ronde cepat` : `${m.diff} · Skor ${prog.score ? nf(prog.score) : '-'}`;
    const right = unlocked
      ? h('span', { class: 't-stars', 'aria-hidden': 'true' }, [0, 1, 2].map((i) => h('span', { class: 't-star', html: ICO.star(i < prog.stars) })))
      : h('span', { class: 't-lock', html: ICO.lock });
    return h('button', {
      type: 'button', class: 'ticket' + (special ? ' special' : '') + (unlocked ? '' : ' locked'), disabled: !unlocked,
      'aria-label': unlocked ? `${m.title}. ${sub}. Bintang ${prog.stars} dari 3` : `${m.title}. ${sub}`,
      onClick: () => { sfx.click(); go((r) => renderPlay(r, tierId, id)); },
    },
    h('span', { class: 't-stamp', 'aria-hidden': 'true', html: special ? ICO.bolt : `0${id}` }),
    h('span', { class: 't-main' }, h('b', {}, m.title), h('small', {}, sub)),
    right);
  });

  const screen = h('div', { class: 'screen map' },
    h('header', { class: 'map-head' },
      h('button', { type: 'button', class: 'hud-back', 'aria-label': 'Kembali ke menu', html: ICO.back, onClick: () => { sfx.click(); go((r) => renderMenu(r)); } }),
      h('div', { class: 'map-titles' }, h('span', { class: 'tier-chip' }, `${tierId} · ${tier.name}`), h('h1', {}, tier.region)),
      h('div', { class: 'xp-badge' }, h('small', {}, 'XP'), h('b', {}, nf(store.state.xp)))),
    h('div', { class: 'region', html: ART.region(tierId) }),
    h('main', { class: 'map-main' },
      h('div', { class: 'route' }, tickets),
      h('p', { class: 'map-note' }, 'Bintang: ★ selesai · ★★ salah paling banyak 1 · ★★★ tanpa salah')));
  root.replaceChildren(screen);
}

// ---------------- Play ----------------
function renderPlay(root, tierId, missionId) {
  const tier = TIERS[tierId];
  const mission = tier.missions[missionId];
  // Soal dalam satu misi tidak boleh duplikat: buat ulang ronde yang sama
  // persis dengan ronde sebelumnya di misi ini (dibatasi supaya tidak macet).
  const seenRounds = new Set();
  const rounds = mission.rounds.map((type) => {
    let round = ROUNDS[type].make(mission.level);
    for (let tries = 0; tries < 25 && seenRounds.has(round.prompt + '|' + round.explain); tries++) {
      round = ROUNDS[type].make(mission.level);
    }
    seenRounds.add(round.prompt + '|' + round.explain);
    return round;
  });
  // SMP dan SMA lebih longgar: meter Kilat lebih lambat, sekring lebih banyak.
  const limitSec = roundSeconds(mission.level) * (mission.sprint ? 0.8 : 1) * (tierId === 'SD' ? 1 : 1.5);
  const maxFuses = tierId === 'SD' ? 3 : 4;

  let roundIdx = 0, score = 0, combo = 0, maxCombo = 0, fuses = maxFuses, mistakesRound = 0, hintPresses = 0;
  let locked = false, over = false, round = null, raf = 0, timer = null, kilat = 100, xpGain = 0;
  const log = [];
  const timers = [];
  if (dbg) { dbg.screen = 'play'; dbg.tier = tierId; dbg.missionId = missionId; dbg.rounds = rounds.length; dbg.score = 0; }

  const hudSub = h('small', {});
  const hudScoreNum = h('b', {}, '0');
  const fuseEls = Array.from({ length: maxFuses }, () => h('span', { class: 'fuse-ico', html: ICO.fuse }));
  const kilatFill = h('div', { class: 'kilat-fill' });
  const kilatTrack = h('div', { class: 'kilat-track', role: 'meter', 'aria-label': 'Meter kilat', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '100' }, kilatFill);
  const comboEl = h('span', { class: 'combo off' }, '×1');
  const stage = h('div', { class: 'stage', id: 'stage' });
  const feedback = h('div', { class: 'feedback', hidden: true, role: 'status', 'aria-live': 'polite' });
  const hudBack = h('button', { type: 'button', class: 'hud-back', 'aria-label': 'Keluar dari misi', html: ICO.back, onClick: () => askExit() });

  const dlg = h('dialog', { class: 'modal' },
    h('h2', {}, 'Keluar dari misi?'),
    h('p', { class: 'modal-text' }, 'Skor dan bintang misi ini tidak disimpan.'),
    h('div', { class: 'modal-actions' },
      h('button', { type: 'button', class: 'btn btn-primary', onClick: () => dlg.close() }, 'Lanjut Main'),
      h('button', { type: 'button', class: 'btn btn-ink', onClick: () => { dlg.close(); leave(); } }, 'Keluar')));

  const playEl = h('div', { class: 'screen play' },
    h('div', { class: 'play-inner' },
      h('header', { class: 'hud' },
        hudBack,
        h('div', { class: 'hud-meta' }, h('h1', { class: 'hud-title' }, mission.title), hudSub),
        h('div', { class: 'hud-right' },
          h('div', { class: 'fuses', role: 'img', 'aria-label': 'Sekring tersisa' }, fuseEls),
          h('div', { class: 'hud-score' }, h('small', {}, 'SKOR'), hudScoreNum))),
      h('div', { class: 'kilat-row' }, h('span', { class: 'kilat-label' }, 'Kilat'), kilatTrack, comboEl),
      h('main', { class: 'stage-wrap' }, stage)),
    feedback,
    dlg);

  // --- Timer: "Kilat" drains per round, stops at 0 (no fuse loss, only less bonus) ---
  function paintKilat() {
    kilatFill.style.width = `${kilat}%`;
    kilatTrack.setAttribute('aria-valuenow', String(Math.round(kilat)));
    kilatTrack.classList.toggle('low', kilat < 25);
  }
  function tick() {
    if (!timer || timer.paused || locked || over) return;
    const e = timer.elapsed + (performance.now() - timer.start);
    kilat = Math.max(0, Math.min(100, 100 * (1 - e / timer.limit)));
    paintKilat();
    if (kilat > 0) raf = requestAnimationFrame(tick);
  }
  function startTimer() {
    timer = { limit: limitSec * 1000, elapsed: 0, start: performance.now(), paused: false };
    kilat = 100; paintKilat();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
  }
  function pauseTimer() {
    if (!timer || timer.paused) return;
    timer.elapsed += performance.now() - timer.start;
    timer.paused = true;
    cancelAnimationFrame(raf);
  }
  function resumeTimer() {
    if (!timer || !timer.paused || locked || over) return;
    timer.paused = false;
    timer.start = performance.now();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
  }

  const onVis = () => {
    if (document.hidden) { if (!dlg.open) pauseTimer(); }
    else if (!dlg.open && feedback.hidden) resumeTimer();
  };
  document.addEventListener('visibilitychange', onVis);

  function paintFuses() { fuseEls.forEach((el, i) => el.classList.toggle('spent', i >= fuses)); }
  function paintCombo() {
    comboEl.textContent = `×${nf(multFor(combo))}`;
    comboEl.classList.toggle('off', combo === 0);
  }
  function paintHud() {
    hudSub.textContent = `${tierId} · ${mission.diff} · Ronde ${roundIdx + 1}/${rounds.length}`;
    hudScoreNum.textContent = nf(score);
    paintFuses(); paintCombo();
  }

  function showFeedback({ kind, title, text, extra = '', btn, onBtn }) {
    pauseTimer();
    feedback.className = `feedback ${kind}`;
    feedback.replaceChildren(
      h('div', { class: 'fb-text' }, h('b', {}, title), h('p', {}, text)),
      h('div', { class: 'fb-side' },
        extra ? h('span', { class: 'fb-extra' }, extra) : null,
        h('button', { type: 'button', class: 'btn', onClick: onBtn }, btn)));
    feedback.hidden = false;
    feedback.querySelector('button')?.focus({ preventScroll: true });
  }
  function hideFeedback() {
    if (feedback.hidden) return;
    feedback.hidden = true;
    feedback.replaceChildren();
    if (!locked && !over) resumeTimer();
  }

  function apiFor() {
    return {
      success: (payload) => onSuccess(payload),
      mistake: (extra) => onMistake(extra),
      hint: () => {
        if (locked || over) return;
        sfx.click();
        hintPresses++;
        if (hintPresses > 1) {
          showFeedback({ kind: 'neutral', title: 'Jawaban', text: round.answerText, btn: 'Tutup', onBtn: hideFeedback });
        } else {
          showFeedback({ kind: 'neutral', title: 'Petunjuk', text: round.hints.join(' '), btn: 'Tutup', onBtn: hideFeedback });
        }
      },
    };
  }

  function onSuccess(payload = {}) {
    if (locked || over) return;
    locked = true;
    stage.inert = true;
    pauseTimer();
    const speed = Math.round((50 * kilat) / 100);
    const pts = Math.round((100 + speed) * multFor(combo));
    score += pts;
    const xp = 10 + Math.round(kilat / 10);
    xpGain += xp;
    store.addXp(xp);
    store.recordRound(round.type, true);
    combo++;
    maxCombo = Math.max(maxCombo, combo);
    if (dbg) dbg.score = score;
    const explain = payload.explain || round.explain;
    log.push({ concept: round.concept, explain });
    paintHud();
    sfx.correct(combo);
    const last = roundIdx === rounds.length - 1;
    showFeedback({ kind: 'good', title: 'Tepat!', text: explain, extra: `+${nf(pts)}`, btn: last ? 'Lihat Hasil' : 'Lanjut', onBtn: next });
  }

  function onMistake(extra) {
    if (locked || over) return;
    mistakesRound++;
    fuses--;
    combo = 0;
    store.recordRound(round.type, false);
    paintHud();
    sfx.wrong();
    if (fuses <= 0) {
      locked = true;
      stage.inert = true;
      pauseTimer();
      timers.push(setTimeout(() => { sfx.fail(); finish(false); }, 450));
      return;
    }
    const hint = round.hints[Math.min(mistakesRound - 1, round.hints.length - 1)];
    showFeedback({ kind: 'bad', title: 'Belum tepat', text: (extra ? `${extra} ` : '') + hint, btn: 'Mengerti', onBtn: hideFeedback });
  }

  function startRound() {
    if (over) return;
    locked = false;
    mistakesRound = 0;
    hintPresses = 0;
    feedback.hidden = true;
    feedback.replaceChildren();
    stage.inert = false;
    stage.replaceChildren();
    stage.scrollTop = 0;
    round = rounds[roundIdx];
    paintHud();
    if (dbg) { dbg.type = round.type; dbg.answer = round.solution; dbg.round = roundIdx; dbg.prompt = round.prompt; dbg.explain = round.explain; }
    startTimer();
    round.render(stage, apiFor());
  }

  function next() {
    roundIdx++;
    if (roundIdx >= rounds.length) finish(true);
    else startRound();
  }

  function finish(done) {
    if (over) return;
    over = true; locked = true;
    stopAll();
    let stars = 0;
    if (done) {
      const lost = maxFuses - fuses;
      stars = lost === 0 ? 3 : lost === 1 ? 2 : 1;
      xpGain += 25;
      store.addXp(25);
      store.completeMission(tierId, missionId, { stars, score });
      sfx.win();
    }
    const data = { tierId, missionId, done, stars, score, maxCombo, xpGain, log };
    go((r) => renderResult(r, data));
  }

  function leave() {
    over = true;
    stopAll();
    go((r) => renderMap(r, tierId));
  }

  function askExit() {
    if (over) return;
    pauseTimer();
    sfx.click();
    if (!dlg.open) dlg.showModal();
  }
  dlg.addEventListener('close', () => {
    if (!over && !locked && feedback.hidden) resumeTimer();
  });

  function stopAll() {
    cancelAnimationFrame(raf);
    timer = null;
    timers.forEach(clearTimeout);
    document.removeEventListener('visibilitychange', onVis);
    if (dlg.open) dlg.close();
  }

  root.replaceChildren(playEl);
  startRound();
  return stopAll;
}

// ---------------- Result ----------------
function renderResult(root, d) {
  const tier = TIERS[d.tierId];
  const mission = tier.missions[d.missionId];
  if (dbg) { dbg.screen = 'result'; dbg.answer = null; dbg.done = d.done; dbg.stars = d.stars; }

  const starsRow = h('div', { class: 'big-stars', 'aria-label': `${d.stars} dari 3 bintang` },
    [0, 1, 2].map((i) => h('span', { class: 'big-star' + (i < d.stars ? ' on' : ''), style: { animationDelay: `${0.14 + Math.max(i, 0) * 0.14}s` }, html: ICO.star(i < d.stars) })));
  if (d.done) [0, 1, 2].forEach((i) => { if (i < d.stars) setTimeout(() => sfx.star(i), 240 + i * 140); });

  const stats = h('div', { class: 'result-stats' },
    h('div', {}, h('small', {}, 'SKOR'), h('b', {}, nf(d.score))),
    h('div', {}, h('small', {}, 'XP'), h('b', {}, `+${nf(d.xpGain)}`)),
    h('div', {}, h('small', {}, 'COMBO'), h('b', {}, d.maxCombo)));

  const actions = h('div', { class: 'result-actions' });
  if (d.done && NEXT[d.missionId]) {
    const nid = NEXT[d.missionId];
    actions.append(h('button', { type: 'button', class: 'btn btn-primary', onClick: () => { sfx.click(); go((r) => renderPlay(r, d.tierId, nid)); } }, 'Misi Berikutnya'));
  }
  if (!d.done) actions.append(h('button', { type: 'button', class: 'btn btn-primary', onClick: () => { sfx.click(); go((r) => renderPlay(r, d.tierId, d.missionId)); } }, 'Coba Lagi'));
  actions.append(h('button', { type: 'button', class: 'btn', onClick: () => { sfx.click(); go((r) => renderMap(r, d.tierId)); } }, 'Kembali ke Peta'));

  const sub = d.done
    ? (d.stars === 3 ? 'Tanpa salah. Nalar tepat!' : d.stars === 2 ? 'Bagus. Salah paling banyak 1 kali.' : 'Misi tuntas. Ulangi untuk bintang lebih banyak.')
    : 'Sekring habis. Coba misi ini lagi.';

  const learn = d.done ? h('section', { class: 'learn' },
    h('h2', {}, 'Yang kamu latih'),
    h('ul', {}, d.log.map((it) => h('li', {}, h('b', {}, it.concept), h('span', {}, it.explain))))) : null;

  const screen = h('div', { class: 'screen result' + (d.done ? '' : ' failed') },
    h('main', { class: 'result-main' },
      h('span', { class: 'tier-chip' }, `${d.tierId} · ${mission.title}`),
      h('h1', {}, d.done ? 'Misi Selesai!' : 'Sekring Habis'),
      h('p', { class: 'result-sub' }, sub),
      d.done ? starsRow : null,
      d.done ? h('p', { class: 'map-note' }, '★ selesai · ★★ salah ≤ 1 · ★★★ tanpa salah') : null,
      stats,
      learn,
      actions));
  root.replaceChildren(screen);
}

// ---------------- Boot ----------------
if (typeof window !== 'undefined' && appEl) {
  window.addEventListener('pointerdown', () => unlockAudio(), { capture: true });
  window.addEventListener('keydown', () => unlockAudio(), { capture: true });
  go(renderMenu);
}
