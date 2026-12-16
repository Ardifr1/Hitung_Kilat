// Browser QA for Hitung Kilat. Uses the installed Chrome + playwright-core (dev-only, in qa/).
// Run: node qa/e2e.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'qa', 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  let p = decodeURIComponent(url.pathname);
  if (p === '/') p = '/index.html';
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404).end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});
await new Promise((r) => server.listen(4173, '127.0.0.1', r));
const BASE = 'http://127.0.0.1:4173/';

const results = [];
const fails = [];
function check(name, cond, detail = '') {
  results.push({ name, pass: !!cond, detail });
  if (!cond) { fails.push(`${name}${detail ? ': ' + detail : ''}`); console.log('FAIL', name, detail); }
  else console.log('ok  ', name);
}

const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--disable-extensions'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const page = await context.newPage();
const consoleErrors = [];
const failedReq = [];
page.on('console', (m) => { if (m.type() === 'error') { const loc = m.location()?.url || ''; if (!loc || loc.startsWith(BASE)) consoleErrors.push(m.text() + ' @ ' + loc); } });
page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + e.message));
page.on('requestfailed', (r) => { if (r.url().startsWith(BASE)) failedReq.push(r.url()); });

const hk = () => page.evaluate(() => (window.__hk ? { type: __hk.type, answer: __hk.answer, screen: __hk.screen, round: __hk.round, rounds: __hk.rounds, tier: __hk.tier, missionId: __hk.missionId, done: __hk.done, stars: __hk.stars } : null));
const shot = async (name) => { await page.waitForTimeout(340); await page.screenshot({ path: path.join(SHOTS, name) }); };

