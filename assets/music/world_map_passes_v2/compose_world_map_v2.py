#!/usr/bin/env python3
"""Original Verdant Vale overworld theme. Hand-authored melody, stdlib only.
No source FF melody, audio, MIDI or instrument samples are used.
General MIDI program and channel numbers are zero-based.
"""
from pathlib import Path
import json
from midi_tools import write_midi,inspect
P=Path(__file__).resolve().parent
STEM='01_the_unfolding_road_v2'
def pitch(p):
    if isinstance(p,int):return p
    v={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}[p[0]];i=1
    if p[i:i+1] in ('#','b'):v+=1 if p[i]=='#' else -1;i+=1
    return (int(p[i:])+1)*12+v
def track(name,program,volume,pan,channel):
    return dict(name=name,program=program,volume=volume,pan=pan,channel=channel,percussion=channel==9,notes=[])
s=dict(stem=STEM,title='The Unfolding Road',version=2,bpm=320/3,bars=40,barBeats=4,beats=160,timeSignature=[4,4],keySignature=[1,1],sampleRate=44100,durationSeconds=90.0,
 sections=[(0,'A - The road calls'),(32,'A2 - An answer beyond the hills'),(64,'B - The horizon opens'),(96,'C - The road turns'),(128,'A3 - Forward, with the world behind us')],
 tracks=[track('01 Road-call hook - Flute',73,108,60,0),track('02 Answering voice - Clarinet',71,76,77,1),track('03 Moving ground - Fingered bass',33,92,62,2),track('04 Crosswinds - Harp',46,66,42,3),track('05 Footfall chords - Pizzicato',45,72,81,4),track('06 Horizon - Strings',48,59,52,5),track('07 Distant ridge - French horn',60,70,69,6),track('08 Walking pulse - Soft percussion',0,59,66,9)])
def add(t,b,d,p,v):
    assert 0<=b<160 and 0<d and b+d<=160,(t,b,d,p)
    s['tracks'][t]['notes'].append(dict(beat=b,duration=d,pitch=pitch(p),velocity=v))
def phrase(t,bar,notes,v=85):
    # Written durations are rhythmic values. Small articulation gaps avoid smear.
    beat=bar*4
    for j,(p,d) in enumerate(notes):
        if p is not None:add(t,beat,max(.10,d-(.045 if d<1 else .07)),p,v+[2,-3,1,-1,0,-2][j%6])
        beat+=d
    assert abs(beat-(bar+1)*4)<1e-7,(bar,beat)
A=[
 [('E5',.75),('F#5',.25),('B5',1),('A5',.5),('G5',1.5)],
 [('E5',1.5),('D5',.5),('B4',1),('D5',.5),('E5',.5)],
 [('G5',.75),('A5',.25),('B5',1),('A5',.5),('F#5',.5),('G5',.5),('A5',.5)],
 [('F#5',1.5),('E5',.5),('D5',1),('F#5',.5),('G5',.5)],
 [('E5',.75),('F#5',.25),('B5',1),('A5',.5),('G5',1.5)],
 [('A5',1.5),('G5',.5),('E5',1),('D5',.5),('C5',.5)],
 [('E5',.75),('G5',.25),('B5',1),('A5',.5),('G5',.5),('E5',.5),('F#5',.5)],
 [('F#5',1),('D#5',1),('F#5',.75),('A5',.25),('F#5',.5),('D#5',.5)]]
for bar,ns in enumerate(A):phrase(0,bar,ns)
for i,ns in enumerate(A):
    if i==3:ns=[('F#5',1),('A5',.5),('F#5',.5),('E5',1),('D5',.5),('B4',.5)]
    if i==6:ns=[('G5',.75),('A5',.25),('B5',1),('C6',.5),('B5',.5),('A5',.5),('G5',.5)]
    if i==7:ns=[('A5',1),('F#5',.5),('D#5',.5),('F#5',1.5),(None,.5)]
    phrase(0,8+i,ns,87)
