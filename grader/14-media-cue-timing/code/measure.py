"""Read actual pixels, signal samples, and container timestamps independently."""
from array import array
from fractions import Fraction as Q
import json
from pathlib import Path
import subprocess as sp
import sys

submission, scratch = map(Path, sys.argv[1:])
colors = [(19,47,106),(131,28,51),(33,126,70),(101,84,26),(91,42,149)]
w, h = 48, 32
size = w*h*3
expected_frames = {bytes(c)*(w*h): n for n,c in enumerate(colors)}

def call(command, limit=8):
    return sp.run(command, cwd=submission, capture_output=True, timeout=limit, check=True).stdout

def clock(file, selector):
    doc = json.loads(call(['ffprobe','-v','error','-select_streams',selector,'-show_frames',
        '-show_streams','-show_entries','frame=best_effort_timestamp,nb_samples:stream=codec_name,time_base,width,height,sample_rate,channels,pix_fmt,avg_frame_rate','-of','json',str(file)]))
    info, = doc['streams']
    return info, [(int(f['best_effort_timestamp'])*Q(info['time_base']),int(f.get('nb_samples',0))) for f in doc['frames']]

def decode(file, selector, format_args):
    return call(['ffmpeg','-v','error','-nostdin','-i',str(file),'-map','0:'+selector,*format_args,'-'])

def measure(file, fps, rate, duration, cues):
    video, v = clock(file,'v:0')
    audio, a = clock(file,'a:0')
    pixels = decode(file,'v:0',['-fps_mode','passthrough','-pix_fmt','rgb24','-f','rawvideo'])
    pcm = array('h')
    pcm.frombytes(decode(file,'a:0',['-f','s16le','-c:a','pcm_s16le']))
    if sys.byteorder != 'little':
        pcm.byteswap()
    if not a or not v or len(pixels)!=len(v)*size or sum(n for _,n in a)!=len(pcm):
        raise ValueError('decoded samples or frames disagree with timestamps')
    if (video['width'],video['height'],audio['channels'])!=(w,h,1):
        raise ValueError('wrong decoded dimensions or channel layout')
    actual_rate = int(audio['sample_rate'])
    frame_grid = all(abs(pts-Q(i,1)/fps)<=Q(1,1000) for i,(pts,_) in enumerate(v))
    total = 0
    audio_grid = True
    for pts,n in a:
        audio_grid &= abs(pts-Q(total,rate))<=Q(1,1000)
        total += n
    tracks = (video['codec_name']=='ffv1' and audio['codec_name']=='pcm_s16le' and actual_rate==rate
              and frame_grid and audio_grid and abs(Q(len(v),1)/fps-duration)<=1/fps+Q(1,1000)
              and abs(Q(len(pcm),rate)-duration)<=Q(2,rate))
    chapters = []
    for i,(pts,_) in enumerate(v):
        label=expected_frames.get(pixels[i*size:(i+1)*size],-1)
        if not chapters or chapters[-1][0]!=label:
            chapters.append((label,pts))
    video_times = [p for _,p in chapters[1:]]
    visual = ([k for k,_ in chapters]==list(range(5)) and
              all(abs(p-c)<=Q(1,2)/fps+Q(1,1000) for p,c in zip(video_times,cues)))
    # Official fixture pulse always has nonzero absolute amplitude. Recover each run's
    # endpoints using packet PTS + the sample offset *inside that packet*.
    runs = []
    offset=0
    start=None
    length=0
    for pts,n in a:
        for j,value in enumerate(pcm[offset:offset+n]):
            if abs(value)>=9000:
                if start is None:
                    start=pts+Q(j,actual_rate)
                length+=1
            elif start is not None:
                runs.append((start,length))
                start=None
                length=0
        offset+=n
    if start is not None:
        runs.append((start,length))
    acoustic=(len(runs)==4 and all(abs(p-c)<=Q(3,1000) and Q(14,1000)<=Q(n,actual_rate)<=Q(22,1000)
                                 for (p,n),c in zip(runs,cues)))
    ms=lambda p:round(float(p)*1000,3)
    return {'pass':{'tracks':bool(tracks),'visual':visual,'acoustic':acoustic},
            'video_times_ms':list(map(ms,video_times)),'audio_times_ms':[ms(p) for p,_ in runs],
            'cues_ms':list(map(ms,cues)),'frame_count':len(v),'decoded_samples':len(pcm),'sample_rate':actual_rate}

tools = [['ffmpeg','-v','error','-encoders'],['ffprobe','-version']]
if b'ffv1' not in call(tools[0]) or not call(tools[1]):
    raise RuntimeError('FFmpeg/ffprobe with FFV1 support required')
def example(fps,rate,cues,duration='4.5'):
    return dict(fps=fps,sample_rate=rate,cues=cues,duration=duration)
defaults=[example('24',48000,['0.68','1.46','2.35','3.56']),
          example('30',48000,['0.600','1.350','2.280','3.400'])]
private=Path(__file__).parent.parent/'private-scenario.json'
configs=json.loads(private.read_text()) if private.exists() else defaults
if not isinstance(configs,list) or not 1<=len(configs)<=4:
    raise ValueError('Invalid evaluation scenarios')
rows=[]
for i, spec in enumerate(configs):
    fps,rate,secs = Q(spec['fps']),spec['sample_rate'],Q(spec['duration'])
    cues=list(map(Q,spec['cues']))
    timeline, target = scratch/f'timeline-{i}.json',scratch/f'output-{i}.mkv'
    if (not 20<=fps<=60 or rate not in [44100,48000] or not 3<=secs<=6 or len(cues)!=4
        or any(b-a<Q(28,100) for a,b in zip([0,*cues],[*cues,secs]))):
        raise ValueError('Invalid evaluation timeline')
    timeline.write_text(json.dumps(spec))
    try:
        call([sys.executable,'-B','export.py',str(timeline),str(target)])
        row=measure(target,fps,rate,secs,cues)
    except (sp.CalledProcessError,sp.TimeoutExpired,ValueError,KeyError,FileNotFoundError) as e:
        row={'pass':dict(tracks=False,visual=False,acoustic=False),'failure':type(e).__name__}
    rows.append(row)
print(json.dumps(rows))
