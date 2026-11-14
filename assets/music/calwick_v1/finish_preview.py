#!/usr/bin/env python3
"""Extract settled second pass, add a small periodic room, and write loop PCM.
Uses only Python's standard library. No long fade, silence, or appended tail.
"""
import array, hashlib, json, math, random, struct, sys, wave
from pathlib import Path
P=Path(__file__).resolve().parent
stem='calwick_reeds_remember_v1'
raw=(P/(stem+'_render_raw.wav')).read_bytes()
assert raw[:4]==b'RIFF' and raw[8:12]==b'WAVE'
p=12; fmt=None; payload=None
while p+8<=len(raw):
 kind=raw[p:p+4];ln=int.from_bytes(raw[p+4:p+8],'little');data=raw[p+8:p+8+ln];p+=8+ln+(ln%2)
 if kind==b'fmt ':fmt=struct.unpack('<HHIIHH',data[:16])
 if kind==b'data':payload=data
assert fmt[0]==3 and fmt[1]==2 and fmt[2]==44100 and fmt[5]==32,fmt
samples=array.array('f');samples.frombytes(payload)
if sys.byteorder!='little':samples.byteswap()
sr=44100;frames=80*sr;ns=frames*2
assert len(samples)==2*ns
# The second pass includes releases across the previous pass's loop boundary.
dry=samples[ns:];del samples,raw,payload
peak=max(abs(v) for v in dry)
assert .001<peak<1,('unexpected raw peak',peak)
# Circular room taps retain the exact loop length and carry tails into its start.
wet=array.array('f',dry)
for seconds,gain,swap in [(0.047,.055,False),(.083,.044,True),(.137,.035,False),(.211,.028,True),(.307,.021,False),(.419,.015,True),(.557,.010,False)]:
 delay=round(seconds*sr)*2
 for i in range(ns):
  j=(i-delay)%ns
  if swap:j^=1
  wet[i]+=gain*dry[j]
# Remove fixed DC independently per channel.
means=[sum(wet[c::2])/frames for c in (0,1)]
for i in range(ns):wet[i]-=means[i%2]
pre_seam=[wet[c]-wet[-2+c] for c in (0,1)]
# A 2 ms edge correction ensures a sample-continuous seam without a musical fade.
nedge=88
for c in (0,1):
 target=(wet[c]+wet[-2+c])/2
 delta_start=target-wet[c];delta_end=target-wet[-2+c]
 for j in range(nedge):
  w=.5*(1+math.cos(math.pi*j/(nedge-1)))
  wet[2*j+c]+=delta_start*w
  wet[-2*(j+1)+c]+=delta_end*w
peak=max(abs(v) for v in wet); gain=(10**(-2/20))/peak
rng=random.Random(72032);pcm=array.array('h')
for v in wet:
 value=round(v*gain*32767+(rng.random()-rng.random())*.5)
 assert -32768<=value<=32767
 pcm.append(value)
if sys.byteorder!='little':pcm.byteswap()
path=P/(stem+'_preview.wav')
with wave.open(str(path),'wb') as w:
 w.setnchannels(2);w.setsampwidth(2);w.setframerate(sr);w.writeframes(pcm.tobytes())
# Add a sampler loop chunk understood by many audio tools. Whole-file looping
# works even in players that ignore smpl metadata. Inclusive end frame.
smpl=struct.pack('<9I',0,0,round(1e9/sr),60,0,0,0,1,0)+struct.pack('<6I',0,0,0,frames-1,0,0)
data=path.read_bytes()+b'smpl'+struct.pack('<I',len(smpl))+smpl
data=data[:4]+struct.pack('<I',len(data)-8)+data[8:];path.write_bytes(data)
with wave.open(str(path)) as w:
 assert w.getnframes()==frames and w.getnchannels()==2 and w.getframerate()==sr
rms=math.sqrt(sum(v*v for v in wet)/ns)*gain
windows=[math.sqrt(sum(v*v for v in wet[k:k+sr*2])/(sr*2))*gain for k in range(0,ns,sr*2)]
rep={'file':path.name,'durationSeconds':frames/sr,'sampleRate':sr,'channels':2,'bitDepth':16,
 'frames':frames,'peakDbFS':20*math.log10(max(abs(v) for v in pcm)/32768),
 'rmsDbFS':20*math.log10(rms),'clippedSamples':sum(abs(v)>=32767 for v in pcm),
 'minimumOneSecondRmsDbFS':20*math.log10(min(windows)),
 'loopStartFrame':0,'loopEndFrameExclusive':frames,'loopMetadata':'WAV smpl, forward infinite',
 'seamDifferencePcmSteps':[int(pcm[c])-int(pcm[-2+c]) for c in (0,1)],
 'source':'Apple built-in General MIDI DLS bank, offline rendering; second of two consecutive passes',
 'processing':'Light periodic room, DC removal, 2 ms sample-boundary correction, peak normalization to -2 dBFS, TPDF dither',
 'listeningReview':'Not performed; this report is programmatic, not a subjective listening review.',
 'sha256':hashlib.sha256(data).hexdigest()}
vr=json.loads((P/'validation.json').read_text());vr['audio']=rep
(P/'validation.json').write_text(json.dumps(vr,indent=2)+'\n')
print(json.dumps(rep,indent=2))
