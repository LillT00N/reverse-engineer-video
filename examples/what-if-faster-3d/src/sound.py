"""Soundtrack: upbeat comic loop (scripts/score.py) ducked under the narrator + effects from events.json.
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
def honk():
    t = S.t_(.28); x = np.sign(np.sin(2 * np.pi * 392 * t)) + np.sign(np.sin(2 * np.pi * 494 * t))
    return S.ff(x, 'lowpass=f=2200') * S.att(t, .01) * np.minimum(1, (len(t) - np.arange(len(t))) / (.03 * SR)) * .5
def splat():
    t = S.t_(.25); x = S.ff(nz(.25), 'lowpass=f=1200') * np.exp(-t / .04) + S.sweep(300 * np.exp(-t * 18) + 80) * np.exp(-t / .06)
    return x / np.abs(x).max()
def sizzle():
    t = S.t_(1.6); x = S.ff(nz(1.6), 'highpass=f=3000') * (.4 + .6 * np.abs(np.sin(t * 37))) * np.exp(-t / .9) * S.att(t, .1)
    return x / np.abs(x).max()
def glass():
    out = np.zeros(int(1.6 * SR))
    for k in range(14):
        f = rng.uniform(2500, 6500); t = S.t_(.5); s = np.sin(2 * np.pi * f * t) * np.exp(-t / rng.uniform(.04, .15)) * S.att(t, .001)
        i = int(rng.uniform(0, 1.0) * SR); out[i:i + len(s)] += s[:len(out) - i]
    t = S.t_(1.6); out += S.ff(nz(1.6), 'highpass=f=2000') * np.exp(-t / .12) * 1.5
    return out / np.abs(out).max()
def boom():
    t = S.t_(2.0); x = S.sweep(70 * np.exp(-t * 3) + 30) * np.exp(-t / .7) * 1.2 + S.ff(nz(2.0), 'lowpass=f=400') * np.exp(-t / .5)
    x += S.ff(nz(2.0), 'highpass=f=1500') * np.exp(-t / .03) * .6
    return x * S.att(t, .002) / np.abs(x).max()
def launch():
    t = S.t_(2.5); x = S.ff(nz(2.5), 'lowpass=f=900') * S.att(t, .3) * np.exp(-t / 1.5) + S.sweep(120 + 500 * t) * .25 * np.exp(-t / 1.2)
    return x / np.abs(x).max()
def zap():
    t = S.t_(2.0); x = S.sweep(200 * np.exp(t * 2.0)) * S.att(t, .5) * np.exp(-np.maximum(0, t - 1.2) / .2) + S.ff(nz(2.0), 'highpass=f=4000') * t / 2 * .4
    return x / np.abs(x).max()
SFX = {'whoosh': (S.sfx('whoosh'), -14), 'stamp': (S.sfx('stamp'), -10), 'pop': (S.sfx('pop'), -12), 'tick': (S.sfx('tick'), -12), 'splat': (splat(), -12),
       'honk': (honk(), -10), 'sizzle': (sizzle(), -18), 'glass': (glass(), -13), 'boom': (boom(), -5), 'launch': (launch(), -11), 'zap': (zap(), -14)}
m = S.music(dur, 132)[:len(mix)]; m = np.pad(m, (0, len(mix) - len(m)))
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
