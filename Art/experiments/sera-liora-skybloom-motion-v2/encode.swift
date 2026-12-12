// Native macOS H.264 export; no third-party packages.
// swift encode.swift /absolute/frame/folder /absolute/output.mp4
import Foundation
import AVFoundation
import AppKit
import CoreVideo

func require(_ condition: Bool, _ message: String) throws {
    if !condition { throw NSError(domain: "Skybloom", code: 1, userInfo: [NSLocalizedDescriptionKey: message]) }
}
let input = CommandLine.arguments[1]
let output = URL(fileURLWithPath: CommandLine.arguments[2])
try require(!FileManager.default.fileExists(atPath: output.path), "Output already exists; choose a new filename.")
let width = 1280, height = 720, frames = 72
let writer = try AVAssetWriter(outputURL: output, fileType: .mp4)
let track = AVAssetWriterInput(mediaType: .video, outputSettings: [
    AVVideoCodecKey: AVVideoCodecType.h264,
    AVVideoWidthKey: width, AVVideoHeightKey: height,
    AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 8_000_000, AVVideoExpectedSourceFrameRateKey: 24, AVVideoMaxKeyFrameIntervalKey: 24]
])
track.expectsMediaDataInRealTime = false
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: track, sourcePixelBufferAttributes: [
    kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32ARGB,
    kCVPixelBufferWidthKey as String: width, kCVPixelBufferHeightKey as String: height,
    kCVPixelBufferCGImageCompatibilityKey as String: true,
    kCVPixelBufferCGBitmapContextCompatibilityKey as String: true
])
try require(writer.canAdd(track), "Cannot add video track")
writer.add(track)
try require(writer.startWriting(), "Cannot start encoder: \(String(describing: writer.error))")
writer.startSession(atSourceTime: .zero)
for frame in 0..<frames {
    try autoreleasepool {
        let filename = String(format: "frame-%03d.png", frame)
        guard let image = NSImage(contentsOfFile: input + "/" + filename),
              let cg = image.cgImage(forProposedRect: nil, context: nil, hints: nil) else {
            throw NSError(domain: "Skybloom", code: 2, userInfo: [NSLocalizedDescriptionKey: "Missing frame \(filename)"])
        }
        var buffer: CVPixelBuffer?
        try require(CVPixelBufferPoolCreatePixelBuffer(nil, adaptor.pixelBufferPool!, &buffer) == kCVReturnSuccess, "Pixel buffer allocation failed")
        let pixel = buffer!
        CVPixelBufferLockBaseAddress(pixel, [])
        let context = CGContext(data: CVPixelBufferGetBaseAddress(pixel), width: width, height: height,
            bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(pixel),
            space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipFirst.rawValue)!
        context.draw(cg, in: CGRect(x: 0, y: 0, width: width, height: height))
        CVPixelBufferUnlockBaseAddress(pixel, [])
        let deadline = Date().addingTimeInterval(15)
        while !track.isReadyForMoreMediaData && Date() < deadline && writer.status == .writing {
            Thread.sleep(forTimeInterval: 0.005)
        }
        try require(track.isReadyForMoreMediaData, "Encoder stalled")
        try require(adaptor.append(pixel, withPresentationTime: CMTime(value: Int64(frame), timescale: 24)), "Frame append failed")
    }
}
writer.endSession(atSourceTime: CMTime(value: 72, timescale: 24))
track.markAsFinished()
let finished = DispatchSemaphore(value: 0)
writer.finishWriting { finished.signal() }
try require(finished.wait(timeout: .now() + 30) == .success && writer.status == .completed, "Encoder did not finish")

// Decode the finished video and check actual samples, duration and dimensions.
let asset = AVURLAsset(url: output)
let video = asset.tracks(withMediaType: .video)[0]
let reader = try AVAssetReader(asset: asset)
let decoded = AVAssetReaderTrackOutput(track: video, outputSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA])
reader.add(decoded)
try require(reader.startReading(), "Cannot decode video")
var count = 0
while let sample = decoded.copyNextSampleBuffer() {
    try require(abs(CMSampleBufferGetPresentationTimeStamp(sample).seconds - Double(count) / 24) < 0.0001, "Incorrect frame timestamp")
    count += 1
}
try require(reader.status == .completed && count == 72, "Expected 72 decoded frames")
try require(abs(asset.duration.seconds - 3) < 0.0001 && video.naturalSize == CGSize(width: width, height: height), "Incorrect video duration or dimensions")
let generator = AVAssetImageGenerator(asset: asset)
generator.requestedTimeToleranceBefore = .zero
generator.requestedTimeToleranceAfter = .zero
for frame in [0, 36, 71] {
    let cg = try generator.copyCGImage(at: CMTime(value: Int64(frame), timescale: 24), actualTime: nil)
    let png = NSBitmapImageRep(cgImage: cg).representation(using: .png, properties: [:])!
    try png.write(to: output.deletingLastPathComponent().appendingPathComponent("\(output.deletingPathExtension().lastPathComponent)-review-\(frame).png"))
}
print("Verified H.264 MP4: \(count) decoded frames, 24 fps, 3.000 seconds, 1280×720. No audio.")
