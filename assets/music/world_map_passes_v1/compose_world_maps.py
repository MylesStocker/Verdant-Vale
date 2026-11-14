#!/usr/bin/env python3
"""Three original, editable world-map proposals for Verdant Vale.
Only Python stdlib. Notes are hand-authored; accompaniment is deterministic.
No game integration. General MIDI patches and channels are zero-based here.
"""
from pathlib import Path
import hashlib, json, struct
OUT=Path(__file__).resolve().parent
PPQ=480

def pitch(p):
    if isinstance(p,int): return p
    v={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}[p[0]]; i=1
    if p[i:i+1] in ('#','b'): v+=1 if p[i]=='#' else -1; i+=1
    return (int(p[i:])+1)*12+v

def tr(name,program,volume,pan):
    return dict(name=name,program=program,volume=volume,pan=pan,notes=[])

def add(s,t,b,d,p,v):
    assert 0<=b<s['beats'] and 0<d and b+d<=s['beats']+1e-8,(b,d)
    s['tracks'][t]['notes'].append(dict(beat=b,duration=d,pitch=pitch(p),velocity=v))

def phrase(s,t,bar,notes,v=72,transpose=0):
    for j,(o,p,d) in enumerate(notes):
        add(s,t,bar*s['barBeats']+o,d,pitch(p)+transpose,v+[2,-2,0,-3,1,-1][j%6])

def make(stem,title,bpm,bars,barbeats,time,key,tracks,sections):
    return dict(stem=stem,title=title,version=1,bpm=bpm,bars=bars,barBeats=barbeats,beats=bars*barbeats,timeSignature=time,keySignature=key,sampleRate=44100,durationSeconds=90.0,tracks=tracks,sections=sections)

# PASS 1: purposeful travel, minor colour, expanding register instead of fanfare.
a=make('01_beyond_the_reedline_v1','Beyond the Reedline',256/3,32,4,[4,4],[-1,1],[
 tr('01 Open horizon - Flute',73,91,58),tr('02 Distant answer - English horn',69,75,73),
 tr('03 Footpaths - Harp',46,68,42),tr('04 Low crossings - Nylon guitar',24,62,83),
 tr('05 Ground - Acoustic bass',32,81,62),tr('06 Wide air - Strings',48,51,67)],
 [(0,'A - Leaving the familiar'),(32,'A2 - The horizon opens'),(64,'B - The country is older than us'),(96,'A3 - Keep walking')])
M=[
 [(0,'A4',.85),(1,'D5',.85),(2,'E5',.42),(2.5,'F5',1.18)],
 [(0,'E5',1.35),(1.5,'D5',.42),(2,'A4',1.5)],
 [(.5,'C5',.42),(1,'F5',1.35),(2.5,'E5',.42),(3,'D5',.68)],
 [(0,'Bb4',1.35),(1.5,'A4',.42),(2,'G4',1.65)],
 [(0,'A4',.42),(.5,'D5',.85),(1.5,'E5',.42),(2,'F5',.85),(3,'A5',.64)],
 [(0,'G5',1.35),(1.5,'E5',.42),(2,'D5',1.1),(3.5,'C5',.30)],
 [(0,'Bb4',.85),(1,'D5',.85),(2,'E5',1.35),(3.5,'D5',.28)],
 [(0,'C5',1.35),(1.5,'Bb4',.42),(2,'A4',1.35)]
]
for b,ns in enumerate(M): phrase(a,0,b,ns,74)
for b,ns in enumerate(M):
    ns=list(ns)
    if b==0: ns=[(0,'D5',.85),(1,'A5',.85),(2,'G5',.42),(2.5,'F5',1.18)]
    if b==2: ns=[(0,'A5',.85),(1,'G5',.42),(1.5,'F5',.42),(2,'E5',1.35),(3.5,'D5',.28)]
    if b==4: ns=[(0,'E5',.42),(.5,'G5',.85),(1.5,'A5',.42),(2,'B5',.85),(3,'A5',.64)]
    if b==5: ns=[(0,'G5',1.35),(1.5,'F5',.42),(2,'E5',1.5)]
    if b==7: ns=[(0,'E5',.85),(1,'D5',.85),(2,'C#5',1.35)]
    phrase(a,0,b+8,ns,76)
