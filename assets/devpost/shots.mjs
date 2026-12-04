// Devpost screenshots from a local preview server on port 5180: `node shots.mjs light` and `node shots.mjs dark`.
// Plays the tree puzzle with the real scissors; set PW to a playwright-core index.mjs.
const { chromium } = await import(process.env.PW ?? 'playwright-core');
const OUT = new URL('.', import.meta.url).pathname;
const scheme = process.argv[2] ?? 'light';
// its own preview server (PORT=5180), so the script never overwrites a play in the one you're using
const BASE = process.env.BASE ?? 'http://localhost:5180';
const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme });
const page = await ctx.newPage();
const H = `
  window.w=(ms)=>new Promise(r=>setTimeout(r,ms));
  window.btn=(l)=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith(l)&&b.getBoundingClientRect().width>0);
  window.click=async(l)=>{const b=btn(l); if(!b) throw new Error('no '+l); b.click(); await w(250);};
  window.svgv=()=>[...document.querySelectorAll('svg[role=application]')].find(s=>s.getBoundingClientRect().width>0);
  window.ev=(t,[x,y])=>{const c=new DOMPoint(x,-y).matrixTransform(svgv().getScreenCTM()); svgv().dispatchEvent(new PointerEvent(t,{bubbles:true,clientX:c.x,clientY:c.y,pointerId:1,isPrimary:true}));};
  window.tap=async(p)=>{ev('pointerdown',p);ev('pointerup',p); await w(380);};
`;
async function open(p) {
  await page.goto(`${BASE}/?p=${p}`);
  await page.evaluate(() => fetch('/api/reset'));
  await page.goto(`${BASE}/?p=${p}`);
  await page.waitForTimeout(900);
  await page.evaluate(H);
}
const shot = async (name, ms = 400) => {
  await page.waitForTimeout(ms);
  await page.addStyleTag({ content: '.ss-count__strip{transition:none!important}' });
  await page.waitForTimeout(80);
  await page.screenshot({ path: `${OUT}/${name}-${scheme}.png` });
  console.log('saved', name);
};
// first try: the tree with its top tier one row low (so close); second try: the exact tree (a match)
const TREE = [[0, 1], [0.5, 0.25], [0.25, 0.25], [0.625, -0.25], [0.375, -0.25], [0.75, -0.625], [0.125, -0.625], [0.125, -1]];
const EXACT = [[0, 1], [0.5, 0.375], [0.25, 0.375], [0.625, -0.25], [0.375, -0.25], [0.75, -0.625], [0.125, -0.625], [0.125, -1]];

// 1 tutorial
await open(3);
await shot('1-tutorial', 600);
// 2 cutting: four snips in, aiming the fifth (guides and ring show where it lands)
await page.evaluate(async (pts) => { await click('Skip'); await w(1900); /* the opening fold */ for (const p of pts.slice(0, 5)) await tap(p); ev('pointermove', pts[5]); }, TREE);
await shot('2-cut');
// 3 keep: the cut reaches the edge; hovering the tree keeps it bright, the offcut dims
await page.evaluate(async (pts) => { for (const p of pts.slice(5)) await tap(p); ev('pointermove', [0.06, 0]); }, TREE);
await shot('3-keep', 500);
// 4 unfold: not a match yet, a nudge and the first tile
await page.evaluate(async () => { await tap([0.06, 0]); await click('Unfold'); });
await shot('4-unfold', 1600);
// 5 results: try again, recut the exact tree, unfold: a match on the second try (results open on their own)
await page.waitForTimeout(19000); // a realistic solve time (anything under 5s records none)
await page.evaluate(async (pts) => { await click('Try again'); await click('Undo'); document.querySelector('[aria-label="Undo the last snip"]').click(); await w(300); await click('Cancel this cut'); for (const p of pts) await tap(p); await tap([0.06, 0]); await click('Unfold'); await w(4200); }, EXACT);
await shot('5-results', 1800);
// 6 gallery
await page.evaluate(async () => { await click('Gallery'); });
await shot('6-gallery', 900);
await browser.close();