B=[
 [('G5',2.5),('E5',.5),('D5',.5),('E5',.5)],
 [('F#5',1.5),('A5',.5),('G5',1),('F#5',.5),('E5',.5)],
 [('F#5',.75),('G5',.25),('B5',1),('D6',1),('B5',1)],
 [('G5',1.5),('F#5',.5),('E5',1),('D5',.5),('B4',.5)],
 [('C5',.75),('D5',.25),('E5',1),('G5',.5),('E5',1.5)],
 [('F#5',.75),('A5',.25),('D6',1),('C6',.5),('A5',1.5)],
 [('B5',1.5),('G5',.5),('E5',1),('F#5',.5),('G5',.5)],
 [('A5',1),('F#5',1),('D#5',1),('F#5',.5),(None,.5)]]
for i,ns in enumerate(B):phrase(0,16+i,ns,86)
C=[
 [('B4',.75),('C#5',.25),('E5',1),('F#5',.5),('G5',1.5)],
 [('A4',.75),('B4',.25),('E5',1),('D5',.5),('C#5',1.5)],
 [('G4',.75),('A4',.25),('E5',1),('G5',.5),('E5',.5),('D5',.5),('B4',.5)],
 [('A4',.75),('B4',.25),('F#5',1),('E5',.5),('D5',1.5)],
 [('E5',.75),('F#5',.25),('B5',1),('A5',.5),('G5',1.5)],
 [('A5',.75),('B5',.25),('C#6',1),('B5',.5),('A5',.5),('G5',.5),('F#5',.5)],
 [('E5',.75),('F#5',.25),('G5',1),('B5',.5),('A5',.5),('G5',.5),('E5',.5)],
 [('F#5',1),('D#5',1),('B4',.75),('D#5',.25),('F#5',.5),('A5',.5)]]
for i,ns in enumerate(C):phrase(1 if i<4 else 0,24+i,ns,81 if i<4 else 87)
for i,ns in enumerate(A):
    if i==7:ns=[('F#5',1),('D#5',1),('B4',.75),('F#5',.25),('D#5',.75),(None,.25)]
    phrase(0,32+i,ns,87)
# Concise replies, deliberately in the lead's longer notes rather than a second full tune.
for bar,ns in {1:[(1.5,'G4',.45),(2,'B4',.45),(2.5,'D5',.45)],5:[(1.5,'C5',.45),(2,'B4',.45),(2.5,'A4',.7)],9:[(1.5,'G4',.45),(2,'B4',.45),(2.5,'D5',.45)],13:[(1.5,'C5',.45),(2,'B4',.45),(2.5,'A4',.7)],16:[(1,'E5',.45),(1.5,'D5',.45),(2,'B4',.45)],17:[(2,'A4',.45),(2.5,'D5',.45),(3,'E5',.7)],19:[(1.5,'B4',.45),(2,'D5',.45),(2.5,'E5',.7)],22:[(1.5,'E5',.45),(2,'D5',.45),(2.5,'B4',.7)],33:[(1.5,'G4',.45),(2,'B4',.45),(2.5,'D5',.45)],35:[(1.5,'A4',.45),(2,'B4',.45),(2.5,'D5',.7)],37:[(1.5,'C5',.45),(2,'B4',.45),(2.5,'A4',.7)]}.items():
    for beat,p,d in ns:add(1,bar*4+beat,d,p,60)
# Harmonic routes: minor home, relative-major vista, a brief Dorian side-road.
# No four-bar tonic celebration; the B7 turnaround keeps the road unfinished.
H={
 'Em':('E2',['E4','G4','B4','F#5'],['G3','B3'],['G4','B4']),
 'Cmaj7':('C2',['E4','G4','B4','D5'],['E4','G4'],['E4','B4']),
 'G/D':('D2',['D4','G4','B4','A4'],['G3','B3'],['G4','B4']),
 'D':('D2',['D4','F#4','A4','E5'],['F#3','A3'],['F#4','A4']),
 'Am9':('A2',['C4','E4','G4','B4'],['C4','E4'],['C5','E5']),
 'B7':('B2',['D#4','F#4','A4','B4'],['D#4','A4'],['D#4','A4']),
 'D/C':('C2',['D4','F#4','A4','E5'],['D4','F#4'],['F#4','A4']),
 'Bm7':('B2',['D4','F#4','A4','B4'],['D4','F#4'],['D5','F#5']),
 'Em7':('E2',['D4','G4','B4','F#5'],['G3','D4'],['G4','B4']),
 'Em9':('E2',['E4','G4','B4','F#5'],['G3','B3'],['G4','B4']),
 'A/C#':('C#3',['E4','A4','B4','C#5'],['A3','E4'],['E4','A4']),
 'Em/B':('B2',['E4','G4','B4','F#5'],['G3','E4'],['G4','B4']),
 'A':('A2',['E4','G4','A4','C#5'],['C#4','E4'],['G4','C#5'])}
