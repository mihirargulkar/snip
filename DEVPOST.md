# Snip: Devpost submission

Paste each section into the matching Devpost field. Images are in `assets/devpost/`.

## Project name

Snip

## Elevator pitch (Devpost limit: 200 characters)

Fold the paper, snip a shape, unfold to match today's cut-out. A daily paper-cutting puzzle for Reddit where the community's cut-outs become tomorrow's puzzle.

## Thumbnail / gallery images (in this order)

1. `0-hero-dark.png`: hero (3:2)
2. `1-tutorial-dark.png`: the first-time walkthrough
3. `2-cut-dark.png`: the scissors mid-cut on folded graph paper, guides showing where the next snip lands
4. `3-keep-dark.png`: the cut reaches the edge: tap the piece to keep, or use Keep left / Keep right (each with a thumbnail of its piece)
5. `4-unfold-dark.png`: a miss: the comparison on your paper, "So close", the first tile, Try again or Give up
6. `5-results-dark.png`: solved on the second unfold: 2/6, the tiles, "Sharp eye", snips vs par, your cut-out as the trophy inside the target's outline, time, streak
7. `6-gallery-dark.png`: the community gallery as players see it: approved cut-outs, with the front-runner set to be tomorrow's Snip

All dark mode, to match the demo video. Light-mode versions (`0-hero.png`, `*-light.png`) are alongside.

---

## About the project

### Inspiration

Everyone has folded a piece of paper, made a few snips, and unfolded it to see what came out. That small surprise, "oh, *that's* what that cut does," is a puzzle hiding in a childhood craft. Searching for a daily fold-and-cut matching game turned up nothing, on Reddit or anywhere else, so we built one.

### What it does

Every day Snip posts a new, named cut-out: a pine tree, a heart, a house, a crown, a castle on weekends. You get the paper **folded in half**, so the puzzle is working out what to cut on the folded half to get that shape when it opens.

- **Cut with scissors.** Tap an edge, the fold, or the edge an earlier cut left to start, then tap grid points on the folded graph paper: each is one straight snip, Zip-style. Back up by tapping your previous point, or drag any point to move it; undo brings a kept cut's lines back. When the scissors reach an edge the paper splits; tap the piece to keep (or pick **Keep left / Keep right**, each with a thumbnail of its piece) and the other falls away. Cutting into a fold makes a hole when it unfolds.
- **Snips are the challenge.** Every puzzle has a **par**, one more than the fewest snips its cut-out takes, so a perfectly efficient cut goes under par. You get the fewest + 3, and a clean cut (90%+) at or under par earns ⛳ (the server recounts snips from your shape).
- **Unfold until it matches.** The paper opens with a quick animation, next to the target. A match solves it: the target's outline traces around your shape, a Match! badge lands, and the results open on their own. A miss shows the comparison right on your paper (red hatching on paper to cut away, ghost paper you should have kept, the target's outline dashed) and a nudge ("So close", "Getting there", "Not yet"), never a number; you adjust your cut and try again. **Like Wordle, your score is how many tries it takes: 1/6 to 6/6, or X/6.** A row of tiles fills in, one per unfold, colored by how close it came.
- **The result card** shows the big 3/6 with a verdict ("First fold!", "Sharp eye"…), your tiles, how many players needed more unfolds, snips against par, your solve time and your streak. Solved, your cut-out is the trophy, inside the target's outline; out of unfolds (X/6), it shows your closest cut with the same comparison (Cut this: red hatching; Keep this: ghost paper; the target dashed).
- **Share** posts a spoiler-free result comment for you, for example `✂️ Snip #12 · 3/6 ⬜🟨🟩 · ✂ 7 snips · −1 ⛳`.
- **Make your own.** After playing, cut your own design on the same half fold and share it to that day's gallery. Moderators approve what goes on show (players see only approved cut-outs, plus their own marked "Waiting for a mod"), players upvote, and **the top-voted approved cut-out becomes tomorrow's puzzle**, credited to its maker, who gets a "Snip of the Day ✂" flair. Every community puzzle is solvable, because the maker's own cuts are the answer.
- **New players** get a three-card walkthrough drawn with the real paper.

### How it's Reddit-y

- One shared puzzle per day, posted automatically, with old posts staying playable.
- Results are shared as **comments** from your own account, so the thread becomes the scoreboard.
- **Streak ranks** (Scrap → Snipper → Folder → Paper Master) are set as **user flair**.
- **Players make the content.** The community gallery feeds tomorrow's puzzle, and moderators decide what anyone sees and what runs, from inside the gallery, with a Pending tab.
- A "Join r/… for tomorrow's" link and a moderator menu action, "Post today's Snip now".

### How we built it

