import { boxFromLandmarks, yawFrom, type Pt } from "./overlay";
import type { FaceBox } from "./quality";

type Landmark = { x: number; y: number; z?: number };
type Landmarker = {
  detectForVideo: (
    video: HTMLVideoElement,
    timestamp: number,
  ) => { faceLandmarks: Landmark[][] };
  detect: (image: HTMLCanvasElement | ImageBitmap | HTMLImageElement) => {
    faceLandmarks: Landmark[][];
  };
};

let videoLm: Landmarker | null = null;
let imageLm: Landmarker | null = null;
let failed = false;
let loadError = "";
let loading: Promise<boolean> | null = null;
let lastTs = 0;

export type FaceHit = {
  count: number;
  box: FaceBox | null;
  landmarks: Pt[] | null;
  yaw: number | null;
};

export function detectorFailed(): boolean {
  return failed && !videoLm;
}

export function detectorError(): string {
  return loadError;
}

export async function ensureDetector(): Promise<boolean> {
  if (videoLm) return true;
  if (failed) return false;
  if (!loading) loading = load();
  return loading;
}

function asset(path: string): string {
  const base = import.meta.env.BASE_URL || "/";
  const root = base.endsWith("/") ? base : `${base}/`;
  return `${root}${path.replace(/^\//, "")}`;
}

async function load(): Promise<boolean> {
  try {
    const mod = await import("@mediapipe/tasks-vision");
    const fileset = await mod.FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.17/wasm",
    );
    const model = { modelAssetPath: asset("mediapipe/face_landmarker.task") };
    videoLm = await mod.FaceLandmarker.createFromOptions(fileset, {
      baseOptions: model,
      runningMode: "VIDEO",
      numFaces: 2,
    });
    imageLm = await mod.FaceLandmarker.createFromOptions(fileset, {
      baseOptions: model,
      runningMode: "IMAGE",
      numFaces: 2,
    });
    return true;
  } catch (e) {
    failed = true;
    loadError = e instanceof Error ? e.message : "人脸模型加载失败";
    videoLm = null;
    imageLm = null;
    return false;
  }
}

function pick(faces: Landmark[][], width: number, height: number): FaceHit {
  if (!faces.length) return { count: 0, box: null, landmarks: null, yaw: null };
  const ranked = faces
    .map((raw) => {
      const landmarks = raw.map((p) => ({ x: p.x, y: p.y }));
      const box = boxFromLandmarks(landmarks, width, height);
      return { landmarks, box, area: box.width * box.height };
    })
    .sort((a, b) => b.area - a.area);
  const top = ranked[0];
  return {
    count: faces.length,
    box: top.box,
    landmarks: top.landmarks,
    yaw: yawFrom(top.landmarks),
  };
}

export function detectFace(video: HTMLVideoElement): FaceHit {
  if (!videoLm || !video.videoWidth) {
    return { count: 0, box: null, landmarks: null, yaw: null };
  }
  try {
    let ts = performance.now();
    if (ts <= lastTs) ts = lastTs + 1;
    lastTs = ts;
    const result = videoLm.detectForVideo(video, ts);
    return pick(result.faceLandmarks || [], video.videoWidth, video.videoHeight);
  } catch {
    return { count: 0, box: null, landmarks: null, yaw: null };
  }
}

export async function detectStill(
  image: HTMLCanvasElement | ImageBitmap | HTMLImageElement,
): Promise<FaceHit> {
  await ensureDetector();
  if (!imageLm) return { count: 0, box: null, landmarks: null, yaw: null };
  try {
    const w =
      "width" in image
        ? Number(image.width)
        : (image as HTMLImageElement).naturalWidth;
    const h =
      "height" in image
        ? Number(image.height)
        : (image as HTMLImageElement).naturalHeight;
    const result = imageLm.detect(image);
    return pick(result.faceLandmarks || [], w, h);
  } catch {
    return { count: 0, box: null, landmarks: null, yaw: null };
  }
}
