import type { FaceBox } from "./quality";

type Box = { originX: number; originY: number; width: number; height: number };
type Hit = { detections: { boundingBox?: Box }[] };
type Detector = {
  detectForVideo: (video: HTMLVideoElement, timestamp: number) => Hit;
  detect: (image: HTMLCanvasElement | ImageBitmap | HTMLImageElement) => Hit;
};

let videoDetector: Detector | null = null;
let imageDetector: Detector | null = null;
let failed = false;
let loading: Promise<boolean> | null = null;

export function detectorFailed(): boolean {
  return failed && !videoDetector;
}

export async function ensureDetector(): Promise<boolean> {
  if (videoDetector) return true;
  if (failed) return false;
  if (!loading) loading = load();
  return loading;
}

async function load(): Promise<boolean> {
  try {
    const mod = await import("@mediapipe/tasks-vision");
    const fileset = await mod.FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.17/wasm",
    );
    const model = {
      modelAssetPath:
        "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite",
    };
    videoDetector = await mod.FaceDetector.createFromOptions(fileset, {
      baseOptions: model,
      runningMode: "VIDEO",
    });
    imageDetector = await mod.FaceDetector.createFromOptions(fileset, {
      baseOptions: model,
      runningMode: "IMAGE",
    });
    return true;
  } catch {
    failed = true;
    videoDetector = null;
    imageDetector = null;
    return false;
  }
}

function pick(hit: Hit): { count: number; box: FaceBox | null } {
  const mapped = (hit.detections || [])
    .map((d) => d.boundingBox)
    .filter((b): b is Box => Boolean(b))
    .map((b) => ({ x: b.originX, y: b.originY, width: b.width, height: b.height }));
  if (!mapped.length) return { count: 0, box: null };
  mapped.sort((a, b) => b.width * b.height - a.width * a.height);
  return { count: mapped.length, box: mapped[0] };
}

export function detectFace(video: HTMLVideoElement): { count: number; box: FaceBox | null } {
  if (!videoDetector || !video.videoWidth) return { count: 0, box: null };
  try {
    return pick(videoDetector.detectForVideo(video, performance.now()));
  } catch {
    return { count: 0, box: null };
  }
}

export async function detectStill(
  image: HTMLCanvasElement | ImageBitmap | HTMLImageElement,
): Promise<{ count: number; box: FaceBox | null }> {
  await ensureDetector();
  if (!imageDetector) return { count: 0, box: null };
  try {
    return pick(imageDetector.detect(image));
  } catch {
    return { count: 0, box: null };
  }
}
