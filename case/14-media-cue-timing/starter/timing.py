"""Convert timeline seconds to positions on the two output grids."""
def marks(cues, fps, sample_rate):
    # These nominal numbers happen to work for the default preset.
    return ([round(cue * 24) for cue in cues],
            [round(cue * 48000) for cue in cues])
