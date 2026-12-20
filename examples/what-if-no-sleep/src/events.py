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

names = ['intro', 'rule', 'time', 'boss', 'hospital', 'army', 'mattress', 'bored', 'outro']
scenes = [[n, cut('s%d' % (i + 1))] for i, n in enumerate(names)]
banners = [[0, 'WHAT IF?'], [cut('s2'), 'THE RULE: ZERO SLEEP'], [cut('s3'), '+8 HOURS A DAY'], [cut('s4'), '11:00 PM'], [cut('s5'), '1:00 AM'],
           [cut('s6'), '2:00 AM'], [cut('s7'), 'MEANWHILE...'], [cut('s8'), '3:00 AM'], [cut('s9'), 'YOU DECIDE']]
bubbles = [
    [w('s1', 'sleep') - 0.1, cut('s2') - 0.05, 'WIDE AWAKE!', 'CEO'],
    [w('s2', 'ever') - 0.1, cut('s3') - 0.05, 'MY NAPS!', 'SURG'],
    [w('s3', '8') - 0.1, cut('s4') - 0.05, 'SO MUCH TIME!', 'DOC'],
    [w('s4', 'night') - 0.1, cut('s5') - 0.05, 'BACK TO WORK!', 'BOSS'],
    [w('s5', 'doctors') - 0.1, cut('s6') - 0.05, 'NEXT!', 'DOC'],
    [w('s6', 'every') - 0.1, cut('s7') - 0.05, 'ALL CLEAR!', 'GEN'],
    [w('s7', 'business') - 0.1, cut('s8') - 0.05, 'NOOO!', 'CEO'],
    [w('s8', 'bored') - 0.1, cut('s9') - 0.05, 'SO... BORED...', 'BOSS'],
    [cut('s9') + 0.3, w('s9', 'tell') - 0.1, 'YES!', 'BOSS'], [w('s9', 'tell'), L['s9']['end'] + 1.2, 'I LOVE NAPS!', 'SURG'],
]
actions = [
    [w('s1', 'never'), w('s1', 'never') + 1.2, 'NO SLEEP!', 540, 420, -6],
    [w('s3', 'third'), w('s3', '8'), '1/3 OF YOUR LIFE!', 540, 1220, -4],
    [w('s4', 'night'), cut('s5'), 'NIGHT SHIFT!', 540, 1220, 5],
    [w('s7', 'overnight') - 0.1, cut('s8'), 'CLOSED!', 540, 1220, -5],
    [w('s8', 'bored'), cut('s9'), 'BORING!', 540, 1220, -4],
]
xs = [w('s2', 'beds'), w('s2', 'naps'), w('s2', 'alarm')]
pops = []; buzzes = []
cues = [{'t': sc[1], 'type': 'whoosh'} for sc in scenes[1:]]
cues += [{'t': a[0], 'type': 'stamp'} for a in actions]
cues += [{'t': b[0], 'type': 'pop'} for b in bubbles]
cues += [{'t': x, 'type': 'buzz'} for x in xs]
cues += [{'t': w('s1', 'never') - 0.3, 'type': 'ding'}, {'t': w('s6', 'every'), 'type': 'radio'}, {'t': w('s7', 'overnight'), 'type': 'crash'},
         {'t': w('s8', 'bored'), 'type': 'cricket'}, {'t': w('s3', '8'), 'type': 'ding'}]
mk = ['s1:never', 's1:sleep', 's2:beds', 's2:naps', 's2:alarm', 's2:ever', 's3:first', 's3:third', 's3:8', 's3:every', 's4:boss', 's4:night', 's4:everyone',
      's5:hospitals', 's5:doctors', 's6:army', 's6:every', 's6:awake', 's7:mattress', 's7:business', 's7:overnight', 's8:3', 's8:everyone', 's8:bored', 's9:would', 's9:tell']
marks = {k: w(*k.split(':')) for k in mk}
json.dump({'duration': tl['duration'], 'scenes': scenes, 'banners': banners, 'bubbles': bubbles, 'actions': actions, 'xs': xs, 'pops': pops, 'buzzes': buzzes,
           'shots': [], 'hits': [], 'cues': sorted(cues, key=lambda c: c['t']), 'marks': marks}, open('events.json', 'w'), indent=1)
print(scenes)
