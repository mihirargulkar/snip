# Snip

**Fold the paper. Make your cuts. Unfold to match today's cut-out.**

Snip is a daily paper-cutting puzzle for Reddit, built on Devvit Web. Everyone gets the same cut-out each day: a heart, a rocket, a row of paper dolls, a snowflake. You see it unfolded, but you cut it while it's folded, so the puzzle is working out *where on the folded paper* each cut has to go. Then you unfold it and see how close you got.

The community makes the puzzles too. After you play, make your own cut-out. Moderators approve the good ones, and the top-voted approved cut-out becomes **tomorrow's** puzzle, credited to its maker.

## How to play

The first time you play, a three-card walkthrough shows each move on real paper (tap **?** to see it again). Your timer starts after it closes.

1. **Look at today's target** in the **Make this** card.
2. **Cut with scissors.** The paper is folded graph paper; the fold edge is highlighted and labeled **FOLD**. Tap an edge or the fold to start the scissors, then tap (or drag to) grid points: each one is a **straight snip**. Tap your previous point to back up. When the scissors reach an edge, the paper splits in two: **tap the piece to keep** and the other falls away. Cutting into a fold makes a hole when it unfolds. Up to 3 cuts.
   - **Snips are the challenge.** Each puzzle has a **par**: one more than the fewest snips its cut-out takes, so a perfectly efficient cut finishes under par. You get the fewest + 3 snips, and a clean cut (90%+) at or under par earns ⛳.
3. **Unfold.** The paper opens up and you see your cut-out. No score yet: you judge it by eye against the target.
4. **Refold and adjust.** You get 3 unfolds per day, and your best one counts. Lock it in to see your score and the comparison. Lock it in early if you're happy with it.

A **timer** runs from the moment you open the puzzle until you finish. The server keeps the clock (start and finish are its own timestamps), and solves under 5 seconds record no time.

Then you get your result card: your cut-out compared with the target (orange = cut, should stay; blue hatching = should be cut), your solve time and how many players you were faster than, your score and the share of players you beat, your streak and rank (Scrap → Snipper → Folder → Paper Master, also set as your flair), and a spoiler-free result to share in the comments:

```
✂️ Snip #12 · 94% · ⏱ 1:23 · ✂ 7 snips · par ⛳ · 👁👁
```

### Folds

| Fold | What it makes | Copies when unfolded |
|---|---|---|
| Half | Symmetric objects: hearts, trees, rockets, faces, houses | 2 |
| Accordion | Chains: paper dolls holding hands, garlands | 6 |
| Quarter | Lace and four-way patterns | 4 |
| Eighth | Flowers, compass roses | 8 |
| Snowflake | Six-pointed stars and snowflakes | 12 |

Most days are one simple silhouette on the half fold (a tree, heart, house, crown, rocket…): cut from the fold around half of it and back to the fold, then keep the inside. A harder puzzle turns up now and then, toward the end of the week: a snowflake-fold star, a chain of paper dolls, a two-cut snowflake. The first time you meet a fold, a one-card explainer shows how it unfolds.

## The community gallery

- From the result card, **Make your own cut-out**: pick any fold, use up to 3 cuts, and share one per day to that day's gallery.
- Players upvote cut-outs. You can't vote on your own, and each person gets one vote per cut-out.
- **Moderators approve or remove** cut-outs from inside the gallery, using the Approve/Remove buttons and a Pending tab.
- At midnight Pacific, the **highest-voted approved cut-out** becomes the next day's puzzle. Every community puzzle is solvable by construction, because its maker's own cuts are the answer. The new post gets a stickied credit comment, and the maker gets the "Snip of the Day ✂" flair.
- If nothing was approved, Snip uses a hand-made puzzle for that weekday, so posting never waits on a moderator.

## For moderators

- **Install** the app in your subreddit. The first daily post is created automatically.
- **Menu → "Post today's Snip now"** creates the next daily post immediately, for testing or recovery.
- **App setting "Promote community cut-outs"** (on by default). Turn it off to use only the curated puzzles.
- Old posts stay playable forever. Their galleries close when the next day starts, and they link to today's Snip.

## How it's built

- **Devvit Web**: React 19 + Tailwind client, Hono server, Redis storage, a daily scheduler task at 08:00 UTC.
- **`src/shared/geometry.ts`**: the folding model. Each fold is a symmetry: a mirror (half), mirrors repeating along a strip (accordion), or 2*k* mirrored wedges around the center (quarter, eighth, snowflake). Cuts are polygons drawn on the folded piece. A spot on the unfolded paper is cut away if, folded back onto that piece, it falls inside a cut.
- **`src/shared/score.ts`**: scoring rasterizes both cut-outs at 160×160 and compares the cut-away regions. Your cut-out is first slid (up to a quarter of the paper) to where it best lines up with the target, so drawing the right shape a little off-center isn't punished. Your score is then how much your shape overlaps the target's (shared area ÷ combined area of the shape that matters: the object for a silhouette, the holes for a snowflake). 95% overlap or better scores 100; 25% or less scores 0. **The server scores every unfold itself** using the same code, so a client can't claim a score it didn't cut.
- **`src/shared/scissors.ts`**: the scissors: grid snapping, starting on an edge, ending where the scissors leave the paper, splitting the folded paper into two pieces (walking its edge each way), and counting snips (a puzzle's par is its own cut-out's snips plus one; **the server recounts every cut** and rejects any over budget).
- **`src/shared/rules.ts`**: streaks, ranks, promotion and curated scheduling, all pure functions with unit tests.
- Rendering is plain SVG. The folded piece shows its cuts as mask holes. Unfolding animates the copies opening, then settles into one seamless sheet. Each cut is clipped to the folded piece first, the way real paper behaves.

### Run it

```bash
npm install
npm run dev          # devvit playtest in your test subreddit
npm run test:unit    # geometry, scoring and rules tests
npm run test:types && npm run lint
```

Requires Node 24 and `npx devvit login`.