B=[
 [(0,'F4',1.85),(2,'A4',.85),(3,'C5',.65)],
 [(0,'Bb4',1.35),(1.5,'A4',.42),(2,'G4',1.5)],
 [(0,'E4',.85),(1,'A4',1.35),(2.5,'Bb4',.42),(3,'A4',.65)],
 [(0,'G4',1.85),(2,'E4',1.4)],
 [(0,'F4',.85),(1,'Bb4',.85),(2,'A4',1.35)],
 [(0,'G4',.85),(1,'D5',1.35),(2.5,'C5',.42),(3,'A4',.65)],
 [(0,'Bb4',1.35),(1.5,'A4',.42),(2,'G4',1.35)],
 [(0,'E4',.85),(1,'G4',.85),(2,'A4',.85),(3,'C#5',.65)]]
for b,ns in enumerate(B): phrase(a,1,b+16,ns,74)
for b in [10,14]: phrase(a,1,b,[(0,'D4',1.8),(2,'F4',1.35)],49)
phrase(a,0,19,[(2,'E5',.85),(3,'D5',.65)],55)
phrase(a,0,23,[(2.5,'E5',.42),(3,'C#5',.65)],55)
for b,ns in enumerate(M):
    if b==6: ns=[(0,'G5',.85),(1,'F5',.85),(2,'E5',.85),(3,'D5',.65)]
    if b==7: ns=[(0,'E5',1.35),(1.5,'D5',.42),(2,'C#5',.85),(3,'A4',.65)]
    phrase(a,0,b+24,ns,75)
for b,ps in [(24,['F4','A4']),(26,['D4','F4']),(28,['G4','E4'])]:
    phrase(a,1,b,[(.5,ps[0],1.3),(2.5,ps[1],1.1)],48)
H={
 'Dm9':('D3',['D4','A4','E5','F4'],['F3','A3'],['F4','A4']),
 'Dm/C':('C3',['D4','A4','F5','E4'],['F3','A3'],['D4','A4']),
 'Bbmaj7':('Bb2',['D4','F4','A4','Bb4'],['D4','F4'],['D4','A4']),
 'Gm6':('G2',['D4','G4','Bb4','E4'],['Bb3','E4'],['D4','Bb4']),
 'Dm/A':('A2',['D4','A4','F4','E5'],['D4','F4'],['D4','F4']),
 'Csus2':('C3',['D4','G4','C5','G4'],['G3','D4'],['G4','C5']),
 'Gm9':('G2',['D4','A4','Bb4','G4'],['Bb3','F4'],['F4','A4']),
 'Asus4':('A2',['D4','E4','A4','G4'],['G3','D4'],['E4','G4']),
 'G6':('G2',['D4','B4','E5','G4'],['B3','E4'],['E4','B4']),
 'A7':('A2',['E4','G4','C#5','A4'],['G3','C#4'],['E4','G4']),
 'Fmaj7':('F2',['C4','E4','A4','F4'],['A3','E4'],['E4','A4']),
 'Em7b5':('E2',['D4','G4','Bb4','E4'],['G3','Bb3'],['D4','G4'])}
a['chords']=['Dm9','Dm/C','Bbmaj7','Gm6','Dm/A','Csus2','Gm9','Asus4',
 'Dm9','Dm/C','Bbmaj7','Gm6','G6','Csus2','Em7b5','A7',
 'Fmaj7','Gm9','Dm/A','Asus4','Bbmaj7','Gm6','Em7b5','A7',
 'Dm9','Dm/C','Bbmaj7','Gm6','Dm/A','Csus2','Gm9','A7']
