VERDANT VALE — REGULAR BATTLE PASSES v1
Three new, original alternatives. Separate proposals, not integrated into the game.

AUDITION THESE
01_hold_the_line_v1_preview.wav
02_quickstep_through_thorns_v1_preview.wav
03_ember_in_the_reeds_v1_preview.wav

01 — HOLD THE LINE
75 seconds | 128 BPM | 40 bars, 4/4 | B minor, a brief Dorian colour
The direct, melodic regular-battle option: a clear clarinet call over a driving
fingered-bass line, punchy kick and snare, offbeat pizzicato, low piano chords,
and French-horn replies. The hook is B4 D5 F#5 E5 D5, with a falling answer.
0:00 hook; 0:15 stronger repeat; 0:30 broader melody; 0:45 lower horn passage;
0:52.5 build back; 1:00 the hook returns. The final F#7 turns back to B minor.
Suggested first audition for a straightforward regular-battle default.

02 — QUICKSTEP THROUGH THORNS
80 seconds | 120 BPM | 40 bars, 4/4 | D Dorian with an A7 turnaround
The nimble, bass-led option: syncopated fingered bass, marimba melody, dry muted
guitar, clarinet answers, and a tight kick/rim groove. Less martial, more ducking
and weaving. The main hook leaves a half-beat for the bass before entering.
0:00 plucked hook; 0:16 varied repeat; 0:32 clarinet foreground; 0:48 more space
in the groove; 1:04 the marimba hook returns. The last bar leads back to D.
The MIDI key signature labels D minor; written B-naturals supply Dorian colour.

03 — EMBER IN THE REEDS
About 60 seconds | dotted quarter = 96 | 48 bars, 6/8 | E minor
The darker rolling option: French-horn call, moving picked bass, pizzicato
strings, soft tom/snare accents and flute-led openings in the texture. Two
strong pulses per bar, rather than another straight four-beat backbeat.
0:00 call; 0:10 fuller reply; 0:20 flute opens the range; 0:30 lower/airier
passage; 0:40 flute returns; 0:50 horn brings the original call back.
The B7 ending returns to E minor without a victory cadence or end flourish.

All titles and associations are music proposals, not new game canon.
The melodies and arrangements were newly authored. No existing game music,
recorded track or third-party MIDI was copied into these compositions. The
existing Calwick and world-map files informed ensemble size and acoustic/retro
palette, rather than supplying a quoted theme. The WAVs use Apple's existing
General MIDI instruments, not console samples or a custom final soundfont.

REPEAT-LISTENING DESIGN
- Immediate pulse and bass, without a loud one-shot battle intro each time.
- Recognizable themes, four/eight-bar variation and contrasting middle sections.
- Clear rests and short replies rather than simultaneous competing melodies.
- Quiet closed hats, no crash-cymbal wash, no piercing synth lead or constant
  orchestral hits. The melody stays mostly in the middle register.
- Bass movement supplies energy; lower accompanying chords avoid crowding it.
- A short room and gentle 30 Hz high-pass / 6.5 kHz low-pass on audition audio.
- Comparable loudness, approximately -18 LUFS by the included BS.1770 estimator,
  with room for transients. No compression, limiting, ending fade or silence.
These choices aim to reduce fatigue. That judgment still needs real listening.

EDITING
Each numbered stem has a .mid, _score.json and _preview.wav.
MIDI is Standard MIDI File type 1, 480 ticks/quarter, six pitched instrument
tracks plus percussion and conductor. Import into a MIDI editor/DAW to change
notes, tempo, instruments and balances. Tracks are named. Pitched channels are
1–6; percussion is channel 10. Source/JSON programs and channels are zero-based.
A DAW may sound different or ignore program, volume or pan messages.

LOOPS
Cycle the entire file. LOOP_START, LOOP_END and section markers are included.
Some MIDI editors/players require setting the loop range manually.
01: 160 quarter-note beats / 76,800 ticks; WAV frames [0, 3307500).
02: 160 quarter-note beats / 76,800 ticks; WAV frames [0, 3528000).
03: 144 quarter-note beats / 69,120 ticks; WAV frames [0, 2646002).
The third cue's MIDI is 60.000048 seconds and WAV is 60.000045 seconds because
integer MIDI tempo and whole audio samples round slightly differently.
Every track ends at the same tick. No MIDI note is held across the endpoint.
Each WAV is stereo, 44.1 kHz / 16-bit PCM with a whole-file infinite smpl loop.
Many players ignore this metadata; repeat the full file in that case.

Audio uses the third of three continuous renders, retaining release tails
from the preceding cycle. The second and third raw cycles were sample-identical
for all three pieces. Periodic filtering and circular room preserve tails.
A local 3 ms boundary correction gives matching first and last PCM samples.
This is not a musical ending fade or a shortening crossfade. Matching samples
are a technical seam check, not proof of a perceptually perfect loop on every
playback system. Check the seam again in the intended game audio implementation.

TECHNICAL VERIFICATION
On-disk MIDI decoded back independently: 1,624 / 1,614 / 1,438 note pairs;
maximum simultaneously held notes 10 / 9 / 10, excluding instrument releases.
No orphan note-offs, hanging notes, same-pitch overlaps or differing track ends.
A separate review compared all MIDI note events to each JSON score and checked
meter, tempo, patches, controller values, key signatures and loop markers.
WAVs were read back: expected duration/format, no clipped samples, no silent
one-second blocks, matching endpoint samples and correct whole-file smpl loops.
Sample peaks: -5.36 / -2.35 / -4.21 dBFS. RMS: -20.60 / -19.43 / -20.23 dBFS.
All measure about -18 LUFS using the included K-weighted gated estimator, not a
certified meter. Sample peaks are not an oversampled true-peak measurement.
See validation.json for measured values and MIDI/WAV hashes.

LISTENING LIMIT
No subjective audio listening review was performed. The notes, composition
structure and rendered signal were checked, not heard and approved. A technical
pass does not establish emotional fit, ideal instrument balance or resistance
to fatigue. At comfortable volume, try each opening, then your favourite twice
around. Check whether the kick feels firm, the bass remains clear, the tune
leaves room for combat sounds, and the return feels natural. These are editable
auditions for choosing a direction, not a claim of final mix approval.

SOURCE / REBUILD — EXISTING MACOS TOOLS, NO ADDED PACKAGES
python3 compose_battles.py
For each numbered stem NAME:
  swift render_preview.swift . NAME
  afconvert -f WAVE -d LEF32 NAME_render_raw.caf NAME_render_raw.wav
Then:
  python3 finish_previews.py
The render_raw files are temporary intermediates and are not in the bundle.
compose_battles.py: hand-authored themes, harmonies and arrangements.
midi_tools.py: MIDI writer and independent binary decoder/checker.
render_preview.swift: offline rendering with Apple's installed GM instruments.
finish_previews.py: periodic mix processing, WAV export and signal checks.
regular_battle_passes_v1_editable_bundle.zip: all audition/editable files above.

PRESERVATION / SCOPE
All 1,415 existing tracked and untracked project files in the preservation
baseline matched their pre-task SHA-256 hashes. Only this new folder was
written. No game code, playback wiring, save schema, map, lore or earlier music
was changed. No browser playtest or game regression suite was run because
these standalone music drafts do not alter executable game behaviour.
Nothing was staged, committed, pushed, installed or deployed.
