// Six round mechanics. Each make(level) returns a round object:
// { type, level, concept, solution, prompt, hints, explain, render(stage, api) }
// api = { success(payload?), mistake(extra?), hint() }  (owned by the play screen)
import { h, ri, pick, shuffle, nf, ValueDial, ICO, ART, sfx } from './core.js';
import { mountTank3D } from './stage3d.js';

function shell(prompt, scene, controls, api) {
  return h('section', { class: 'round' },
    h('div', { class: 'prompt-row' },
      h('h2', { class: 'prompt' }, prompt),
      h('button', { type: 'button', class: 'hint-btn', onClick: () => api.hint() }, 'Petunjuk')
    ),
    h('div', { class: 'scene' }, scene),
    controls || null
  );
}

function dialControls(dial, label, onConfirm) {
  return h('div', { class: 'controls' },
    dial.el,
    h('button', { type: 'button', class: 'btn btn-primary btn-confirm', onClick: onConfirm }, label)
  );
}

// ---------------- SD: Bagi rata (tap baskets, auto checks when the tray is empty) ----------------
function makeBagi(level) {
  let k, q;
  if (level === 1) { k = ri(2, 4); q = ri(2, 5); }
  else if (level === 2) { k = ri(3, 6); q = ri(3, 6); }
  else { do { k = ri(4, 8); q = ri(3, 5); } while (k * q < 20 || k * q > 40); }
  const N = k * q;
  const prompt = `Bagikan ${N} baut rata ke ${k} keranjang.`;
  return {
    type: 'bagi', level, concept: 'Pembagian & perkalian', prompt,
    solution: { type: 'bagi', k, q, N },
    hints: [`Bagi rata artinya tiap keranjang isinya sama banyak. Caranya jumlah baut dibagi jumlah keranjang: ${N} : ${k}.`, `Hitungnya: ${N} : ${k} = ${q}. Cek balik dengan perkalian: ${k} × ${q} = ${N}. Jadi tiap keranjang ${q} baut.`],
    answerText: `Jawabannya: tiap keranjang ${q} baut (${N} : ${k} = ${q}).`,
    explain: `${N} : ${k} = ${q}. Tiap keranjang berisi ${q} baut. Periksa: ${k} × ${q} = ${N}.`,
    render(stage, api) {
      let left = N, busy = false;
      const counts = Array(k).fill(0);
      const tray = h('div', { class: 'tray' });
      const leftEl = h('span', { class: 'tray-count' });
      const baskets = [];
      const paint = (popIdx = -1) => {
        tray.replaceChildren(...Array.from({ length: left }, () => h('span', { class: 'bolt-token', html: ART.token })));
        leftEl.textContent = `Sisa ${left} baut`;
        baskets.forEach((b, i) => {
          b.querySelector('.b-count').textContent = counts[i];
          b.setAttribute('aria-label', `Keranjang ${i + 1}, isi ${counts[i]}`);
          b.classList.toggle('pop', i === popIdx);
        });
      };
      const reset = () => { left = N; counts.fill(0); paint(); };
      const tap = (i) => {
        if (left <= 0 || busy) return;
        left--; counts[i]++;
        sfx.tap();
        if (left === 0) {
          if (counts.every((c) => c === q)) { paint(i); api.success(); return; }
          busy = true;
          paint(i);
          api.mistake();
          setTimeout(() => { busy = false; reset(); }, 650);
        } else paint(i);
      };
      const trayBox = h('div', { class: 'tray-box' }, h('div', { class: 'tray-head' }, leftEl), tray);
      const row = h('div', { class: 'baskets', style: { gridTemplateColumns: `repeat(${Math.min(k, 4)}, minmax(0, 1fr))` } });
      for (let i = 0; i < k; i++) {
        const b = h('button', { type: 'button', class: 'basket', onClick: () => tap(i) },
          h('span', { class: 'basket-ico', html: ART.basket }),
          h('span', { class: 'b-count' }, '0'));
        baskets.push(b);
        row.append(b);
      }
      paint();
      stage.append(shell(prompt, h('div', { class: 'bagi-wrap' }, trayBox, row),
        h('p', { class: 'micro' }, 'Ketuk keranjang untuk mengisi 1 baut.'), api));
    },
  };
}

