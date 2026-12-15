import argparse
import array
from fractions import Fraction
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import wave
from timing import marks

W, H = 48, 32
PALETTE = [(19, 47, 106), (131, 28, 51), (33, 126, 70), (101, 84, 26), (91, 42, 149)]

def export(spec, target):
    fps, rate = Fraction(spec['fps']), spec['sample_rate']
    duration = Fraction(spec['duration'])
    cues = list(map(Fraction, spec['cues']))
    frames, samples = marks(cues, fps, rate)
    with tempfile.TemporaryDirectory() as td:
        raw, audio = Path(td)/'frames.rgb', Path(td)/'score.wav'
        with raw.open('wb') as stream:
            for i in range(round(duration * fps)):
                scene = sum(f <= i for f in frames)
                stream.write(bytes(PALETTE[scene]) * (W * H))
        pcm = array.array('h', [0]) * round(duration * rate)
        for start in samples:
            for i in range(round(Fraction(18, 1000) * rate)):
                if 0 <= start+i < len(pcm):
                    pcm[start+i] = 14500 if i % 12 < 6 else -14500
        if sys.byteorder != 'little':
            pcm.byteswap()
        with wave.open(str(audio), 'wb') as wav:
            wav.setparams((1, 2, rate, 0, 'NONE', 'not compressed'))
            wav.writeframes(pcm.tobytes())
        subprocess.run(['ffmpeg','-v','error','-nostdin','-f','rawvideo',
                        '-pixel_format','rgb24','-video_size',f'{W}x{H}',
                        '-framerate',str(fps),'-i',str(raw),'-i',str(audio),
                        '-c:v','ffv1','-c:a','pcm_s16le',str(target)],check=True)

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('timeline', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    export(json.loads(args.timeline.read_text()), args.output)