async function gotoMenu() {
  await page.goto(BASE + '?qa=1');
  await page.waitForSelector('.screen.menu');
  await page.evaluate(() => document.fonts.ready);
}
async function openTier(tier) {
  await gotoMenu();
  await page.locator(`.tier-btn[data-tier="${tier}"]`).click();
  await page.getByRole('button', { name: 'Mulai Bermain' }).click();
  await page.waitForSelector('.screen.map');
}
async function setDial(nth, value) {
  await page.evaluate(({ nth, value }) => {
    const r = document.querySelectorAll('.dial input[type=range]')[nth];
    r.value = String(value);
    r.dispatchEvent(new Event('input', { bubbles: true }));
  }, { nth, value });
  await page.waitForTimeout(25);
}
async function overflow(label) {
  const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  check(`${label}: no horizontal overflow`, r.sw <= r.iw + 1, `${r.sw} > ${r.iw}`);
  return r;
}
async function buttonAudit(label) {
  const bad = await page.evaluate(() => {
    const out = [];
    for (const b of document.querySelectorAll('button')) {
      const st = getComputedStyle(b);
      if (st.display === 'none' || st.visibility === 'hidden') continue;
      const r = b.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.width < 47.5 || r.height < 47.5) out.push(`${(b.textContent.trim() || b.getAttribute('aria-label') || '?').slice(0, 18)}: ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    return out;
  });
  check(`${label}: all visible buttons >= 48px`, bad.length === 0, bad.join(' | '));
}

async function solveRound(wrongFirst = false) {
  const st = await hk();
  const a = st.answer;
  if (a.type === 'bagi') {
    const baskets = page.locator('.basket');
    if (wrongFirst) {
      for (let i = 0; i < a.N; i++) await baskets.nth(0).click();
      await page.waitForSelector('.feedback.bad:not([hidden])');
      await page.locator('.feedback button').click();
      await page.waitForTimeout(750);
    }
    for (let b = 0; b < a.k; b++) for (let j = 0; j < a.q; j++) await baskets.nth(b).click();
  } else if (a.type === 'campuran') {
    if (wrongFirst) {
      for (let i = 0; i < a.T; i++) await page.getByRole('button', { name: '+ Pekat', exact: true }).click();
      await page.waitForSelector('.feedback.bad:not([hidden])');
      await page.locator('.feedback button').click();
      await page.waitForTimeout(750);
    }
    for (let i = 0; i < a.A; i++) await page.getByRole('button', { name: '+ Pekat', exact: true }).click();
    for (let i = 0; i < a.B; i++) await page.getByRole('button', { name: '+ Air', exact: true }).click();
  } else if (a.type === 'pola' || a.type === 'takaran' || a.type === 'fungsi') {
    const confirm = { pola: 'Kunci', takaran: 'Tuang', fungsi: 'Proses' }[a.type];
    if (wrongFirst) {
      const wrong = a.type === 'pola' ? a.answer + 1 : a.type === 'takaran' ? (a.answer > 1 ? a.answer - 1 : 1) : a.x + 1;
      await setDial(0, wrong);
      await page.getByRole('button', { name: confirm, exact: true }).click();
      await page.waitForSelector('.feedback.bad:not([hidden])');
      await page.locator('.feedback button').click();
    }
    const val = a.type === 'takaran' ? a.answer : a.type === 'fungsi' ? a.x : a.answer;
    await setDial(0, val);
    await page.getByRole('button', { name: confirm, exact: true }).click();
  } else if (a.type === 'sistem') {
    if (wrongFirst) {
      await setDial(0, 0); await setDial(1, 0);
      await page.getByRole('button', { name: 'Sambung', exact: true }).click();
      await page.waitForSelector('.feedback.bad:not([hidden])');
      await page.locator('.feedback button').click();
    }
    await setDial(0, a.A); await setDial(1, a.B);
    await page.getByRole('button', { name: 'Sambung', exact: true }).click();
  } else throw new Error('unknown round type ' + a.type);
  await page.waitForSelector('.feedback.good:not([hidden])', { timeout: 4000 });
}
async function answerRound() {
  const st = await hk();
  await page.locator('.feedback.good button').click();
  await page.waitForFunction((pr) => window.__hk.screen !== 'play' || window.__hk.round !== pr, st.round, { timeout: 4000 });
  await page.waitForTimeout(40);
}
async function playMission(idx, { wrongRound = -1 } = {}) {
  await page.locator('.ticket').nth(idx).click();
  await page.waitForSelector('.screen.play');
  const total = (await hk()).rounds;
  for (let i = 0; i < total; i++) {
    await solveRound(i === wrongRound);
    await answerRound();
  }
  await page.waitForSelector('.screen.result');
  return await hk();
}
async function backToMap() {
  await page.getByRole('button', { name: 'Kembali ke Peta' }).click();
  await page.waitForSelector('.screen.map');
}
async function exitPlay() {
  await page.locator('.hud-back').click();
  await page.waitForSelector('dialog.modal[open]');
  await page.getByRole('button', { name: 'Keluar', exact: true }).click();
  await page.waitForSelector('.screen.map');
}

// ---------------- A. Menu, audio, guide ----------------
await gotoMenu();
check('menu: unique title', (await page.title()).includes('Hitung Kilat'));
check('menu: h1 Hitung Kilat', (await page.locator('h1.logo').getAttribute('aria-label')) === 'Hitung Kilat');
check('menu: tagline', (await page.locator('.tagline').innerText()) === 'Misi Cepat, Nalar Tepat.');
check('menu: 3 tiers', (await page.locator('.tier-btn').count()) === 3);
check('menu: SD preselected', (await page.locator('.tier-btn[data-tier="SD"]').getAttribute('aria-pressed')) === 'true');
await page.locator('.tier-btn[data-tier="SMP"]').click();
check('menu: tier switches to SMP', (await page.locator('.tier-btn[data-tier="SMP"]').getAttribute('aria-pressed')) === 'true' && (await page.locator('.tier-btn[data-tier="SD"]').getAttribute('aria-pressed')) === 'false');
await page.locator('.tier-btn[data-tier="SD"]').click();
const soundBtn = page.locator('#sound');
check('audio: default on', (await soundBtn.innerText()).includes('nyala') && (await soundBtn.getAttribute('aria-pressed')) === 'true');
await soundBtn.click();
check('audio: toggles off', (await soundBtn.innerText()).includes('mati') && (await soundBtn.getAttribute('aria-pressed')) === 'false');
await soundBtn.click();
check('audio: toggles on', (await soundBtn.innerText()).includes('nyala') && (await soundBtn.getAttribute('aria-pressed')) === 'true');
await page.locator('#guide').click();
await page.waitForSelector('dialog.modal[open]');
check('guide: opens with 5 steps', (await page.locator('dialog.modal .guide-list li').count()) === 5);
await page.keyboard.press('Escape');
await page.waitForTimeout(100);
check('guide: Escape closes', (await page.locator('dialog.modal').count()) === 0);
await overflow('menu 390');
await buttonAudit('menu 390');
await shot('menu-390.png');

// ---------------- B. SD misi 1: hint, wrong attempt, stars, next mission ----------------
await page.getByRole('button', { name: 'Mulai Bermain' }).click();
await page.waitForSelector('.screen.map');
check('map SD: region heading', (await page.locator('.map-titles h1').textContent()) === 'Gudang Persediaan');
check('map SD: 4 tickets', (await page.locator('.ticket').count()) === 4);
check('map SD: only mission 1 unlocked', !(await page.locator('.ticket').nth(0).isDisabled()) && (await page.locator('.ticket').nth(1).isDisabled()) && (await page.locator('.ticket').nth(2).isDisabled()) && (await page.locator('.ticket').nth(3).isDisabled()));
await overflow('map SD 390');
await shot('map-390.png');
await page.locator('.ticket').nth(0).click();
await page.waitForSelector('.screen.play');
check('play SD: starts with bagi', (await hk()).type === 'bagi');
await page.getByRole('button', { name: 'Petunjuk', exact: true }).click();
await page.waitForSelector('.feedback.neutral:not([hidden])');
check('hint: shows guidance', (await page.locator('.feedback.neutral p').innerText()).length > 10);
await page.locator('.feedback button').click();
await page.waitForTimeout(80);
await solveRound(true);
check('wrong attempt: hint sheet shown, fuse lost', (await page.locator('.fuse-ico.spent').count()) === 1);
await answerRound();
const totalSD1 = 5;
for (let i = 1; i < totalSD1; i++) { await solveRound(false); await answerRound(); }
await page.waitForSelector('.screen.result');
let r = await hk();
check('result SD1: done with 2 stars after 1 mistake', r.done === true && r.stars === 2, JSON.stringify(r));
check('result SD1: learning list has 5 items', (await page.locator('.learn li').count()) === 5);
check('result SD1: score > 0 and xp shown', (await page.locator('.result-stats b').first().innerText()) !== '0');
await overflow('result SD1 390');
await shot('result-390.png');
await page.getByRole('button', { name: 'Misi Berikutnya' }).click();
await page.waitForSelector('.screen.play');
check('next mission: mission 2 opens', (await hk()).missionId === '2');
await exitPlay();

// ---------------- C. Fail flow, exit dialog, persistence of best stars ----------------
await page.locator('.ticket').nth(0).click();
await page.waitForSelector('.screen.play');
for (let attempt = 0; attempt < 3; attempt++) {
  const st = await hk();
  const baskets = page.locator('.basket');
  for (let i = 0; i < st.answer.N; i++) await baskets.nth(0).click();
  if (attempt < 2) {
    await page.waitForSelector('.feedback.bad:not([hidden])');
    await page.locator('.feedback button').click();
    await page.waitForTimeout(760);
  }
}
await page.waitForSelector('.screen.result.failed', { timeout: 4000 });
check('fail: 3 mistakes end mission', (await page.locator('.result-main h1').textContent()) === 'Sekring Habis');
check('fail: done=false, stars=0', (await hk()).done === false && (await hk()).stars === 0);
await page.getByRole('button', { name: 'Coba Lagi' }).click();
await page.waitForSelector('.screen.play');
check('fail: retry restarts mission', (await hk()).missionId === '1' && (await hk()).round === 0 && (await page.locator('.fuse-ico.spent').count()) === 0);
await page.locator('.hud-back').click();
await page.waitForSelector('dialog.modal[open]');
check('exit dialog: asks before leaving', (await page.locator('dialog.modal h2').textContent()) === 'Keluar dari misi?');
await page.keyboard.press('Escape');
await page.waitForTimeout(100);
check('exit dialog: Escape returns to play', (await page.evaluate(() => document.querySelector('dialog.modal').open)) === false && (await hk()).screen === 'play');
await page.locator('.hud-back').click();
await page.getByRole('button', { name: 'Keluar', exact: true }).click();
await page.waitForSelector('.screen.map');
check('fail: best stars kept after failed retry', (await page.locator('.ticket').nth(0).getAttribute('aria-label')).includes('Bintang 2'));
check('map: mission 2 unlocked, 3 locked', !(await page.locator('.ticket').nth(1).isDisabled()) && (await page.locator('.ticket').nth(2).isDisabled()));
await page.locator('.ticket').nth(1).click();
await page.waitForSelector('.screen.play');
await page.waitForTimeout(50);
check('play SD L2: round renders', (await hk()).type === 'pola' || (await hk()).type === 'bagi');
await exitPlay();

// ---------------- D. Finish SD (misi 2, 3, special) ----------------
for (const [idx, id] of [[1, '2'], [2, '3'], [3, 'special']]) {
  r = await playMission(idx);
  check(`SD mission ${id}: 3 stars`, r.done === true && r.stars === 3 && r.missionId === id, JSON.stringify(r));
  if (id === 'special') check('special: no next-mission button', (await page.getByRole('button', { name: 'Misi Berikutnya' }).count()) === 0);
  await backToMap();
}
check('SD: special unlocked after 3 missions', !(await page.locator('.ticket').nth(3).isDisabled()));

// ---------------- E. SMP (all missions + special, all correct) ----------------
await openTier('SMP');
check('map SMP: region heading', (await page.locator('.map-titles h1').textContent()) === 'Instalasi Air');
for (const [idx, id] of [[0, '1'], [1, '2'], [2, '3'], [3, 'special']]) {
  const st = await playMission(idx);
  check(`SMP mission ${id}: 3 stars`, st.done === true && st.stars === 3, JSON.stringify(st));
  await backToMap();
}
await page.reload();
await page.waitForSelector('.screen.menu');
await page.locator('.tier-btn[data-tier="SMP"]').click();
await page.getByRole('button', { name: 'Mulai Bermain' }).click();
await page.waitForSelector('.screen.map');
check('persistence: SMP stars survive reload', (await page.locator('.ticket').nth(0).getAttribute('aria-label')).includes('Bintang 3') && (await page.locator('.ticket').nth(3).getAttribute('aria-label')).includes('Bintang 3'));
const xpText = await page.locator('.xp-badge b').innerText();
check('persistence: XP accumulates', Number(xpText.replace(/\./g, '')) > 0, xpText);

// ---------------- F. SMA (all missions + special, all correct) ----------------
await openTier('SMA');
check('map SMA: region heading', (await page.locator('.map-titles h1').textContent()) === 'Reaktor Energi');
for (const [idx, id] of [[0, '1'], [1, '2'], [2, '3'], [3, 'special']]) {
  const st = await playMission(idx);
  check(`SMA mission ${id}: 3 stars`, st.done === true && st.stars === 3, JSON.stringify(st));
  await backToMap();
}

// ---------------- G. Round mechanic screenshots at 390 ----------------
await page.setViewportSize({ width: 390, height: 844 });
for (const tier of ['SD', 'SMP', 'SMA']) {
  await openTier(tier);
  await page.locator('.ticket').nth(0).click();
  await page.waitForSelector('.screen.play');
  for (let k = 0; k < 2; k++) {
    const st = await hk();
    await shot(`play-${tier}-${st.type}-390.png`);
    await overflow(`play ${tier} ${st.type} 390`);
    await buttonAudit(`play ${tier} ${st.type} 390`);
    if (k === 0) { await solveRound(false); await answerRound(); }
  }
  await exitPlay();
}

// ---------------- H. Viewports (overflow + buttons + screenshots) ----------------
for (const [w, h] of [[360, 800], [390, 844], [430, 932], [768, 1024], [1366, 768], [1920, 1080]]) {
  await page.setViewportSize({ width: w, height: h });
  await gotoMenu();
  await overflow(`menu ${w}x${h}`);
  await buttonAudit(`menu ${w}x${h}`);
  if ([360, 768, 1366, 1920].includes(w)) await shot(`menu-${w}.png`);
  await page.getByRole('button', { name: 'Mulai Bermain' }).click();
  await page.waitForSelector('.screen.map');
  await overflow(`map ${w}x${h}`);
  await buttonAudit(`map ${w}x${h}`);
  if ([360, 768, 1366, 1920].includes(w)) await shot(`map-${w}.png`);
  await page.locator('.ticket').nth(0).click();
  await page.waitForSelector('.screen.play');
  await page.waitForTimeout(80);
  await overflow(`play ${w}x${h}`);
  await buttonAudit(`play ${w}x${h}`);
  const playMetrics = await page.evaluate(() => {
    const st = document.querySelector('.stage');
    return { pageScroll: document.documentElement.scrollHeight, ih: window.innerHeight, stageScroll: st.scrollHeight, stageClient: st.clientHeight };
  });
  if (w === 360) check('play 360x800: stage fits without scroll', playMetrics.stageScroll <= playMetrics.stageClient + 2, JSON.stringify(playMetrics));
  if ([360, 768, 1366].includes(w)) await shot(`play-${w}.png`);
  await exitPlay();
}

// ---------------- I. Reduced motion + guide reset ----------------
const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
const p2 = await ctx2.newPage();
const err2 = [];
p2.on('pageerror', (e) => err2.push(e.message));
await p2.goto(BASE + '?qa=1');
await p2.waitForSelector('.screen.menu');
check('reduced motion: menu renders', (await p2.locator('.logo').getAttribute('aria-label')) === 'Hitung Kilat' && err2.length === 0, err2.join(' | '));
await ctx2.close();
await page.setViewportSize({ width: 390, height: 844 });
await gotoMenu();
await page.locator('#guide').click();
await page.waitForSelector('dialog.modal[open]');
await page.getByRole('button', { name: 'Atur ulang progres' }).click();
check('reset: first press asks confirm', (await page.getByRole('button', { name: 'Tekan lagi untuk hapus progres' }).count()) === 1);
await page.getByRole('button', { name: 'Tekan lagi untuk hapus progres' }).click();
await page.waitForTimeout(800);
await page.waitForSelector('.screen.menu');
check('reset: progress cleared', (await page.locator('.xp-badge').count()) === 0);
await page.getByRole('button', { name: 'Mulai Bermain' }).click();
await page.waitForSelector('.screen.map');
check('reset: missions locked again', (await page.locator('.ticket').nth(1).isDisabled()) && (await page.locator('.xp-badge b').innerText()) === '0');

// ---------------- J. Console / assets ----------------
const realErrors = consoleErrors.filter((e) => !/favicon/i.test(e));
check('console: no errors or page exceptions', realErrors.length === 0, realErrors.join(' | '));
check('network: no failed requests', failedReq.length === 0, failedReq.join(' | '));

await browser.close();
server.close();
const passed = results.filter((x) => x.pass).length;
fs.writeFileSync(path.join(ROOT, 'qa', 'results.json'), JSON.stringify({ total: results.length, passed, failed: results.length - passed, fails, results }, null, 2));
console.log(`\nTOTAL: ${results.length}, PASS: ${passed}, FAIL: ${results.length - passed}`);
if (fails.length) process.exit(1);
