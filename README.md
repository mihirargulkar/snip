# Snip

**Fold the paper. Make your cuts. Unfold to match today's cut-out.**

Snip is a daily paper-cutting puzzle for Reddit, built on Devvit Web. Everyone gets the same cut-out each day: a heart, a rocket, a castle, a butterfly. You see it unfolded, but you cut it while it's folded in half, so the puzzle is working out *where on the folded half* each cut has to go. Then you unfold it to see if it matches. Like Wordle, your score is how many tries it takes: 1/6 to 6/6.

The community makes the puzzles too. After you play, make your own cut-out. Moderators approve the good ones, and the top-voted approved cut-out becomes **tomorrow's** puzzle, credited to its maker.

## How to play

The first time you play, a three-card walkthrough shows each move on real paper (tap **?** to see it again). Your timer starts after it closes.

1. **Look at today's target** in the **Make this** card.
2. **Cut with scissors.** The paper is folded graph paper; the fold edge is highlighted and labeled **FOLD**. Tap an edge, the fold, or the edge an earlier cut left to start the scissors, then tap (or drag to) grid points: each one is a **straight snip**. Tap your previous point to back up, or drag any point of the cut to move it. When the scissors reach an edge, the paper splits in two: **tap the piece to keep** and the other falls away. Undo brings a cut's lines back so you can adjust them. Cutting into a fold makes a hole when it unfolds. Make as many cuts as your snips allow.
   - **Snips are the challenge.** Each puzzle has a **par**: one more than the fewest snips its cut-out takes, so a perfectly efficient cut finishes under par. You get the fewest + 3 snips, and solving at or under par earns ⛳.
3. **Unfold.** The paper opens up and you see your cut-out next to the target. If it matches, you've solved it. If not, the comparison appears right on your paper (the target's outline dashed, red hatching on paper to **cut**, faded ghost paper you should have **kept**) with a nudge ("So close", "Getting there", "Not yet"), never a number. A match gets its moment: the target's outline traces around your shape and a Match stamp lands.
4. **Try again.** You get 6 unfolds. **Your score is the unfold that matched**: 1/6 is the best, X/6 if none did. A row of tiles fills in as you go, one per unfold, colored by how close it came.

A **timer** runs from the moment you open the puzzle until you finish. The server keeps the clock (start and finish are its own timestamps), and solves under 5 seconds record no time.

Then you get your result card: your cut-out compared with the target (**Cut this**: red hatching; **Keep this**: ghost paper; the target's outline dashed), how many unfolds it took and the share of players who needed more, your solve time, your streak and rank (Scrap → Snipper → Folder → Paper Master, also set as your flair), and a spoiler-free result to share in the comments:

```
✂️ Snip #12 · 3/6 ⬜🟨🟩 · ✂ 7 snips · −1 ⛳
```

### The fold

Every Snip is a half fold: what you cut on the right half is mirrored onto the left. Most days are a simple silhouette (a tree, heart, house, crown, rocket…): cut from the fold around half of it and back to the fold, then keep the inside. Harder ones with more snips (a butterfly, a castle) land on weekends.

## The community gallery

- From the result card, **Make your own cut-out**: cut freely on the half fold, and share one per day to that day's gallery.
- Players upvote cut-outs. You can't vote on your own, and each person gets one vote per cut-out.
- **Moderators approve or remove** cut-outs from inside the gallery, using the Approve/Remove buttons and a Pending tab. Players see only approved cut-outs (and their own while it waits), and can vote only on approved ones.
- Each day's post goes up at 08:00 UTC (midnight Pacific in winter, 1 a.m. in summer), and the **highest-voted approved cut-out** becomes the next day's puzzle. Every community puzzle is solvable by construction, because its maker's own cuts are the answer. The new post gets a stickied credit comment, and the maker gets the "Snip of the Day ✂" flair.
- If nothing was approved, Snip uses a hand-made puzzle for that weekday, so posting never waits on a moderator.

## For moderators

- **Install** the app in your subreddit. The first daily post is created automatically.
- **Menu → "Post today's Snip now"** creates the next daily post immediately, for testing or recovery.
- **App setting "Promote community cut-outs"** (on by default). Turn it off to use only the curated puzzles.
- Old posts stay playable forever. Their galleries close when the next day starts, and they link to today's Snip.

## How it's built

- **Devvit Web**: React 19 + Tailwind client, Hono server, Redis storage, a daily scheduler task at 08:00 UTC.
- **`src/shared/geometry.ts`**: the folding model. The half fold is a mirror. (The model also supports accordion, quarter, eighth and snowflake folds, which the game doesn't use.) Cuts are polygons drawn on the folded piece. A spot on the unfolded paper is cut away if, folded back onto that piece, it falls inside a cut.
- **`src/shared/score.ts`**: scoring rasterizes both cut-outs at 160×160 and compares the cut-away regions. If your whole shape is just in the wrong place, it's first slid by whole grid squares (any distance up or down, up to two sideways) to line up with the target, so the right shape a little off-center isn't punished. Each unfold's match is then how much your shape overlaps the target's (shared area ÷ combined area of the shape that matters: the object for a silhouette, the holes for a cut-out with holes). A match (which solves the puzzle) is the same shape: 99%+ overlap with at most a few pixels different, since every snip lands on the grid and an exact cut is always possible. Anything less, even one square off, only colors your tile (90%+ overlap is "so close"). **The server scores every unfold itself** using the same code, so a client can't claim a score it didn't cut.
- **`src/shared/scissors.ts`**: the scissors: grid snapping, starting on an edge, ending where the scissors leave the paper, splitting the folded paper into two pieces (walking its edge each way), and counting snips (a puzzle's par is its own cut-out's snips plus one; **the server recounts every cut** and rejects any over budget).
- **`src/shared/rules.ts`**: the attempts score (a match ends the play; six misses is X/6), tiles, streaks, ranks, promotion and curated scheduling, all pure functions with unit tests.
- Rendering is plain SVG. The folded piece shows its cuts as mask holes. Unfolding animates the copies opening, then settles into one seamless sheet. Each cut is clipped to the folded piece first, the way real paper behaves.

### Run it

```bash
npm install
npm run dev          # devvit playtest in your test subreddit
npm run test:unit    # geometry, scoring and rules tests
npm run test:types && npm run lint
```

Requires Node 24 and `npx devvit login`.