// ---------------- SD: Pola bilangan (dial + confirm) ----------------
function makePola(level) {
  let full, terms, ans, kind, d = 0;
  if (level === 1) {
    kind = 'arith';
    const a = ri(1, 12); d = ri(2, 5);
    full = [a, a + d, a + 2 * d, a + 3 * d, a + 4 * d];
    terms = [...full.slice(0, 4), null]; ans = full[4];
  } else if (level === 2) {
    kind = 'arith';
    d = pick([-6, -5, -4, -3, 3, 4, 5, 6]);
    const a = d > 0 ? ri(1, 14) : ri(2 - 4 * d, 48);
    full = [a, a + d, a + 2 * d, a + 3 * d, a + 4 * d];
    const miss = pick([2, 3]);
    terms = full.slice(); terms[miss] = null; ans = full[miss];
  } else {
    kind = pick(['grow', 'times', 'times']);
    if (kind === 'grow') { const a = ri(1, 10); full = [a, a + 1, a + 3, a + 6, a + 10]; }
    else { const a = ri(1, 4); full = [a, a * 2, a * 4, a * 8, a * 16]; }
    terms = [...full.slice(0, 4), null]; ans = full[4];
  }
  const max = Math.max(20, Math.ceil((Math.max(...full, ans) * 2) / 5) * 5);
  const prompt = 'Lanjutkan pola bilangan ini.';
  let h2, explain;
  const missIdx = terms.indexOf(null);
  if (kind === 'arith') {
    h2 = `Lihat ${full[0]} → ${full[1]}: ${d > 0 ? 'bertambah' : 'berkurang'} ${Math.abs(d)} tiap langkah. Suku sebelum yang hilang ${full[missIdx - 1]}, jadi ${full[missIdx - 1]} ${d > 0 ? '+' : '−'} ${Math.abs(d)} = ${ans}.`;
    explain = `Pola ${d > 0 ? 'bertambah' : 'berkurang'} ${Math.abs(d)}: ${full.join(', ')}.`;
  } else if (kind === 'grow') {
    h2 = `Selisihnya naik satu tiap langkah: +1, lalu +2, lalu +3, lalu +4. Suku terakhir ${full[3]} + 4 = ${ans}.`;
    explain = `Selisih naik satu: ${full.join(', ')}.`;
  } else {
    h2 = `Tiap suku dua kali suku sebelumnya. Suku terakhir ${full[3]} × 2 = ${ans}.`;
    explain = `Tiap suku dikali 2: ${full.join(', ')}.`;
  }
  return {
    type: 'pola', level, concept: 'Pola bilangan', prompt,
    solution: { type: 'pola', answer: ans },
    hints: ['Bandingkan suku yang berurutan: bertambah tetap, berkurang tetap, atau dikali? Selisihnya yang jadi kunci.', h2],
    answerText: `Jawabannya: ${ans}.`,
    explain,
    render(stage, api) {
      const seq = h('div', { class: 'seq' }, terms.map((t) => t == null
        ? h('span', { class: 'seq-card miss', 'aria-label': 'suku yang hilang' }, '?')
        : h('span', { class: 'seq-card' }, t)));
      const dial = ValueDial({ min: 0, max, step: 1, value: 0, label: 'Jawaban pola' });
      stage.append(shell(prompt, seq, dialControls(dial, 'Kunci', () => {
        if (dial.value === ans) api.success(); else api.mistake();
      }), api));
    },
  };
}

// ---------------- SMP: Takaran (fraction, decimal, percent of a tank) ----------------
const tankSvg = (cap) => `<svg viewBox="0 0 170 200" width="170" height="200" aria-hidden="true">
  <path d="M16 57h12M16 84h12M16 110h12M16 137h12" stroke="#17212B" stroke-width="3" stroke-linecap="round"/>
  <rect x="30" y="22" width="110" height="150" rx="10" fill="#F3E7CF" stroke="#17212B" stroke-width="6"/>
  <rect x="46" y="10" width="78" height="14" rx="5" fill="#17212B"/>
  <clipPath id="tkclip"><rect x="39" y="31" width="92" height="132" rx="4"/></clipPath>
  <g clip-path="url(#tkclip)">
    <rect class="tank-water" x="39" y="163" width="92" height="0" fill="#17808C"/>
    <rect class="tank-wave" x="39" y="163" width="92" height="4" fill="#F3E7CF" opacity=".4"/>
  </g>
  <text x="85" y="192" text-anchor="middle" font-family="Anton, Impact, sans-serif" font-size="19" fill="#17212B">${cap} L</text>
</svg>`;

