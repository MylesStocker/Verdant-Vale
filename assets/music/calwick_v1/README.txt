CALWICK - REEDS REMEMBER (v1)
Original theme proposal for Verdant Vale

MAIN FILE
calwick_reeds_remember_v1.mid
Editable Standard MIDI File, type 1. Six instrument tracks plus conductor.
72 BPM, 3/4, 32 bars. D major with a B-minor middle.
MIDI length: 79.999968 seconds (integer MIDI tempo rounding).
Audio preview: exactly 80.000 seconds, stereo 44.1 kHz / 16-bit WAV.

AUDITION
calwick_reeds_remember_v1_preview.wav
The WAV is an audition using Apple's built-in General MIDI sounds, with a
small room effect. It is not an emulation of a specific console or a final
custom soundfont. Instruments may sound different in your MIDI editor.
Import the MIDI into a DAW such as GarageBand to edit or replace instruments.

TWO REUSABLE IDEAS
1. CALWICK MOTIF: flute, first heard at 0:00.
   D5 F#5 E5 A5 F#5 | E5 D5 B4
   A short dotted flick, then a lifted fourth and a gently falling answer.
   Separate file: calwick_motif_v1.mid (two bars, about five seconds).

2. STILL WATER LEITMOTIF: oboe, quietly at 0:20, featured at 0:40.
   B4 F#4 A4 | C#5 B4 (the first quiet statement is an octave lower).
   A falling fourth, two rising answers, then a held downward step.
   Separate file: calwick_still_water_leitmotif_v1.mid (two bars, about five seconds).

The names and associations are musical proposals, not new story canon.
The flute idea suggests ordinary town life; the second idea leaves room for
memory, the fens, and the unease behind familiar surroundings. Either can be
reorchestrated, transposed, slowed, or reharmonized in other tracks.

FORM
0:00 - 0:20  A: flute theme, harp and guitar, bass; strings enter gradually.
0:20 - 0:40  A variation: the oboe's separate cell enters below the flute.
0:40 - 1:00  B: oboe foreground, B minor, a brief borrowed G-minor colour.
1:00 - 1:20  A return: the town melody returns with restrained counterpoint.
The final A7 harmony and C# lead back to the opening D. No intro, ending fade,
or appended silence. MIDI markers identify the four sections and loop ends.

TRACKS / GENERAL MIDI PATCHES (one-based patch numbers)
01  Calwick motif           Flute 74
02  Still Water leitmotif   Oboe 69
03  Reed weave             Orchestral Harp 47
04  Porch pulse            Acoustic Guitar (nylon) 25
05  Ground                 Acoustic Bass 33
06  Fen air                String Ensemble 1, 49
Channels 1-6. Maximum eight simultaneously held MIDI notes. Instrument release
tails may create more sounding voices; this is a compact retro arrangement,
not a strict hardware resource test. No percussion or sustain pedal.

LOOPING
MIDI: repeat exactly bars 1-32, 96 quarter-note beats. LOOP_START and LOOP_END
are standard marker text; a DAW may require setting its cycle range manually.
WAV: loop the entire file, frames [0, 3528000). An embedded smpl chunk also
marks the whole-file loop. Whether a player honors it depends on the player.
The WAV uses the second of two consecutive offline passes, circular room
reflections, and a 2 ms boundary correction. It retains release tails without
adding time. The first/last PCM samples match on both channels.

EDITABLE SOURCE
compose_calwick.py             Notes, harmony, arrangement, MIDI writer/checker.
calwick_reeds_remember_v1_score.json  Readable note events and instrument setup.
render_preview.swift          Offline Apple instrument rendering.
finish_preview.py             Loop preparation and audio checks.
validation.json               Actual parsed-file and audio verification results.

REBUILD (from this folder, using existing macOS tools; no packages required)
python3 compose_calwick.py
swift render_preview.swift .
afconvert -f WAVE -d LEF32 calwick_reeds_remember_v1_render_raw.caf calwick_reeds_remember_v1_render_raw.wav
python3 finish_preview.py
The two intermediate render_raw files are expendable after finishing.

VERIFICATION AND LIMITS
All three MIDI files were parsed back from disk: track lengths match, note-on
and note-off pairs balance, no same-pitch overlaps, and loop markers exist.
The main file contains 571 notes. WAV verification: exactly 80 seconds,
-2.00 dBFS peak, no clipped samples, no silent one-second blocks, matching
boundary samples. See validation.json for details and SHA-256 hashes.
No subjective listening review was performed. These are composition and
programmatic checks, not a claim that the cue has been heard or approved.
Suggested audition: hear one full pass, repeat the seam twice, then compare
the two isolated ideas with the full arrangement.

No game playback code, lore, existing music, or other project files were
changed. This folder is an uncommitted proposal; nothing was deployed.
