# What if you got faster every second? (Blender version)

Same story, narration, captions and sound as `examples/what-if-faster`, but rendered in Blender 4.2 (Cycles, CPU, headless)
with sculpted, rigged toy-style characters. All characters are original and built in code (`char.py`): quad-sphere heads
sculpted with brush displacements, shape-key expressions, boolean mouths with teeth, curve-strand ridged hair, bone-rigged limbs.

```
blender -b -P test_chars.py                       # character test stills
STEP=2 SPP=6 blender -b -t 2 -P build.py -- render /tmp/frames 1 569      # run 2 of these in parallel (1..569, 571..1137)
blender -b -P build.py -- heads /tmp/heads.json   # head screen positions for speech bubbles
FFMPEG=../../../node_modules/ffmpeg-static/ffmpeg python compose.py /tmp/frames /tmp/heads.json /tmp/video.mp4
ffmpeg -i /tmp/video.mp4 -i sound.wav -c:v copy -c:a aac -b:a 192k -shortest final.mp4
```

`STEP=2` renders every other frame (12 fps picture); `compose.py` holds frames and draws the 2D overlay at 24 fps.
On 4 CPUs that is about 9 frames a minute, ~1 hour for 47 s. Skies are Poly Haven CC0 HDRIs
(`kloofendal_48d_partly_cloudy_puresky_2k.hdr`, `studio_small_08_2k.hdr`) in /tmp/assets.
