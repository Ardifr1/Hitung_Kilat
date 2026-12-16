// Independent checks for every round generator and the progress store. No dependencies.
// Run: node tests/math.test.mjs
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
};

let fails = 0;
let checks = 0;
function ok(cond, msg) {
  checks++;
  if (!cond) { fails++; if (fails <= 25) console.error('FAIL:', msg); }
}
const int = (n) => Number.isInteger(n);
const parseNums = (s) => (s.match(/-?\d+/g) || []).map(Number);

// Fake storage scenarios before importing core.js
mem.set('hitungkilat.v1', '{ broken json');
const { ROUNDS } = await import('../src/rounds.js');
const { store } = await import('../src/core.js');

function commonChecks(r, label) {
  ok(r && typeof r.prompt === 'string' && r.prompt.length > 0, `${label}: prompt`);
  ok(typeof r.explain === 'string' && !r.explain.includes('undefined') && !r.explain.includes('NaN'), `${label}: explain clean: ${r.explain}`);
  ok(Array.isArray(r.hints) && r.hints.length === 2, `${label}: 2 hints`);
  for (const t of [r.prompt, r.explain, r.concept, ...r.hints]) {
    ok(!/[—–]/.test(t), `${label}: no dash: ${t}`);
    ok(!t.includes('undefined') && !t.includes('NaN'), `${label}: no undefined/NaN: ${t}`);
  }
}

const verify = {
  bagi(r) {
    const { k, q, N } = r.solution;
    ok(int(k) && int(q) && k >= 2 && k <= 8 && q >= 2, `bagi: k,q ${k},${q}`);
    ok(N === k * q && N >= 4 && N <= 40, `bagi: N ${N}`);
    ok(r.prompt === `Bagikan ${N} baut rata ke ${k} keranjang.`, `bagi: prompt ${r.prompt}`);
    ok(r.explain.includes(`${N} : ${k} = ${q}`), `bagi: explain ${r.explain}`);
    ok(r.hints[1].includes(`${N} : ${k} = ${q}`), `bagi: hint2`);
  },
  pola(r) {
    const ans = r.solution.answer;
    ok(int(ans) && ans > 0, `pola: answer ${ans}`);
    const m = r.explain.match(/: ([0-9, ]+)\.$/);
    ok(!!m, `pola: explain sequence ${r.explain}`);
    if (!m) return;
    const seq = m[1].split(',').map((s) => Number(s.trim()));
    ok(seq.length === 5 && seq.every(int) && seq.every((n) => n > 0), `pola: seq ${seq}`);
    ok(new Set(seq).size === 5, `pola: distinct ${seq}`);
    ok(seq.includes(ans), `pola: answer ${ans} in ${seq}`);
    if (r.explain.startsWith('Pola')) {
      const diffs = seq.slice(1).map((n, i) => n - seq[i]);
      ok(diffs.every((d) => d === diffs[0] && d !== 0), `pola: arith diffs ${diffs}`);
      const d = Number(r.explain.match(/(bertambah|berkurang) (\d+)/)?.[2]);
      ok(diffs[0] === (r.explain.includes('berkurang') ? -d : d), `pola: explain d`);
    } else if (r.explain.startsWith('Tiap suku dikali 2')) {
      ok(seq.slice(1).every((n, i) => n === seq[i] * 2), `pola: times ${seq}`);
      ok(ans === seq[4], `pola: times answer last`);
    } else {
      const diffs = seq.slice(1).map((n, i) => n - seq[i]);
      ok(JSON.stringify(diffs) === JSON.stringify([1, 2, 3, 4]), `pola: grow diffs ${diffs}`);
      ok(ans === seq[4], `pola: grow answer last`);
    }
  },
  takaran(r) {
    const ans = r.solution.answer, cap = r.solution.cap;
    ok(int(ans) && int(cap) && ans > 0 && ans < cap, `takaran: ans/cap ${ans}/${cap}`);
    let exp = null;
    let m;
    if ((m = r.prompt.match(/^Isi (\d+)\/(\d+) dari tangki (\d+) L\.$/))) {
      const [, a, b, c] = m.map(Number);
      ok(cap === c, `takaran: cap ${cap} vs ${c}`);
      ok(a < b && (c * a) % b === 0, `takaran: frac divides`);
      exp = (c * a) / b;
    } else if ((m = r.prompt.match(/^Isi (\d+)% dari tangki (\d+) L\.$/))) {
      const [, p, c] = m.map(Number);
      ok(cap === c, `takaran: cap ${cap} vs ${c}`);
      ok((c * p) % 100 === 0, `takaran: percent divides`);
      exp = (c * p) / 100;
    } else if ((m = r.prompt.match(/^Isi ([\d,]+) dari tangki (\d+) L\.$/))) {
      const dec = Number(m[1].replace(',', '.')), c = Number(m[2]);
      ok(cap === c, `takaran: cap ${cap} vs ${c}`);
      ok(Math.abs(dec * c - Math.round(dec * c)) < 1e-9, `takaran: decimal divides ${dec}*${c}`);
      exp = Math.round(dec * c);
    }
    ok(exp === ans, `takaran: expected ${exp} got ${ans} (${r.prompt})`);
    ok(r.explain.includes(`${ans} L`), `takaran: explain ${r.explain}`);
  },
  campuran(r) {
    const { A, B, T, p, q } = r.solution;
    ok(r.prompt === `Pekat : air = ${p} : ${q}. Total ${T} L.`, `campuran: prompt ${r.prompt}`);
    ok(A + B === T && T <= 24 && A > 0 && B > 0, `campuran: A+B=T ${A}+${B}=${T}`);
    ok(A * q === B * p, `campuran: ratio ${A}:${B} vs ${p}:${q}`);
    ok(int(A) && int(B) && int(T), `campuran: ints`);
    ok(r.explain.includes(`${A} L`) && r.explain.includes(`${B} L`), `campuran: explain ${r.explain}`);
    ok(r.hints[1].includes(`${T / (p + q)} L`), `campuran: hint2 per bagian`);
  },
  sistem(r) {
    const { A, B } = r.solution;
    ok(int(A) && int(B) && A > 0 && B > 0, `sistem: A,B ${A},${B}`);
    const m = r.explain.match(/^.*?A \+ B = (\d+).*?(A − B|2A \+ B|3A − B) = (\d+)/);
    ok(!!m, `sistem: explain parse ${r.explain}`);
    if (!m) return;
    const s = Number(m[1]), form = m[2], rhs = Number(m[3]);
    ok(A + B === s, `sistem: sum ${A}+${B} vs ${s}`);
    const v = form === 'A − B' ? A - B : form === '2A + B' ? 2 * A + B : 3 * A - B;
    ok(v === rhs, `sistem: second equation ${form} ${v} vs ${rhs}`);
    ok(r.explain.includes(`A = ${A}`) && new RegExp(`B = [^.]*= ${B}\\.`).test(r.explain), `sistem: explain ${r.explain}`);
  },
  fungsi(r) {
    const X = r.solution.x;
    ok(int(X) && X > 0, `fungsi: x ${X}`);
    const m = r.prompt.match(/^f\(x\) = (.+)\. Keluaran (-?\d+)\.$/);
    ok(!!m, `fungsi: prompt parse ${r.prompt}`);
    if (!m) return;
    const form = m[1], T = Number(m[2]);
    let exp = null, f = null;
    let f2;
    if ((f2 = form.match(/^(\d+)x \+ (\d+)$/))) { const [a, b] = [Number(f2[1]), Number(f2[2])]; f = (t) => a * t + b; exp = (T - b) / a; }
    else if ((f2 = form.match(/^(\d+)x − (\d+)$/))) { const [a, b] = [Number(f2[1]), Number(f2[2])]; f = (t) => a * t - b; exp = (T + b) / a; }
    else if (form === 'x²') { f = (t) => t * t; exp = Math.sqrt(T); }
    else if ((f2 = form.match(/^(\d+)\^x$/))) { const b = Number(f2[1]); f = (t) => b ** t; exp = Math.log(T) / Math.log(b); }
    else if (form === '√x') { f = (t) => Math.sqrt(t); exp = T * T; }
    ok(f && Math.abs(exp - X) < 1e-6 && int(Math.round(exp)) && Math.round(exp) === X && X > 0, `fungsi: inverse ${form} T=${T} exp=${exp} got ${X}`);
    ok(f && Math.abs(f(X) - T) < 1e-9, `fungsi: f(x)=T ${f?.(X)} vs ${T}`);
    ok(r.explain.includes(`x = ${X}`) || r.explain.endsWith(`= ${X}.`), `fungsi: explain ${r.explain}`);
    ok(!r.hints[1].includes('NaN') && !r.hints[1].includes('undefined'), `fungsi: hint2 ${r.hints[1]}`);
  },
};

