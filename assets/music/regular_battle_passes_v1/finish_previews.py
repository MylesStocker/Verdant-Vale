#!/usr/bin/env python3
"""Exact whole-file looping previews. Standard library, no new packages.
Settled third render cycle; periodic 30 Hz high-pass and gentle 6.5 kHz low-pass;
short circular room; K-weighted gated loudness comparison; no compression.
"""
from pathlib import Path
import array,hashlib,json,math,random,struct,sys,wave
P=Path(__file__).resolve().parent
STEMS=['01_hold_the_line_v1','02_quickstep_through_thorns_v1','03_ember_in_the_reeds_v1']
SR=44100

def floats(path):
    raw=path.read_bytes();assert raw[:4]==b'RIFF' and raw[8:12]==b'WAVE'
    p=12;fmt=None;payload=None
    while p+8<=len(raw):
        kind=raw[p:p+4];n=int.from_bytes(raw[p+4:p+8],'little');d=raw[p+8:p+8+n];p+=8+n+n%2
        if kind==b'fmt ':fmt=struct.unpack('<HHIIHH',d[:16])
        if kind==b'data':payload=d
    assert fmt[0]==3 and fmt[1]==2 and fmt[2]==SR and fmt[5]==32,fmt
    a=array.array('f');a.frombytes(payload)
    if sys.byteorder!='little':a.byteswap()
    return a

def periodic_filters(x):
    # Warm every filter with a full cycle; then keep the next cycle.
    n=len(x);out=array.array('f',[0])*n
    hp=math.exp(-2*math.pi*30/SR);lp=1-math.exp(-2*math.pi*6500/SR)
    for ch in (0,1):
        oldx=0.;high=0.;low=0.
        for cycle in range(2):
            for i in range(ch,n,2):
                v=x[i];high=hp*(high+v-oldx);oldx=v;low+=lp*(high-low)
                if cycle:out[i]=low
    return out

def biquad(x,b,a):
    out=array.array('f',[0])*len(x)
    for ch in (0,1):
        x1=x2=y1=y2=0.
        for i in range(ch,len(x),2):
            v=x[i];y=b[0]*v+b[1]*x1+b[2]*x2-a[1]*y1-a[2]*y2
            out[i]=y;x2=x1;x1=v;y2=y1;y1=y
    return out

