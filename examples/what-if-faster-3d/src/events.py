"""Builds events.json (scene cuts, banners, speech bubbles, action words, sound cues) from audio/timeline.json.
Both main.js (picture) and sound.py (audio) read it, so a hit and its sound always land on the same frame.
python events.py   (run from src/)"""
import json
tl = json.load(open('audio/timeline.json'))
L = {l['id']: l for l in tl['lines']}
def w(line, word, n=0):
    ws = [x for x in L[line]['words'] if x['w'].lower().strip('.,?!\'').startswith(word)]
    return ws[n]['start'] if ws else L[line]['start']
def we(line, word, n=0):
    ws = [x for x in L[line]['words'] if x['w'].lower().strip('.,?!\'').startswith(word)]
    return ws[n]['end'] if ws else L[line]['end']
cut = lambda i: round(L[i]['start'] - 0.12, 3) if i != 's1' else 0.0

names = ['intro', 'rule', 'jog', 'track', 'highway', 'smoke', 'boom', 'meteor', 'escape', 'light', 'outro']
scenes = [[n, cut('s%d' % (i + 1))] for i, n in enumerate(names)]
banners = [[0, 'WHAT IF?'], [cut('s2'), 'THE RULE: +1 MPH EVERY SECOND'], [cut('s3'), '0:10 · 10 MPH'], [cut('s4'), '0:30 · 30 MPH'],
           [cut('s5'), '1:00 · 60 MPH'], [cut('s6'), '2:00 · 120 MPH'], [cut('s7'), '12:47 · 767 MPH'], [cut('s8'), '1 HOUR · 3,600 MPH'],
           [cut('s9'), '7 HOURS · 25,000 MPH'], [cut('s10'), '21 YEARS · LIGHT SPEED'], [cut('s11'), 'YOU DECIDE']]

bubbles = [  # [t0, t1, text, who]
    [0.3, we('s1', 'second') + 0.1, 'HUH?', 'K'],
    [w('s2', 'gain') - 0.1, w('s2', 'and') - 0.1, 'WAIT, WHAT?', 'K'], [w('s2', 'stop') - 0.15, cut('s3') - 0.05, 'MY LEGS!', 'K'],
    [w('s3', 'kinda') - 0.2, cut('s4') - 0.05, 'THIS IS NICE!', 'K'],
    [w('s4', 'passed') + 0.2, w('s4', 'human') + 0.1, 'HUH?!', 'SP'], [w('s4', 'who') - 0.1, cut('s5') - 0.05, 'SORRY!', 'K'],
    [w('s5', 'cars') - 0.1, cut('s6') - 0.05, 'HONK HONK!', 'DR'],
    [w('s6', 'smoking') + 0.1, w('s6', 'every') + 0.1, 'HOT FEET!', 'K'], [w('s6', 'bullet') - 0.3, cut('s7') - 0.05, 'OW! OW! OW!', 'K'],
    [w('s7', 'every') + 0.2, cut('s8') - 0.05, 'MY WINDOWS!', 'N1'],
    [w('s8', 'glow') - 0.1, cut('s9') - 0.05, 'HOT HOT HOT!', 'K'],
    [w('s9', 'fly') - 0.1, cut('s10') - 0.05, 'BYE, EARTH!', 'K'],
    [cut('s11') + 0.1, w('s11', 'tell') - 0.1, 'YES!', 'X1'], [w('s11', 'tell'), L['s11']['end'] + 1.0, 'NO WAY!', 'X2'],
]
actions = [  # big comic words: [t0, t1, text, x, y, rot]
    [w('s4', 'passed'), w('s4', 'passed') + 1.3, 'ZOOM!', 540, 560, -6],
    [w('s5', 'honking'), cut('s6'), 'HONK!', 540, 560, 5],
    [w('s6', 'bullet'), cut('s7'), 'SPLAT!', 540, 560, -5],
    [w('s7', 'sound'), w('s7', 'every') + 0.1, 'KA-BOOM!', 540, 560, -6],
    [w('s9', 'escape'), w('s9', 'you', 1), 'ESCAPE VELOCITY!', 540, 560, -4],
    [w('s10', 'speed'), cut('s11'), 'LIGHT SPEED!', 540, 560, -5],
]
splats = [round(w('s6', 'every') + 0.15 + k * 0.33, 3) for k in range(7)]        # bugs hitting the runner
ticks = [round(cut('s2') + 0.3 + k * (L['s2']['end'] - cut('s2') - 0.4) / 8, 3) for k in range(9)]   # stopwatch ticks / +1 pops
cues = [{'t': sc[1], 'type': 'whoosh'} for sc in scenes[1:]]
cues += [{'t': a_[0], 'type': 'stamp'} for a_ in actions if a_[2] not in ('KA-BOOM!', 'SPLAT!', 'HONK!')]
cues += [{'t': b_[0], 'type': 'pop'} for b_ in bubbles]
cues += [{'t': x, 'type': 'tick'} for x in ticks]
cues += [{'t': x, 'type': 'splat'} for x in splats]
cues += [{'t': w('s5', 'honking') + d, 'type': 'honk'} for d in (0, 0.32)] + [{'t': w('s5', 'cars') + 0.1, 'type': 'honk'}]
cues += [{'t': w('s6', 'smoking'), 'type': 'sizzle'}, {'t': w('s7', 'sound'), 'type': 'boom'}, {'t': w('s7', 'shatters') - 0.2, 'type': 'glass'},
         {'t': w('s8', 'glow'), 'type': 'sizzle'}, {'t': w('s9', 'fly'), 'type': 'launch'}, {'t': w('s10', 'speed') - 0.3, 'type': 'zap'},
         {'t': w('s4', 'passed'), 'type': 'whoosh'}, {'t': w('s5', 'on'), 'type': 'whoosh'}]
mk = ['s1:faster', 's1:second', 's2:rule', 's2:every', 's2:gain', 's2:stop', 's3:jogging', 's3:kinda', 's4:passed', 's4:fastest', 's5:sixty', 's5:60', 's5:cars', 's5:honking',
      's6:smoking', 's6:every', 's6:bullet', 's7:break', 's7:sound', 's7:every', 's7:shatters', 's8:3', 's8:glow', 's8:meteor', 's9:25', 's9:escape', 's9:fly', 's9:earth',
      's10:21', 's10:moving', 's10:speed', 's10:light', 's11:would', 's11:tell']
marks = {k: w(*k.split(':')) for k in mk}
json.dump({'duration': tl['duration'], 'scenes': scenes, 'banners': banners, 'bubbles': bubbles, 'actions': actions, 'splats': splats, 'ticks': ticks,
           'shots': [], 'hits': [], 'cues': sorted(cues, key=lambda c: c['t']), 'marks': marks}, open('events.json', 'w'), indent=1)
print(scenes)
