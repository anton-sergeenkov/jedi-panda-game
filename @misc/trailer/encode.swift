// Кодирует ролик в MP4 (H.264 + AAC) средствами macOS, без сторонних программ.
//   encode <ширина> <высота> <увеличение> <кадров в секунду> <Мбит/с> <звук.wav | -> <выход.mp4>
// Кадры приходят на вход подряд, без заголовков: RGBA, 4 байта на пиксель
import AVFoundation
import Foundation

func fail(_ text: String) -> Never {
  FileHandle.standardError.write((text + "\n").data(using: .utf8)!)
  exit(1)
}

let args = CommandLine.arguments
guard args.count == 8,
  let width = Int(args[1]), let height = Int(args[2]), let scale = Int(args[3]),
  let fps = Int32(args[4]), let megabits = Double(args[5])
else { fail("encode <ширина> <высота> <увеличение> <fps> <Мбит/с> <звук.wav | -> <выход.mp4>") }
let sound = args[6] == "-" ? nil : URL(fileURLWithPath: args[6])
let output = URL(fileURLWithPath: args[7])
try? FileManager.default.removeItem(at: output)

let writer = try AVAssetWriter(outputURL: output, fileType: .mp4)
writer.shouldOptimizeForNetworkUse = true
let colors: [String: Any] = [
  AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2,
  AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2,
  AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2,
]
let video = AVAssetWriterInput(
  mediaType: .video,
  outputSettings: [
    AVVideoCodecKey: AVVideoCodecType.h264,
    AVVideoWidthKey: width * scale,
    AVVideoHeightKey: height * scale,
    AVVideoColorPropertiesKey: colors,
    AVVideoCompressionPropertiesKey: [
      AVVideoAverageBitRateKey: Int(megabits * 1_000_000),
      AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
      AVVideoH264EntropyModeKey: AVVideoH264EntropyModeCABAC,
      AVVideoExpectedSourceFrameRateKey: fps,
      AVVideoMaxKeyFrameIntervalKey: fps * 4,
    ],
  ])
video.expectsMediaDataInRealTime = false
let adaptor = AVAssetWriterInputPixelBufferAdaptor(
  assetWriterInput: video,
  sourcePixelBufferAttributes: [
    kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
    kCVPixelBufferWidthKey as String: width * scale,
    kCVPixelBufferHeightKey as String: height * scale,
  ])
writer.add(video)

// звук: из WAV в AAC
var audio: AVAssetWriterInput?
var reader: AVAssetReader?
var samples: AVAssetReaderTrackOutput?
if let sound {
  let asset = AVURLAsset(url: sound)
  let ready = DispatchSemaphore(value: 0)
  var tracks: [AVAssetTrack] = []
  asset.loadTracks(withMediaType: .audio) { list, _ in
    tracks = list ?? []
    ready.signal()
  }
  ready.wait()
  guard let track = tracks.first else { fail("в файле нет звука: \(sound.path)") }
  reader = try AVAssetReader(asset: asset)
  samples = AVAssetReaderTrackOutput(
    track: track, outputSettings: [AVFormatIDKey: kAudioFormatLinearPCM])
  reader!.add(samples!)
  audio = AVAssetWriterInput(
    mediaType: .audio,
    outputSettings: [
      AVFormatIDKey: kAudioFormatMPEG4AAC,
      AVSampleRateKey: 48000,
      AVNumberOfChannelsKey: 2,
      AVEncoderBitRateKey: 192_000,
    ])
  audio!.expectsMediaDataInRealTime = false
  writer.add(audio!)
}

guard writer.startWriting() else { fail("запись не началась: \(writer.error!)") }
writer.startSession(atSourceTime: .zero)

let done = DispatchGroup()
if let audio, let reader, let samples {
  reader.startReading()
  done.enter()
  audio.requestMediaDataWhenReady(on: DispatchQueue(label: "sound")) {
    while audio.isReadyForMoreMediaData {
      guard let next = samples.copyNextSampleBuffer() else {
        audio.markAsFinished()
        done.leave()
        return
      }
      if !audio.append(next) { fail("звук: \(writer.error!)") }
    }
  }
}

let input = FileHandle.standardInput
let size = width * height * 4
var frame = [UInt8](repeating: 0, count: size)
/// Читает кадр целиком; false — кадры кончились
func readFrame() -> Bool {
  var got = 0
  while got < size {
    let n = frame.withUnsafeMutableBytes { read(input.fileDescriptor, $0.baseAddress! + got, size - got) }
    if n <= 0 {
      if got > 0 { fail("последний кадр обрезан") }
      return false
    }
    got += n
  }
  return true
}

var count: Int64 = 0
while readFrame() {
  while !video.isReadyForMoreMediaData { usleep(500) }
  var made: CVPixelBuffer?
  CVPixelBufferPoolCreatePixelBuffer(nil, adaptor.pixelBufferPool!, &made)
  guard let buffer = made else { fail("нет памяти под кадр") }
  // тот же цветовой профиль, что у видео: значения цвета не пересчитываются
  CVBufferSetAttachment(
    buffer, kCVImageBufferColorPrimariesKey, kCVImageBufferColorPrimaries_ITU_R_709_2, .shouldPropagate)
  CVBufferSetAttachment(
    buffer, kCVImageBufferTransferFunctionKey, kCVImageBufferTransferFunction_ITU_R_709_2, .shouldPropagate)
  CVBufferSetAttachment(
    buffer, kCVImageBufferYCbCrMatrixKey, kCVImageBufferYCbCrMatrix_ITU_R_709_2, .shouldPropagate)
  CVPixelBufferLockBaseAddress(buffer, [])
  let stride = CVPixelBufferGetBytesPerRow(buffer)
  let base = CVPixelBufferGetBaseAddress(buffer)!.assumingMemoryBound(to: UInt8.self)
  let line = width * scale * 4
  frame.withUnsafeBufferPointer { source in
    for y in 0..<height {
      let row = base + y * scale * stride
      var to = 0
      for x in 0..<width {
        let from = (y * width + x) * 4
        for _ in 0..<scale {
          row[to] = source[from + 2]
          row[to + 1] = source[from + 1]
          row[to + 2] = source[from]
          row[to + 3] = 255
          to += 4
        }
      }
      for k in 1..<max(scale, 2) where k < scale { memcpy(row + k * stride, row, line) }
    }
  }
  CVPixelBufferUnlockBaseAddress(buffer, [])
  if !adaptor.append(buffer, withPresentationTime: CMTime(value: count, timescale: fps)) {
    fail("кадр \(count): \(writer.error!)")
  }
  count += 1
}
video.markAsFinished()
done.wait()
writer.endSession(atSourceTime: CMTime(value: count, timescale: fps))
let finished = DispatchSemaphore(value: 0)
writer.finishWriting { finished.signal() }
finished.wait()
if writer.status != .completed { fail("не дописалось: \(String(describing: writer.error))") }
print("кадров: \(count)")
