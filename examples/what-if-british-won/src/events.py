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
def volley(t0, t1, every):
    t = t0
    while t < t1:
        shots.append({'t': round(t, 3), 'side': 'L' if len(shots) % 2 == 0 else 'R', 'idx': R.randrange(1000)}); t += every * R.uniform(0.7, 1.3)
volley(0.25, cut('s2') - 0.2, 0.36)
volley(cut('s2') + 0.2, w('s2', 'battle') + 0.6, 0.4)
volley(w('s4', 'breaks') - 0.05, cut('s5') - 0.2, 0.32)
volley(cut('s7') + 0.6, cut('s7') + 0.7, 1)          # one warning shot in the air in London

# melee / knock-downs: who gets hit when (ids are characters in main.js)
hits = [{'t': 1.75, 'who': 'm3'}, {'t': 2.45, 'who': 'r2'}]
bt = w('s2', 'battle') + 0.95
for k, who in enumerate(['b2', 'r3', 'b4', 'r1', 'b0', 'r4']): hits.append({'t': round(bt + k * 0.42, 3), 'who': who, 'melee': True})
for k, who in enumerate(['k0', 'k11', 'k1', 'k10', 'k2']): hits.append({'t': round(w('s4', 'breaks') + 0.3 + k * 0.22, 3), 'who': who})

bubbles = [  # [t0, t1, text, who]
    [0.15, 1.3, 'FIRE!', 'M'], [1.35, 2.85, 'FOR THE KING!', 'R'],
    [cut('s2') + 0.15, w('s2', 'battle') + 0.5, 'CHARGE!', 'G'],
    [w('s3', 'trapped') - 0.3, w('s3', 'surrendered') - 0.1, 'GOT YOU!', 'A'],
    [cut('s4') + 0.1, w('s4', 'breaks') - 0.1, 'NOT TODAY!', 'B'],
    [cut('s5') + 0.3, w('s5', 'never') + 0.25, 'HELP US?', 'F'], [w('s5', 'never') + 0.25, w('s5', 'no') - 0.2, 'NON!', 'K'],
    [cut('s6') + 0.1, w('s6', 'freezes') + 0.3, 'HOLD ON, MEN!', 'W'], [w('s6', 'freezes') + 0.5, w('s6', 'and') + 0.2, 'SO... COLD...', 'v2'], [w('s6', 'falls') + 0.1, cut('s7') - 0.1, 'I QUIT.', 'v3'],
    [w('s7', 'shipped') - 0.2, w('s7', 'stand'), 'TRAITORS!', 'c1'], [w('s7', 'stand') + 0.1, w('s7', 'treason') - 0.1, 'BOOO!', 'c2'],
    [cut('s8') + 0.15, w('s8', 'move') - 0.2, 'WESTWARD HO!', 'S'], [w('s8', 'stalls') - 0.15, w('s8', 'the', 1) + 0.2, 'HALT! CROWN LAND!', 'RC'],
    [w('s8', 'the', 1) + 0.3, w('s8', 'native') - 0.1, 'BUT...', 'S'], [w('s8', 'native'), cut('s9') - 0.1, 'NOPE. GO BACK.', 'RC'],
    [cut('s9') + 0.1, w('s9', 'bans') - 0.05, 'ORDER! ORDER!', 'MP'], [w('s9', 'slavery') + 0.55, w('s9', '32') - 0.1, 'FREE!', 'p1'],
    [w('s10', 'british') - 0.2, w('s10', 'money') - 0.2, 'CHEERIO!', 'T1'],
    [cut('s11') + 0.05, w('s11', 'worse') - 0.05, 'BETTER!', 'X1'], [w('s11', 'worse') - 0.05, w('s11', 'tell') - 0.1, 'WORSE!', 'X2'],
]

actions = [  # big comic words: [t0, t1, text, x, y, rot]
    [w('s3', 'surrendered'), cut('s4'), 'SURRENDER!', 540, 560, -5],
    [w('s4', 'breaks'), cut('s5'), 'BREAKOUT!', 540, 560, -6],
    [w('s6', 'freezes'), w('s6', 'freezes') + 1.2, 'BRRR!', 540, 560, -4],
    [w('s7', 'treason'), cut('s8'), 'TREASON!', 540, 560, -6],
    [w('s9', '32'), cut('s10'), '32 YEARS EARLIER', 540, 560, -4],
    [w('s10', 'money'), cut('s11'), 'GOD SAVE THE KING!', 540, 560, -5],
]
cues = [{'t': sc[1], 'type': 'whoosh'} for sc in scenes[1:]]
cues += [{'t': x['t'], 'type': 'shot'} for x in shots]
cues += [{'t': a_[0], 'type': 'stamp'} for a_ in actions]
cues += [{'t': b_[0], 'type': 'pop'} for b_ in bubbles]
cues += [{'t': h['t'], 'type': 'clang'} for h in hits if h.get('melee')]
cues += [{'t': round(h['t'] + 0.42, 3), 'type': 'thud'} for h in hits]
cues += [{'t': w('s5', 'ships'), 'type': 'buzz'}, {'t': w('s5', 'guns'), 'type': 'buzz'},
         {'t': w('s9', 'bans'), 'type': 'stamp'}, {'t': w('s9', 'slavery') + 0.4, 'type': 'chain'},
         {'t': w('s10', 'money'), 'type': 'coin'}]
marks = {k: w(*k.split(':')) for k in ['s3:surrendered', 's4:breaks', 's5:ships', 's5:guns', 's6:falls', 's7:shipped', 's8:stalls', 's8:native',
                                       's9:bans', 's9:slavery', 's9:32', 's10:united', 's10:british', 's10:money', 's11:tell', 's5:never', 's3:trapped', 's6:freezes', 's7:london', 's8:move', 's8:crown', 's10:today', 's11:worse', 's5:no']}
json.dump({'duration': tl['duration'], 'scenes': scenes, 'banners': banners, 'shots': shots, 'hits': hits, 'bubbles': bubbles, 'actions': actions, 'cues': sorted(cues, key=lambda c: c['t']),
           'marks': marks}, open('events.json', 'w'), indent=1)
print(len(shots), 'shots', scenes)
