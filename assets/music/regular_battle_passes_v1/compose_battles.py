#!/usr/bin/env python3
"""Three original, hand-authored battle cues. Standard library only.
No imported melodies or recordings. GM programs/channels are zero based.
Only writes into this new proposal directory. Not integrated into the game.
"""
from pathlib import Path
import json
from midi_tools import write_midi, inspect
P=Path(__file__).resolve().parent

def pitch(x):
    if isinstance(x,int):return x
    p={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}[x[0]];i=1
    if x[i:i+1] in ('#','b'):p+=1 if x[i]=='#' else -1;i+=1
    return (int(x[i:])+1)*12+p

def tr(name,pr,vol,pan,ch):return dict(name=name,program=pr,volume=vol,pan=pan,channel=ch,percussion=ch==9,notes=[])
def new(stem,title,tempo,bars,meter,key,tracks):
    beats=bars*meter[0]*4/meter[1];bpm=60000000/tempo
    return dict(stem=stem,title=title,version=1,bpm=bpm,tempoMicroseconds=tempo,bars=bars,barBeats=meter[0]*4/meter[1],beats=beats,timeSignature=meter,keySignature=key,sampleRate=44100,durationSeconds=beats*tempo/1e6,tracks=tracks,sections=[])
def add(s,t,b,d,p,v):
    assert 0<=b<s['beats'] and d>0 and b+d<=s['beats']+1e-8,(t,b,d,p)
    s['tracks'][t]['notes'].append(dict(beat=b,duration=d,pitch=pitch(p),velocity=max(1,min(127,v))))
def phrase(s,t,bar,seq,v=84):
    b=bar*s['barBeats']
    for j,(p,d) in enumerate(seq):
        if p is not None:add(s,t,b,max(.08,d-(.07 if d>=1 else .045)),p,v+[2,-3,0,-1,1,-2][j%6])
        b+=d
    assert abs(b-(bar+1)*s['barBeats'])<1e-8,(bar,seq,b)
def seq(text):
    return [(None if p=='-' else p,float(d)) for p,d in (x.split(':') for x in text.split())]
def sections(s,names,length):
    s['sections']=[(i*length*s['barBeats'],name) for i,name in enumerate(names)]

# 01: a direct combat hook, square pulse and a melodic electric-bass engine.
s1=new('01_hold_the_line_v1','Hold the Line',468750,40,[4,4],[2,1],[
 tr('01 Battle call - Clarinet',71,101,60,0),tr('02 Lift and reply - French horn',60,76,74,1),
 tr('03 Driving bass - Fingered electric',33,104,64,2),tr('04 Offbeat strings - Pizzicato',45,72,37,3),
 tr('05 Warm chord engine - Piano',0,63,86,4),tr('06 Sustained horizon - Strings',48,54,50,5),
 tr('07 Kick and backbeat - Standard kit',0,92,64,9)])
A1=list(map(seq,[
 'B4:0.5 D5:0.5 F#5:1 E5:0.5 D5:1 -:0.5',
 'C#5:0.75 B4:0.25 A4:1 F#4:1 A4:0.5 B4:0.5',
 'D5:0.5 F#5:0.5 A5:1 F#5:0.5 E5:0.5 D5:1',
 'E5:1 C#5:0.5 B4:0.5 A4:1 C#5:0.5 -:0.5',
 'B4:0.5 D5:0.5 F#5:1 E5:0.5 D5:1 -:0.5',
 'E5:0.75 G5:0.25 F#5:1 E5:0.5 D5:0.5 B4:1',
 'D5:0.5 B4:0.5 A4:0.5 B4:0.5 D5:1 E5:0.5 F#5:0.5',
 'E5:1 C#5:0.5 A#4:0.5 C#5:1 F#4:0.5 -:0.5']))
B1=list(map(seq,[
 'F#5:1.5 E5:0.5 D5:1 A4:0.5 B4:0.5',
 'E5:1.5 D5:0.5 C#5:1 B4:0.5 A4:0.5',
 'B4:0.5 D5:0.5 F#5:1 A5:1 F#5:1',
 'G5:1.5 F#5:0.5 E5:1 D5:0.5 B4:0.5',
 'D5:0.75 E5:0.25 F#5:1 A5:0.5 F#5:1 -:0.5',
 'E5:1 C#5:0.5 E5:0.5 F#5:1 E5:1',
 'D5:1 B4:1 D5:0.5 E5:0.5 F#5:1',
 'E5:1 C#5:1 A#4:1 -:0.5 F#4:0.5']))