for b,ch in enumerate(a['chords']):
    root,arp,gtr,pad=H[ch]; t=b*4; middle=16<=b<24
    pattern=[0,1,2,1,3,1,2,1] if b%2==0 else [0,2,1,3,0,1,2,3]
    for j,k in enumerate(pattern):
        if middle and j in (3,7):continue
        add(a,2,t+j*.5,.37 if not middle else .43,arp[k],[53,42,46,40,49,41,46,40][j]-(4 if middle else 0))
    for p in gtr: add(a,3,t+1.5,.65,p,37 if middle else 42)
    if b%2==0:
        for p in gtr: add(a,3,t+3,.58,p,36)
    add(a,4,t,1.85,root,61 if middle else 65)
    second=pitch(root)+7
    if b in (7,15,23,31): second=pitch('E3')
    add(a,4,t+2,1.65,second,46 if middle else 50)
    if b not in (7,15,23,31):
        for p in pad: add(a,5,t+.04,3.78,p,33 if middle else 37)

# PASS 2: broad 6/8, lower reeds and cello; patient, solemn, spacious.
b=make('02_roads_under_grey_sky_v1','Roads Under Grey Sky',96,48,3,[6,8],[1,1],[
 tr('01 Far country - English horn',69,87,57),tr('02 River undercurrent - Cello',42,72,72),
 tr('03 Slow water - Harp',46,63,42),tr('04 Earth - Contrabass',43,74,62),
 tr('05 Grey sky - Strings',48,47,74),tr('06 Distant ridge - French horn',60,54,61)],
 [(0,'A - A country unfolding'),(36,'A2 - Distance without triumph'),(72,'B - Beneath the surface'),(108,'A3 - The road continues')])
# Each entry is a two-bar (six quarter-note) phrase. All melodies have room to breathe.
N=[
 [(0,'E4',1.35),(1.5,'B4',.85),(2.5,'A4',.35),(3,'G4',1.35),(4.5,'F#4',.4),(5,'E4',.75)],
 [(0,'D4',1.35),(1.5,'G4',.85),(2.5,'A4',.35),(3,'B4',1.85),(5,'A4',.7)],
 [(0,'G4',1.35),(1.5,'F#4',.85),(2.5,'E4',.35),(3,'D4',1.35),(4.5,'E4',1.1)],
 [(0,'F#4',1.85),(2,'A4',.4),(2.5,'B4',.35),(3,'C5',1.35),(4.5,'B4',1.1)],
 [(0,'A4',1.35),(1.5,'C5',1.1),(3,'B4',.85),(4,'A4',.4),(4.5,'G4',1.1)],
 [(0,'F#4',1.35),(1.5,'E4',.85),(2.5,'D4',.35),(3,'F#4',1.35),(4.5,'D#4',.85)]]
for j,ns in enumerate(N): phrase(b,0,j*2,ns,72)
for j,ns in enumerate(N):
    if j==0: ns=[(0,'E4',1.35),(1.5,'B4',1.1),(3,'E5',1.35),(4.5,'D5',.4),(5,'B4',.75)]
    if j==2: ns=[(0,'G5',1.35),(1.5,'E5',.85),(2.5,'D5',.35),(3,'B4',1.35),(4.5,'A4',1.1)]
    if j==3: ns=[(0,'F#4',1.35),(1.5,'A4',1.1),(3,'C5',1.85),(5,'B4',.75)]
    phrase(b,0,12+j*2,ns,74)
C=[
 [(0,'C4',2.7),(3,'E4',1.35),(4.5,'D4',1.1)],
 [(0,'B3',1.35),(1.5,'F#4',1.1),(3,'E4',1.85),(5,'D4',.75)],
 [(0,'A3',1.35),(1.5,'E4',.85),(2.5,'G4',.35),(3,'F#4',2.55)],
 [(0,'B3',1.85),(2,'D4',.75),(3,'A3',1.35),(4.5,'B3',1.1)],
 [(0,'C4',1.35),(1.5,'E4',1.1),(3,'F#4',1.35),(4.5,'A4',1.1)],
 [(0,'G4',1.35),(1.5,'F#4',.85),(2.5,'E4',.35),(3,'D#4',1.85),(5,'F#4',.75)]]
