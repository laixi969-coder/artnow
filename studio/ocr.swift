import Foundation
import ImageIO
import Vision

struct Line: Encodable {
    let text: String
    let x, y, w, h: Double
    let confidence: Float
}

struct Recognition: Encodable {
    let width, height: Int
    let coordinateSystem = "normalized-top-left"
    let engine = "Apple Vision"
    let languages: [String]
    let lines: [Line]
}

struct InputError: LocalizedError {
    let errorDescription: String?
    init(_ message: String) { errorDescription = message }
}

func recognize(data: Data, language: String?) throws -> Recognition {
    guard let source = CGImageSourceCreateWithData(data as CFData, nil),
          let info = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
          let rawWidth = (info[kCGImagePropertyPixelWidth] as? NSNumber)?.intValue,
          let rawHeight = (info[kCGImagePropertyPixelHeight] as? NSNumber)?.intValue,
          rawWidth > 0, rawHeight > 0 else {
        throw InputError("无法解码这张参考图，请换一张 PNG 或 JPEG。")
    }
    let orientation = (info[kCGImagePropertyOrientation] as? NSNumber)?.intValue ?? 1
    let swapAxes = (5...8).contains(orientation)
    let options: [CFString: Any] = [
        kCGImageSourceCreateThumbnailFromImageAlways: true,
        kCGImageSourceCreateThumbnailWithTransform: true,
        kCGImageSourceThumbnailMaxPixelSize: min(max(rawWidth, rawHeight), 4200)
    ]
    guard let upright = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else {
        throw InputError("无法读取参考图的像素。")
    }
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.usesLanguageCorrection = true
    let supported = try request.supportedRecognitionLanguages()
    let aliases = ["zh-cn": "zh-Hans", "zh": "zh-Hans", "zh-tw": "zh-Hant", "en": "en-US"]
    let requested = (language ?? "zh-Hans,en-US").split(separator: ",").map {
        let tag = $0.trimmingCharacters(in: .whitespaces)
        return aliases[tag.lowercased()] ?? tag
    }
    var languages: [String] = []
    for tag in requested {
        if let match = supported.first(where: { $0.caseInsensitiveCompare(tag) == .orderedSame }),
           !languages.contains(match) {
            languages.append(match)
        }
    }
    if languages.isEmpty && language != nil {
        throw InputError("本机 Vision 未提供所选识别语言。可尝试中文或英文。")
    }
    if !languages.isEmpty { request.recognitionLanguages = languages }
    try VNImageRequestHandler(cgImage: upright).perform([request])
    let lines = (request.results ?? []).compactMap { observation -> Line? in
        guard let best = observation.topCandidates(1).first, !best.string.isEmpty else { return nil }
        let rect = observation.boundingBox.intersection(CGRect(x: 0, y: 0, width: 1, height: 1))
        guard !rect.isNull, !rect.isEmpty else { return nil }
        return Line(text: best.string, x: rect.minX, y: 1 - rect.maxY,
                    w: rect.width, h: rect.height, confidence: best.confidence)
    }
    return Recognition(width: swapAxes ? rawHeight : rawWidth, height: swapAxes ? rawWidth : rawHeight,
                       languages: request.recognitionLanguages, lines: lines)
}

do {
    let result = try recognize(data: FileHandle.standardInput.readDataToEndOfFile(),
                               language: CommandLine.arguments.dropFirst().first)
    FileHandle.standardOutput.write(try JSONEncoder().encode(result))
} catch {
    let message = (error as? InputError)?.errorDescription ?? "本机 Vision 未能完成文字识别，请检查图片或稍后再试。"
    if let payload = try? JSONSerialization.data(withJSONObject: ["error": message]) {
        FileHandle.standardOutput.write(payload)
    }
    exit(2)
}
