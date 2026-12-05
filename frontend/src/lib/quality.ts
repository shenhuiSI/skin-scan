import type { QualityReading } from "../types";

/** Thresholds are starting points for the prototype, not published claims. */
export const THRESHOLD = {
  sharpnessMin: 14,
  lumaMin: 58,
  lumaMax: 205,
  lumaDeltaMax: 30,
  faceFillMin: 0.34,
  faceFillMax: 0.86,
  faceWidthPxMin: 200,
};

export type FaceBox = { x: number; y: number; width: number; height: number };

const scratch = document.createElement("canvas");
const scratchCtx = scratch.getContext("2d", { willReadFrequently: true });

function lumaAt(data: Uint8ClampedArray, i: number): number {
  return 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
}

function regionStats(
  data: Uint8ClampedArray,
  w: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): { mean: number; lapVar: number } {
  const gray: number[] = [];
  let sum = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const v = lumaAt(data, (y * w + x) * 4);
      gray.push(v);
      sum += v;
    }
  }
  const n = gray.length || 1;
  const mean = sum / n;
  const rw = x1 - x0;
  const rh = y1 - y0;
  let lapSum = 0;
  let lapSq = 0;
  let count = 0;
  for (let y = 1; y < rh - 1; y++) {
    for (let x = 1; x < rw - 1; x++) {
      const i = y * rw + x;
      const lap =
        4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - rw] - gray[i + rw];
      lapSum += lap;
      lapSq += lap * lap;
      count += 1;
    }
  }
  const mu = count ? lapSum / count : 0;
  const lapVar = count ? lapSq / count - mu * mu : 0;
  return { mean, lapVar };
}

export function analyzeFrame(
  video: HTMLVideoElement,
  box: FaceBox | null,
  detectorReady: boolean,
): QualityReading {
  const notes: string[] = [];
  const trackWidth = video.videoWidth || 0;
  const trackHeight = video.videoHeight || 0;
  if (!scratchCtx || trackWidth < 2) {
    return {
      trackWidth,
      trackHeight,
      faceWidthPx: null,
      faceCount: detectorReady ? 0 : null,
      faceFill: null,
      sharpness: 0,
      luma: 0,
      lumaDelta: 0,
      detectorReady,
      notes: ["还没有画面"],
      ok: false,
    };
  }

  const sampleW = 160;
  const sampleH = Math.max(2, Math.round((sampleW * trackHeight) / trackWidth));
  scratch.width = sampleW;
  scratch.height = sampleH;
  scratchCtx.drawImage(video, 0, 0, sampleW, sampleH);
  const img = scratchCtx.getImageData(0, 0, sampleW, sampleH);
  const mid = Math.floor(sampleW / 2);
  const insetX = Math.floor(sampleW * 0.22);
  const insetY = Math.floor(sampleH * 0.18);
  const left = regionStats(img.data, sampleW, insetX, insetY, mid, sampleH - insetY);
  const right = regionStats(img.data, sampleW, mid, insetY, sampleW - insetX, sampleH - insetY);
  const luma = (left.mean + right.mean) / 2;
  const lumaDelta = Math.abs(left.mean - right.mean);
  const sharpness = (left.lapVar + right.lapVar) / 2;

  let faceWidthPx: number | null = null;
  let faceFill: number | null = null;
  let faceCount: number | null = detectorReady ? 0 : null;

  if (box) {
    faceCount = 1;
    faceWidthPx = Math.round(box.width);
    faceFill = box.width / Math.min(trackWidth, trackHeight);
  }

  if (trackWidth && trackHeight) {
    if (trackWidth * trackHeight < 480 * 480) {
      notes.push(`画面偏小 ${trackWidth}×${trackHeight}（轨道实值，不是请求值）`);
    }
  }
  if (luma < THRESHOLD.lumaMin) notes.push("光线偏暗");
  if (luma > THRESHOLD.lumaMax) notes.push("画面偏亮、可能过曝");
  if (lumaDelta > THRESHOLD.lumaDeltaMax) notes.push("左右光线差较大，容易阴阳脸");
  if (sharpness < THRESHOLD.sharpnessMin) notes.push("画面偏糊，请停稳再拍");

  if (detectorReady) {
    if (!box) notes.push("没有检测到正脸，请把脸放进取景框");
    else {
      if (faceWidthPx !== null && faceWidthPx < THRESHOLD.faceWidthPxMin) {
        notes.push(`脸部有效宽度约 ${faceWidthPx}px，请靠近一点`);
      }
      if (faceFill !== null && faceFill < THRESHOLD.faceFillMin) notes.push("脸在画面里偏小");
      if (faceFill !== null && faceFill > THRESHOLD.faceFillMax) notes.push("脸太大，请稍退后");
      const cx = box.x + box.width / 2;
      const cy = box.y + box.height / 2;
      if (Math.abs(cx / trackWidth - 0.5) > 0.18 || Math.abs(cy / trackHeight - 0.48) > 0.18) {
        notes.push("请把脸放在取景框中间，正对镜头");
      }
    }
  } else {
    notes.push("人脸检测未加载，请自行把脸对齐取景框并正对镜头");
  }

  const lightingOk =
    luma >= THRESHOLD.lumaMin &&
    luma <= THRESHOLD.lumaMax &&
    lumaDelta <= THRESHOLD.lumaDeltaMax;
  const sharpOk = sharpness >= THRESHOLD.sharpnessMin;
  const faceOk = !detectorReady
    ? true
    : Boolean(
        box &&
          faceWidthPx !== null &&
          faceWidthPx >= THRESHOLD.faceWidthPxMin &&
          faceFill !== null &&
          faceFill >= THRESHOLD.faceFillMin &&
          faceFill <= THRESHOLD.faceFillMax,
      );

  return {
    trackWidth,
    trackHeight,
    faceWidthPx,
    faceCount,
    faceFill,
    sharpness,
    luma,
    lumaDelta,
    detectorReady,
    notes,
    ok: lightingOk && sharpOk && faceOk && trackWidth > 0,
  };
}

export function snapshotJpeg(video: HTMLVideoElement, quality = 0.92): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("无法截取画面"));
  ctx.drawImage(video, 0, 0);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("截取失败"))),
      "image/jpeg",
      quality,
    );
  });
}
