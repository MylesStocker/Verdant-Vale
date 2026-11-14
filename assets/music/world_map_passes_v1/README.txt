VERDANT VALE — WORLD MAP PASSES v1
Three original proposals: an expanding world and exploration, without happiness.
Each MIDI and WAV is exactly 90 seconds. No game integration.

START HERE
01_beyond_the_reedline_v1_preview.wav
02_roads_under_grey_sky_v1_preview.wav
03_unwritten_distance_v1_preview.wav

01 — BEYOND THE REEDLINE
Steady forward movement, searching flute, low English-horn answers, an eighth-
note harp weave, nylon guitar, bass and restrained strings. D minor with a brief
Dorian window; the register opens up while the harmony stays unresolved.
The most direct continuation of Calwick's small acoustic ensemble, but with a
new melody and a less settled emotional centre. No Calwick motif quotation.
32 bars of 4/4, 85 1/3 BPM. Quarter-note tempo: exactly 703125 microseconds.
0:00 leaving the familiar; 0:22.5 wider horizon; 0:45 lower, older country;
1:07.5 return with a little more space behind it.
MIDI: 587 note events, six instrument tracks, maximum eight held notes.

02 — ROADS UNDER GREY SKY
Broad, patient 6/8. English horn gives way to cello, with low strings, a rocking
harp figure, contrabass and very sparse French-horn colour. E minor, long
harmonic spans and suspended movement. Designed for scale and solemnity rather
than a triumphant travel montage. A completely new theme.
48 bars of 6/8, quarter note = 96 BPM (dotted quarter = 64).
0:00 a country unfolding; 0:22.5 a higher register; 0:45 cello foreground;
1:07.5 the road continues.
MIDI: 492 note events, six instrument tracks, maximum six held notes.

03 — UNWRITTEN DISTANCE
A more uncertain, curious 5/4 path, grouped 3+2. Clarinet, vibraphone, pizzicato
strings, bass, quiet strings and flute trade short and long shapes. B minor;
the asymmetry keeps the map from feeling fully known. Wider, spare middle.
At 0:54, Calwick's existing Still Water cell (B F# A | C# B) appears stretched
across the five-beat bars, as a subtle connection rather than the main tune.
30 bars of 5/4, quarter note = 100 BPM.
0:00 three steps then two; 0:18 paths diverge; 0:36 wider uncertainty;
0:54 Still Water remembered; 1:12 the unfinished map.
MIDI: 506 note events, six instrument tracks, maximum seven held notes.

These titles and associations are musical proposals, not new story canon.
All three are restrained acoustic/retro-style sketches, not hardware-specific
console emulations. None uses drums, sustain pedal or an ending fade.

FILES / EDITING
Each numbered stem has:
.mid             Standard MIDI File type 1, six instruments plus conductor.
_preview.wav     Stereo 44.1 kHz, 16-bit PCM audition.
_score.json      Readable note events, harmony, patch assignments and form.

Import a .mid into a MIDI-capable editor or DAW to change the notes and sounds.
Program numbers in JSON/source are zero-based General MIDI. A DAW may display
one-based patch numbers and may use different sounds or ignore the patches.
Volume and pan are included. MIDI timing resolution: 480 ticks/quarter.
No audio-quality claim is made about a different instrument bank.

LOOPS
MIDI: loop the complete file, exactly bars 1–32, 1–48 or 1–30 respectively.
LOOP_START and LOOP_END marker text is included, but your editor may require
setting its cycle range manually. All tracks end on the same final tick.
WAV: repeat frames [0, 3969000), the complete 90-second file. A WAV smpl chunk
also specifies a forward, infinite whole-file loop; many players ignore it.
The render uses the third of three consecutive cycles, so release tails from
the previous cycle are present at the start. Second and third raw cycles were
sample-identical for all three pieces. Circular room reflections, DC removal
and a 3 ms local edge correction give matching first/last PCM samples without
changing duration or adding silence. This supports looping; a subjective seam
review is still recommended on your intended player.

SOURCE / REBUILD
compose_world_maps.py  Hand-authored melodies, deterministic arrangements,
                      MIDI writer and independent on-disk MIDI validation.
render_preview.swift  Offline render with Apple's built-in GM instrument bank.
finish_previews.py    Loop preparation, PCM export and signal validation.
validation.json       Measured results and SHA-256 checksums for MIDI and WAV.

From this folder, using the existing macOS tools (no extra packages):
python3 compose_world_maps.py
For each numbered stem NAME:
  swift render_preview.swift . NAME
  afconvert -f WAVE -d LEF32 NAME_render_raw.caf NAME_render_raw.wav
Then run:
  python3 finish_previews.py
The six render_raw intermediates can be removed after successful finishing.

VERIFICATION AND LIMITS
All MIDI files were decoded back from disk. Note-on/off pairs balance; there
are no hanging notes or same-pitch overlaps; loop markers exist; all track end
positions match; all three MIDI durations are exactly 90.000 seconds.
WAVs were read back and measured: exactly 3,969,000 frames each, no clipped
samples, approximately -2.00 dBFS sample peaks, no silent one-second blocks,
and zero PCM-step boundary difference on both channels.
RMS levels are -16.39, -17.85 and -15.31 dBFS respectively. These are not LUFS
measurements; the files are peak-normalized, not loudness-normalized.
Held-note maxima do not count instrument release tails.

No subjective listening review was performed. These are compositional,
structural and rendered-signal checks, not a claim the cues have been heard or
approved. Suggested review: audition each whole pass, repeat the seam twice,
then compare the opening 20 seconds at a comfortable matched volume.
The WAVs use Apple's built-in General MIDI instruments, like the Calwick demo,
with a light room effect. They are audition mixes, not final custom-sample work.

Only this new folder was created. Existing Calwick files, game playback code,
map data, lore and unrelated work were left alone. Nothing was staged,
committed, pushed, installed or deployed.
