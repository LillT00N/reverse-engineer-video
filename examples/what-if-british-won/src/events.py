"""Builds events.json (scene cuts, banners, musket flashes, action words, sound cues) from audio/timeline.json.
Both main.js (picture) and sound.py (audio) read it, so a flash and its bang always land on the same frame.
python events.py   (run from src/)"""
import json, random
tl = json.load(open('audio/timeline.json'))
L = {l['id']: l for l in tl['lines']}
def w(line, word, n=0):
    ws = [x for x in L[line]['words'] if x['w'].lower().strip('.,?!').startswith(word)]
    return ws[n]['start'] if ws else L[line]['start']
cut = lambda i: round(L[i]['start'] - 0.12, 3) if i != 's1' else 0.0
R = random.Random(1775)

scenes = [['lexington', cut('s1')], ['saratoga', cut('s2')], ['surrender', cut('s3')], ['breakout', cut('s4')], ['paris', cut('s5')],
          ['valleyforge', cut('s6')], ['london', cut('s7')], ['frontier', cut('s8')], ['abolition', cut('s9')], ['today', cut('s10')], ['outro', cut('s11')]]
banners = [[0, 'WHAT IF?'], [cut('s2'), 'SARATOGA · 1777'], [cut('s5'), 'PARIS · 1778'], [cut('s6'), 'VALLEY FORGE · 1778'],
           [cut('s7'), 'LONDON · 1779'], [cut('s8'), 'THE FRONTIER · 1790'], [cut('s9'), 'LONDON · 1833'], [cut('s10'), 'TODAY'], [cut('s11'), 'YOU DECIDE']]

shots = []
def volley(t0, t1, xs, ys, every):
    t = t0
    while t < t1:
        shots.append({'t': round(t, 3), 'x': R.uniform(*xs), 'y': R.uniform(*ys)}); t += every * R.uniform(0.7, 1.3)
volley(0.25, cut('s2') - 0.2, (180, 900), (800, 1080), 0.42)
volley(w('s2', 'battle') - 0.05, cut('s3') - 0.3, (150, 930), (820, 1060), 0.38)
volley(w('s4', 'breaks') - 0.05, cut('s5') - 0.2, (300, 950), (840, 1100), 0.3)

actions = [  # big comic words: [t0, t1, text, x, y, rot]
    [w('s3', 'surrendered'), cut('s4'), 'SURRENDER!', 540, 560, -5],
    [w('s4', 'breaks'), cut('s5'), 'BREAKOUT!', 540, 560, -6],
    [w('s5', 'never'), w('s5', 'no') - 0.05, 'NON!', 760, 560, 7],
    [w('s6', 'freezes'), w('s6', 'and', 0), 'BRRR!', 540, 560, -4],
    [w('s7', 'treason'), cut('s8'), 'TREASON!', 540, 560, -6],
    [w('s8', 'stalls'), w('s8', 'the', 1) - 0.05, 'HALT!', 640, 560, 6],
    [w('s9', '32'), cut('s10'), '32 YEARS EARLIER', 540, 560, -4],
    [w('s10', 'money'), cut('s11'), 'GOD SAVE THE KING!', 540, 560, -5],
]
cues = [{'t': s[1], 'type': 'whoosh'} for s in scenes[1:]]
cues += [{'t': s['t'], 'type': 'shot'} for s in shots]
cues += [{'t': a[0], 'type': 'stamp'} for a in actions]
cues += [{'t': w('s5', 'ships'), 'type': 'buzz'}, {'t': w('s5', 'guns'), 'type': 'buzz'},
         {'t': w('s9', 'bans'), 'type': 'stamp'}, {'t': w('s9', 'slavery') + 0.4, 'type': 'chain'},
         {'t': w('s10', 'money'), 'type': 'coin'}, {'t': w('s11', 'tell'), 'type': 'pop'}]
marks = {k: w(*k.split(':')) for k in ['s3:surrendered', 's4:breaks', 's5:ships', 's5:guns', 's6:falls', 's7:shipped', 's8:stalls', 's8:native',
                                       's9:bans', 's9:slavery', 's9:32', 's10:united', 's10:british', 's10:money', 's11:tell', 's5:never']}
json.dump({'duration': tl['duration'], 'scenes': scenes, 'banners': banners, 'shots': shots, 'actions': actions, 'cues': sorted(cues, key=lambda c: c['t']),
           'marks': marks}, open('events.json', 'w'), indent=1)
print(len(shots), 'shots', scenes)
