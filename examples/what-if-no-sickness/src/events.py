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

names = ['intro', 'rule', 'hospital', 'pharma', 'boss', 'surgeon', 'army', 'city', 'job', 'outro']
scenes = [[n, cut('s%d' % (i + 1))] for i, n in enumerate(names)]
banners = [[0, 'WHAT IF?'], [cut('s2'), 'THE RULE: ZERO SICKNESS'], [cut('s3'), 'DAY 1'], [cut('s4'), 'DAY 2'], [cut('s5'), 'WEEK 1'],
           [cut('s6'), 'MONTH 1'], [cut('s7'), 'MEANWHILE · 1861–1865'], [cut('s8'), 'YEAR 1'], [cut('s9'), 'THE CATCH'], [cut('s10'), 'YOU DECIDE']]
bubbles = [  # [t0, t1, text, who]
    [w('s1', 'ever') - 0.1, cut('s2') - 0.05, 'WAIT... WHAT?', 'DOC'],
    [w('s2', 'starting') - 0.1, cut('s3') - 0.05, 'UH OH.', 'SURG'],
    [w('s3', 'waiting') - 0.1, cut('s4') - 0.05, 'NEXT PATIENT...?', 'DOC'],
    [w('s4', 'stock') - 0.1, cut('s5') - 0.05, 'NOOOO!', 'CEO'],
    [w('s5', 'no') - 0.1, cut('s6') - 0.05, 'NO EXCUSES!', 'BOSS'],
    [w('s6', 'because') - 0.1, we('s6', 'bones') - 0.4, 'OUCH!', 'PAT'], [we('s6', 'bones') - 0.35, cut('s7') - 0.05, 'NEXT!', 'SURG'],
    [w('s7', 'disease') - 0.1, cut('s8') - 0.05, 'NOT ANYMORE!', 'GEN'],
    [w('s9', 'brand') - 0.25, cut('s10') - 0.05, 'FRIES WITH THAT?', 'DOC'],
    [cut('s10') + 0.3, w('s10', 'tell') - 0.1, 'YES!', 'BOSS'], [w('s10', 'tell'), L['s10']['end'] + 1.2, 'NO WAY!', 'DOC'],
]
actions = [  # [t0, t1, text, x, y, rot]
    [w('s1', 'sick'), w('s1', 'sick') + 1.2, 'POOF!', 560, 420, -6],
    [w('s3', 'empty'), cut('s4'), 'EMPTY!', 540, 600, 5],
    [w('s4', 'crashes'), cut('s5'), 'CRASH!', 540, 560, -6],
    [w('s6', 'break'), w('s6', 'break') + 1.1, 'CRACK!', 540, 560, -5],
    [w('s7', '2'), w('s7', 'were'), '2 OUT OF 3!', 540, 335, -4],
    [w('s8', 'cities'), cut('s9'), 'BOOM TOWN!', 540, 520, -5],
]
xs = [w('s2', 'colds'), w('s2', 'flu'), w('s2', 'germs')]           # big red X on cold / flu / germ
pops = [round(w('s1', 'sick') + k * 0.09, 3) for k in range(8)]     # germs popping
cues = [{'t': sc[1], 'type': 'whoosh'} for sc in scenes[1:]]
cues += [{'t': a[0], 'type': 'stamp'} for a in actions if a[2] not in ('CRASH!', 'CRACK!')]
cues += [{'t': b[0], 'type': 'pop'} for b in bubbles]
cues += [{'t': x, 'type': 'buzz'} for x in xs] + [{'t': x, 'type': 'pop'} for x in pops]
cues += [{'t': w('s4', 'crashes'), 'type': 'crash'}, {'t': w('s6', 'break'), 'type': 'crack'}, {'t': w('s3', 'quiet'), 'type': 'cricket'},
         {'t': w('s5', 'ever') - 0.05, 'type': 'stamp'}, {'t': w('s8', 'cities'), 'type': 'whoosh'}, {'t': w('s9', 'brand'), 'type': 'sizzle'},
         {'t': w('s7', 'disease'), 'type': 'stamp'}]
mk = ['s1:nobody', 's1:sick', 's1:again', 's2:colds', 's2:flu', 's2:germs', 's2:starting', 's3:hospitals', 's3:waiting', 's3:empty', 's4:panic', 's4:stock', 's4:crashes',
      's5:loves', 's5:no', 's5:ever', 's6:surgeons', 's6:because', 's6:break', 's6:bones', 's7:armies', 's7:american', 's7:2', 's7:soldiers', 's7:disease', 's7:battle',
      's8:millions', 's8:saved', 's8:cities', 's8:fast', 's9:millions', 's9:doctors', 's9:brand', 's10:would', 's10:tell']
marks = {k: w(*k.split(':')) for k in mk}
json.dump({'duration': tl['duration'], 'scenes': scenes, 'banners': banners, 'bubbles': bubbles, 'actions': actions, 'xs': xs, 'pops': pops,
           'shots': [], 'hits': [], 'cues': sorted(cues, key=lambda c: c['t']), 'marks': marks}, open('events.json', 'w'), indent=1)
print(scenes)
