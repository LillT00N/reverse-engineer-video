# Example: "What if the British had won the American Revolution?"

Mode A, canvas 2D, narrated, vertical 1080×1920, ~51 s. Style: cartoon history explainers (big round heads with simple faces, stick limbs, uniforms and tricornes, outlined flat backgrounds, a cream date banner, 1–3 word captions with the spoken word in yellow, comic action words, musket flashes). Story, code and sound are original.

- `src/script.json` → narrator: `scripts/tts_kokoro.py` (offline Kokoro voice `am_michael` + faster-whisper word timings; edge-tts can't reach its server from every machine).
- `src/events.py` → `src/events.json`: scene cuts, banners, musket flashes, action words and sound cues, shared by picture and sound.
- `src/main.js`: the character rig `guy()` (poses: stand, walk, aim, charge, ready, cheer, surrender, shiver, cross, shrug, point, tied, fall, flag, run) and the 11 scenes.
- `src/sound.py`: the comic march from `scripts/score.py`, ducked under the voice, + musket shots, whooshes, stamps, chain, coin.

Fonts: Bangers, Lilita One (SIL OFL 1.1).

```bash
/path/to/venv-with-kokoro-onnx-and-faster-whisper/bin/python scripts/tts_kokoro.py examples/what-if-british-won/src/script.json examples/what-if-british-won/src/audio --model /path/to/kokoro
(cd examples/what-if-british-won/src && python3 events.py)
node scripts/render.cjs examples/what-if-british-won/src work/bw/video-full.mp4 --end 50.79 --workers 4     # ~1 min on 4 CPUs
.venv/bin/python examples/what-if-british-won/src/sound.py work/bw/draft.wav
ffmpeg -i work/bw/draft.wav -af loudnorm=I=-14:TP=-1.5 work/bw/sound.wav     # TikTok loudness (the repo default is -26 LUFS)
bash scripts/mux.sh work/bw/video-full.mp4 work/bw/sound.wav work/bw/final.mp4
```

## Facts

| Fact | Source |
|---|---|
| Burgoyne surrendered at Saratoga (Oct 1777); the win brought France into the war (Treaty of Alliance, Feb 1778) | standard history (e.g. NPS, Saratoga NHP) |
| Proclamation of 1763 reserved land west of the Appalachians for Native nations | Royal Proclamation of 1763 |
| Slavery Abolition Act 1833 (Britain); 13th Amendment 1865 (U.S.), 32 years later | UK Parliament; U.S. National Archives |
Everything after Saratoga is counterfactual by design.
