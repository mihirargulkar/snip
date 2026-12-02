# Demo video source

`snip-demo.mp4` (1920×1080, 30 fps, ~39 s) is real gameplay from the local preview, recorded with
Chrome's screencast and composed with ffmpeg.

1. Start the local preview server (port 5178).
2. `node record.mjs <workdir>`: plays puzzle #3 with a visible fingertip, saves timestamped frames + `beats.json`.
3. Turn frames into `play.mp4` (see the `frames.txt` concat step in the session notes), and `beats-rel.json`.
4. `node art.mjs <workdir>/art`: captions, wordmark and closing card as PNGs.
5. `python3 compose.py <out.mp4>`: phone on the mat, captions per beat, hero intro, outro, crossfades.

Paths inside the scripts point at the original scratch folder and the stageshow playwright-core install; adjust them to re-run.