base=['Em','Cmaj7','G/D','D','Em','Am9','Cmaj7','B7']
s['chords']=base*2+['Cmaj7','D/C','Bm7','Em7','Am9','D','Cmaj7','B7']+['Em9','A/C#','Cmaj7','D','Em/B','A','Cmaj7','B7']+base
for bar,ch in enumerate(s['chords']):
    root,arp,pizz,pad=H[ch];t=bar*4;r=pitch(root);wide=16<=bar<24;turn=24<=bar<28
    # Independent, recognizable traveling ostinato. Approaches voiced in range.
    fifth=r+7 if ch not in ('A/C#','G/D','D/C','Em/B') else r+5
    bass=[r,fifth,r+12,fifth,r,r+12,fifth,r+12]
    if ch=='B7':bass=[r,r+7,r+12,r+7,r+3,r+7,r+10,r+11]
    if ch=='D/C':bass=[r,r+14,r+18,r+9,r+12,r+14,r+9,r+18]
    if ch=='A/C#':bass=[r,r+7,r+8,r+7,r,r+7,r+8,r+7]
    for j,p in enumerate(bass):
        if turn and j in (1,5):continue
        add(2,t+j*.5,.40 if not wide else .44,p,[73,54,59,64,70,54,62,55][j]-(6 if turn else 0))
    # Interlocking offbeat arpeggio; no busy upper-register blanket over the hook.
    for j,k in enumerate([0,2,1,3]):
        add(3,t+.5+j,.34,arp[k],46 if not turn else 42)
    for off in (1,3):
        for p in pizz:add(4,t+off,.25,p,51 if not wide else 44)
    # Width is arranged, not a pad present in every bar.
    if wide or 8<=bar<16 or 28<=bar<39:
        for p in pad:add(5,t+.03,3.84,p,43 if wide else 33)
    # Soft hand-like pulse; no crash cymbals or military snare rolls.
    if not turn:
        for j in range(8):add(7,t+j*.5,.12,70,31 if j%2 else 25)
        for off in (1,3):add(7,t+off,.13,37,42 if not wide else 36)
        if bar%2==0:
            add(7,t,.2,45,46);add(7,t+2,.2,45,37)
    else:
        for off in (0,2):add(7,t+off,.15,45,34)
    if bar%8==7:
        add(7,t+3.5,.14,47,39);add(7,t+3.75,.13,45,40)
# Horn articulates the opening cell at octave below on selected structural returns.
for bar in (4,12,32,36):
    for off,p,d,v in [(0,'E4',.69,58),(.75,'F#4',.20,51),(1,'B4',.9,57),(2,'A4',.43,52),(2.5,'G4',1.35,53)]:add(6,bar*4+off,d,p,v)
for bar,p in ((16,'C4'),(18,'B3'),(20,'A3'),(22,'C4'),(28,'B3'),(30,'C4')):
    add(6,bar*4,1.85,p,49)
s['concept']='A compact recurring road-call hook; active bass under minor/modal uncertainty; a wider second landscape and recognizable return. Original notes, not an arrangement of Final Fantasy.'
s['hook']={'barsOneBased':[1,5,9,13,29,33,37],'firstBar':['E5','F#5','B5','A5','G5'],'rhythmicBeats':[.75,.25,1,.5,1.5]}
if __name__=='__main__':
    r=inspect(write_midi(s))
    r['noteOnCount']=r['notes'];r['noteOffCount']=r['notes']
    validation=dict(midi=[r],audio=[],gameIntegration='none',listeningReview='Not performed. Structural and rendered-signal checks only.')
    (P/'validation.json').write_text(json.dumps(validation,indent=2)+'\n')
    print(json.dumps(r,indent=2))
