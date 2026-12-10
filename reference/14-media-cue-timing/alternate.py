from math import floor

def marks(cues, fps, sample_rate):
    # A later tie break is also valid: at most half a grid cell either way.
    frames, samples = [], []
    for t in cues:
        frames.append(floor(t * fps + 0.5))
        samples.append(floor(t * sample_rate + 0.5))
    return frames, samples
