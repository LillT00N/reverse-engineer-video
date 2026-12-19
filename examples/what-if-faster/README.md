# Example: "What if you got faster every second?"

Mode A, canvas 2D, narrated, vertical 1080×1920, ~47 s. Same cartoon rig and overlay as `what-if-british-won` (round-headed characters, cream banner, 1–3 word captions with a yellow active word, comic action words), plus scrolling parallax backgrounds, speed lines, motion ghosts, a sonic boom, a meteor trail, a launch into space and a light-speed tunnel.

Rule of the story: +1 mph every second, never stopping.

| Beat | Check |
|---|---|
| 30 s → 30 mph, past the fastest human | Usain Bolt's top speed ≈ 27.8 mph (44.7 km/h, 2009) |
| 12 min 47 s → 767 mph, sound barrier | speed of sound at sea level ≈ 343 m/s = 767 mph |
| 1 h → 3,600 mph | 3,600 s × 1 mph/s |
| ~7 h → 25,000 mph, escape velocity | Earth escape velocity 11.2 km/s ≈ 25,000 mph (6.9 h) |
| ~21 years → speed of light | 670,616,629 mph ÷ 3,600 ÷ 24 ÷ 365.25 ≈ 21.3 years (ignoring relativity, which is the joke) |

```bash
/path/to/venv-with-kokoro/bin/python scripts/tts_kokoro.py examples/what-if-faster/src/script.json examples/what-if-faster/src/audio --model /path/to/kokoro
(cd examples/what-if-faster/src && python3 events.py)
node scripts/render.cjs examples/what-if-faster/src work/wf/video-full.mp4 --end 47.41 --workers 4     # ~1.5 min on 4 CPUs
.venv/bin/python examples/what-if-faster/src/sound.py work/wf/draft.wav
ffmpeg -i work/wf/draft.wav -af loudnorm=I=-14:TP=-1.5 -ar 44100 work/wf/sound.wav
bash scripts/mux.sh work/wf/video-full.mp4 work/wf/sound.wav work/wf/final.mp4
```
