def marks(cues, fps, sample_rate):
    return ([round(c * fps) for c in cues], [round(c * sample_rate) for c in cues])
