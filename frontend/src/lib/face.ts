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

let visionMod: VisionMod | null = null;
let fileset: Fileset | null = null;
let videoLm: Landmarker | null = null;
let imageLm: Landmarker | null = null;
let failed = false;
let loadError = "";
let loading: Promise<boolean> | null = null;
let imageLoading: Promise<boolean> | null = null;
let lastTs = 0;

export type FaceHit = {
  count: number;
  box: FaceBox | null;
  landmarks: Pt[] | null;
  yaw: number | null;
};

export function isDetectorReady(): boolean {
  return Boolean(videoLm);
}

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

async function reachable(url: string, ms: number): Promise<boolean> {
  try {
    const res = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(ms) });
    if (res.ok) return true;
  } catch {
    /* GitHub Pages supports HEAD; some CDNs do not. */
  }
  try {
    const res = await fetch(url, { method: "GET", signal: AbortSignal.timeout(ms) });
    return res.ok;
  } catch {
    return false;
  }
}

async function filesetFrom(mod: VisionMod): Promise<Fileset> {
  if (fileset) return fileset;
  const bases = [
    { root: asset("mediapipe/wasm").replace(/\/$/, ""), probeMs: 8000, buildMs: 60000 },
    {
      root: "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.17/wasm",
      probeMs: 4000,
      buildMs: 8000,
    },
    {
      root: "https://unpkg.com/@mediapipe/tasks-vision@0.10.17/wasm",
      probeMs: 4000,
      buildMs: 8000,
    },
    {
      root: "https://cdn.npmmirror.com/packages/@mediapipe/tasks-vision/0.10.17/files/wasm",
      probeMs: 4000,
      buildMs: 8000,
    },
  ];
  let last = "";
  for (const base of bases) {
    if (!(await reachable(`${base.root}/vision_wasm_internal.js`, base.probeMs))) {
      last = `${base.root} 不可用`;
      continue;
    }
    try {
      fileset = await withTimeout(
        mod.FilesetResolver.forVisionTasks(base.root),
        base.buildMs,
        "人脸运算库加载超时",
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
    visionMod = await import("@mediapipe/tasks-vision");
    await filesetFrom(visionMod);
    videoLm = await createLandmarker("VIDEO");
    setMeshEdges(visionMod.FaceLandmarker.FACE_LANDMARKS_TESSELATION ?? []);
    return true;
  } catch (e) {
    failed = true;
    loadError = e instanceof Error ? e.message : "人脸模型加载失败";
    videoLm = null;
    fileset = null;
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
