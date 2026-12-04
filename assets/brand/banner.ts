// The r/SnipDailyPuzzle banner: real Snip puzzles, unfolded, laid on the cutting mat.
// node --experimental-strip-types banner.ts > banner.svg   (then render banner.svg to PNG at 1920×384)
import { CURATED, CURATED_NAMES } from '../../src/shared/curated.ts';

const W = 1920, H = 384;
const PICK = ['Rocket', 'Heart', 'Pine tree', 'Butterfly', 'Star', 'Crown', 'Castle'];
const TILT = [-6, 4, -3, 0, 3, -4, 6];
const SIZE = 94; // px per paper unit: the sheet is 2 units across
const GAP = 262;
const pts = (c: number[][]) => c.map(([x, y]) => `${x},${y}`).join(' ');

const shapes = PICK.map((name, i) => {
  const f = CURATED[CURATED_NAMES.indexOf(name)]!;
  const cx = W / 2 + (i - (PICK.length - 1) / 2) * GAP;
  const cuts = f.cuts
    .map((c) => `<polygon points="${pts(c)}"/><polygon points="${pts(c)}" transform="scale(-1 1)"/>`)
    .join('');
  return `<g transform="translate(${cx} ${H / 2}) rotate(${TILT[i]}) scale(${SIZE} ${-SIZE})" filter="url(#lift)">
    <mask id="m${i}" maskUnits="userSpaceOnUse" x="-1.1" y="-1.1" width="2.2" height="2.2">
      <rect x="-1" y="-1" width="2" height="2" fill="#fff"/>
      <g fill="#000" stroke="#000" stroke-width="0.03" stroke-linejoin="round">${cuts}</g>
    </mask>
    <!-- a hair inside the sheet: cuts that end on its edge leave no rim -->
    <rect x="-0.99" y="-0.99" width="1.98" height="1.98" fill="url(#paper)" mask="url(#m${i})"/>
  </g>`;
}).join('\n  ');

console.log(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <pattern id="mat" width="48" height="48" patternUnits="userSpaceOnUse">
      <path d="M48 0V48H0" fill="none" stroke="#fff" stroke-opacity="0.07" stroke-width="1"/>
    </pattern>
    <pattern id="paper" width="0.25" height="0.25" patternUnits="userSpaceOnUse">
      <rect width="0.25" height="0.25" fill="#faf8f3"/>
      <path d="M0.25 0V0.25H0" fill="none" stroke="#1d7a5a" stroke-opacity="0.16" stroke-width="0.01"/>
    </pattern>
    <filter id="lift" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="6" stdDeviation="7" flood-color="#06281c" flood-opacity="0.35"/>
    </filter>
  </defs>
  <rect width="${W}" height="${H}" fill="#1d7a5a"/>
  <rect width="${W}" height="${H}" fill="url(#mat)"/>
  ${shapes}
</svg>`);
