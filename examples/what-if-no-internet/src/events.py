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

names = ['intro', 'rule', 'office', 'shop', 'hospital', 'army', 'park', 'back', 'outro']
scenes = [[n, cut('s%d' % (i + 1))] for i, n in enumerate(names)]
banners = [[0, 'WHAT IF?'], [cut('s2'), 'THE RULE: NO INTERNET · 7 DAYS'], [cut('s3'), 'DAY 1'], [cut('s4'), 'DAY 1'], [cut('s5'), 'DAY 2'],
           [cut('s6'), 'DAY 2'], [cut('s7'), 'DAY 3'], [cut('s8'), 'DAY 7'], [cut('s9'), 'YOU DECIDE']]
bubbles = [
    [w('s1', 'whole') - 0.1, cut('s2') - 0.05, 'MY WIFI!', 'CEO'],
    [w('s2', 'starting') - 0.1, cut('s3') - 0.05, 'NOT TIKTOK!', 'DOC'],
    [w('s3', 'nobody') - 0.1, cut('s4') - 0.05, 'PRINT IT OUT!', 'BOSS'],
    [w('s4', 'suddenly') - 0.1, cut('s5') - 0.05, 'I HAVE CASH!', 'CEO'],
    [w('s5', 'screeching'), cut('s6') - 0.05, 'BEEP BOOP SCREEEE!', 'DOC'],
    [w('s6', 'big') - 0.1, cut('s7') - 0.05, 'OVER AND OUT!', 'GEN'],
    [w('s7', 'people') - 0.1, w('s7', 'in') - 0.1, 'HI...?', 'BOSS'], [w('s7', 'in'), cut('s8') - 0.05, 'NICE TO MEET YOU!', 'SURG'],
    [w('s8', 'every') - 0.1, cut('s9') - 0.05, 'AAAAH!', 'CEO'],
    [cut('s9') + 0.3, w('s9', 'tell') - 0.1, 'EASY!', 'GEN'], [w('s9', 'tell'), L['s9']['end'] + 1.2, 'NO WAY!', 'CEO'],
]
actions = [
    [w('s1', 'shut'), w('s1', 'shut') + 1.2, 'OFFLINE!', 540, 420, -6],
    [w('s3', 'crazy'), w('s3', 'nobody'), 'ERROR!', 540, 560, 5],
    [w('s4', 'cash'), cut('s5'), 'CASH ONLY!', 540, 1240, -5],
    [w('s7', 'talking'), w('s7', 'in'), 'TALKING?!', 540, 520, -4],
    [w('s8', 'explodes'), cut('s9'), 'BZZZZZT!', 540, 520, -5],
]
xs = [w('s2', 'videos'), w('s2', 'email'), w('s2', 'tiktok')]
pops = []
buzzes = [round(w('s8', 'explodes') + k * 0.11, 3) for k in range(14)]
cues = [{'t': sc[1], 'type': 'whoosh'} for sc in scenes[1:]]
cues += [{'t': a[0], 'type': 'stamp'} for a in actions if a[2] not in ('BZZZZZT!',)]
cues += [{'t': b[0], 'type': 'pop'} for b in bubbles]
cues += [{'t': x, 'type': 'buzz'} for x in xs] + [{'t': x, 'type': 'pop'} for x in buzzes]
cues += [{'t': w('s1', 'shut'), 'type': 'crash'}, {'t': w('s5', 'screeching'), 'type': 'fax'}, {'t': w('s8', 'explodes'), 'type': 'crack'},
         {'t': w('s6', 'radios'), 'type': 'radio'}, {'t': w('s4', 'cards'), 'type': 'buzz'}]
mk = ['s1:entire', 's1:shut', 's1:week', 's2:videos', 's2:email', 's2:tiktok', 's2:starting', 's3:office', 's3:crazy', 's3:nobody', 's3:email', 's4:stores', 's4:cards', 's4:suddenly', 's4:cash',
      's5:hospitals', 's5:paper', 's5:screeching', 's5:fax', 's6:army', 's6:radios', 's6:big', 's6:maps', 's7:something', 's7:people', 's7:talking', 's7:in',
      's8:internet', 's8:comes', 's8:every', 's8:explodes', 's9:could', 's9:tell']
marks = {k: w(*k.split(':')) for k in mk}
json.dump({'duration': tl['duration'], 'scenes': scenes, 'banners': banners, 'bubbles': bubbles, 'actions': actions, 'xs': xs, 'pops': pops, 'buzzes': buzzes,
           'shots': [], 'hits': [], 'cues': sorted(cues, key=lambda c: c['t']), 'marks': marks}, open('events.json', 'w'), indent=1)
print(scenes)
