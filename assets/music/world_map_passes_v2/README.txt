VERDANT VALE — THE UNFOLDING ROAD (v2)
A new original world-map proposal, separate from the three v1 passes.

PLAY THIS
01_the_unfolding_road_v2_preview.wav

EDIT THIS
01_the_unfolding_road_v2.mid
Standard MIDI File type 1, eight instrument tracks plus conductor.
40 bars of 4/4, exactly 90.000 seconds, 106 2/3 BPM (562500 us/quarter).
E minor, with relative-major space and a brief Dorian turn.

WHAT CHANGED
The earlier drafts emphasized restraint and uncertainty. This pass puts an
identifiable road-call in the first second, repeats it, and gives the music
more forward motion. The bass moves in eighths; harp and pizzicato interlock
around it. Soft percussion supplies a walking pulse without a big fanfare.
The intended feeling is agency, scale and curiosity, with unresolved edges,
rather than either a lament or uncomplicated happiness.

The opening hook is E5 F#5 B5 A5 G5, with rhythmic lengths of
0.75, 0.25, 1, 0.5 and 1.5 quarter-note beats. It is paired with a falling
answer. The opening bar returns at bars 5, 9, 13, 29, 33 and 37.
These notes and the rest of the score are newly authored. No Final Fantasy
melody, recorded audio, MIDI data or game samples were copied or imported.
The title and descriptions are musical proposals, not new game canon.

FORM
0:00–0:18  A: the road-call and answer; flute above an active bass.
0:18–0:36  A2: the hook returns with more width and a higher response.
0:36–0:54  B: longer melodic spans and a larger register open the horizon.
0:54–1:12  C: clarinet takes a lower path; a brief Dorian colour climbs back.
1:12–1:30  A3: recognizable return with horn support; B7 turns back to E minor.

INSTRUMENTS
Flute lead, clarinet replies, fingered electric bass, orchestral harp,
pizzicato strings, string ensemble, French horn and restrained percussion.
General MIDI channels 1–7 and 10 (percussion); JSON programs are zero-based.
The WAV uses Apple's existing General MIDI bank, not a console soundfont or
custom orchestral library. This is an audition mix. A DAW may assign different
sounds, and some may ignore program changes, volume or pan.

LOOP
MIDI: cycle the whole 40-bar file, 160 quarter-note beats / 76800 ticks.
LOOP_START and LOOP_END are included. Set the DAW range manually if necessary.
All tracks end on the same tick, with no held MIDI notes crossing the endpoint.
WAV: repeat frames [0, 3969000), the complete 90-second file. A smpl chunk also
marks a forward infinite loop. Many players ignore embedded loop metadata.

The audio uses the third of three consecutive renders, so the start includes
release tails from the previous cycle. The second and third raw cycles were
sample-identical. Circular early reflections preserve the room across the
loop; DC removal and a tiny 3 ms edge correction avoid a discontinuity. There
is no ending fade, appended silence or crossfade that changes musical length.
Matching endpoint samples are a signal check, not proof of a perceptually
perfect transition on every player. Audition the seam in the intended engine.

VALIDATION
On-disk MIDI decoded independently: 1377 note-on/off pairs balance; no hanging
notes, orphan note-offs or same-pitch overlaps. Maximum 10 simultaneously held
notes (instrument release tails can add sounding voices).
WAV: stereo 44.1 kHz / 16-bit PCM, exactly 3969000 frames, no clipped samples,
-2.00 dBFS sample peak, -13.33 dBFS RMS, no silent one-second blocks.
This is peak-normalized, not LUFS-normalized. Compare with v1 at matched volume.
All 26 existing v1 and Calwick files matched their pre-task SHA-256 hashes.
Game regression tests were not run: this folder is a standalone music proposal
and changes no executable game code, maps, lore, save data or playback paths.

LIMITS / LISTENING CHECK
No subjective audio listening review was performed. The composition, note
structure and rendered signal were checked; memorability, emotional fit and
instrument balance still need a human audition. The reference research was
text/source based, not a fresh audio audition or note-for-note transcription.
Suggested review: hear the first 18 seconds, hum the hook away from playback,
then hear the full loop twice. Check whether the 0:36 expansion feels earned
and whether the 1:30 return feels natural. Judge against the older drafts at
matched perceived loudness, since this one has a denser arrangement.

SOURCE / REBUILD (existing macOS tools, no extra packages)
python3 compose_world_map_v2.py
swift render_preview.swift . 01_the_unfolding_road_v2
afconvert -f WAVE -d LEF32 01_the_unfolding_road_v2_render_raw.caf 01_the_unfolding_road_v2_render_raw.wav
python3 finish_preview.py

compose_world_map_v2.py: hand-authored melody, harmony and arrangement.
midi_tools.py: MIDI writer and separate on-disk decoder/checker.
render_preview.swift: offline Apple instrument rendering, including percussion.
finish_preview.py: exact loop export and audio measurements.
01_the_unfolding_road_v2_score.json: readable complete score and patch settings.
validation.json: measured results and MIDI/WAV hashes.
RESEARCH.txt: reference findings, sources and design decisions.
world_map_passes_v2_editable_bundle.zip: the above deliverables in one archive.

Only this new folder was written. Calwick, all three v1 drafts and the existing
worktree were preserved. No integration, staging, commit, push or deployment.
