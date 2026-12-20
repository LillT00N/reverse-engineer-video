"""Builds events.json (scene cuts, banners, speech bubbles, action words, sound cues) from audio/timeline.json.
main.js (picture) and sound.py (audio) both read it.   python events.py   (run from src/)"""
import json
tl = json.load(open('audio/timeline.json'))
L = {l['id']: l for l in tl['lines']}
def _f(line, word, n):
    ws = [x for x in L[line]['words'] if x['w'].lower().strip('.,?!\'').startswith(word)]
    return ws[n] if len(ws) > n else None
def w(line, word, n=0): x = _f(line, word, n); return x['start'] if x else L[line]['start']
def we(line, word, n=0): x = _f(line, word, n); return x['end'] if x else L[line]['end']
cut = lambda i: round(L[i]['start'] - 0.12, 3) if i != 's1' else 0.0

names = ['intro', 'rule', 'office', 'track', 'highway', 'problem', 'boom', 'doctor', 'escape', 'outro']
scenes = [[n, cut('s%d' % (i + 1))] for i, n in enumerate(names)]
banners = [[0, 'WHAT IF?'], [cut('s2'), 'THE RULE: +1 MPH PER STEP'], [cut('s3'), 'STEP 10 · 13 MPH'], [cut('s4'), 'STEP 30 · 33 MPH'], [cut('s5'), 'STEP 100 · 103 MPH'],
           [cut('s6'), 'THE PROBLEM'], [cut('s7'), 'STEP 767 · 770 MPH'], [cut('s8'), 'STEP 10,000 · 26 SECONDS IN'], [cut('s9'), 'STEP 25,000 · 25,003 MPH'], [cut('s10'), 'YOU DECIDE']]
bubbles = [
    [w('s1', 'step') - 0.1, cut('s2') - 0.05, 'HUH?', 'CEO'],
    [w('s2', 'and') - 0.1, cut('s3') - 0.05, "I CAN'T STOP!", 'CEO'],
    [w('s3', 'boss') - 0.1, cut('s4') - 0.05, 'WHERE ARE YOU GOING?', 'BOSS'],
    [w('s4', 'sprinter') - 0.1, cut('s5') - 0.05, 'NO WAY!', 'SPR'],
    [w('s5', 'on') - 0.3, cut('s6') - 0.05, 'HOW?!', 'SURG'],
    [w('s6', 'faster', 1) - 0.1, cut('s7') - 0.05, 'MY LEGS!', 'CEO'],
    [w('s7', 'ka') + 0.3, cut('s8') - 0.05, 'MY HAT!', 'GEN'],
    [w('s8', 'you', 1) - 0.1, cut('s9') - 0.05, 'IMPRESSIVE.', 'DOC'],
    [w('s9', 'walk') - 0.1, cut('s10') - 0.05, 'BYE, EARTH!', 'CEO'],
    [cut('s10') + 0.3, w('s10', 'tell') - 0.1, 'YES!', 'GEN'], [w('s10', 'tell'), L['s10']['end'] + 1.2, 'NO WAY!', 'BOSS'],
]
actions = [
    [w('s4', 'beat'), w('s4', 'beat') + 1.3, 'ZOOM!', 540, 420, -6],
    [w('s5', 'passing'), w('s5', 'passing') + 1.2, 'WHOOSH!', 540, 1220, 5],
    [w('s7', 'ka'), cut('s8') - 0.1, 'KA-BOOM!', 540, 560, -6],
    [w('s8', 'under'), cut('s9'), '10,000 STEPS!', 540, 1220, -4],
    [w('s9', 'escape'), w('s9', 'you'), 'ESCAPE VELOCITY!', 540, 560, -4],
]
xs = []; pops = []; buzzes = []
ticks = [round(w('s2', 'every') + k * (w('s2', 'and') - w('s2', 'every')) / 6, 3) for k in range(6)]
cues = [{'t': sc[1], 'type': 'whoosh'} for sc in scenes[1:]]
cues += [{'t': a[0], 'type': 'stamp'} for a in actions if a[2] != 'KA-BOOM!']
cues += [{'t': b[0], 'type': 'pop'} for b in bubbles]
cues += [{'t': x, 'type': 'tick'} for x in ticks]
cues += [{'t': w('s7', 'ka'), 'type': 'crash'}, {'t': w('s5', 'passing'), 'type': 'whoosh'}, {'t': w('s4', 'beat'), 'type': 'whoosh'}, {'t': w('s9', 'walk'), 'type': 'crash'}]
mk = ['s1:faster', 's1:step', 's2:rule', 's2:every', 's2:and', 's3:boss', 's3:work', 's4:beat', 's4:sprinter', 's5:passing', 's5:on', 's6:problem', 's6:faster', 's6:steps',
      's7:break', 's7:sound', 's7:ka', 's8:doctor', 's8:10', 's8:did', 's8:under', 's9:escape', 's9:walk', 's9:earth', 's10:would', 's10:tell']
marks = {k: w(*k.split(':')) for k in mk}
json.dump({'duration': tl['duration'], 'scenes': scenes, 'banners': banners, 'bubbles': bubbles, 'actions': actions, 'xs': xs, 'pops': pops, 'buzzes': buzzes, 'ticks': ticks,
           'shots': [], 'hits': [], 'cues': sorted(cues, key=lambda c: c['t']), 'marks': marks}, open('events.json', 'w'), indent=1)
print(scenes)
