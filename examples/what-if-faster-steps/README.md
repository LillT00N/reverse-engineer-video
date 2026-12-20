# Example: "What if you got faster with every step you took?"

Canvas 2D, narrated, 1080×1920, ~42 s. New cast drawn by `mii()` in `src/main.js`, after the user's reference sheet:
round heads with half-lidded stern eyes, side ears, swept hair, slim suits and coats with lapels and ties, tube limbs, mitten hands.
Presets in `CAST`: SURG (cap, mask, clipboard), DOC (lab coat, stethoscope), CEO (navy suit), GEN (olive uniform, peaked cap), BOSS (charcoal suit, mustache), PAT (arm sling).
Poses: stand, walk, run, cheer, panic, shrug, point, pointL, hips, hold, face, salute, flip, cross, sling. Faces: neutral, happy, shock, sad, angry, shout (+ talk from bubbles).


```bash
/tmp/kvenv/bin/python scripts/tts_kokoro.py examples/what-if-faster-steps/src/script.json examples/what-if-faster-steps/src/audio --model /tmp/kokoro
(cd examples/what-if-faster-steps/src && python3 events.py)
node scripts/render.cjs examples/what-if-faster-steps/src work/nfs/video-full.mp4 --end 42.529 --workers 4   # ~1.2 min
.venv/bin/python examples/what-if-faster-steps/src/sound.py work/nfs/draft.wav
ffmpeg -i work/nfs/draft.wav -af loudnorm=I=-14:TP=-1.5 -ar 44100 work/nfs/sound.wav
bash scripts/mux.sh work/nfs/video-full.mp4 work/nfs/sound.wav work/nfs/final.mp4
```

Math: stride 1.5 m, step n moves at n+3 mph → step 767 ≈ 18 s in, step 10,000 ≈ 27 s, step 25,000 (escape velocity ≈ 25,000 mph) ≈ 30 s.
