"""Soundtrack for "What if you got faster every step?": comic loop (scripts/score.py) ducked under the narrator + effects from events.json.
python sound.py <out.wav>   (run from src/; then loudnorm to -14 LUFS for TikTok)"""
import importlib.util, json, os, sys, wave
import numpy as np
here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('score', os.path.join(here, '../../../scripts/score.py')); S = importlib.util.module_from_spec(spec); spec.loader.exec_module(S)
SR, db = S.SR, S.db
ev, tl = json.load(open(os.path.join(here, 'events.json'))), json.load(open(os.path.join(here, 'audio/timeline.json')))
voice = S.read_wav(os.path.join(here, 'audio/voice.wav'))
dur = tl['duration']; n = int(dur * SR); mix = np.zeros(n + SR * 3)
rng = np.random.default_rng(7)
def nz(sec): return rng.standard_normal(int(sec * SR))
def splat():
    t = S.t_(.25); x = S.ff(nz(.25), 'lowpass=f=1200') * np.exp(-t / .04) + S.sweep(300 * np.exp(-t * 18) + 80) * np.exp(-t / .06)
    return x / np.abs(x).max()
def sizzle():
    t = S.t_(1.6); x = S.ff(nz(1.6), 'highpass=f=3000') * (.4 + .6 * np.abs(np.sin(t * 37))) * np.exp(-t / .9) * S.att(t, .1)
    return x / np.abs(x).max()
def buzz():  # wrong-answer buzzer for the big red X
    t = S.t_(.45); x = np.sign(np.sin(2 * np.pi * 110 * t)) + .5 * np.sign(np.sin(2 * np.pi * 117 * t))
    return S.ff(x, 'lowpass=f=1800') * S.att(t, .005) * np.minimum(1, (len(t) - np.arange(len(t))) / (.05 * SR)) * .5
def crash():  # stock crash: falling whistle + thud
    t = S.t_(1.4); x = S.sweep(1400 * np.exp(-t * 2.2) + 120) * .5 * np.exp(-np.maximum(0, t - .9) / .1)
    t2 = S.t_(.8); th = S.sweep(90 * np.exp(-t2 * 4) + 40) * np.exp(-t2 / .25) + S.ff(rng.standard_normal(len(t2)), 'lowpass=f=500') * np.exp(-t2 / .15)
    out = np.zeros(len(t) + len(t2)); out[:len(t)] += x; out[int(.9 * SR):int(.9 * SR) + len(t2)] += th * 1.4
    return out / np.abs(out).max()
def crack():
    t = S.t_(.35); x = S.ff(nz(.35), 'highpass=f=1200') * np.exp(-t / .02) + S.ff(nz(.35), 'bandpass=f=900') * np.exp(-t / .08) * .6
    return x / np.abs(x).max()
def cricket():
    out = np.zeros(int(2.4 * SR))
    for k in range(4):
        t = S.t_(.22); s = np.sin(2 * np.pi * 4500 * t) * (np.sin(2 * np.pi * 30 * t) > 0) * S.att(t, .01) * np.exp(-t / .2)
        i = int(k * .55 * SR); out[i:i + len(s)] += s
    return out
def fax():  # dial-up / fax screech
    t = S.t_(1.8); f = np.where(t < .5, 1200 + 900 * (np.sin(2 * np.pi * 6 * t) > 0), 1800 + 600 * np.sin(2 * np.pi * 37 * t))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * .6 + S.ff(nz(1.8), 'bandpass=f=2500') * (t > .9) * .5
    return x * S.att(t, .01) * np.minimum(1, (len(t) - np.arange(len(t))) / (.1 * SR))
def radio():
    t = S.t_(.9); x = S.ff(nz(.9), 'bandpass=f=1800') * (.5 + .5 * np.sin(2 * np.pi * 9 * t)) * np.exp(-t / .5)
    return x / np.abs(x).max()
def cluck():
    out = np.zeros(int(1.0 * SR))
    for k, f in enumerate([700, 650, 900]):
        t = S.t_(.12); x = np.sin(2 * np.pi * (f + 400 * np.exp(-t * 30)) * t) * np.exp(-t / .05) + S.ff(nz(.12), 'bandpass=f=1500') * np.exp(-t / .02) * .5
        i = int(k * .16 * SR); out[i:i + len(x)] += x
    return out / np.abs(out).max()
SFX = {'tick': (S.sfx('tick'), -12), 'cluck': (cluck(), -12), 'ding': (S.sfx('ding'), -12), 'fax': (fax(), -15), 'radio': (radio(), -14), 'whoosh': (S.sfx('whoosh'), -14), 'stamp': (S.sfx('stamp'), -10), 'pop': (S.sfx('pop'), -13), 'buzz': (buzz(), -12), 'crash': (crash(), -7),
       'crack': (crack(), -8), 'cricket': (cricket(), -16), 'sizzle': (sizzle(), -18)}
m = S.music(dur, 120)[:len(mix)]; m = np.pad(m, (0, len(mix) - len(m)))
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
