# Devpost hero source

Built with the stageshow kit (a still, 1200×800 filmed at 2×). To re-render: copy this folder to
`stageshow/examples/snip-hero/`, add `draw.png` (copy `../2-draw-light.png`), run the stageshow
playground, then:

    node scripts/film.mjs "<playground>/?capture=snip-hero" --still --pad 0 --width 1280 --out 0-hero.png
