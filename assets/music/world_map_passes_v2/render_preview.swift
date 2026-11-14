// Offline audition render using macOS's built-in GM bank. No audio is played.
import Foundation
import AVFoundation
import AudioToolbox

func check(_ condition: Bool, _ message: String) {
    if !condition { fputs(message + "\n", stderr); exit(1) }
}
struct Note: Decodable { let beat: Double; let duration: Double; let pitch: UInt8; let velocity: UInt8 }
struct Track: Decodable { let name: String; let program: UInt8; let volume: UInt8; let pan: UInt8; let notes: [Note]; let percussion: Bool }
struct Score: Decodable { let bpm: Double; let beats: Double; let tracks: [Track]; let durationSeconds: Double; let sampleRate: Double }
struct Event { let frame: Int64; let track: Int; let on: Bool; let pitch: UInt8; let velocity: UInt8 }
let dir = URL(fileURLWithPath: CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : ".", isDirectory: true)
let stem = CommandLine.arguments.count > 2 ? CommandLine.arguments[2] : "01_the_unfolding_road_v2"
let score = try JSONDecoder().decode(Score.self, from: Data(contentsOf: dir.appendingPathComponent(stem + "_score.json")))
let bank = URL(fileURLWithPath: "/System/Library/Components/CoreAudio.component/Contents/Resources/gs_instruments.dls")
check(FileManager.default.fileExists(atPath: bank.path), "Missing built-in sound bank")
let engine = AVAudioEngine()
let format = AVAudioFormat(standardFormatWithSampleRate: score.sampleRate, channels: 2)!
var samplers = [AVAudioUnitSampler]()
for tr in score.tracks {
    let s = AVAudioUnitSampler()
    engine.attach(s)
    engine.connect(s, to: engine.mainMixerNode, format: format)
    try s.loadSoundBankInstrument(at: bank, program: tr.program, bankMSB: UInt8(tr.percussion ? kAUSampler_DefaultPercussionBankMSB : kAUSampler_DefaultMelodicBankMSB), bankLSB: 0)
    s.sendController(7, withValue: tr.volume, onChannel: 0)
    s.sendController(10, withValue: tr.pan, onChannel: 0)
    s.sendController(11, withValue: 127, onChannel: 0)
    s.sendController(64, withValue: 0, onChannel: 0)
    s.sendController(91, withValue: 0, onChannel: 0)
    s.sendController(93, withValue: 0, onChannel: 0)
    samplers.append(s)
}
engine.mainMixerNode.outputVolume = 0.65
try engine.enableManualRenderingMode(.offline, format: format, maximumFrameCount: 1024)
engine.prepare()
try engine.start()
let cycleFrames = Int64((score.durationSeconds * score.sampleRate).rounded())
var events = [Event]()
// Render three consecutive passes, preserving release tails at the true seam.
for cycle in 0..<3 {
    for (ti,tr) in score.tracks.enumerated() {
        for n in tr.notes {
            let start = Int64((n.beat * 60.0 / score.bpm * score.sampleRate).rounded()) + Int64(cycle)*cycleFrames
            let end = Int64(((n.beat+n.duration) * 60.0 / score.bpm * score.sampleRate).rounded()) + Int64(cycle)*cycleFrames
            events.append(Event(frame:start,track:ti,on:true,pitch:n.pitch,velocity:n.velocity))
            events.append(Event(frame:end,track:ti,on:false,pitch:n.pitch,velocity:0))
        }
    }
}
events.sort { a,b in a.frame != b.frame ? a.frame < b.frame : (!a.on && b.on) }
let output = dir.appendingPathComponent(stem + "_render_raw.caf")
let file = try AVAudioFile(forWriting:output, settings:format.settings)
let buffer = AVAudioPCMBuffer(pcmFormat:format,frameCapacity:1024)!
var frame: Int64 = 0
var ei = 0
var retries = 0
while frame < cycleFrames*3 {
    while ei < events.count && events[ei].frame <= frame {
        let e=events[ei]
        if e.on { samplers[e.track].startNote(e.pitch,withVelocity:e.velocity,onChannel:0) }
        else { samplers[e.track].stopNote(e.pitch,onChannel:0) }
        ei += 1
    }
    let next = ei < events.count ? events[ei].frame : cycleFrames*3
    let count = AVAudioFrameCount(min(Int64(1024),min(next-frame,cycleFrames*3-frame)))
    if count == 0 { continue }
    let status = try engine.renderOffline(count,to:buffer)
    switch status {
    case .success:
        try file.write(from:buffer)
        frame += Int64(buffer.frameLength)
        retries=0
    case .cannotDoInCurrentContext:
        retries+=1;check(retries<100,"Renderer repeatedly unavailable")
    case .insufficientDataFromInputNode:
        fatalError("Unexpected input dependency")
    case .error: fatalError("Offline render failed")
    @unknown default: fatalError("Unknown offline render status")
    }
}
engine.stop()
print("Rendered \(frame) frames / \(Double(frame)/score.sampleRate) seconds to \(output.lastPathComponent)")