function makeTakaran(level) {
  let kind, cap, ans, num = 0, den = 0, p = 0, dec = 0;
  const caps = shuffle([8, 10, 12, 16, 20, 24, 30, 40]);
  if (level === 1) {
    kind = 'frac';
    [num, den] = pick([[1, 2], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5]]);
    cap = caps.find((c) => (c * num) % den === 0);
  } else if (level === 2) {
    kind = pick(['percent', 'percent', 'decimal']);
    if (kind === 'percent') { p = pick([10, 20, 25, 50, 75]); cap = 20 * ri(1, 3); }
    else { dec = pick([0.2, 0.4, 0.5, 0.6, 0.8]); cap = dec === 0.5 ? 10 * ri(1, 3) : 5 * ri(2, 6); }
  } else {
    kind = pick(['percent', 'frac', 'decimal']);
    if (kind === 'percent') { p = pick([20, 25, 40, 60, 75]); cap = 20 * ri(1, 3); }
    else if (kind === 'frac') { [num, den] = pick([[1, 4], [3, 4], [2, 5], [3, 5]]); cap = caps.find((c) => c % den === 0 && c >= 12); }
    else { dec = pick([0.25, 0.5, 0.75]); cap = 20 * ri(1, 2); }
  }
  let prompt, explain, hints;
  if (kind === 'frac') {
    ans = (cap * num) / den;
    prompt = `Isi ${num}/${den} dari tangki ${cap} L.`;
    explain = `${num}/${den} × ${cap} = ${ans} L.`;
    hints = [`"dari" berarti kali. Hitung ${num}/${den} × ${cap}.`,
      cap % den === 0 ? `${cap} : ${den} = ${cap / den} L untuk 1 bagian. Ambil ${num} bagian: ${num} × ${cap / den} = ${ans} L.` : `${num} × ${cap} = ${num * cap}. Lalu bagi ${den}: ${num * cap} : ${den} = ${ans} L.`];
  } else if (kind === 'percent') {
    ans = (cap * p) / 100;
    prompt = `Isi ${p}% dari tangki ${cap} L.`;
    explain = `${p}% = ${p}/100. ${p}/100 × ${cap} = ${ans} L.`;
    hints = [`Persen berarti per seratus, jadi ${p}% = ${p}/100. Hitung ${p}/100 × ${cap}.`, `1% dari ${cap} = ${cap} : 100 = ${nf(cap / 100)} L. Kalikan ${p}: ${p} × ${nf(cap / 100)} = ${ans} L.`];
  } else {
    ans = Math.round(dec * cap);
    prompt = `Isi ${nf(dec)} dari tangki ${cap} L.`;
    explain = `${nf(dec)} × ${cap} = ${ans} L.`;
    hints = [`"dari" berarti kali. Hitung ${nf(dec)} × ${cap}.`, `0,1 dari ${cap} = ${cap} : 10 = ${nf(cap / 10)} L. ${nf(dec)} itu ${Math.round(dec * 10)} kali 0,1, jadi ${Math.round(dec * 10)} × ${nf(cap / 10)} = ${ans} L.`];
  }
  return {
    type: 'takaran', level, concept: 'Pecahan, desimal & persen', prompt,
    solution: { type: 'takaran', answer: ans, cap },
    hints, answerText: `Jawabannya: ${ans} L.`, explain,
    render(stage, api) {
      // Tangki 3D (Three.js) bila WebGL tersedia; kalau tidak, SVG 2D lama.
      const tankBox = h('div', { class: 'tank3d' });
      const scene3d = mountTank3D(tankBox, cap);
      let paint, sceneEl;
      if (scene3d) {
        tankBox.append(h('span', { class: 'tank3d-cap' }, `${cap} L`));
        paint = (v) => scene3d.setLevel(v);
        sceneEl = tankBox;
      } else {
        const tank = h('div', { class: 'tank', html: tankSvg(cap) });
        const water = tank.querySelector('.tank-water');
        const wave = tank.querySelector('.tank-wave');
        paint = (v) => {
          const hgt = (v / cap) * 132;
          water.setAttribute('y', 163 - hgt);
          water.setAttribute('height', hgt);
          wave.setAttribute('y', 163 - hgt);
        };
        sceneEl = tank;
      }
      const dial = ValueDial({ min: 0, max: cap, step: 1, value: 0, unit: 'L', label: 'Liter air yang dituang', onInput: paint });
      stage.append(shell(prompt, sceneEl, dialControls(dial, 'Tuang', () => {
        if (dial.value === ans) api.success(); else api.mistake();
      }), api));
    },
  };
}

