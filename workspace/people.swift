// The image stays on this Mac. Only return normalized rectangles, never identities.
import Foundation
import Vision
import ImageIO
import CoreVideo

let faces = VNDetectFaceRectanglesRequest()
let people = VNDetectHumanRectanglesRequest()
if #available(macOS 12.0, *) { people.upperBodyOnly = false }
struct Region: Encodable {
    let kind: String
    let x, y, w, h: CGFloat
    init(_ kind: String, _ box: CGRect) {
        self.kind = kind
        x = box.minX
        y = 1 - box.maxY
        w = box.width
        h = box.height
    }
}
// A hand or foot can extend beyond a detected torso. Keep horizontal bands
// of the foreground silhouette, including people not facing the camera.
@available(macOS 12.0, *)
func silhouette(_ image: CGImage) throws -> [Region] {
    let mask = VNGeneratePersonSegmentationRequest()
    mask.qualityLevel = .balanced
    mask.outputPixelFormat = kCVPixelFormatType_OneComponent8
    try VNImageRequestHandler(cgImage: image).perform([mask])
    guard let buffer = mask.results?.first?.pixelBuffer else { return [] }
    CVPixelBufferLockBaseAddress(buffer, .readOnly)
    defer { CVPixelBufferUnlockBaseAddress(buffer, .readOnly) }
    guard let ptr = CVPixelBufferGetBaseAddress(buffer) else { return [] }
    let w = CVPixelBufferGetWidth(buffer), h = CVPixelBufferGetHeight(buffer)
    let stride = CVPixelBufferGetBytesPerRow(buffer)
    let bytes = ptr.assumingMemoryBound(to: UInt8.self)
    var result = [Region]()
    for band in 0..<12 {
        var x0=w, x1=0, y0=h, y1=0, count=0
        for y in (band*h/12)..<((band+1)*h/12) {
            for x in 0..<w where bytes[y*stride+x] >= 100 {
                x0=min(x0,x); x1=max(x1,x); y0=min(y0,y); y1=max(y1,y)
                count+=1
            }
        }
        if count > 3 {
            let rect = CGRect(x: CGFloat(x0)/CGFloat(w), y: 1-CGFloat(y1+1)/CGFloat(h),
                              width: CGFloat(x1+1-x0)/CGFloat(w), height: CGFloat(y1+1-y0)/CGFloat(h))
            result.append(Region("body",rect))
        }
    }
    return result
}
// Keep saliency separate from people. A prominent object is not a human
// obstacle, and an unavailable saliency model must never discard face results.
@available(macOS 10.15, *)
func subjects(_ image: CGImage) throws -> [Region] {
    let objects = VNGenerateObjectnessBasedSaliencyImageRequest()
    let attention = VNGenerateAttentionBasedSaliencyImageRequest()
    try VNImageRequestHandler(cgImage: image).perform([objects, attention])
    return [objects.results?.first, attention.results?.first].flatMap { result in
        (result?.salientObjects ?? []).map { Region("focus", $0.boundingBox) }
    }
}
let analyze = CommandLine.arguments.contains("--subjects")
for path in CommandLine.arguments.dropFirst() where path != "--subjects" {
    let url = URL(fileURLWithPath: path) as CFURL
    guard let source = CGImageSourceCreateWithURL(url, nil),
          let image = CGImageSourceCreateThumbnailAtIndex(source, 0, [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: 1024
          ] as CFDictionary) else { exit(1) }
    try VNImageRequestHandler(cgImage: image).perform([faces, people])
    var found = (faces.results ?? []).map { Region("face", $0.boundingBox) }
        + (people.results ?? []).filter { $0.confidence >= 0.55 }.map { Region("body", $0.boundingBox) }
    if #available(macOS 12.0, *), let bands = try? silhouette(image) {
        found.append(contentsOf: bands)
    }
    if analyze, #available(macOS 10.15, *), let boxes = try? subjects(image) {
        found.append(contentsOf: boxes)
    }
    print(String(decoding: try JSONEncoder().encode(found), as: UTF8.self))
}