for j,ns in enumerate(C): phrase(b,1,24+j*2,ns,70)
phrase(b,0,27,[(1.5,'B4',1.1)],51)
phrase(b,0,31,[(1.5,'F#5',1.1)],49)
phrase(b,0,35,[(0,'A4',1.35),(1.5,'F#4',1.1)],52)
for j,ns in enumerate(N):
    if j==4: ns=[(0,'C5',1.35),(1.5,'B4',1.1),(3,'A4',1.35),(4.5,'G4',1.1)]
    phrase(b,0,36+j*2,ns,72)
for bar,p1,p2 in [(14,'G3','B3'),(18,'E3','F#3'),(38,'B3','D4'),(42,'E3','B3')]:
    phrase(b,1,bar,[(0,p1,2.7),(3,p2,2.5)],44)
HB={
 'Em9':('E2',['B3','E4','F#4','G4'],['B3','F#4']),
 'Em/D':('D2',['B3','E4','G4','F#4'],['B3','E4']),
 'Cmaj7':('C2',['B3','E4','G4','E4'],['E4','B4']),
 'Am9':('A2',['B3','E4','G4','A4'],['C4','G4']),
 'Bm7':('B2',['D4','F#4','A4','F#4'],['D4','A4']),
 'B7sus':('B2',['E4','F#4','A4','F#4'],['E4','A4']),
 'B7':('B2',['D#4','F#4','A4','F#4'],['D#4','A4']),
 'Cmaj7/E':('E2',['B3','C4','G4','E4'],['C4','G4']),
 'Am6':('A2',['C4','E4','F#4','E4'],['C4','F#4']),
 'F#m7b5':('F#2',['C4','E4','A4','E4'],['C4','A4'])}
b['chordPairs']=['Em9','Cmaj7','Em/D','Am9','F#m7b5','B7',
 'Em9','Cmaj7','Em/D','Am9','F#m7b5','B7',
 'Cmaj7/E','Bm7','Am6','Em/D','F#m7b5','B7',
 'Em9','Cmaj7','Em/D','Am9','F#m7b5','B7']
