import Foundation
import AVFoundation
import CoreMedia
import ImageIO
import AppKit
import Photos
import UniformTypeIdentifiers

struct PairFailure: Error {
    let message: String
    init(_ message: String) { self.message = message }
}

let stillKey = "com.apple.quicktime.still-image-time"

func writePhoto(_ asset: AVURLAsset, to url: URL, identifier: String) throws {
    let images = AVAssetImageGenerator(asset: asset)
    images.appliesPreferredTrackTransform = true
    images.requestedTimeToleranceBefore = .zero
    images.requestedTimeToleranceAfter = .zero
    let image = try images.copyCGImage(at: .zero, actualTime: nil)
    guard let dest = CGImageDestinationCreateWithURL(url as CFURL, UTType.jpeg.identifier as CFString, 1, nil) else {
        throw PairFailure("无法创建 Live 静态照片。")
    }
    let info: [CFString:Any] = [
        kCGImagePropertyMakerAppleDictionary: ["17": identifier],
        kCGImageDestinationLossyCompressionQuality: 0.97
    ]
    CGImageDestinationAddImage(dest, image, info as CFDictionary)
    guard CGImageDestinationFinalize(dest) else { throw PairFailure("Live 静态照片写入失败。") }
}

func writeMotion(_ asset: AVURLAsset, to url: URL, identifier: String) throws {
    let writer = try AVAssetWriter(outputURL: url, fileType: .mov)
    let reader = try AVAssetReader(asset: asset)
    let id = AVMutableMetadataItem()
    id.identifier = .quickTimeMetadataContentIdentifier
    id.dataType = kCMMetadataBaseDataType_UTF8 as String
    id.value = identifier as NSString
    writer.metadata = [id]

    let tracks = asset.tracks.filter { $0.mediaType == .video || $0.mediaType == .audio }
    guard tracks.contains(where: { $0.mediaType == .video }) else { throw PairFailure("影片没有可读取的视频轨。") }
    var pairs: [(AVAssetReaderTrackOutput, AVAssetWriterInput)] = []
    for track in tracks {
        let output = AVAssetReaderTrackOutput(track: track, outputSettings: nil)
        let hints = track.formatDescriptions as! [CMFormatDescription]
        let input = AVAssetWriterInput(mediaType: track.mediaType, outputSettings: nil, sourceFormatHint: hints.first)
        input.expectsMediaDataInRealTime = false
        if track.mediaType == .video { input.transform = track.preferredTransform }
        guard writer.canAdd(input), reader.canAdd(output) else { throw PairFailure("无法合成音视频轨。") }
        output.alwaysCopiesSampleData = false
        writer.add(input)
        reader.add(output)
        pairs.append((output, input))
    }

    let spec: [[String:Any]] = [[
        kCMMetadataFormatDescriptionMetadataSpecificationKey_Identifier as String: "mdta/" + stillKey,
        kCMMetadataFormatDescriptionMetadataSpecificationKey_DataType as String: kCMMetadataBaseDataType_SInt8 as String
    ]]
    var description: CMMetadataFormatDescription?
    let status = CMMetadataFormatDescriptionCreateWithMetadataSpecifications(
        allocator: kCFAllocatorDefault, metadataType: kCMMetadataFormatType_Boxed,
        metadataSpecifications: spec as CFArray, formatDescriptionOut: &description)
    guard status == noErr, let format = description else { throw PairFailure("无法定义实况照片的静帧时间。") }
    let metadata = AVAssetWriterInput(mediaType: .metadata, outputSettings: nil, sourceFormatHint: format)
    guard writer.canAdd(metadata) else { throw PairFailure("无法加入静帧时间轨。") }
    writer.add(metadata)
    let adaptor = AVAssetWriterInputMetadataAdaptor(assetWriterInput: metadata)
    guard writer.startWriting(), reader.startReading() else { throw PairFailure("无法读取或重封装视频。") }
    writer.startSession(atSourceTime: .zero)
    let still = AVMutableMetadataItem()
    still.keySpace = .quickTimeMetadata
    still.key = stillKey as NSString
    still.dataType = kCMMetadataBaseDataType_SInt8 as String
    still.value = NSNumber(value: Int8(0))
    let timeRange = CMTimeRange(start: .zero, duration: CMTime(value: 1, timescale: 30))
    guard adaptor.append(AVTimedMetadataGroup(items: [still], timeRange: timeRange)) else {
        throw PairFailure("静帧时间写入失败。")
    }
    metadata.markAsFinished()

    let group = DispatchGroup()
    for (index, pair) in pairs.enumerated() {
        let (output, input) = pair
        let queue = DispatchQueue(label: "studio.live.track.\(index)")
        group.enter()
        var finished = false
        input.requestMediaDataWhenReady(on: queue) {
            guard !finished else { return }
            while input.isReadyForMoreMediaData {
                if let sample = output.copyNextSampleBuffer(), input.append(sample) { continue }
                finished = true
                input.markAsFinished()
                group.leave()
                break
            }
        }
    }
    guard group.wait(timeout: .now()+20) == .success, reader.status == .completed else {
        reader.cancelReading()
        writer.cancelWriting()
        throw PairFailure("本机未能完成 Live 视频轨。")
    }
    let done = DispatchSemaphore(value: 0)
    writer.finishWriting { done.signal() }
    guard done.wait(timeout: .now()+20) == .success, writer.status == .completed else {
        throw PairFailure("本机未能写完 Live 影片。")
    }
}

