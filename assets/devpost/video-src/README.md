# Demo video source

`snip-demo.mp4` (1920×1080, 60 fps, 36 s) is real gameplay from the local preview, recorded in 8× slow
motion (timers, animation frames, the clock and CSS animations all slowed in the page, and the preview
server started with `TIME_SCALE=8 PORT=5179`), captured with Chrome's screencast, then sped back up on
each frame's timestamp. Dropped capture frames become invisible, so motion stays smooth.

1. Start the local preview server (port 5178).
2. `node record.mjs <workdir>`: cuts the tree (puzzle #3) with the scissors and a visible fingertip, keeps it, unfolds, locks in, cuts a diamond in Make your own, opens the gallery; saves timestamped frames + `beats.json`.
3. Turn frames into `play.mp4` (see the `frames.txt` concat step in the session notes), and `beats-rel.json`.
4. `node art.mjs <workdir>/art`: captions, wordmark and closing card as PNGs.
5. `python3 compose.py <out.mp4>`: phone on the mat, captions per beat, hero intro, outro, crossfades.

Paths inside the scripts point at the original scratch folder and the stageshow playwright-core install; adjust them to re-run.

The published cut is dark mode: `SCHEME=dark node record.mjs <workdir>`, then `HERO=../0-hero-dark.png python3 compose.py <out.mp4>`.
