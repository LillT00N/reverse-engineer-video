# Example: "What if nobody could ever get sick again?"

Canvas 2D, narrated, 1080×1920, ~42 s. New cast drawn by `mii()` in `src/main.js`, after the user's reference sheet:
round heads with half-lidded stern eyes, side ears, swept hair, slim suits and coats with lapels and ties, tube limbs, mitten hands.
Presets in `CAST`: SURG (cap, mask, clipboard), DOC (lab coat, stethoscope), CEO (navy suit), GEN (olive uniform, peaked cap), BOSS (charcoal suit, mustache), PAT (arm sling).
Poses: stand, walk, run, cheer, panic, shrug, point, pointL, hips, hold, face, salute, flip, cross, sling. Faces: neutral, happy, shock, sad, angry, shout (+ talk from bubbles).

Fact: about two thirds of Civil War soldier deaths were from disease (American Battlefield Trust).

```bash
/tmp/kvenv/bin/python scripts/tts_kokoro.py examples/what-if-no-sickness/src/script.json examples/what-if-no-sickness/src/audio --model /tmp/kokoro
(cd examples/what-if-no-sickness/src && python3 events.py)
node scripts/render.cjs examples/what-if-no-sickness/src work/nos/video-full.mp4 --end 42.134 --workers 4   # ~1.2 min
.venv/bin/python examples/what-if-no-sickness/src/sound.py work/nos/draft.wav
ffmpeg -i work/nos/draft.wav -af loudnorm=I=-14:TP=-1.5 -ar 44100 work/nos/sound.wav
bash scripts/mux.sh work/nos/video-full.mp4 work/nos/sound.wav work/nos/final.mp4
```