func verify(_ photo: URL, _ movie: URL, identifier: String) throws {
    guard let image = CGImageSourceCreateWithURL(photo as CFURL, nil),
          let info = CGImageSourceCopyPropertiesAtIndex(image, 0, nil) as? [CFString:Any],
          let maker = info[kCGImagePropertyMakerAppleDictionary] as? [String:Any],
          maker["17"] as? String == identifier else { throw PairFailure("静态照片里的配对编号校验失败。") }
    let asset = AVURLAsset(url: movie)
    let matches = AVMetadataItem.metadataItems(from: asset.metadata(forFormat: .quickTimeMetadata),
                                              filteredByIdentifier: .quickTimeMetadataContentIdentifier)
    guard matches.contains(where: { $0.stringValue == identifier }) else { throw PairFailure("影片里的配对编号校验失败。") }
    guard let track = asset.tracks(withMediaType: .metadata).first else { throw PairFailure("缺少静帧时间轨。") }
    let reader = try AVAssetReader(asset: asset)
    let metadata = AVAssetReaderTrackOutput(track: track, outputSettings: nil)
    reader.add(metadata)
    let adaptor = AVAssetReaderOutputMetadataAdaptor(assetReaderTrackOutput: metadata)
    guard reader.startReading(), let group = adaptor.nextTimedMetadataGroup(), group.timeRange.start == .zero,
          group.items.contains(where: { $0.key as? String == stillKey && $0.numberValue?.intValue == 0 }) else {
        throw PairFailure("未能从影片读回第一个静帧的时间标记。")
    }

    // Read only the two local resources. No Photos-library import or write is involved.
    let completed = DispatchSemaphore(value: 0)
    var accepted = false
    let req = PHLivePhoto.request(withResourceFileURLs: [photo,movie], placeholderImage: nil,
                                  targetSize: .zero, contentMode: .aspectFit) { live, info in
        if info[PHLivePhotoInfoIsDegradedKey] as? Bool == true { return }
        accepted = live != nil && info[PHLivePhotoInfoErrorKey] == nil
        completed.signal()
    }
    let timeout = Date().addingTimeInterval(15)
    while completed.wait(timeout: .now()) != .success {
        guard Date() < timeout else {
            PHLivePhoto.cancelRequest(withRequestID: req)
            throw PairFailure("PhotoKit 配对验证超时。")
        }
        RunLoop.current.run(until: Date().addingTimeInterval(0.03))
    }
    guard accepted else { throw PairFailure("系统 PhotoKit 未能将这两个文件识别为可播放的 Live Photo。") }
}

do {
    guard CommandLine.arguments.count == 3 else { throw PairFailure("需要输入视频和输出目录。") }
    let asset = AVURLAsset(url: URL(fileURLWithPath: CommandLine.arguments[1]))
    let folder = URL(fileURLWithPath: CommandLine.arguments[2], isDirectory: true)
    let identifier = UUID().uuidString
    let photo = folder.appendingPathComponent("Poster.jpg")
    let movie = folder.appendingPathComponent("Poster.mov")
    try writePhoto(asset, to: photo, identifier: identifier)
    try writeMotion(asset, to: movie, identifier: identifier)
    try verify(photo, movie, identifier: identifier)
    let result: [String:Any] = ["identifier":identifier, "verifiedBy":"PhotoKit", "stillAtSeconds":0]
    FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject: result))
} catch {
    let message = (error as? PairFailure)?.message ?? "本机未能完成 Live Photo 配对。"
    if let bytes = try? JSONSerialization.data(withJSONObject: ["error":message]) {
        FileHandle.standardOutput.write(bytes)
    }
    exit(1)
}