- **Devvit Web**: a React 19 + Tailwind client inside the post, a Hono server, Redis storage, and a daily scheduler task.
- **Folding model** (`src/shared/geometry.ts`). Each fold is a symmetry group: a mirror, mirrors repeating along a strip, or 2k mirrored wedges around the center. A cut is a polygon on the folded wedge. A point of the unfolded sheet is cut if, folded back onto the wedge, it lands inside a cut.
- **Scissors** (`src/shared/scissors.ts`). A cut is a path of grid-snapped straight snips from one edge of the folded paper to another; the path splits the paper into two pieces by walking the paper's edge each way, and the piece you don't keep becomes the cut. A cut-out's snip count is the number of its edges that run through the paper; par is the target's count plus one. Daily puzzles are written as half-outlines on grid points and turned into cuts by the same scissors code, so a perfect cut matches the target exactly.
- **Fair scoring** (`src/shared/score.ts`). Both cut-outs are rasterized at 160×160. If the player's whole shape is just displaced, it's slid by whole grid squares to line up with the target (any distance up or down, since a half fold only lets a shape drift that way), so the right shape a little off-center isn't punished. Each unfold is graded by the overlap of the shape that matters: the object for a silhouette, the holes for a cut-out with holes. A match, which solves the puzzle, is the exact shape (99%+ overlap, at most a few pixels different): every snip lands on the grid, so one square off isn't a match. Anything lower only colors that unfold's tile. The right shape at a different size is also compared resized to the target, so its tile shows it's close, but only the exact shape is a match. The **server scores every unfold itself**, recounts the snips, and keeps the solve clock.
- **A server you can't double-count.** Each unfold claims its slot atomically in Redis, so a double tap, a retry or a second tab counts once. Gallery cut-outs must be ones the scissors could make (grid corners, every cut reaching the edge), the daily post goes out once per Pacific date, and oversized payloads are refused before any heavy geometry runs.
- **Rendering** is all vector SVG: graph-paper patterns, mask-based cut-outs, and an unfold animation that fans the mirrored copies and zooms out from the cutting view, then settles into one seamless sheet. The result comparison is drawn with SVG masks too, so it's crisp at any size. Light and dark themes follow the device.
- **76 unit tests** cover the geometry, the scissors, scoring and the game rules. Before submitting we also ran a 30-check browser suite (light, dark and reduced motion), edge-case runs (double taps, reloads, phone, landscape and tablet sizes), about 1,500 fuzzed play sessions, and independent client and server code reviews.

### Challenges we ran into

- **Making cutting feel like cutting.** We went from a freehand lasso, to tap-the-corners outlines, to draw-and-keep, and product testing still said it wasn't intuitive. The final tool behaves like real scissors: start at an edge, snip straight lines to grid points, finish at an edge, keep a piece. Counting those snips against par gave the puzzle its challenge.
- **Fair grading.** Early scoring punished a correct shape drawn slightly off-center, or slightly too big, with very low scores. Aligning first and then measuring overlap of the shape that matters made scores match what your eye says.
- **Paper that looks like paper.** Mirrored copies anti-alias into hairline seams at small sizes. Fixing it meant drawing any cut that ends on a fold a hair past it, and drawing the result comparison as vector masks instead of pixels.
- **"This is not a match."** At 99% overlap, a big shape with one corner a square off still scored 100. A match now also caps how many pixels may differ, so only the exact shape solves it.
- **An animation race**: in a background tab, the unfold could freeze halfway, because a timer and an animation frame finished in the wrong order.

### Accomplishments that we're proud of

- A puzzle you can understand in one tap, with a real "aha" when the paper opens.
- A community loop where players' designs become everyone's next puzzle, with moderators in control.
- It feels physical: graph paper, a cutting mat, a labeled fold, cut-outs that unfold.

### What we learned

Watching people play beat every design document. Each change (scissors instead of drawing, keep-a-piece, scoring by tries instead of a percentage, gentler grading, the target's outline on the result) came from a single playtest reaction.

### What's next

- More folds (accordion dolls, snowflakes) once the half fold is mastered, and seasonal sets (hearts in February).
- A weekly "hardest cut" with a leaderboard.
- Remixing: start from someone's gallery cut-out and make your own version.

---

## Built with

devvit, reddit, react, typescript, tailwindcss, vite, hono, redis, svg, node.js

## Try it out (links)

- Play it on Reddit: **[add the "Snip #2 — Half fold" post link]**
- Community: https://www.reddit.com/r/SnipDailyPuzzle/
- Demo video: https://www.youtube.com/watch?v=3zJFo9HJhW8
- App: https://developers.reddit.com/apps/snip-daily-cutouts
- Code: https://github.com/mihirargulkar/snip

## Video (under 1 minute)

Video link for Devpost's video field: **https://www.youtube.com/watch?v=3zJFo9HJhW8**

`assets/devpost/snip-demo.mp4` (37 s, 1080p, 60 fps): real gameplay, in dark mode. Also posted on Reddit: https://www.reddit.com/r/SnipDailyPuzzle/comments/1ycrjyc/snip_a_daily_papercutting_puzzle_fold_snip_unfold/

Shot list it follows:

1. (0–3s) The hero: Snip, the cutting screen and a shared result.
2. (3–6s) The puzzle opens: the whole sheet folds in half, so you see where the fold is. Today's target: Pine tree.
3. (6–12s) The scissors start at the fold and snip the right half straight line by straight line, to the bottom edge.
4. (12–14s) **Tap the piece to keep**: the offcut falls away.
5. (14–18s) **Unfold**: the paper opens into the tree, the target's outline traces around it. Match!
6. (18–23s) **Solved on the first unfold**: the results open on their own: **1/6**, "First fold!", 7 snips, −1 under par, the tree as the trophy.
7. (23–29s) **Make your own**: two snips from the fold cut a diamond.
8. (29–33s) The **gallery**: the community's pick is tomorrow's puzzle.
9. (33–37s) End card: "A new cut-out every day on Reddit."

## Additional info (for judges and organizers)

- **Sponsor / Special Prizes:** Feedback Awards, if you've sent the Devvit feedback; skip the Devvit Helper Award unless you helped others in r/Devvit or the Discord.
- **Reddit username:** u/Admirable_Dentist309
- **developers.reddit.com app page:** https://developers.reddit.com/apps/snip-daily-cutouts
- **Link to test post:** **[add the "Snip #2 — Half fold" post link]** (r/SnipDailyPuzzle is public)
- **Nominate a most helpful user:** leave blank unless someone helped
- **Is this submission a ported game?** No, this submission is not a ported game
- **Original game link:** N/A