C1=list(map(seq,[
 'B3:1 D4:0.5 F#4:0.5 E4:1 D4:1',
 'C#4:1 E4:0.5 F#4:0.5 E4:1 C#4:1',
 'D4:0.5 F#4:0.5 A4:1 F#4:1 D4:1',
 'E4:1 F#4:0.5 G4:0.5 F#4:1 E4:1',
 'F#4:0.5 A4:0.5 B4:1 D5:1 F#5:1',
 'G5:1 E5:0.5 D5:0.5 B4:1 D5:1',
 'E5:0.5 F#5:0.5 G5:1 F#5:1 E5:1',
 'C#5:1 A#4:1 F#4:1 -:0.5 A#4:0.5']))
sections(s1,['A - First strike','A2 - Stand together','B - Ground gained','C - Lower guard, pulse intact','A3 - Return to the line'],8)
H1={'Bm':('B1',['D4','F#4','B4']), 'G':('G2',['D4','G4','B4']), 'D':('D2',['D4','F#4','A4']), 'A':('A1',['C#4','E4','A4']), 'Em':('E2',['E4','G4','B4']), 'F#7':('F#2',['C#4','E4','A#4']), 'Bm/A':('A1',['D4','F#4','B4']), 'E':('E2',['E4','G#4','B4'])}
base=['Bm','G','D','A','Bm','Em','G','F#7']
s1['chords']=base*2+['D','A','Bm','Em','D','A','G','F#7']+['Bm','E','D','Em','Bm/A','G','Em','F#7']+base
for bar,ch in enumerate(s1['chords']):
    ns=(A1 if bar<16 or bar>=32 else B1 if bar<24 else C1)[bar%8]
    if bar==11:ns=seq('E5:1 F#5:0.5 E5:0.5 C#5:1 B4:0.5 A4:0.5')
    if bar==15:ns=seq('A#4:0.5 C#5:0.5 E5:1 F#5:1 -:1')
    phrase(s1,1 if 24<=bar<28 else 0,bar,ns,83 if 24<=bar<28 else 88)
    root,vo=H1[ch];r=pitch(root);vo=list(map(pitch,vo));t=bar*4;light=24<=bar<28
    bass=[(0,r,.4,88),(.5,r+12,.35,64),(1,r+7,.4,70),(1.75,r+12,.2,65),(2,r,.4,82),(2.5,r+7,.4,68),(3,r+12,.4,77),(3.5,r+7,.35,66)]
    if ch=='Bm/A':bass=[(b,p if p!=r+7 else pitch('F#2'),d,v) for b,p,d,v in bass]
    for b,p,d,v in bass:
        if not (light and b in (.5,2.5)):add(s1,2,t+b,d,p,v-4*light)
    for j,b in enumerate([.5,1.5,2.5,3.5]):
        if light and j%2:continue
        for p in vo[:2]:add(s1,3,t+b,.23,p,60+j%2*4)
    for b in ([0,2] if not light else [2]):
        for p in vo[1:]:add(s1,4,t+b,.57,p-12,53)
    if bar>=8 and bar not in range(24,28):
        for p in vo[:2]:add(s1,5,t+.06,3.72,p,44 if bar<16 else 49)
    if bar in [1,5,9,13,17,21,33,37]:
        add(s1,1,t+2,.7,vo[0]-12,64);add(s1,1,t+3,.7,vo[1]-12,62)
    for b,v in [(0,102),(1.5,76),(2,95),(3.5,80)]:
        if light and b==1.5:continue
        add(s1,6,t+b,.12,36,v-8*light)
    for b in [1,3]:add(s1,6,t+b,.12,38,76-12*light)
    for j in range(8):add(s1,6,t+j*.5,.10,42,[39,31,42,30,39,31,43,30][j]-5*light)
    if bar%8==7:
        for b,p in [(3,45),(3.5,43),(3.75,41)]:add(s1,6,t+b,.12,p,58)

