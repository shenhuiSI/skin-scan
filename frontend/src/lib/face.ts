import { boxFromLandmarks, setMeshEdges, yawFrom, type Pt } from "./overlay";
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
type VisionMod = typeof import("@mediapipe/tasks-vision");
type Fileset = Awaited<ReturnType<VisionMod["FilesetResolver"]["forVisionTasks"]>>;

export type DetectorProgress = {
  phase: "download" | "init" | "ready" | "failed";
  loaded: number;
  total: number;
  error?: string;
};

export type FaceHit = {
  count: number;
  box: FaceBox | null;
  landmarks: Pt[] | null;
  yaw: number | null;
};

const TASK_BYTES = 3_758_596;
const WASM_JS_BYTES = 203_819;
const WASM_BYTES = 9_514_390;
const TOTAL_BYTES = TASK_BYTES + WASM_JS_BYTES + WASM_BYTES;

const WASM_ROOTS = [
  "https://cdn.npmmirror.com/packages/@mediapipe/tasks-vision/0.10.17/files/wasm",
  "", // same-origin, filled in filesetFrom
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.17/wasm",
];

let visionMod: VisionMod | null = null;
let fileset: Fileset | null = null;
let videoLm: Landmarker | null = null;
let imageLm: Landmarker | null = null;
let failed = false;
let loadError = "";
let loading: Promise<boolean> | null = null;
let imageLoading: Promise<boolean> | null = null;
let lastTs = 0;
let lastProgress: DetectorProgress = { phase: "download", loaded: 0, total: TOTAL_BYTES };
const listeners = new Set<(p: DetectorProgress) => void>();

export function isDetectorReady(): boolean {
  return Boolean(videoLm);
}

export function detectorFailed(): boolean {
  return failed && !videoLm;
}

export function detectorError(): string {
  return loadError;
}

export function onDetectorProgress(cb: (p: DetectorProgress) => void): () => void {
  listeners.add(cb);
  cb(lastProgress);
  return () => {
    listeners.delete(cb);
  };
}

export async function ensureDetector(): Promise<boolean> {
  if (videoLm) {
    emit({ phase: "ready", loaded: TOTAL_BYTES, total: TOTAL_BYTES });
    return true;
  }
  if (failed) return false;
  if (!loading) loading = load();
  return loading;
}

function emit(p: DetectorProgress) {
  lastProgress = p;
  listeners.forEach((cb) => cb(p));
}

function asset(path: string): string {
  const base = import.meta.env.BASE_URL || "/";
  const root = base.endsWith("/") ? base : `${base}/`;
  return `${root}${path.replace(/^\//, "")}`;
}

function withTimeout<T>(p: Promise<T>, ms: number, msg: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = window.setTimeout(() => reject(new Error(msg)), ms);
    p.then(
      (v) => {
        window.clearTimeout(t);
        resolve(v);
      },
      (e) => {
        window.clearTimeout(t);
        reject(e);
      },
    );
  });
}

async function prefetch(url: string, expected: number, baseLoaded: number): Promise<boolean> {
  try {
    const res = await fetch(url, { cache: "force-cache" });
    if (!res.ok || !res.body) return false;
    const reader = res.body.getReader();
    let got = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      got += value.byteLength;
      emit({
        phase: "download",
        loaded: Math.min(TOTAL_BYTES, baseLoaded + got),
        total: TOTAL_BYTES,
      });
    }
    return got > 0 || expected === 0;
  } catch {
    return false;
  }
}

async function filesetFrom(mod: VisionMod): Promise<Fileset> {
  if (fileset) return fileset;
  const local = asset("mediapipe/wasm").replace(/\/$/, "");
  const roots = WASM_ROOTS.map((root) => root || local);
  const taskUrl = asset("mediapipe/face_landmarker.task");
  let last = "";
  for (const root of roots) {
    emit({ phase: "download", loaded: 0, total: TOTAL_BYTES });
    const jsBudget = root.includes("://") ? 8000 : 20000;
    const jsOk = await withTimeout(
      prefetch(`${root}/vision_wasm_internal.js`, WASM_JS_BYTES, 0),
      jsBudget,
      "脚本超时",
    ).catch(() => false);
    if (!jsOk) {
      last = `${root} 脚本不可用`;
      continue;
    }
    const wasmOk = await prefetch(`${root}/vision_wasm_internal.wasm`, WASM_BYTES, WASM_JS_BYTES);
    if (!wasmOk) {
      last = `${root} 运算库不可用`;
      continue;
    }
    await prefetch(taskUrl, TASK_BYTES, WASM_JS_BYTES + WASM_BYTES);
    try {
      emit({ phase: "init", loaded: TOTAL_BYTES, total: TOTAL_BYTES });
      fileset = await withTimeout(
        mod.FilesetResolver.forVisionTasks(root),
        20000,
        "人脸运算库初始化超时",
      );
      return fileset;
    } catch (e) {
      last = e instanceof Error ? e.message : String(e);
    }
  }
  throw new Error(last || "人脸运算库加载失败");
}

async function createLandmarker(runningMode: "VIDEO" | "IMAGE"): Promise<Landmarker> {
  if (!visionMod || !fileset) throw new Error("人脸运算库还没准备好");
  return visionMod.FaceLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: asset("mediapipe/face_landmarker.task") },
    runningMode,
    numFaces: 2,
  });
}

async function load(): Promise<boolean> {
  try {
    emit({ phase: "download", loaded: 0, total: TOTAL_BYTES });
    visionMod = await import("@mediapipe/tasks-vision");
    await filesetFrom(visionMod);
    emit({ phase: "init", loaded: TOTAL_BYTES, total: TOTAL_BYTES });
    videoLm = await createLandmarker("VIDEO");
    setMeshEdges(visionMod.FaceLandmarker.FACE_LANDMARKS_TESSELATION ?? []);
    emit({ phase: "ready", loaded: TOTAL_BYTES, total: TOTAL_BYTES });
    return true;
  } catch (e) {
    failed = true;
    loadError = e instanceof Error ? e.message : "人脸模型加载失败";
    videoLm = null;
    fileset = null;
    emit({ phase: "failed", loaded: lastProgress.loaded, total: TOTAL_BYTES, error: loadError });
    return false;
  }
}

async function ensureImageLandmarker(): Promise<boolean> {
  if (!(await ensureDetector())) return false;
  if (imageLm) return true;
  if (!imageLoading) {
    imageLoading = createLandmarker("IMAGE")
      .then((lm) => {
        imageLm = lm;
        return true;
      })
      .catch(() => {
        imageLoading = null;
        return false;
      });
  }
  return imageLoading;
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
  if (!(await ensureImageLandmarker()) || !imageLm) {
    return { count: 0, box: null, landmarks: null, yaw: null };
  }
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
