// Vision runs on the same machine. No image data leaves the workbench.
import Foundation
import Vision

let request = VNClassifyImageRequest()
let handler = VNImageRequestHandler(url: URL(fileURLWithPath: CommandLine.arguments[1]))
try handler.perform([request])
let labels = (request.results ?? []).prefix(24).filter { $0.confidence >= 0.10 }.map { $0.identifier }
FileHandle.standardOutput.write(try JSONEncoder().encode(labels))