for bar in range(48):
    ch=b['chordPairs'][bar//2];root,arp,pad=HB[ch];t=bar*3;mid=24<=bar<36
    # Two rocking dotted-quarter waves, soft inner eighths. Not a waltz.
    for j,k in enumerate([0,1,2,1,3,2] if bar%2==0 else [0,2,1,3,2,1]):
        if mid and j in (2,5):continue
        add(b,2,t+j*.5,.42,arp[k],[45,33,35,40,32,34][j]-(3 if mid else 0))
    if bar%2==0:
        add(b,3,t,4.2,root,55)
        add(b,3,t+4.5,1.1,pitch(root)+7,43)
        for p in pad: add(b,4,t+.05,5.7,p,32 if mid else 36)
    # Sparse horn fifths suggest scale, never a bright brass melody or fanfare.
    if bar in [4,10,16,22,40,46]:
        add(b,5,t+.12,2.55,'B3' if bar%12 in (4,10) else 'E4',37)

# PASS 3: five-beat curiosity, spare mallet/pizzicato lattice and dark woodwind.
c=make('03_unwritten_distance_v1','Unwritten Distance',100,30,5,[5,4],[2,1],[
 tr('01 Unmarked path - Clarinet',71,85,58),tr('02 Light at a distance - Flute',73,69,75),
 tr('03 Turning compass - Vibraphone',11,62,40),tr('04 Small steps - Pizzicato strings',45,62,82),
 tr('05 Unknown ground - Acoustic bass',32,80,61),tr('06 Beyond sight - Strings',48,45,67)],
 [(0,'A - Three steps, then two'),(30,'A2 - Paths diverge'),(60,'B - A wider uncertainty'),(90,'C - Still Water remembered'),(120,'A3 - The unfinished map')])
Q=[
 [(0,'B4',.85),(1,'F#5',1.35),(2.5,'E5',.35),(3,'C#5',1.6)],
 [(.5,'D5',.85),(1.5,'E5',.85),(2.5,'F#5',.35),(3,'B4',1.6)],
 [(0,'A4',1.35),(1.5,'C#5',.85),(2.5,'D5',.35),(3,'F#5',1.6)],
 [(0,'E5',1.85),(2,'D5',.85),(3,'B4',1.6)],
 [(0,'C#5',.85),(1,'E5',.85),(2,'G5',.7),(3,'F#5',.85),(4,'E5',.6)],
 [(0,'D5',1.35),(1.5,'C#5',.85),(2.5,'B4',.35),(3,'A#4',1.6)]]
for j,ns in enumerate(Q):phrase(c,0,j,ns,71)
for j,ns in enumerate(Q):
    if j==0:ns=[(0,'F#5',.85),(1,'B5',1.35),(2.5,'A5',.35),(3,'F#5',1.6)]
    if j==1:ns=[(.5,'E5',.85),(1.5,'G5',.85),(2.5,'F#5',.35),(3,'E5',1.6)]
    if j==3:ns=[(0,'D5',1.85),(2,'B4',.85),(3,'A4',1.6)]
    phrase(c,0,6+j,ns,73)
R=[
 [(0,'G4',1.35),(1.5,'B4',1.1),(3,'D5',1.6)],
 [(0,'E5',1.85),(2,'F#5',.7),(3,'B4',1.6)],
 [(0,'A4',.85),(1,'D5',1.35),(2.5,'C#5',.35),(3,'A4',1.6)],
 [(0,'G4',1.35),(1.5,'F#4',.85),(2.5,'E4',.35),(3,'B4',1.6)],
 [(0,'C#5',1.35),(1.5,'E5',.85),(2.5,'G5',.35),(3,'E5',1.6)],
 [(0,'F#5',1.85),(2,'E5',.7),(3,'C#5',1.6)]]
for j,ns in enumerate(R):phrase(c,1,12+j,ns,66)
# The sole explicit callback: Calwick's existing Still Water pitch-cell,
# stretched across five-beat bars, in its original B-minor register.
phrase(c,0,18,[(0,'B4',2.35),(2.5,'F#4',.85),(3.5,'A4',1.1)],66)
phrase(c,0,19,[(0,'C#5',2.85),(3,'B4',1.6)],64)
phrase(c,0,20,[(0,'D5',2.35),(2.5,'A4',.85),(3.5,'C#5',1.1)],65)
phrase(c,0,21,[(0,'E5',2.85),(3,'D5',1.6)],64)
phrase(c,0,22,[(0,'C#5',1.85),(2,'G4',.85),(3,'E5',1.6)],65)
phrase(c,0,23,[(0,'F#5',1.35),(1.5,'E5',.85),(2.5,'C#5',.35),(3,'A#4',1.6)],67)
for j,ns in enumerate(Q):phrase(c,0,24+j,ns,71)
for bar in [8,10,26,28]: phrase(c,1,bar,[(3,'F#5' if bar%6==2 else 'E5',1.5)],44)
HC={
 'Bm9':('B2',['B3','F#4','C#5','D4'],['D4','F#4'],['D4','F#4']),
 'Em9':('E2',['B3','F#4','G4','E4'],['G3','B3'],['D4','G4']),
 'Bm/A':('A2',['B3','F#4','D5','C#4'],['D4','F#4'],['D4','A4']),
 'Gmaj7':('G2',['B3','D4','F#4','A4'],['B3','D4'],['D4','F#4']),
 'C#m7b5':('C#3',['B3','E4','G4','C#4'],['E4','G4'],['E4','G4']),
 'F#7':('F#2',['A#3','C#4','E4','F#4'],['A#3','E4'],['C#4','E4']),
 'D/A':('A2',['A3','D4','F#4','E4'],['D4','F#4'],['D4','A4']),
 'F#sus':('F#2',['B3','C#4','F#4','E4'],['B3','E4'],['C#4','E4'])}
c['chords']=['Bm9','Em9','Bm/A','Gmaj7','C#m7b5','F#7']*2+['Gmaj7','Em9','D/A','Bm/A','C#m7b5','F#sus']+['Bm9','F#sus','Bm/A','Em9','C#m7b5','F#7']+['Bm9','Em9','Bm/A','Gmaj7','C#m7b5','F#7']
for bar,ch in enumerate(c['chords']):
    root,arp,pizz,pad=HC[ch];t=bar*5;quiet=18<=bar<24
    # Interlock 3+2, with a conspicuous breath before the second group.
    for j,(o,k) in enumerate([(0,0),(.5,1),(1.5,2),(2,3),(3,1),(4,2),(4.5,3)]):
        if quiet and j in (1,3,6):continue
        add(c,2,t+o,.38 if j!=4 else .65,arp[k],[48,34,40,33,44,37,32][j]-(4 if quiet else 0))
    for j,o in enumerate([1,2.5,3.5]):add(c,3,t+o,.3,pizz[j%2],39 if not quiet else 32)
    add(c,4,t,2.6,root,60 if not quiet else 54)
    add(c,4,t+3,1.65,pitch(root)+7,49 if not quiet else 44)
    if bar%6!=5:
        for p in pad:add(c,5,t+.06,4.7,p,31 if quiet else 34)

# General MIDI writer and independent on-disk decoder.
def vlq(n):
    r=[n&127];n>>=7
    while n:r.insert(0,(n&127)|128);n>>=7
    return bytes(r)
def meta(k,x):
    x=x.encode() if isinstance(x,str) else x
    return bytes([255,k])+vlq(len(x))+x

def chunk(events,end):
    data=b'';last=0
    for t,order,e in sorted(events,key=lambda x:(x[0],x[1])):
        assert last<=t<=end
        data+=vlq(t-last)+e;last=t
    data+=vlq(end-last)+b'\xff\x2f\x00'
    return b'MTrk'+struct.pack('>I',len(data))+data

def write_midi(s):
    end=round(s['beats']*PPQ);tempo=round(60e6/s['bpm']);num,den=s['timeSignature']
    sf,minor=s['keySignature']
    cond=[(0,0,meta(3,s['title'])),(0,1,meta(0x51,tempo.to_bytes(3,'big'))),
      (0,2,meta(0x58,bytes([num,{4:2,8:3}[den],36 if den==8 else 24,8]))),
      (0,3,meta(0x59,bytes([sf%256,minor]))),(0,4,meta(6,'LOOP_START')),(end,0,meta(6,'LOOP_END')),
      (0,5,meta(1,'Original world-map proposal for Verdant Vale. Whole file is one 90-second loop.'))]
    for pos,label in s['sections']:cond.append((round(pos*PPQ),6,meta(6,label)))
    cs=[chunk(cond,end)]
    for ch,t in enumerate(s['tracks']):
        t['channel']=ch;t['notes'].sort(key=lambda n:(n['beat'],n['pitch']))
        es=[(0,0,meta(3,t['name'])),(0,1,bytes([0xc0+ch,t['program']]))]
        for cc,val in [(7,t['volume']),(10,t['pan']),(11,127),(64,0),(91,0),(93,0)]:es.append((0,2,bytes([0xb0+ch,cc,val])))
        for n in t['notes']:
            on=round(n['beat']*PPQ);off=round((n['beat']+n['duration'])*PPQ)
            es.extend([(on,10,bytes([0x90+ch,n['pitch'],n['velocity']])),(off,5,bytes([0x80+ch,n['pitch'],0]))])
        cs.append(chunk(es,end))
    path=OUT/(s['stem']+'.mid');path.write_bytes(b'MThd'+struct.pack('>IHHH',6,1,len(cs),PPQ)+b''.join(cs))
    (OUT/(s['stem']+'_score.json')).write_text(json.dumps(s,indent=2)+'\n')
    return path

def inspect(path):
    raw=path.read_bytes();assert raw[:4]==b'MThd'
    hlen,fmt,ntr,ppq=struct.unpack('>IHHH',raw[4:14]);assert hlen==6 and fmt==1 and ppq==PPQ
    offset=14;tracks=[];tempos=[];markers=[];poly=[]
    for ti in range(ntr):
        assert raw[offset:offset+4]==b'MTrk'
        size=int.from_bytes(raw[offset+4:offset+8],'big');data=raw[offset+8:offset+8+size];offset+=8+size
        p=0;tick=0;active={};count=0;name='';eof=False;pitches=[]
        def var():
            nonlocal p
            v=0
            while True:
                q=data[p];p+=1;v=(v<<7)|(q&127)
                if q<128:return v
        while p<len(data):
            tick+=var();st=data[p];p+=1
            if st==255:
                kind=data[p];p+=1;ln=var();d=data[p:p+ln];p+=ln
                if kind==3:name=d.decode()
                if kind==6:markers.append([tick,d.decode()])
                if kind==0x51:tempos.append(int.from_bytes(d,'big'))
                if kind==0x2f:eof=True;assert p==len(data)
            else:
                assert st>=128
                kind=st&240;channel=st&15;ln=1 if kind in (0xc0,0xd0) else 2;vals=list(data[p:p+ln]);p+=ln
                assert all(0<=v<128 for v in vals)
                if kind==0x90 and vals[1]>0:
                    key=(channel,vals[0]);assert key not in active,('overlap',name,key,tick)
                    active[key]=tick;count+=1;pitches.append(vals[0]);poly.append((tick,1))
                elif kind in (0x80,0x90):
                    key=(channel,vals[0]);assert key in active,('orphan note-off',name,key,tick)
                    assert tick>active.pop(key);poly.append((tick,-1))
        assert not active and eof
        tracks.append(dict(name=name,notes=count,endTick=tick,pitchRange=[min(pitches),max(pitches)] if pitches else None))
    assert offset==len(raw) and len(set(t['endTick'] for t in tracks))==1 and len(tempos)==1
    end=tracks[0]['endTick'];duration=end/PPQ*tempos[0]/1e6;assert abs(duration-90)<1e-9
    assert [0,'LOOP_START'] in markers and [end,'LOOP_END'] in markers
    peak=0;curr=0
    for _,d in sorted(poly):curr+=d;peak=max(peak,curr)
    assert curr==0
    return dict(file=path.name,format=fmt,ppq=ppq,trackCount=ntr,tracks=tracks,notes=sum(t['notes'] for t in tracks),durationSeconds=duration,markers=markers,maximumSimultaneousHeldNotes=peak,noHangingNotes=True,noSamePitchOverlaps=True,allTracksShareEnd=True,sha256=hashlib.sha256(raw).hexdigest())

if __name__=='__main__':
    scores=[a,b,c];reports=[inspect(write_midi(s)) for s in scores]
    validation=dict(midi=reports,audio=[],gameIntegration='none',listeningReview='Not performed; structural and signal verification only.')
    (OUT/'validation.json').write_text(json.dumps(validation,indent=2)+'\n')
    print(json.dumps([dict(file=r['file'],duration=r['durationSeconds'],notes=r['notes'],maxHeld=r['maximumSimultaneousHeldNotes']) for r in reports],indent=2))