def integrated_lufs(x):
    # ITU-R BS.1770 K weighting, De Man coefficient formula; stereo channel gains 1.
    k=math.tan(math.pi*1681.974450955533/SR);q=.7071752369554196;vh=10**(3.999843853973347/20);vb=vh**.4996667741545416;a0=1+k/q+k*k
    y=biquad(x,[(vh+vb*k/q+k*k)/a0,2*(k*k-vh)/a0,(vh-vb*k/q+k*k)/a0],[1,2*(k*k-1)/a0,(1-k/q+k*k)/a0])
    k=math.tan(math.pi*38.13547087602444/SR);q=.5003270373238773;a0=1+k/q+k*k
    y=biquad(y,[1,-2,1],[1,2*(k*k-1)/a0,(1-k/q+k*k)/a0])
    hop=round(.1*SR);window=4*hop
    # Per-hop energy, then 400 ms / 75%-overlap blocks and absolute/relative gates.
    energy=[sum(v*v for v in y[2*j:2*(j+hop)])/hop for j in range(0,len(y)//2-hop+1,hop)]
    blocks=[sum(energy[j:j+4])/4 for j in range(len(energy)-3)]
    absolute=[z for z in blocks if z>10**((-70+.691)/10)]
    assert absolute
    relative=sum(absolute)/len(absolute)*.1
    gated=[z for z in absolute if z>relative]
    return -.691+10*math.log10(sum(gated)/len(gated))

def finish(stem):
    score=json.loads((P/(stem+'_score.json')).read_text());frames=round(score['durationSeconds']*SR);ns=frames*2
    a=floats(P/(stem+'_render_raw.wav'));assert len(a)==ns*3
    dry=a[ns*2:];cycle_diff=math.sqrt(sum((a[i+ns]-dry[i])**2 for i in range(ns))/ns)
    raw_peak=max(abs(v) for v in dry);assert 0<raw_peak<1
    del a
    body=periodic_filters(dry);del dry
    wet=array.array('f',body)
    for sec,g,swap in [(.043,.035,True),(.079,.025,False),(.137,.016,True)]:
        delay=round(sec*SR)*2
        for i in range(ns):
            j=(i-delay)%ns
            if swap:j^=1
            wet[i]+=g*body[j]
    del body
    means=[sum(wet[ch::2])/frames for ch in (0,1)]
    for i in range(ns):wet[i]-=means[i%2]
    pre=[wet[ch]-wet[-2+ch] for ch in (0,1)]
    edge=132
    for ch in (0,1):
        target=(wet[ch]+wet[-2+ch])/2;ds=target-wet[ch];de=target-wet[-2+ch]
        for j in range(edge):
            w=.5*(1+math.cos(math.pi*j/(edge-1)));wet[j*2+ch]+=ds*w;wet[-2*(j+1)+ch]+=de*w
    lufs=integrated_lufs(wet);peak=max(abs(v) for v in wet)
    # Match at -18 LUFS when headroom permits, else reduce all three together below.
    gain=min(10**((-18-lufs)/20),10**(-2/20)/peak)
    achieved=lufs+20*math.log10(gain)
    rng=random.Random(20261107+len(stem));pcm=array.array('h')
    for x in wet:
        v=round(x*gain*32767+(rng.random()-rng.random())*.5);assert -32768<=v<=32767;pcm.append(v)
    for ch in (0,1):pcm[-2+ch]=pcm[ch]
    peak=max(abs(v) for v in pcm)/32768;rms=math.sqrt(sum(v*v for v in pcm)/ns)/32768
    windows=[math.sqrt(sum(v*v for v in pcm[j:j+SR*2])/len(pcm[j:j+SR*2]))/32768 for j in range(0,ns,SR*2)]
    dc=[sum(pcm[ch::2])/frames/32768 for ch in (0,1)]
    path=P/(stem+'_preview.wav')
    if sys.byteorder!='little':pcm.byteswap()
    with wave.open(str(path),'wb') as w:
        w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes(pcm.tobytes())
    smpl=struct.pack('<9I',0,0,round(1e9/SR),60,0,0,0,1,0)+struct.pack('<6I',0,0,0,frames-1,0,0)
    data=path.read_bytes()+b'smpl'+struct.pack('<I',len(smpl))+smpl;data=data[:4]+struct.pack('<I',len(data)-8)+data[8:];path.write_bytes(data)
    with wave.open(str(path)) as w:
        assert (w.getnchannels(),w.getsampwidth(),w.getframerate(),w.getnframes())==(2,2,SR,frames)
        disk=array.array('h');disk.frombytes(w.readframes(frames))
        if sys.byteorder!='little':disk.byteswap()
    assert max(abs(v) for v in disk)<32767 and all(disk[ch]==disk[-2+ch] for ch in (0,1))
    report=dict(file=path.name,durationSeconds=frames/SR,midiDurationSeconds=score['durationSeconds'],frames=frames,sampleRate=SR,channels=2,bitDepth=16,peakDbFS=20*math.log10(peak),rmsDbFS=20*math.log10(rms),integratedLUFSEstimate=achieved,loudnessMethod='BS.1770 K weighting with 400 ms blocks, 75% overlap, -70 LUFS absolute and -10 LU relative gates. In-house estimate, not certified meter.',clippedSamples=sum(abs(v)>=32767 for v in disk),minimumOneSecondRmsDbFS=20*math.log10(min(windows)),dcMean=dc,loopStartFrame=0,loopEndFrameExclusive=frames,seamDifferencePcmSteps=[disk[ch]-disk[-2+ch] for ch in (0,1)],rawSeamDifference=pre,rawPeak=raw_peak,secondThirdPassDifferenceRms=cycle_diff,processing='Periodic 30 Hz high-pass and gentle 6.5 kHz low-pass; short circular room; DC removal; 3 ms seam correction; uniform gain; TPDF dither. No compressor, limiter, ending fade or appended silence.',loopMetadata='WAV smpl forward infinite, whole file',listeningReview='Not performed. Signal checks do not establish musical taste, subjective balance, or perceptual seamlessness.',sha256=hashlib.sha256(data).hexdigest())
    print(json.dumps({k:report[k] for k in ['file','durationSeconds','peakDbFS','integratedLUFSEstimate','rmsDbFS','clippedSamples','secondThirdPassDifferenceRms']},indent=2),flush=True)
    return report

if __name__=='__main__':
    report=json.loads((P/'validation.json').read_text());report['audio']=[finish(s) for s in STEMS]
    (P/'validation.json').write_text(json.dumps(report,indent=2)+'\n')