# 02: restrained funk/skirmish. The bass is a tune, not a repeated root thump.
s2=new('02_quickstep_through_thorns_v1','Quickstep Through Thorns',500000,40,[4,4],[-1,1],[
 tr('01 Nimble call - Marimba',12,108,57,0),tr('02 Low woodwind answer - Clarinet',71,84,75,1),
 tr('03 Skipping bass - Fingered electric',33,108,64,2),tr('04 Dry offbeats - Muted guitar',28,77,35,3),
 tr('05 Plucked edges - Pizzicato',45,65,90,4),tr('06 Warm undercurrent - Strings',48,48,56,5),
 tr('07 Tight kick and rim - Standard kit',0,89,64,9)])
A2=list(map(seq,[
 '-:0.5 D5:0.5 F5:0.5 A5:0.75 G5:0.25 F5:0.5 D5:0.5 -:0.5',
 'E5:0.75 G5:0.25 A5:0.5 G5:0.5 E5:1 D5:0.5 -:0.5',
 '-:0.5 F5:0.5 A5:0.5 C6:0.75 A5:0.25 G5:0.5 F5:0.5 -:0.5',
 'D5:0.75 E5:0.25 G5:1 E5:0.5 D5:0.5 C5:0.5 -:0.5',
 '-:0.5 D5:0.5 F5:0.5 A5:0.75 G5:0.25 F5:0.5 D5:0.5 -:0.5',
 'B4:0.5 D5:0.5 G5:1 F5:0.5 D5:0.5 B4:0.5 -:0.5',
 'E5:0.5 G5:0.5 A5:0.5 C6:0.5 A5:0.75 G5:0.25 E5:0.5 -:0.5',
 'E5:0.75 C#5:0.25 A4:1 C#5:0.5 E5:0.5 G5:0.5 -:0.5']))
B2=list(map(seq,[
 'A4:1 C5:0.5 D5:0.5 F5:1 E5:0.5 D5:0.5',
 'G4:1 B4:0.5 D5:0.5 E5:1 D5:0.5 B4:0.5',
 'A4:0.5 C5:0.5 E5:1 G5:1 E5:0.5 C5:0.5',
 'D5:1 G5:0.5 E5:0.5 D5:1 -:1',
 'A4:0.5 C5:0.5 D5:1 F5:1 A5:0.5 F5:0.5',
 'G5:0.75 E5:0.25 D5:1 B4:0.5 D5:0.5 E5:1',
 'G5:1 E5:0.5 D5:0.5 C5:1 B4:0.5 A4:0.5',
 'C#5:1 E5:1 G5:0.5 E5:0.5 C#5:0.5 -:0.5']))
C2=list(map(seq,[
 'D5:1 -:0.5 F5:0.5 A5:1 -:1', 'G5:1 -:0.5 E5:0.5 D5:1 -:1',
 'C5:0.5 E5:0.5 G5:1 A5:1 G5:0.5 -:0.5','F5:1 D5:1 C5:1 -:1',
 'D5:0.5 F5:0.5 A5:1 C6:0.5 A5:0.5 F5:0.5 -:0.5',
 'E5:0.5 G5:0.5 B5:1 A5:0.5 G5:0.5 E5:0.5 -:0.5',
 'D5:1 F5:0.5 A5:0.5 G5:1 E5:0.5 D5:0.5',
 'C#5:0.5 E5:0.5 G5:1 E5:0.5 C#5:0.5 A4:0.5 -:0.5']))
