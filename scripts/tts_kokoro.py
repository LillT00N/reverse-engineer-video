"""Offline narrator voice + word timings (for machines where edge-tts can't reach its server).
Kokoro (kokoro-onnx) speaks each line; faster-whisper times the words.

python tts_kokoro.py script.json outdir --model DIR   (DIR has kokoro-v1.0.onnx + voices-v1.0.bin)
script.json: {"lead", "tail", "voice", "speed", "lines": [{"id", "text", "cap"?, "gap"}]}
  "cap" = what the captions show when it differs from what is spoken (digits instead of spelled-out years).
-> outdir/voice.wav (24 kHz mono), outdir/timeline.json in the same format as tts.py.
"""
import json, os, sys
import numpy as np, soundfile as sf

spec, out = json.load(open(sys.argv[1])), sys.argv[2]
mdir = sys.argv[sys.argv.index('--model') + 1] if '--model' in sys.argv else os.environ.get('KOKORO_DIR', '.')
from kokoro_onnx import Kokoro
from faster_whisper import WhisperModel
k = Kokoro(os.path.join(mdir, 'kokoro-v1.0.onnx'), os.path.join(mdir, 'voices-v1.0.bin'))
wm = WhisperModel('base.en', device='cpu', compute_type='int8')
SR = 24000
os.makedirs(out, exist_ok=True)


def trim(a, thr=0.01, pad=0.03):
    loud = np.nonzero(np.abs(a) > thr)[0]
    return a[max(0, loud[0] - int(pad * SR)): loud[-1] + int(pad * SR)] if len(loud) else a


audio, lines, t = [np.zeros(int(spec.get('lead', 0.1) * SR))], [], spec.get('lead', 0.1)
for ln in spec['lines']:
    a, sr = k.create(ln['text'], voice=spec.get('voice', 'am_michael'), speed=spec.get('speed', 1.1), lang='en-us')
    assert sr == SR
    a = trim(np.asarray(a, np.float32))
    a16 = np.interp(np.linspace(0, len(a) - 1, int(len(a) * 16000 / SR)), np.arange(len(a)), a).astype(np.float32)
    segs, _ = wm.transcribe(a16, word_timestamps=True, language='en')
    ww = [w for s in segs for w in s.words]
    caps = (ln.get('cap') or ln['text']).split()
    dur = len(a) / SR
    if len(ww) == len(caps):
        times = [(w.start, w.end) for w in ww]
    else:  # spread caption words over the spoken span by length
        s0, s1 = (ww[0].start, ww[-1].end) if ww else (0, dur)
        L = np.cumsum([0] + [len(c) + 2 for c in caps]); L = L / L[-1]
        times = [(s0 + (s1 - s0) * L[i], s0 + (s1 - s0) * L[i + 1]) for i in range(len(caps))]
    words = [{'w': c, 'start': round(t + a_, 3), 'end': round(t + min(b_, dur), 3)} for c, (a_, b_) in zip(caps, times)]
    lines.append({'id': ln['id'], 'start': round(t, 3), 'end': round(t + dur, 3), 'text': ln.get('cap') or ln['text'], 'words': words})
    print(ln['id'], f'{t:.2f}-{t + dur:.2f}', 'aligned' if len(ww) == len(caps) else f'spread ({len(ww)} vs {len(caps)})')
    audio += [a, np.zeros(int(ln.get('gap', 0.3) * SR))]
    t += dur + ln.get('gap', 0.3)
audio.append(np.zeros(int(spec.get('tail', 1.5) * SR)))
v = np.concatenate(audio)
sf.write(os.path.join(out, 'voice.wav'), v, SR, subtype='PCM_16')
json.dump({'duration': round(len(v) / SR, 3), 'lines': lines}, open(os.path.join(out, 'timeline.json'), 'w'), indent=1)
print('duration', round(len(v) / SR, 2))
