// Slow-motion take: the whole page runs K times slower (timers, rAF, Date, CSS animations), the
// screencast captures it, and assembly speeds it back up K times, so dropped frames vanish.
import { chromium } from '/Users/mihirargulkar/Documents/PROJECTS/card-backtest/.agents/skills/stageshow/node_modules/playwright-core/index.mjs';
import { writeFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
const V = process.argv[2];
const K = 8;
const BASE = 'http://localhost:5179';
const browser = await chromium.launch({ channel: 'chrome' });
const prep = await browser.newContext({ viewport: { width: 390, height: 844 } });
const pp = await prep.newPage();
await pp.goto(`${BASE}/?p=3`);
await pp.evaluate(() => fetch('/api/reset'));
const storage = await prep.storageState(); await prep.close();

const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: process.env.SCHEME ?? 'light', storageState: storage });
await ctx.addInitScript((K) => {
  const rD = Date.now.bind(Date), rP = performance.now.bind(performance), b0 = rD(), p0 = rP();
  const now = () => b0 + (rD() - b0) / K;
  const RD = Date;
  class SDate extends RD { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } }
  window.Date = SDate;
  performance.now = () => p0 + (rP() - p0) / K;
  const sT = window.setTimeout.bind(window), sI = window.setInterval.bind(window);
  window.setTimeout = (f, ms = 0, ...a) => sT(f, ms * K, ...a);
  window.setInterval = (f, ms = 0, ...a) => sI(f, ms * K, ...a);
  // rAF timestamps are left alone: Animation.setPlaybackRate below already slows the document timeline
  // they come from, and slowing them here too would run frame-driven animations K² slower
}, K);
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await cdp.send('Animation.enable');
await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 / K });
const frames = [];
const writes = [];
cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
  cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {}); // ack first: never stall the stream
  const i = frames.length;
  frames.push(metadata.timestamp * 1000);
  writes.push(writeFile(`${V}/frames/${String(i).padStart(5, '0')}.jpg`, Buffer.from(data, 'base64')));
});
const wait = (ms) => page.waitForTimeout(ms * K); // content-time waits
await page.goto(`${BASE}/?p=3`);
await page.waitForTimeout(800 * K);
await page.evaluate(() => {
  const css = document.createElement('style');
  css.textContent = '[aria-label^="Approve cut-out"],[aria-label^="Remove cut-out"]{display:none!important}';
  document.head.appendChild(css);
  const f = document.createElement('div');
  f.id = 'finger';
  f.style.cssText = 'position:fixed;left:0;top:0;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;background:rgba(18,18,19,.16);border:2.5px solid rgba(18,18,19,.5);z-index:9999;pointer-events:none;opacity:0;will-change:transform';
  document.body.appendChild(f);
  let at = { x: 300, y: 760 };
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const show = (on) => f.animate([{ opacity: on ? 1 : 0 }], { duration: 180, fill: 'forwards' }).finished;
  // glide along an eased path; time grows with distance so short hops stay quick
  const moveTo = async (x, y) => {
    const d = Math.hypot(x - at.x, y - at.y);
    const dur = Math.min(620, 260 + d * 0.9);
    await f.animate([{ transform: `translate(${at.x}px,${at.y}px)` }, { transform: `translate(${x}px,${y}px)` }], { duration: dur, easing: 'cubic-bezier(.3,.6,.2,1)', fill: 'forwards' }).finished;
    at = { x, y };
  };
  // press: finger dips, a ring ripples out; the tap lands at the bottom of the dip
  const press = async () => {
    const r = document.createElement('div');
    r.style.cssText = `position:fixed;left:${at.x}px;top:${at.y}px;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;border:2px solid rgba(255,107,53,.75);z-index:9998;pointer-events:none`;
    document.body.appendChild(r);
    r.animate([{ transform: 'scale(.6)', opacity: 1 }, { transform: 'scale(1.9)', opacity: 0 }], { duration: 420, easing: 'ease-out', fill: 'forwards' }).finished.then(() => r.remove());
    f.animate([{ transform: `translate(${at.x}px,${at.y}px) scale(1)` }, { transform: `translate(${at.x}px,${at.y}px) scale(.8)` }, { transform: `translate(${at.x}px,${at.y}px) scale(1)` }], { duration: 200, easing: 'ease-in-out' });
    await w(90);
  };
  const svg = () => [...document.querySelectorAll('svg[role=application]')].find((s) => s.getBoundingClientRect().width > 0);
  window.tapPaper = async ([x, y]) => {
    const c = new DOMPoint(x, -y).matrixTransform(svg().getScreenCTM());
    if (getComputedStyle(f).opacity === '0') { at = { x: c.x + 40, y: c.y + 60 }; await show(true); }
    await moveTo(c.x, c.y);
    svg().dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: c.x, clientY: c.y, pointerId: 1, isPrimary: true })); // guides show where it lands
    await w(140); await press();
    for (const t of ['pointerdown', 'pointerup']) svg().dispatchEvent(new PointerEvent(t, { bubbles: true, clientX: c.x, clientY: c.y, pointerId: 1, isPrimary: true }));
    await w(110);
  };
  window.tapButton = async (label) => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith(label) && x.getBoundingClientRect().width > 0) ?? [...document.querySelectorAll(`[aria-label="${label}"]`)].find((x) => x.getBoundingClientRect().width > 0);
    if (!b) throw new Error('no button ' + label);
    const r = b.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
    if (getComputedStyle(f).opacity === '0') { at = { x: x + 30, y: y + 70 }; await show(true); }
    await moveTo(x, y); await press(); b.click(); await w(160);
  };
  window.hideFinger = () => show(false);
  window.smoothScroll = (dy, ms) => new Promise((done) => {
    const m = document.querySelector('main'), y0 = m.scrollTop; let t0;
    const step = (t) => { t0 ??= t; const k = Math.min(1, (t - t0) / ms), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; m.scrollTop = y0 + dy * e; k < 1 ? requestAnimationFrame(step) : done(); };
    requestAnimationFrame(step);
  });
});
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: 780, maxHeight: 1688, everyNthFrame: 1 });
const t0 = Date.now();
const beats = [];
const beat = (name) => { beats.push({ name, t: (Date.now() - t0) / 1000 / K }); console.log(name, beats.at(-1).t.toFixed(2)); };
// close the tutorial once filming: the puzzle opens with the whole sheet folding in half (compose starts here)
await wait(500); beat('open');
await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Skip')?.click());
await wait(1400); beat('target');
await wait(1600); beat('draw');
// the tree, snip by snip: from the fold's top corner down the right half to the bottom edge
const TREE = [[0, 1], [0.5, 0.375], [0.25, 0.375], [0.625, -0.25], [0.375, -0.25], [0.75, -0.625], [0.125, -0.625], [0.125, -1]];
for (const p of TREE) await page.evaluate((p) => window.tapPaper(p), p);
await wait(700); beat('keep');
await page.evaluate(() => window.tapPaper([0.06, 0])); // tap the tree to keep it; the offcut falls away
await wait(1100); beat('unfold');
await page.evaluate(() => window.tapButton('Unfold'));
await page.evaluate(() => window.hideFinger());
await wait(2900); beat('lock'); // the match moment: outline traces on, paper lifts, stamp lands
// a match on the first unfold ends it: the results open on their own (1/6), the cut-out as the trophy
await wait(4800); beat('make'); // the results moment plays out (~3.2s)
await page.evaluate(() => window.tapButton('Make your own'));
await wait(600);
for (const p of [[0, 0.5], [0.5, 0], [0, -0.5], [0.06, 0]]) await page.evaluate((p) => window.tapPaper(p), p);
await page.evaluate(() => window.hideFinger());
await wait(1400); beat('gallery');
await page.evaluate(() => window.tapButton('Gallery'));
await page.evaluate(() => window.hideFinger());
await wait(1600);
await page.evaluate(() => window.smoothScroll(420, 1500));
await wait(1500); beat('end');
await cdp.send('Page.stopScreencast');
await Promise.all(writes);
writeFileSync(`${V}/beats.json`, JSON.stringify({ t0, K, frames, beats }, null, 2));
console.log('frames', frames.length);
await ctx.close(); await browser.close();
