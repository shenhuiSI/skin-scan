import type { FaceBox } from "./quality";

type Detector = {
  detectForVideo: (
    video: HTMLVideoElement,
    timestamp: number,
  ) => { detections: { boundingBox?: { originX: number; originY: number; width: number; height: number } }[] };
};

let detector: Detector | null = null;
let failed = false;
let loading: Promise<boolean> | null = null;

export function detectorFailed(): boolean {
  return failed && !detector;
}

export async function ensureDetector(): Promise<boolean> {
  if (detector) return true;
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
    detector = await mod.FaceDetector.createFromOptions(fileset, {
      baseOptions: {
        modelAssetPath:
          "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite",
      },
      runningMode: "VIDEO",
    });
    return true;
  } catch {
    failed = true;
    detector = null;
    return false;
  }
}

export function detectFace(video: HTMLVideoElement): { count: number; box: FaceBox | null } {
  if (!detector || !video.videoWidth) return { count: 0, box: null };
  try {
    const result = detector.detectForVideo(video, performance.now());
    const detections = result.detections || [];
    const mapped = detections
      .map((d) => d.boundingBox)
      .filter((b): b is NonNullable<typeof b> => Boolean(b))
      .map((b) => ({ x: b.originX, y: b.originY, width: b.width, height: b.height }));
    if (!mapped.length) return { count: 0, box: null };
    mapped.sort((a, b) => b.width * b.height - a.width * a.height);
    return { count: mapped.length, box: mapped[0] };
  } catch {
    return { count: 0, box: null };
  }
}
