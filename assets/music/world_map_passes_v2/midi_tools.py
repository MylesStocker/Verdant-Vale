from pathlib import Path
import hashlib,json,struct
OUT=Path(__file__).resolve().parent
PPQ=480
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
    for ti,t in enumerate(s['tracks']):
        ch=t.get('channel',ti);t['channel']=ch;t['notes'].sort(key=lambda n:(n['beat'],n['pitch']))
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