H2={'Dm9':('D2',['F4','A4','C5','E5']),'G6':('G1',['G4','B4','D5','E5']),'Fmaj7':('F2',['F4','A4','C5','E5']),'C':('C2',['E4','G4','C5','D5']),'Am7':('A1',['G4','A4','C5','E5']),'A7':('A1',['G4','A4','C#5','E5'])}
base=['Dm9','G6','Fmaj7','C','Dm9','G6','Am7','A7']
s2['chords']=base*2+['Fmaj7','G6','Am7','G6','Dm9','G6','C','A7']+['Dm9','G6','Am7','Fmaj7','Dm9','G6','C','A7']+base
sections(s2,['A - Duck and weave','A2 - Close footwork','B - Woodwind takes the lead','C - Space in the groove','A3 - Quickstep return'],8)
for bar,ch in enumerate(s2['chords']):
    phrase(s2,1 if 16<=bar<24 else 0,bar,(A2 if bar<16 or bar>=32 else B2 if bar<24 else C2)[bar%8],82 if 16<=bar<24 else 83)
    root,vo=H2[ch];r=pitch(root);vo=list(map(pitch,vo));t=bar*4;light=24<=bar<28
    third=4 if ch in ('G6','C','Fmaj7','A7') else 3
    nextroot=pitch(H2[s2['chords'][(bar+1)%40]][0]);approach=nextroot+1 if nextroot>=r else nextroot-1
    bass=[(0,r,.58,88),(.75,r+12,.18,67),(1.5,r+7,.38,76),(2,r,.38,84),(2.75,r+third,.19,70),(3,r+7,.35,77),(3.5,approach,.30,65)]
    for b,p,d,v in bass:
        if not(light and b in (.75,2.75)):add(s2,2,t+b,d,p,v)
    for j,b in enumerate([.75,1.75,2.75,3.5]):
        if light and j%2:continue
        for p in vo[:2]:add(s2,3,t+b,.18,p-12,60 if j%2==0 else 55)
    for j,b in enumerate([1,3]):add(s2,4,t+b,.22,vo[2]-12,57)
    if bar>=8 and not light:
        for p in vo[1:3]:add(s2,5,t+.08,3.65,p-12,42)
    if bar in [1,3,5,9,11,13,33,35,37]:
        add(s2,1,t+3,.35,vo[0]-12,62);add(s2,1,t+3.5,.38,vo[1]-12,60)
    if 16<=bar<24:
        for b,p in [(1.5,vo[2]),(3.5,vo[3])]:add(s2,0,t+b,.22,p,61)
    for b,v in [(0,100),(1.75,78),(2.5,94),(3.5,73)]:
        if not(light and b==3.5):add(s2,6,t+b,.12,36,v)
    for b in [1,3]:add(s2,6,t+b,.11,37,83 if not light else 74)
    if not light:
        for b in [1,3]:add(s2,6,t+b,.10,38,43)
    for j in range(8):add(s2,6,t+j*.5,.10,42,37 if j%2==0 else 28)
    if bar%8==7:
        for b,p in [(3.5,50),(3.75,47)]:add(s2,6,t+b,.10,p,54)

# 03: rolling 6/8, not another straight backbeat. A dark but contained pursuit.
s3=new('03_ember_in_the_reeds_v1','Ember in the Reeds',416667,48,[6,8],[1,1],[
 tr('01 Rolling call - French horn',60,98,60,0),tr('02 Answer over the reeds - Flute',73,84,77,1),
 tr('03 Low current - Picked electric bass',34,98,64,2),tr('04 Motion - Pizzicato strings',45,83,35,3),
 tr('05 Held tension - String ensemble',48,60,88,4),tr('06 Lantern sparks - Marimba',12,65,47,5),
 tr('07 Kick, toms and soft snare - Standard kit',0,91,64,9)])
A3=list(map(seq,[
 'E4:0.5 G4:0.5 B4:1 D5:0.5 B4:0.5',
 'C5:1 B4:0.5 G4:1 E4:0.5',
 'G4:0.5 B4:0.5 D5:1 E5:0.5 D5:0.5',
 'A4:1 F#4:0.5 E4:1 -:0.5',
 'E4:0.5 G4:0.5 B4:1 D5:0.5 B4:0.5',
 'C5:0.5 E5:0.5 D5:0.5 C5:0.5 B4:0.5 A4:0.5',
 'G4:1 E4:0.5 G4:0.5 A4:0.5 B4:0.5',
 'A4:1 F#4:0.5 D#4:1 -:0.5']))
B3=list(map(seq,[
 'E5:1.5 D5:0.5 B4:1', 'D5:1 F#5:0.5 E5:1 D5:0.5',
 'B4:0.5 D5:0.5 G5:1 F#5:0.5 D5:0.5', 'E5:1.5 D5:0.5 B4:1',
 'C5:0.5 D5:0.5 E5:1 G5:0.5 E5:0.5', 'F#5:1 A5:0.5 F#5:1 E5:0.5',
 'E5:1 D5:0.5 B4:1 G4:0.5','A4:1 F#4:0.5 D#4:1 -:0.5']))