// ---------------- SMP: Campuran (two valves, ratio and total) ----------------
function makeCampuran(level) {
  let pairs;
  if (level === 1) pairs = [[1, 2], [1, 3], [2, 1], [3, 1]];
  else if (level === 2) pairs = [[2, 3], [3, 2], [3, 5], [5, 2]];
  else pairs = [[2, 3], [3, 4], [4, 3], [3, 5]];
  const [p, q] = pick(pairs);
  let k = ri(2, 3);
  while ((p + q) * k > 18 && k > 1) k--;
  const T = (p + q) * k, A = p * k, B = q * k;
  const prompt = `Pekat : air = ${p} : ${q}. Total ${T} L.`;
  return {
    type: 'campuran', level, concept: 'Rasio & perbandingan', prompt,
    solution: { type: 'campuran', A, B, T, p, q },
    hints: [`${p} + ${q} = ${p + q} bagian. Satu bagian = total dibagi jumlah bagian: ${T} : ${p + q}.`, `1 bagian = ${T} : ${p + q} = ${k} L. Pekat ${p} × ${k} = ${A} L, air ${q} × ${k} = ${B} L.`],
    answerText: `Jawabannya: pekat ${A} L dan air ${B} L.`,
    explain: `${T} : ${p + q} = ${k} L per bagian. Pekat ${p} × ${k} = ${A} L. Air ${q} × ${k} = ${B} L.`,
    render(stage, api) {
      let a = 0, b = 0, busy = false;
      const segA = h('span', { class: 'mix-seg pekat' });
      const segB = h('span', { class: 'mix-seg air' });
      const mA = h('b', {}, '0'), mB = h('b', {}, '0'), mT = h('b', {}, '0');
      const bar = h('div', { class: 'mix-bar', role: 'img', 'aria-label': 'Perbandingan pekat dan air saat ini' }, segA, segB);
      const stats = h('div', { class: 'mix-stats' },
        h('span', {}, h('i', { class: 'dot pekat' }), 'Pekat ', mA, ' L'),
        h('span', {}, h('i', { class: 'dot air' }), 'Air ', mB, ' L'),
        h('span', {}, 'Total ', mT, ' / ', T, ' L'));
      const paint = () => {
        segA.style.width = `${(a / T) * 100}%`;
        segB.style.width = `${(b / T) * 100}%`;
        mA.textContent = a; mB.textContent = b; mT.textContent = a + b;
      };
      const reset = () => { a = 0; b = 0; paint(); };
      const add = (which) => {
        if (busy) return;
        if (which === 'a') a++; else b++;
        sfx.tap();
        paint();
        if (a + b === T) {
          if (a === A && b === B) { api.success(); return; }
          busy = true;
          api.mistake();
          setTimeout(() => { busy = false; reset(); }, 650);
        }
      };
      const controls = h('div', { class: 'controls' },
        h('div', { class: 'mix-valves' },
          h('button', { type: 'button', class: 'btn btn-confirm btn-pekat', onClick: () => add('a') }, '+ Pekat'),
          h('button', { type: 'button', class: 'btn btn-confirm btn-air', onClick: () => add('b') }, '+ Air')),
        h('button', { type: 'button', class: 'link-btn', onClick: () => { if (!busy) { reset(); sfx.select(); } } }, 'Kosongkan'));
      paint();
      stage.append(shell(prompt, h('div', { class: 'mix' }, bar, stats), controls, api));
    },
  };
}

