import { chromium } from '/Users/mihirargulkar/Documents/PROJECTS/card-backtest/.agents/skills/stageshow/node_modules/playwright-core/index.mjs';
const OUT = process.argv[2];
const MASCOT = `<svg viewBox="0 0 64 64" width="W" height="W"><g stroke-linecap="round"><path d="M30 34 L12 6" stroke="#fff" stroke-width="7"/><path d="M34 34 L52 6" stroke="#fff" stroke-width="7"/><circle cx="20" cy="50" r="9" fill="none" stroke="#ff6b35" stroke-width="5"/><circle cx="44" cy="50" r="9" fill="none" stroke="#ff6b35" stroke-width="5"/><path d="M28 38 L23 43 M36 38 L41 43" stroke="#ff6b35" stroke-width="5"/></g><circle cx="32" cy="34" r="9" fill="#ff6b35"/><circle cx="29" cy="32.5" r="1.6" fill="#121213"/><circle cx="35" cy="32.5" r="1.6" fill="#121213"/><path d="M29 36.5 Q32 39.5 35 36.5" stroke="#121213" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>`;
const FONT = `font-family: system-ui, -apple-system, 'Helvetica Neue', sans-serif; color:#fff; margin:0;`;
const CAPTIONS = [
  ['c1', 'A new cut-out', 'every day.'],
  ['c2', 'Snip straight lines', 'on the folded paper.'],
  ['c3', 'Tap the piece', 'to keep.'],
  ['c4', 'Unfold to see', 'if it matches.'],
  ['c5', 'Your score is tries,', 'like Wordle. 1/6!'],
  ['c6', 'Make your own', 'puzzle.'],
  ['c7', "The community's pick", "is tomorrow's puzzle."],
];
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
for (const [id, a, b] of CAPTIONS) {
  await page.setContent(`<html><body style="margin:0;background:transparent"><div id="c" style="${FONT} width:980px; padding:0;">
    <p style="${FONT} font-size:76px; font-weight:800; line-height:1.06; letter-spacing:-0.02em">${a}<br>${b}</p></div></body></html>`);
  await page.locator('#c').screenshot({ path: `${OUT}/${id}.png`, omitBackground: true });
}
// small wordmark for the gameplay section
await page.setContent(`<html><body style="margin:0;background:transparent"><div id="m" style="${FONT} display:flex;align-items:center;gap:14px;font-size:56px;font-weight:900;letter-spacing:-0.04em;padding:4px">${MASCOT.replaceAll('W', '64')}<span>Snip</span></div></body></html>`);
await page.locator('#m').screenshot({ path: `${OUT}/mark.png`, omitBackground: true });
// closing card
await page.setContent(`<html><body style="margin:0;width:1920px;height:1080px;background:#1d7a5a;display:grid;place-items:center">
  <div style="display:grid;justify-items:center;gap:26px;${FONT}">
    <div style="display:flex;align-items:center;gap:24px;font-size:150px;font-weight:900;letter-spacing:-0.045em;line-height:1">${MASCOT.replaceAll('W', '150')}<span>Snip</span></div>
    <p style="${FONT} font-size:48px;font-weight:800;letter-spacing:-0.01em">A new cut-out every day on Reddit.</p>
    <p style="${FONT} font-size:30px;color:rgb(255 255 255 / .75)">Fold it. Snip it. Unfold to match.</p>
  </div></body></html>`);
await page.screenshot({ path: `${OUT}/outro.png` });
await browser.close();
console.log('art done');
