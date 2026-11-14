#!/usr/bin/env python3
"""Original Calwick cue. Stdlib-only deterministic MIDI/score generator.
Edit NOTE BARS, CHORDS, or arrangement below, then run this file.
No game playback integration. General MIDI program numbers here are zero-based.
"""
from pathlib import Path
from collections import Counter, defaultdict
import hashlib, json, struct

OUT = Path(__file__).resolve().parent
PPQ = 480
TEMPO = 833333  # 72 BPM, nearest integer microseconds per quarter
BEATS = 96
BPM = 72
STEM = 'calwick_reeds_remember_v1'

PITCH = {'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def pitch(s):
    if isinstance(s, int): return s
    n=PITCH[s[0]]; p=1
    if s[p:p+1] in ['#','b']:
        n += 1 if s[p]=='#' else -1; p+=1
    return (int(s[p:])+1)*12+n

# Six small-band voices, no percussion or sustain pedal. Labels are compositional
# proposals, not additions to the game's narrative canon.
TRACKS = [
    {'name':'01 Calwick motif - Flute', 'channel':0,'program':73,'volume':92,'pan':57},
    {'name':'02 Still Water leitmotif - Oboe','channel':1,'program':68,'volume':76,'pan':72},
    {'name':'03 Reed weave - Harp','channel':2,'program':46,'volume':67,'pan':43},
    {'name':'04 Porch pulse - Nylon guitar','channel':3,'program':24,'volume':67,'pan':82},
    {'name':'05 Ground - Acoustic bass','channel':4,'program':32,'volume':78,'pan':64},
    {'name':'06 Fen air - Soft strings','channel':5,'program':48,'volume':49,'pan':64},
]
NOTES = [[] for _ in TRACKS]
def note(track, beat, dur, p, vel):
    assert 0 <= beat < BEATS and dur > 0 and beat+dur <= BEATS
    NOTES[track].append({'beat':beat,'duration':dur,'pitch':pitch(p),'velocity':vel})

def phrase(track, bar, seq, vel=76, shift=0):
    # explicit beat offsets preserve characteristic syncopations and breathing
    for i,(pos,p,dur) in enumerate(seq):
        note(track,bar*3+pos,dur,pitch(p)+shift,vel+[2,-3,0,-1,1,-4][i%6])

# Core A cell: dotted-eighth/sixteenth flick, then a displaced ascending fourth.
MOTIF = [(0,'D5',.70),(.75,'F#5',.21),(1,'E5',.43),(1.5,'A5',.68),(2.25,'F#5',.46)]
MOTIF_ANSWER = [(0,'E5',.45),(.5,'D5',.43),(1,'B4',1.48)]
# Core B cell: long-short-long, falling fourth, two answering rises, then a sigh.
LEIT = [(0,'B4',1.42),(1.5,'F#4',.44),(2,'A4',.91)]
LEIT_ANSWER = [(0,'C#5',1.92),(2,'B4',.74)]
A_BARS = [
    MOTIF, MOTIF_ANSWER,
    [(0,'D5',.45),(.5,'G5',.43),(1,'F#5',.94),(2,'E5',.72)],
    [(0,'F#5',.70),(.75,'E5',.21),(1,'D5',.94),(2,'A4',.72)],
    [(0,'B4',.43),(.5,'E5',.69),(1.25,'F#5',.20),(1.5,'G5',.44),(2,'F#5',.44),(2.5,'E5',.22)],
    [(0,'E5',.44),(.5,'D5',.44),(1,'C#5',.94),(2,'A4',.72)],
    [(0,'F#5',.70),(.75,'E5',.21),(1,'D5',.44),(1.5,'B4',.44),(2,'A4',.44),(2.5,'F#4',.22)],
    [(0,'G4',.44),(.5,'B4',.44),(1,'C#5',.70),(1.75,'E5',.43),(2.25,'C#5',.47)],
]
for b,seq in enumerate(A_BARS): phrase(0,b,seq,75)
for b,seq in enumerate(A_BARS):
    if b==2: seq=[(0,'D5',.45),(.5,'G5',.43),(1,'B5',.94),(2,'A5',.72)]
    if b==3: seq=[(0,'F#5',1.2),(1.5,'E5',.44),(2,'D5',.72)]
    if b==6: seq=[(0,'B4',.70),(.75,'D5',.21),(1,'G5',.94),(2,'F#5',.44),(2.5,'E5',.22)]
    if b==7: seq=[(0,'E5',.94),(1,'C#5',.44),(1.5,'B4',.44),(2,'A4',.72)]
    phrase(0,b+8,seq,78 if b<4 else 75)
# Quiet first statement underneath A', one octave below B's featured version.
phrase(1,8,LEIT,51,-12); phrase(1,9,LEIT_ANSWER,49,-12)
# Space in bars 11-12 keeps the second phrase from becoming continuous doubling.
phrase(1,12,[(0,'G4',1.42),(1.5,'B3',.44),(2,'D4',.91)],50)
phrase(1,13,[(0,'E4',1.92),(2,'C#4',.74)],48)

# B section: the separate leitmotif takes the foreground in B minor.
B_BARS = [
    LEIT, LEIT_ANSWER,
    [(0,'D5',1.42),(1.5,'B4',.44),(2,'A4',.91)],
    [(0,'F#4',1.92),(2,'A4',.74)],
    [(0,'B4',1.42),(1.5,'E4',.44),(2,'G4',.91)],
    [(0,'F#4',1.42),(1.5,'A4',.44),(2,'B4',.91)],
    [(0,'Bb4',1.42),(1.5,'G4',.44),(2,'E4',.91)],
    [(0,'E4',.94),(1,'G4',.44),(1.5,'A4',.44),(2,'C#5',.74)],
]
for b,seq in enumerate(B_BARS): phrase(1,b+16,seq,73 if b<4 else 71)
# Breathing flute echoes, never a competing lead in the middle.
phrase(0,19,[(1,'A5',.70),(1.75,'F#5',.48)],53)
phrase(0,23,[(1.5,'E5',.44),(2,'C#5',.72)],53)

# A'' returns with pared-down counterpoint, not a fade or a separate ending.
for b,seq in enumerate(A_BARS):
    if b==3: seq=[(0,'F#5',.70),(.75,'E5',.21),(1,'D5',.44),(1.5,'E5',.44),(2,'F#5',.72)]
    if b==6: seq=[(0,'F#5',.70),(.75,'E5',.21),(1,'D5',1.69)]
    if b==7: seq=[(0,'E5',.94),(1,'D5',.44),(1.5,'C#5',.44),(2,'E5',.44),(2.5,'C#5',.26)]
    phrase(0,b+24,seq,78 if b<4 else 74)
phrase(1,24,LEIT,53,-12); phrase(1,25,LEIT_ANSWER,51,-12)
phrase(1,28,[(0,'G4',1.42),(1.5,'B3',.44),(2,'D4',.91)],50)
phrase(1,29,[(0,'E4',1.92),(2,'C#4',.74)],48)

# Harmony: bass, harp low/middle/high notes, guitar dyad, air dyad.
H = {
'Dadd9':('D3',['D4','A4','E5'],['F#3','A3'],['F#4','A4']),
'Bm7':('B2',['D4','F#4','A4'],['D4','F#4'],['D4','A4']),
'Gmaj7':('G2',['D4','G4','B4'],['B3','D4'],['F#4','B4']),
'D/F#':('F#2',['D4','F#4','A4'],['A3','D4'],['D4','A4']),
'Em7':('E2',['E4','G4','B4'],['G3','D4'],['G4','B4']),
'A':('A2',['E4','A4','C#5'],['G3','C#4'],['E4','A4']),
'D6':('D3',['D4','F#4','B4'],['F#3','A3'],['F#4','B4']),
'A7':('A2',['E4','G4','C#5'],['G3','C#4'],['E4','G4']),
'Bm':('B2',['D4','F#4','B4'],['D4','F#4'],['D4','F#4']),
'F#m7/A':('A2',['E4','F#4','A4'],['C#4','E4'],['C#4','A4']),
'Em9':('E2',['D4','G4','B4'],['G3','B3'],['F#4','G4']),
'Bm/D':('D3',['D4','F#4','B4'],['F#3','B3'],['D4','F#4']),
'Gm6':('G2',['D4','G4','Bb4'],['Bb3','E4'],['D4','G4']),
}
CHORDS = ['Dadd9','Bm7','Gmaj7','D/F#','Em7','A','D6','A7',
          'Dadd9','Bm7','Gmaj7','D/F#','Em7','A7','Gmaj7','A7',
          'Bm','F#m7/A','Gmaj7','D/F#','Em9','Bm/D','Gm6','A7',
          'Dadd9','Bm7','Gmaj7','D/F#','Em7','A7','D6','A7']
for b,chord in enumerate(CHORDS):
    root,arp,guitar,pad = H[chord]
    t=b*3; mid=16<=b<24
    # One monophonic harp: interlocking, not a dense piano arpeggio.
    pattern=[0,1,2,1,0,1] if b%2==0 else [0,2,1,2,1,0]
    for j,k in enumerate(pattern):
        n=arp[k]
        if b in (5,31) and j<3 and n=='C#5': n='D5'
        note(2,t+j*.5,.38 if not mid else .43,n,[58,46,51,45,53,47][j]-(7 if mid else 0))
    # Light two-note offbeats: no drum kit, no exaggerated oom-pah.
    for pos,vel in [(1,45),(2,40)]:
        for n in guitar:
            note(3,t+pos,.58,n,vel-(7 if mid else 0)+(2 if 24<=b<28 else 0))
    note(4,t,1.48 if mid else 1.35,root,64 if not mid else 57)
    # Bass motion stays spare; the final approach is A -> C# -> D on repeat.
    if b%2 or mid:
        target=pitch(root)+7
        if b==31: target=pitch('C#3')
        if b==23: target=pitch('E3')
        note(4,t+2,.79,target,48 if not mid else 45)
    # Air enters after the first two bars. One sustained tone in B; two elsewhere.
    if b>=2 and b not in (7,15,31):
        for n in (pad[:1] if mid else pad): note(5,t+.04,2.74,n,35 if not mid else 34)


def vlq(n):
    out=[n&127]; n>>=7
    while n: out.insert(0,(n&127)|128); n>>=7
    return bytes(out)
def meta(kind,text):
    raw=text.encode('utf-8') if isinstance(text,str) else text
    return b'\xff'+bytes([kind])+vlq(len(raw))+raw

def midi_track(events,endtick):
    data=b''; last=0
    for tick,order,raw in sorted(events,key=lambda e:(e[0],e[1])):
        assert tick>=last and tick<=endtick
        data+=vlq(tick-last)+raw; last=tick
    data+=vlq(endtick-last)+b'\xff\x2f\x00'
    return b'MTrk'+struct.pack('>I',len(data))+data

def write_midi(path, tracks, notes, beats=96, markers=None):
    end=int(beats*PPQ)
    conductor=[(0,0,meta(3,'Calwick - Reeds Remember v1')),
      (0,1,meta(0x51,TEMPO.to_bytes(3,'big'))),
      (0,2,meta(0x58,bytes([3,2,24,8]))),
      (0,3,meta(0x59,bytes([2,0]))),
      (0,4,meta(1,'Original village cue for Verdant Vale; 72 BPM; 3/4; D major / B minor')),
      (0,5,meta(6,'LOOP_START')),
      (end,0,meta(6,'LOOP_END'))]
    for beat,label in markers or []: conductor.append((round(beat*PPQ),6,meta(6,label)))
    chunks=[midi_track(conductor,end)]
    for tr,ns in zip(tracks,notes):
        c=tr['channel']; events=[(0,0,meta(3,tr['name'])),(0,1,bytes([0xC0+c,tr['program']]))]
        for cc,val in [(7,tr['volume']),(10,tr['pan']),(11,127),(64,0),(91,0),(93,0)]:
            events.append((0,2,bytes([0xB0+c,cc,val])))
        for n in ns:
            a=round(n['beat']*PPQ); z=round((n['beat']+n['duration'])*PPQ)
            assert z>a and z<=end
            events.extend([(a,10,bytes([0x90+c,n['pitch'],n['velocity']])),(z,5,bytes([0x80+c,n['pitch'],0]))])
        chunks.append(midi_track(events,end))
    path.write_bytes(b'MThd'+struct.pack('>IHHH',6,1,len(chunks),PPQ)+b''.join(chunks))

markers=[(0,'A - Calwick motif'),(24,'A variation - quiet Still Water answer'),
         (48,'B - Still Water leitmotif featured'),(72,'A return - motifs together')]
write_midi(OUT/(STEM+'.mid'),TRACKS,NOTES,markers=markers)
# Two independently reusable, exact two-bar cells; no accompaniment to untangle.
for filename,idx,start in [('calwick_motif_v1.mid',0,0),('calwick_still_water_leitmotif_v1.mid',1,48)]:
    cell=[dict(n,beat=n['beat']-start) for n in NOTES[idx] if start<=n['beat']<start+6]
    write_midi(OUT/filename,[TRACKS[idx]],[cell],6,[(0,TRACKS[idx]['name'])])

score={'title':'Calwick - Reeds Remember','version':1,'bpm':BPM,'beats':BEATS,'bars':32,
       'timeSignature':[3,4],'sampleRate':44100,'durationSeconds':80.0,
       'tracks':[dict(t,notes=n) for t,n in zip(TRACKS,NOTES)],'chords':CHORDS}
(OUT/(STEM+'_score.json')).write_text(json.dumps(score,indent=2)+'\n')

# Independent on-disk MIDI decoder, not just assertions over source arrays.
def parse_midi(path):
    raw=path.read_bytes(); assert raw[:4]==b'MThd'
    hlen,fmt,ntr,ppq=struct.unpack('>IHHH',raw[4:14]); assert hlen==6 and fmt==1 and ppq==PPQ
    offset=14; report=[]; totalnotes=0; markers=[]; tempos=[]
    for ti in range(ntr):
        assert raw[offset:offset+4]==b'MTrk'
        size=int.from_bytes(raw[offset+4:offset+8],'big'); data=raw[offset+8:offset+8+size]; offset+=8+size
        p=0; tick=0; active={}; count=0; name=''; eof=False
        def read_v():
            nonlocal p
            v=0
            while True:
                b=data[p]; p+=1; v=(v<<7)|(b&127)
                if not b&128:return v
        while p<len(data):
            tick+=read_v(); status=data[p];p+=1
            if status==255:
                kind=data[p];p+=1;ln=read_v();payload=data[p:p+ln];p+=ln
                if kind==3:name=payload.decode()
                if kind==6:markers.append([tick,payload.decode()])
                if kind==0x51:tempos.append(int.from_bytes(payload,'big'))
                if kind==0x2f:eof=True;assert p==len(data)
            else:
                assert status>=128
                kind=status&240; ch=status&15
                vals=list(data[p:p+(1 if kind in (0xC0,0xD0) else 2)]); p+=len(vals)
                if kind==0x90 and vals[1]>0:
                    key=(ch,vals[0]);assert key not in active,('overlap',name,tick,key)
                    active[key]=tick;count+=1
                elif kind in (0x80,0x90):
                    key=(ch,vals[0]);assert key in active,('orphan note-off',name,tick,key)
                    assert tick>active.pop(key)
        assert not active and eof
        totalnotes+=count;report.append({'name':name,'notes':count,'endTick':tick})
    assert offset==len(raw)
    assert len(set(t['endTick'] for t in report))==1
    end=report[0]['endTick']; duration=end/PPQ*tempos[0]/1e6
    return {'file':path.name,'format':fmt,'ppq':ppq,'trackCount':ntr,'tracks':report,'notes':totalnotes,
            'durationSeconds':duration,'markers':markers,'sha256':hashlib.sha256(raw).hexdigest(),
            'noHangingNotes':True,'noSamePitchOverlaps':True,'allTracksShareEnd':True}

checks=[parse_midi(OUT/f) for f in [STEM+'.mid','calwick_motif_v1.mid','calwick_still_water_leitmotif_v1.mid']]
assert abs(checks[0]['durationSeconds']-80)<.0001
# Check logical MIDI polyphony; instrument release tails may exceed this.
events=[]
for ns in NOTES:
    for n in ns:events.extend([(round(n['beat']*PPQ),1),(round((n['beat']+n['duration'])*PPQ),-1)])
curr=0; peak=0
for _,change in sorted(events):curr+=change;peak=max(peak,curr)
report={'midi':checks,'maximumSimultaneousHeldNotes':peak,'gameIntegration':'none',
        'listeningReview':'Not performed; structural and rendered-signal checks only.'}
(OUT/'validation.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({'files':[c['file'] for c in checks],'duration':checks[0]['durationSeconds'],
                  'tracks':checks[0]['trackCount'],'notes':checks[0]['notes'],'peakHeldNotes':peak},indent=2))
