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

names = ['intro', 'rule', 'rich', 'market', 'doctor', 'office', 'general', 'tokens', 'outro']
scenes = [[n, cut('s%d' % (i + 1))] for i, n in enumerate(names)]
banners = [[0, 'WHAT IF?'], [cut('s2'), 'THE RULE: NO MONEY. ANYWHERE.'], [cut('s3'), 'DAY 1'], [cut('s4'), 'DAY 2'], [cut('s5'), 'DAY 3'],
           [cut('s6'), 'DAY 4'], [cut('s7'), 'DAY 6'], [cut('s8'), 'WEEK 2'], [cut('s9'), 'YOU DECIDE']]
bubbles = [
    [w('s1', 'disappeared') - 0.1, cut('s2') - 0.05, 'MY MONEY!', 'CEO'],
    [w('s2', 'all') - 0.1, cut('s3') - 0.05, 'UH OH.', 'BOSS'],
    [w('s3', 'zero') - 0.05, cut('s4') - 0.05, 'ZERO?!', 'CEO'],
    [w('s4', 'one') - 0.1, cut('s5') - 0.05, 'BAWK!', 'HEN'],
    [w('s5', 'sandwiches') - 0.1, cut('s6') - 0.05, 'EXTRA PICKLES?', 'DOC'],
    [w('s6', 'nobody') - 0.1, cut('s7') - 0.05, 'HELLO...?', 'BOSS'],
    [w('s7', 'snacks') - 0.2, cut('s8') - 0.05, 'DEAL!', 'GEN'],
    [w('s8', 'money') - 0.1, cut('s9') - 0.05, "I'M RICH AGAIN!", 'CEO'],
    [cut('s9') + 0.3, w('s9', 'tell') - 0.1, 'RICH!', 'BOSS'], [w('s9', 'tell'), L['s9']['end'] + 1.2, 'POOR...', 'CEO'],
]
actions = [
    [w('s1', 'disappeared'), w('s1', 'disappeared') + 1.2, 'POOF!', 540, 420, -6],
    [w('s3', 'zero'), cut('s4'), '$0.00', 540, 1220, 4],
    [w('s4', 'trading'), w('s4', 'one'), 'TRADE?', 540, 380, -5],
    [w('s6', 'nobody'), cut('s7'), 'EMPTY!', 540, 1220, 5],
    [w('s8', 'money'), cut('s9'), 'MONEY IS BACK!', 540, 1220, -4],
]
xs = [w('s2', 'cash'), w('s2', 'bank'), w('s2', 'credit')]
pops = []
buzzes = [round(w('s1', 'disappeared') + k * 0.07, 3) for k in range(10)]
cues = [{'t': sc[1], 'type': 'whoosh'} for sc in scenes[1:]]
cues += [{'t': a[0], 'type': 'stamp'} for a in actions]
cues += [{'t': b[0], 'type': 'pop'} for b in bubbles]
cues += [{'t': x, 'type': 'buzz'} for x in xs] + [{'t': x, 'type': 'pop'} for x in buzzes]
cues += [{'t': w('s3', 'zero'), 'type': 'crash'}, {'t': w('s4', 'one') - 0.1, 'type': 'cluck'}, {'t': w('s6', 'nobody'), 'type': 'cricket'},
         {'t': w('s8', 'shiny'), 'type': 'ding'}, {'t': w('s8', 'money'), 'type': 'ding'}]
mk = ['s1:money', 's1:disappeared', 's2:cash', 's2:bank', 's2:credit', 's2:all', 's3:richest', 's3:checks', 's3:zero', 's4:stores', 's4:trading', 's4:one', 's4:chicken', 's4:haircut',
      's5:doctor', 's5:payment', 's5:sandwiches', 's6:boss', 's6:nobody', 's6:work', 's7:generals', 's7:medals', 's7:snacks', 's8:someone', 's8:shiny', 's8:tokens', 's8:money',
      's9:would', 's9:tell']
marks = {k: w(*k.split(':')) for k in mk}
json.dump({'duration': tl['duration'], 'scenes': scenes, 'banners': banners, 'bubbles': bubbles, 'actions': actions, 'xs': xs, 'pops': pops, 'buzzes': buzzes,
           'shots': [], 'hits': [], 'cues': sorted(cues, key=lambda c: c['t']), 'marks': marks}, open('events.json', 'w'), indent=1)
print(scenes)
