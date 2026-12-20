# Example: "What if your TikTok doubled its followers every second?"

Mode B (new episode in an already recreated style), made from `../x-followers/src` — style: OutwardAnimates, spec in `../outwardanimates-style.md`. 49 s, vertical 1080×1920, no narration.

## Formula

F(t) = 2^(t − 2): 1 follower at 2 s, doubling every second. The title runs 0–2 s.

## What changed from x-followers

- Title, end card ("What should we double next? Tell us in the comments") and the TikTok milestones.
- New caption beats: "You just passed Khaby Lame." at 29.3 s (163M) and "Everyone on TikTok." at 33 s (2B); sound hits moved to match.

## Facts used (checked December 2026)

| Fact | Value | Source |
|---|---|---|
| TikTok monthly active users | 2B+ (Q1 2026) | Sensor Tower, via Jing Daily, Apr 2026 |
| Most-followed TikTok account | Khaby Lame, ~163M (23 Oct 2026) | Wikipedia, "List of most-followed TikTok accounts" |
| World population | ~8.3B | UN World Population Prospects 2024 |
| People who have ever lived | ~117B | Population Reference Bureau |
| Netherlands | ~18M | CBS |
| Stars in the Milky Way | 100–400B | NASA |

## Run it

```bash
node scripts/render.cjs examples/tiktok-followers/src work/tt/video-full.mp4 --end 49 --workers 4
.venv/bin/python examples/tiktok-followers/src/sound.py work/tt/draft.wav 49
.venv/bin/python scripts/loudness.py work/tt/draft.wav work/tt/sound-full.wav
bash scripts/mux.sh work/tt/video-full.mp4 work/tt/sound-full.wav work/tt/final.mp4
```