// ---------------- SMA: Sistem reaktor (two dials, two linear equations) ----------------
function makeSistem(level) {
  let A, B, s, left2, rhs2, eq2, eq2txt;
  if (level === 1) {
    do { A = ri(3, 7); B = ri(1, 5); } while (A === B);
    if (A < B) [A, B] = [B, A];
    s = A + B; left2 = 'A − B'; rhs2 = A - B; eq2 = (x, y) => x - y; eq2txt = (x, y) => `A − B = ${x - y}`;
  } else if (level === 2) {
    A = ri(2, 7); B = ri(1, 7); s = A + B; left2 = '2A + B'; rhs2 = 2 * A + B; eq2 = (x, y) => 2 * x + y; eq2txt = (x, y) => `2A + B = ${2 * x + y}`;
  } else {
    A = ri(3, 8); B = ri(1, 5); s = A + B; left2 = '3A − B'; rhs2 = 3 * A - B; eq2 = (x, y) => 3 * x - y; eq2txt = (x, y) => `3A − B = ${3 * x - y}`;
  }
  const max = s;
  let explain, h2;
  if (level === 1) {
    explain = `A + B = ${s} dan A − B = ${rhs2}. Jumlahkan: 2A = ${s + rhs2} → A = ${A}. B = ${s} − ${A} = ${B}.`;
    h2 = `Jumlahkan kedua persamaan: 2A = ${s} + ${rhs2} = ${s + rhs2}, jadi A = ${s + rhs2} : 2 = ${A}. Lalu B = ${s} − ${A} = ${B}.`;
  } else if (level === 2) {
    explain = `Kurangi A + B = ${s} dari 2A + B = ${rhs2}: A = ${rhs2 - s}. B = ${s} − ${A} = ${B}.`;
    h2 = `Kurangi persamaan pertama dari kedua: A = ${rhs2} − ${s} = ${A}. Lalu B = ${s} − ${A} = ${B}.`;
  } else {
    explain = `Jumlahkan A + B = ${s} dan 3A − B = ${rhs2}: 4A = ${s + rhs2} → A = ${A}. B = ${s} − ${A} = ${B}.`;
    h2 = `Jumlahkan kedua persamaan: 4A = ${s} + ${rhs2} = ${s + rhs2}, jadi A = ${s + rhs2} : 4 = ${A}. Lalu B = ${s} − ${A} = ${B}.`;
  }
  return {
    type: 'sistem', level, concept: 'Sistem persamaan linear dua variabel', prompt: 'Temukan nilai A dan B.',
    solution: { type: 'sistem', A, B },
    hints: ['Ada dua persamaan dan dua yang dicari, A dan B. Hilangkan satu huruf dengan menjumlahkan atau mengurangkan kedua persamaan.', h2],
    answerText: `Jawabannya: A = ${A} dan B = ${B}.`,
    explain,
    render(stage, api) {
      const eqs = h('div', { class: 'eqs' }, h('span', { class: 'eq' }, `A + B = ${s}`), h('span', { class: 'eq' }, `${left2} = ${rhs2}`));
      const fillA = h('i', { class: 'r-fill fill-a' });
      const fillB = h('i', { class: 'r-fill fill-b' });
      const reactors = h('div', { class: 'reactors' },
        h('div', { class: 'reactor' }, h('div', { class: 'r-tube' }, fillA), h('span', { class: 'r-name' }, 'A')),
        h('div', { class: 'r-core', html: ICO.bolt }),
        h('div', { class: 'reactor' }, h('div', { class: 'r-tube' }, fillB), h('span', { class: 'r-name' }, 'B')));
      const paint = (a, b) => { fillA.style.height = `${(a / max) * 100}%`; fillB.style.height = `${(b / max) * 100}%`; };
      const dA = ValueDial({ min: 0, max, step: 1, value: 0, name: 'A', label: 'Nilai A', onInput: (v) => paint(v, dB.value) });
      const dB = ValueDial({ min: 0, max, step: 1, value: 0, name: 'B', label: 'Nilai B', onInput: (v) => paint(dA.value, v) });
      paint(0, 0);
      const controls = h('div', { class: 'controls' },
        h('div', { class: 'dial-pair' }, dA.el, dB.el),
        h('button', { type: 'button', class: 'btn btn-primary btn-confirm', onClick: () => {
          const x = dA.value, y = dB.value, bad = [];
          if (x + y !== s) bad.push(`A + B = ${x + y}, belum ${s}.`);
          if (eq2(x, y) !== rhs2) bad.push(`${eq2txt(x, y)}, belum ${rhs2}.`);
          if (!bad.length) api.success(); else api.mistake(bad.join(' '));
        } }, 'Sambung'));
      stage.append(shell('Temukan nilai A dan B.', h('div', { class: 'sistem-wrap' }, eqs, reactors), controls, api));
    },
  };
}

