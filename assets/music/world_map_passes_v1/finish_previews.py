#!/usr/bin/env python3
"""Finish three exact 90-second loops; standard library only.
Use settled third rendered pass, circular early reflections, gentle boundary
correction, DC removal and a uniform -2 dBFS peak ceiling. Never fade out.
"""
from pathlib import Path
import array, hashlib, json, math, random, struct, sys, wave
P=Path(__file__).resolve().parent
STEMS=['01_beyond_the_reedline_v1','02_roads_under_grey_sky_v1','03_unwritten_distance_v1']

def finish(stem):
    raw=(P/(stem+'_render_raw.wav')).read_bytes()
    assert raw[:4]==b'RIFF' and raw[8:12]==b'WAVE'
    p=12;fmt=None;payload=None
    while p+8<=len(raw):
        kind=raw[p:p+4];ln=int.from_bytes(raw[p+4:p+8],'little');data=raw[p+8:p+8+ln];p+=8+ln+(ln%2)
        if kind==b'fmt ':fmt=struct.unpack('<HHIIHH',data[:16])
        if kind==b'data':payload=data
    assert fmt[0]==3 and fmt[1]==2 and fmt[2]==44100 and fmt[5]==32,fmt
    s=array.array('f');s.frombytes(payload)
    if sys.byteorder!='little':s.byteswap()
    sr=44100;frames=90*sr;ns=frames*2
    assert len(s)==3*ns
    dry=s[2*ns:];second=s[ns:2*ns];del s,raw,payload
    rawpeak=max(abs(x) for x in dry);assert .0001<rawpeak<1,rawpeak
    # Report cycle-to-cycle stationarity; instrument oscillators may free-run.
    cycleDiff=math.sqrt(sum((x-y)**2 for x,y in zip(dry,second))/ns)
    del second
    wet=array.array('f',dry)
    taps=[(.053,.050,False),(.097,.039,True),(.173,.030,False),(.263,.024,True),(.389,.018,False),(.521,.013,True),(.691,.009,False)]
    for sec,g,swap in taps:
        delay=round(sec*sr)*2
        for i in range(ns):
            j=(i-delay)%ns
            if swap:j^=1
            wet[i]+=g*dry[j]
    del dry
    means=[sum(wet[ch::2])/frames for ch in (0,1)]
    for i in range(ns):wet[i]-=means[i%2]
    pre=[wet[ch]-wet[-2+ch] for ch in (0,1)]
    nedge=132  # 3 ms: local PCM correction, not a musical end fade.
    for ch in (0,1):
        target=(wet[ch]+wet[-2+ch])/2
        ds=target-wet[ch];de=target-wet[-2+ch]
        for j in range(nedge):
            w=.5*(1+math.cos(math.pi*j/(nedge-1)))
            wet[2*j+ch]+=ds*w;wet[-2*(j+1)+ch]+=de*w
    pk=max(abs(x) for x in wet);gain=10**(-2/20)/pk
    rng=random.Random(20261107+len(stem));pcm=array.array('h')
    for x in wet:
        value=round(x*gain*32767+(rng.random()-rng.random())*.5)
        assert -32768<=value<=32767
        pcm.append(value)
    # Identical boundary samples after dither, on both channels.
    for ch in (0,1):pcm[-2+ch]=pcm[ch]
    windows=[math.sqrt(sum(v*v for v in pcm[k:k+sr*2])/(sr*2))/32768 for k in range(0,ns,sr*2)]
    peak=max(abs(x) for x in pcm)/32768
    rms=math.sqrt(sum(x*x for x in pcm)/ns)/32768
    dc=[sum(pcm[ch::2])/frames/32768 for ch in (0,1)]
    report=dict(file=stem+'_preview.wav',durationSeconds=90.0,sampleRate=sr,channels=2,bitDepth=16,frames=frames,peakDbFS=20*math.log10(peak),rmsDbFS=20*math.log10(rms),clippedSamples=sum(abs(x)>=32767 for x in pcm),minimumOneSecondRmsDbFS=20*math.log10(min(windows)),dcMean=dc,loopStartFrame=0,loopEndFrameExclusive=frames,seamDifferencePcmSteps=[pcm[ch]-pcm[-2+ch] for ch in (0,1)],rawSeamDifference=pre,rawPeak=rawpeak,secondThirdPassDifferenceRms=cycleDiff,loopMetadata='WAV smpl forward infinite; start 0, inclusive end 3968999',source='Apple built-in GM bank; offline third of three consecutive passes',processing='Circular early reflections; DC removal; 3 ms edge correction; -2 dBFS peak; TPDF dither',listeningReview='Not performed. Signal checks are not a subjective listening review.')
    if sys.byteorder!='little':pcm.byteswap()
    path=P/(stem+'_preview.wav')
    with wave.open(str(path),'wb') as w:
        w.setnchannels(2);w.setsampwidth(2);w.setframerate(sr);w.writeframes(pcm.tobytes())
    smpl=struct.pack('<9I',0,0,round(1e9/sr),60,0,0,0,1,0)+struct.pack('<6I',0,0,0,frames-1,0,0)
    data=path.read_bytes()+b'smpl'+struct.pack('<I',len(smpl))+smpl
    data=data[:4]+struct.pack('<I',len(data)-8)+data[8:];path.write_bytes(data)
    # Read the actual exported PCM back, not just the pre-export arrays.
    with wave.open(str(path)) as w:
        assert w.getnframes()==frames and w.getnchannels()==2 and w.getsampwidth()==2 and w.getframerate()==sr
        disk=array.array('h');disk.frombytes(w.readframes(frames))
        if sys.byteorder!='little':disk.byteswap()
        assert all(disk[ch]==disk[-2+ch] for ch in (0,1))
        assert max(abs(x) for x in disk)<32767
    report['sha256']=hashlib.sha256(data).hexdigest()
    assert report['clippedSamples']==0 and min(windows)>1e-5
    print(json.dumps(report,indent=2),flush=True)
    return report

if __name__=='__main__':
    report=json.loads((P/'validation.json').read_text())
    report['audio']=[finish(stem) for stem in STEMS]
    (P/'validation.json').write_text(json.dumps(report,indent=2)+'\n')