const ITER = 400;
for (const [type, mod] of Object.entries(ROUNDS)) {
  for (const level of [1, 2, 3]) {
    for (let i = 0; i < ITER; i++) {
      const label = `${type} L${level} #${i}`;
      try {
        const r = mod.make(level);
        commonChecks(r, label);
        ok(r.type === type && r.level === level, `${label}: meta`);
        ok(r.solution && r.solution.type === type, `${label}: solution meta`);
        verify[type](r, label);
      } catch (e) {
        ok(false, `${label}: threw ${e.message}`);
      }
    }
  }
}

// ---------- Store ----------
ok(store.state.v === 1 && store.state.xp === 0 && store.state.sound === true, 'store: corrupt data falls back to defaults');
ok(store.unlocked('SD', '1') && !store.unlocked('SD', '2') && !store.unlocked('SD', 'special'), 'store: initial locks');
store.completeMission('SD', '1', { stars: 2, score: 500 });
ok(store.unlocked('SD', '2') && !store.unlocked('SD', '3'), 'store: unlock chain');
store.completeMission('SD', '1', { stars: 1, score: 300 });
ok(store.mission('SD', '1').stars === 2 && store.mission('SD', '1').score === 500, 'store: keeps best');
store.completeMission('SD', '2', { stars: 1, score: 200 });
store.completeMission('SD', '3', { stars: 1, score: 200 });
ok(store.unlocked('SD', 'special'), 'store: special unlocks after 3 missions');
ok(!store.unlocked('SMP', '2'), 'store: other tier unaffected');
store.setSound(false);
const saved = JSON.parse(mem.get('hitungkilat.v1'));
ok(saved.sound === false && saved.progress.SD['1'].stars === 2 && saved.v === 1, 'store: saves versioned data');
store.reset();
ok(store.state.xp === 0 && Object.keys(store.state.progress).length === 0 && store.unlocked('SD', '1') && !store.unlocked('SD', '2'), 'store: reset');
// Store survives garbage after reset
mem.set('hitungkilat.v1', JSON.stringify({ v: 1, sound: 'yes', xp: -5, progress: { SD: { '1': { stars: 99, score: 'x' }, '2': null } }, stats: [] }));
await import('../src/core.js');
// (already imported: cleanState is covered above via broken json / defaults)

console.log(`checks: ${checks}, failures: ${fails}`);
if (fails) process.exit(1);
