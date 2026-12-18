"""Soundtrack: comic military march (scripts/score.py) ducked under the narrator + effects from events.json.
python sound.py <out.wav>   (run from src/; then scripts/loudness.py)"""
import importlib.util, json, os, sys, wave
import numpy as np
here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('score', os.path.join(here, '../../../scripts/score.py')); S = importlib.util.module_from_spec(spec); spec.loader.exec_module(S)
SR, db = S.SR, S.db
ev, tl = json.load(open(os.path.join(here, 'events.json'))), json.load(open(os.path.join(here, 'audio/timeline.json')))
voice = S.read_wav(os.path.join(here, 'audio/voice.wav'))
dur = tl['duration']; n = int(dur * SR); mix = np.zeros(n + SR * 3)
rng = np.random.default_rng(3)

def shot():  # musket: sharp crack + short low body + smoky tail
    t = S.t_(0.7)
    crack = S.ff(rng.standard_normal(len(t)), 'highpass=f=900,lowpass=f=6000') * S.att(t, 0.0005) * np.exp(-t / 0.018)
    body = S.ff(rng.standard_normal(len(t)), 'lowpass=f=500:p=2') * S.att(t, 0.002) * np.exp(-t / 0.12)
    thump = S.sweep(90 * np.exp(-t * 20) + 50) * S.att(t, 0.002) * np.exp(-t / 0.08)
    x = crack / np.abs(crack).max() * .8 + body / np.abs(body).max() * .5 + thump * .5
    return x / np.abs(x).max()
def chain():
    out = np.zeros(int(.9 * SR))
    for k, f in enumerate([2200, 2900, 2500, 3300]):
        t = S.t_(.4); s = (np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 2.76 * t)) * np.exp(-t / .07) * S.att(t, .001)
        i = int(k * .09 * SR); out[i:i + len(s)] += s[:len(out) - i]
    return out / np.abs(out).max()
def coin():
    t = S.t_(1.0); x = sum(np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, d in [(2637, .35), (3520, .25), (5274, .12)])
    return x * S.att(t, .002) / 2
def clang():
    t = S.t_(0.5); x = sum(np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, d in [(1850, .12), (2710, .08), (4120, .05)])
    x = x + S.ff(rng.standard_normal(len(t)), 'highpass=f=2500') * np.exp(-t / .01) * .3
    return x * S.att(t, .0005) / np.abs(x).max()
SFX = {'clang': (clang(), -14), 'thud': (S.sfx('thud'), -11),'shot': (shot(), -9), 'whoosh': (S.sfx('whoosh'), -16), 'stamp': (S.sfx('stamp'), -10), 'buzz': (S.sfx('thud'), -9),
       'chain': (chain(), -14), 'coin': (coin(), -12), 'pop': (S.sfx('pop'), -12)}

m = S.music(dur, 112)[:len(mix)]; m = np.pad(m, (0, len(mix) - len(m)))
a = np.abs(np.pad(voice, (0, len(mix) - len(voice)))); w = int(.15 * SR)
venv = np.convolve(a, np.ones(w) / w, 'same'); duck = 1 - .5 * np.clip(venv / (venv.max() * .25 + 1e-9), 0, 1)
fade = np.clip((dur - .3 - np.arange(len(mix)) / SR) / 1.2, 0, 1)
mix += m * db(-22) * duck * fade
for c in ev['cues']:
    x, g = SFX[c['type']]; i = int(c['t'] * SR); j = min(len(mix), i + len(x)); mix[i:j] += x[:j - i] * db(g)
voice = voice / (np.abs(voice).max() + 1e-9) * db(-3); mix[:len(voice)] += voice
mix = mix[:n]; pk = np.abs(mix).max()
if pk > db(-.5): mix = mix / pk * db(-.5)
with wave.open(sys.argv[1], 'wb') as f: f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes((np.clip(mix, -1, 1) * 32767).astype(np.int16).tobytes())
print('ok', sys.argv[1], round(n / SR, 2), 's', len(ev['cues']), 'cues')
