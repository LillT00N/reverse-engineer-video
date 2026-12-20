# Example: "What if humans never needed to sleep again?"

Canvas 2D, narrated, 1080×1920, ~42 s. New cast drawn by `mii()` in `src/main.js`, after the user's reference sheet:
round heads with half-lidded stern eyes, side ears, swept hair, slim suits and coats with lapels and ties, tube limbs, mitten hands.
Presets in `CAST`: SURG (cap, mask, clipboard), DOC (lab coat, stethoscope), CEO (navy suit), GEN (olive uniform, peaked cap), BOSS (charcoal suit, mustache), PAT (arm sling).
Poses: stand, walk, run, cheer, panic, shrug, point, pointL, hips, hold, face, salute, flip, cross, sling. Faces: neutral, happy, shock, sad, angry, shout (+ talk from bubbles).


```bash
/tmp/kvenv/bin/python scripts/tts_kokoro.py examples/what-if-no-sleep/src/script.json examples/what-if-no-sleep/src/audio --model /tmp/kokoro
(cd examples/what-if-no-sleep/src && python3 events.py)
node scripts/render.cjs examples/what-if-no-sleep/src work/nsl/video-full.mp4 --end 33.28 --workers 4   # ~1.2 min
.venv/bin/python examples/what-if-no-sleep/src/sound.py work/nsl/draft.wav
ffmpeg -i work/nsl/draft.wav -af loudnorm=I=-14:TP=-1.5 -ar 44100 work/nsl/sound.wav
bash scripts/mux.sh work/nsl/video-full.mp4 work/nsl/sound.wav work/nsl/final.mp4
```