// ---------------- SMA: Mesin fungsi (x dial, hidden output, equation/power/root) ----------------
function makeFungsi(level) {
  let kind, f, formText, x, target, max, hints, explain;
  if (level === 1) {
    kind = 'linear';
    const a = ri(2, 3), b = ri(1, 6); x = ri(2, 7);
    formText = `${a}x + ${b}`; f = (t) => a * t + b; target = f(x); max = 12;
    hints = [`Kurangi ${b} dari ${target}, lalu bagi ${a}.`, `${a}x = ${target} − ${b} = ${target - b}. x = ${target - b} : ${a} = ${x}.`];
    explain = `${a}x + ${b} = ${target} → ${a}x = ${target - b} → x = ${x}.`;
  } else if (level === 2) {
    kind = pick(['linear', 'sq']);
    if (kind === 'linear') {
      const a = ri(2, 4); x = ri(2, 8); const b = ri(2, Math.min(8, a * x - 2));
      formText = `${a}x − ${b}`; f = (t) => a * t - b; target = f(x); max = 12;
      hints = [`Tambahkan ${b} ke ${target}, lalu bagi ${a}.`, `${a}x = ${target} + ${b} = ${target + b}. x = ${target + b} : ${a} = ${x}.`];
      explain = `${a}x − ${b} = ${target} → ${a}x = ${target + b} → x = ${x}.`;
    } else {
      x = ri(3, 8); formText = 'x²'; f = (t) => t * t; target = x * x; max = 10;
      hints = [`Cari bilangan yang dikalikan dirinya sendiri hasilnya ${target}.`, `${x} × ${x} = ${target}. Jadi x = ${x}.`];
      explain = `x² = ${target} → x = ${x}.`;
    }
  } else {
    kind = pick(['exp', 'exp', 'sqrt']);
    if (kind === 'exp') {
      const base = pick([2, 2, 3]); x = base === 2 ? ri(2, 5) : ri(2, 3);
      formText = `${base}^x`; f = (t) => base ** t; target = base ** x; max = base === 2 ? 7 : 5;
      hints = [`${base} pangkat berapa yang hasilnya ${target}?`, `${Array(x).fill(base).join(' × ')} = ${target}, jadi x = ${x}.`];
      explain = `${base}^x = ${target} → ${Array(x).fill(base).join(' × ')} = ${target} → x = ${x}.`;
    } else {
      const r = ri(3, 8); x = r * r; target = r; formText = '√x'; f = (t) => Math.sqrt(t); max = 70;
      hints = [`Kuadratkan ${target} untuk mencari x.`, `x = ${target} × ${target} = ${x}.`];
      explain = `√x = ${target} → x = ${target}² = ${x}.`;
    }
  }
  const prompt = `f(x) = ${formText}. Keluaran ${target}.`;
  return {
    type: 'fungsi', level, concept: 'Fungsi, persamaan, pangkat & akar', prompt,
    solution: { type: 'fungsi', x },
    hints, answerText: `Jawabannya: x = ${x}.`, explain,
    render(stage, api) {
      const mIn = h('b', {}, '0');
      const mOut = h('b', {}, '?');
      const outSlot = h('div', { class: 'm-slot out' }, h('small', {}, 'keluaran'), mOut);
      const machine = h('div', { class: 'machine' },
        h('div', { class: 'm-slot' }, h('small', {}, 'x ='), mIn),
        h('div', { class: 'm-core' }, h('small', {}, 'mesin'), h('b', {}, `f(x) = ${formText}`)),
        outSlot);
      const dial = ValueDial({ min: 0, max, step: 1, value: 0, label: 'Nilai x', onInput: (v) => {
        mIn.textContent = nf(v);
        if (outSlot.classList.contains('bad')) { outSlot.classList.remove('bad'); mOut.textContent = '?'; }
      } });
      stage.append(shell(prompt, machine, dialControls(dial, 'Proses', () => {
        const v = dial.value, c = f(v);
        if (c === target) { mOut.textContent = nf(target); outSlot.classList.remove('bad'); api.success(); return; }
        const shown = Number.isInteger(c) ? c : Math.round(c * 100) / 100;
        mOut.textContent = nf(shown);
        outSlot.classList.add('bad');
        api.mistake(`f(${nf(v)}) = ${nf(shown)}, belum ${nf(target)}.`);
      }), api));
    },
  };
}

export const ROUNDS = {
  bagi: { make: makeBagi },
  pola: { make: makePola },
  takaran: { make: makeTakaran },
  campuran: { make: makeCampuran },
  sistem: { make: makeSistem },
  fungsi: { make: makeFungsi },
};
