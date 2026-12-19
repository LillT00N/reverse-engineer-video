# Example: "What if you got faster every second?" (chunky 3D toy style)

The same story, narration, events and sound as `../what-if-faster`, re-made in three.js with chunky toy-like 3D characters
(big egg heads with ridged sculpted hair, white eyes with irises and moving lids, big round nose, ears, wrinkle lines, open mouth with teeth,
round bodies in suits/hoodies/track tops, mitten hands, glossy shoes), bright 3D sets, an orange banner and heavy white captions with a yellow active word.

- `src/char3d.js`: `makeChar(opts)`, `face(c, {expr, talk, blink, look})`, `pose(c, name, phase)`, `ghostify()` for motion trails.
- `src/main3d.js`: sets (street, park, track, highway, desert, dusk, space, light tunnel), the 11 scenes, the 2D overlay.
- The runner stays near the origin and the world slides past, so huge speeds need no huge worlds.

```bash
(cd examples/what-if-faster-3d/src && python3 events.py)          # needs audio/timeline.json from the 2D example's TTS step
node scripts/render.cjs examples/what-if-faster-3d/src work/w3/video-full.mp4 --end 47.41 --workers 4    # ~5 min on 4 CPUs (software WebGL)
bash scripts/mux.sh work/w3/video-full.mp4 work/wf/sound.wav work/w3/final.mp4    # sound.wav from ../what-if-faster (sound.py + loudnorm -14)
```