C3=list(map(seq,[
 'E4:1.5 B4:1 -:0.5','G4:1.5 E4:1 -:0.5',
 'D4:0.5 G4:0.5 B4:1 A4:1','F#4:1 E4:0.5 D4:1 -:0.5',
 'E4:0.5 G4:0.5 B4:1 D5:0.5 E5:0.5','C5:1.5 B4:0.5 A4:1',
 'G4:0.5 A4:0.5 B4:1 C5:0.5 B4:0.5','A4:1 F#4:0.5 D#4:1 -:0.5']))
H3={'Em':('E2',['G3','B3','E4']),'C':('C2',['G3','C4','E4']),'G':('G1',['G3','B3','D4']),'D':('D2',['F#3','A3','D4']),'Am':('A1',['G3','C4','E4']),'B7':('B1',['F#3','A3','D#4'])}
base=['Em','C','G','D','Em','Am','C','B7']
s3['chords']=base*2+['C','D','G','Em','Am','D','C','B7']+base+['C','D','G','Em','Am','D','C','B7']+base
sections(s3,['A - Hold the current','A2 - Pursuit gathers','B - Wider flame','C - Under the reeds','B2 - Resolve','A3 - Back into motion'],8)
for bar,ch in enumerate(s3['chords']):
    part=A3 if bar<16 or bar>=40 else B3 if bar<24 or bar>=32 else C3
    lead=1 if (16<=bar<24 or 32<=bar<40) else 0
    phrase(s3,lead,bar,part[bar%8],83 if lead==1 else 86)
    root,vo=H3[ch];r=pitch(root);vo=list(map(pitch,vo));t=bar*3;light=24<=bar<28
    for j in range(6):
        if light and j in (1,4):continue
        add(s3,2,t+j*.5,.39,[r,r+7,r+12,r,r+12,r+7][j],[87,61,68,81,64,70][j])
    for j,p in enumerate([vo[0],vo[1],vo[2],vo[1],vo[0],vo[2]]):
        if not(light and j%2):add(s3,3,t+j*.5,.26,p+12,62 if j in (0,3) else 51)
    if bar>=8 and not light:
        for p in vo[:2]:add(s3,4,t+.04,2.78,p+12,48)
    if bar in [1,5,9,13,41,45]:
        add(s3,1,t+1.5,.45,vo[2]+12,63);add(s3,1,t+2,.45,vo[1]+12,62);add(s3,1,t+2.5,.4,vo[0]+12,60)
    if bar%4==2 and not light:
        for j in range(3):add(s3,5,t+1.5+j*.5,.25,vo[j]+24,57)
    if 16<=bar<24 or 32<=bar<40:
        add(s3,0,t,1.3,vo[0],66);add(s3,0,t+1.5,1.25,vo[1],62)
    for b,v in [(0,103),(1.5,94),(2.5,74)]:
        if not(light and b==2.5):add(s3,6,t+b,.12,36,v)
    add(s3,6,t+1.5,.12,38,68 if not light else 55)
    for j in range(6):add(s3,6,t+j*.5,.10,42,35 if j in (0,3) else 26)
    if bar%2==1:
        for b,p in [(2,45),(2.5,43)]:add(s3,6,t+b,.13,p,55)
    if bar%8==7:add(s3,6,t+2.75,.12,41,62)

if __name__=='__main__':
    report={'description':'Original regular battle alternatives. No game integration.','midi':[],'listeningReview':'Not performed. These are structural and signal checks, not a listening review.'}
    for s in [s1,s2,s3]:
        s['originality']='Newly authored melody and arrangement; no source recording, melody or MIDI imported.'
        f=write_midi(s);r=inspect(f)
        assert abs(r['durationSeconds']-s['durationSeconds'])<1e-8
        report['midi'].append(r)
        print(s['title'],s['durationSeconds'],'seconds',r['notes'],'notes',r['maximumSimultaneousHeldNotes'],'held voices',flush=True)
    (P/'validation.json').write_text(json.dumps(report,indent=2)+'\n')
