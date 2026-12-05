import type { FaceBox } from "./quality";

export type Pt = { x: number; y: number };

export const OVAL = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378,
  400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21,
  54, 103, 67, 109,
];
const LEFT_EYE = [33, 160, 158, 133, 153, 144];
const RIGHT_EYE = [263, 387, 385, 362, 380, 373];
const LIPS = [61, 185, 40, 37, 0, 267, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146];
const IRIS = [468, 469, 470, 471, 472, 473, 474, 475, 476, 477];

let MESH = new Uint16Array(0);

export function setMeshEdges(edges: { start: number; end: number }[]): void {
  const pairs: number[] = [];
  for (const e of edges) {
    if (e.start < 468 && e.end < 468) {
      pairs.push(e.start, e.end);
    }
  }
  MESH = new Uint16Array(pairs);
}

export const REGION_IDX = {
  forehead: [10, 67, 109, 108, 151, 337, 338, 297],
  nose: [1, 2, 4, 5, 6, 19, 94, 51, 281],
  leftCheek: [50, 101, 118, 205, 36, 49, 123],
  rightCheek: [280, 330, 347, 425, 266, 279, 352],
};

export function mapPoint(
  nx: number,
  ny: number,
  videoW: number,
  videoH: number,
  viewW: number,
  viewH: number,
  mirror: boolean,
): Pt {
  const scale = Math.max(viewW / videoW, viewH / videoH);
  const dx = (viewW - videoW * scale) / 2;
  const dy = (viewH - videoH * scale) / 2;
  let x = nx * videoW * scale + dx;
  const y = ny * videoH * scale + dy;
  if (mirror) x = viewW - x;
  return { x, y };
}

function poly(ctx: CanvasRenderingContext2D, pts: Pt[], close = true) {
  if (!pts.length) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  if (close) ctx.closePath();
}

export function fitCanvas(canvas: HTMLCanvasElement, viewW: number, viewH: number): CanvasRenderingContext2D | null {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const tw = Math.round(viewW * dpr);
  const th = Math.round(viewH * dpr);
  if (canvas.width !== tw || canvas.height !== th) {
    canvas.width = tw;
    canvas.height = th;
  }
  canvas.style.width = `${viewW}px`;
  canvas.style.height = `${viewH}px`;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

function reduceMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function bounds(pts: Pt[]): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY };
}

function corners(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  len: number,
  color: string,
) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y + len);
  ctx.lineTo(x, y);
  ctx.lineTo(x + len, y);
  ctx.moveTo(x + w - len, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + len);
  ctx.moveTo(x, y + h - len);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x + len, y + h);
  ctx.moveTo(x + w - len, y + h);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w, y + h - len);
  ctx.stroke();
}

function sweep(
  ctx: CanvasRenderingContext2D,
  clip: Pt[],
  now: number,
  locked: boolean,
) {
  if (now <= 0 || reduceMotion()) return;
  const { minX, minY, maxX, maxY } = bounds(clip);
  const period = locked ? 2200 : 1300;
  const y = minY + (maxY - minY) * ((now % period) / period);
  ctx.save();
  poly(ctx, clip);
  ctx.clip();
  const g = ctx.createLinearGradient(0, y - 22, 0, y + 22);
  const peak = locked ? "rgba(154, 216, 207, 0.5)" : "rgba(246, 241, 234, 0.42)";
  g.addColorStop(0, "rgba(154, 216, 207, 0)");
  g.addColorStop(0.5, peak);
  g.addColorStop(1, "rgba(154, 216, 207, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(minX - 10, y - 22, maxX - minX + 20, 44);
  ctx.strokeStyle = locked ? "rgba(154, 216, 207, 0.95)" : "rgba(246, 241, 234, 0.85)";
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(minX, y);
  ctx.lineTo(maxX, y);
  ctx.stroke();
  ctx.restore();
}

function drawMesh(ctx: CanvasRenderingContext2D, landmarks: Pt[], map: (p: Pt) => Pt, color: string) {
  if (MESH.length < 2) return;
  ctx.beginPath();
  for (let i = 0; i < MESH.length; i += 2) {
    const a = landmarks[MESH[i]];
    const b = landmarks[MESH[i + 1]];
    if (!a || !b) continue;
    const p = map(a);
    const q = map(b);
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.55;
  ctx.stroke();
}

function hunt(ctx: CanvasRenderingContext2D, viewW: number, viewH: number, now: number) {
  const cx = viewW / 2;
  const cy = viewH * 0.44;
  const w = Math.min(viewW * 0.62, 280);
  const h = w * 1.28;
  const pulse = reduceMotion() ? 1 : 1 + 0.035 * Math.sin(now / 200);
  const bw = w * pulse;
  const bh = h * pulse;
  const x = cx - bw / 2;
  const y = cy - bh / 2;
  ctx.fillStyle = "rgba(16, 22, 24, 0.28)";
  ctx.fillRect(0, 0, viewW, viewH);
  corners(ctx, x, y, bw, bh, 22, "rgba(246, 241, 234, 0.78)");
  ctx.strokeStyle = "rgba(246, 241, 234, 0.18)";
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 10, y + 10, bw - 20, bh - 20);
  sweep(
    ctx,
    [
      { x, y },
      { x: x + bw, y },
      { x: x + bw, y: y + bh },
      { x, y: y + bh },
    ],
    now || 1,
    false,
  );
}

export function drawTrack(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  videoW: number,
  videoH: number,
  mirror: boolean,
  landmarks: Pt[] | null,
  locked: boolean,
  now = 0,
): void {
  ctx.clearRect(0, 0, viewW, viewH);
  const map = (p: Pt) => mapPoint(p.x, p.y, videoW, videoH, viewW, viewH, mirror);

  if (!landmarks || landmarks.length < 400) {
    hunt(ctx, viewW, viewH, now);
    return;
  }

  const oval = OVAL.map((i) => map(landmarks[i]));
  ctx.fillStyle = "rgba(16, 22, 24, 0.32)";
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  poly(ctx, oval);
  ctx.fill();
  ctx.restore();

  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  drawMesh(
    ctx,
    landmarks,
    map,
    locked ? "rgba(154, 216, 207, 0.55)" : "rgba(246, 241, 234, 0.38)",
  );

  ctx.strokeStyle = locked ? "#9ad8cf" : "rgba(246, 241, 234, 0.9)";
  ctx.lineWidth = locked ? 2.2 : 1.5;
  ctx.shadowColor = locked ? "rgba(154, 216, 207, 0.45)" : "transparent";
  ctx.shadowBlur = locked ? 6 : 0;
  poly(ctx, oval);
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.lineWidth = 1.5;
  ctx.strokeStyle = locked ? "#d7f4ef" : "rgba(246, 241, 234, 0.92)";
  poly(ctx, LEFT_EYE.map((i) => map(landmarks[i])));
  ctx.stroke();
  poly(ctx, RIGHT_EYE.map((i) => map(landmarks[i])));
  ctx.stroke();
  poly(ctx, LIPS.map((i) => map(landmarks[i])));
  ctx.stroke();

  if (landmarks.length >= 478) {
    ctx.lineWidth = 1.1;
    poly(ctx, IRIS.slice(0, 5).map((i) => map(landmarks[i])));
    ctx.stroke();
    poly(ctx, IRIS.slice(5).map((i) => map(landmarks[i])));
    ctx.stroke();
  }

  const dots = [1, 4, 33, 263, 61, 291, 13];
  ctx.fillStyle = locked ? "#9ad8cf" : "#f6f1ea";
  for (const i of dots) {
    const p = map(landmarks[i]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  const box = bounds(oval);
  const pad = 10;
  corners(
    ctx,
    box.minX - pad,
    box.minY - pad,
    box.maxX - box.minX + pad * 2,
    box.maxY - box.minY + pad * 2,
    18,
    locked ? "#9ad8cf" : "rgba(246, 241, 234, 0.75)",
  );
  sweep(ctx, oval, now, locked);

  if (locked) {
    ctx.font = "12px sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#e8f6f3";
    const tags: [string, number][] = [
      ["额", 10],
      ["鼻", 4],
      ["颊", 50],
      ["颊", 280],
    ];
    for (const [label, i] of tags) {
      const p = map(landmarks[i]);
      ctx.fillText(label, p.x, p.y - 10);
    }
  }
}

export function boxFromLandmarks(landmarks: Pt[], width: number, height: number): FaceBox {
  let minX = 1;
  let minY = 1;
  let maxX = 0;
  let maxY = 0;
  for (const p of landmarks) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return {
    x: minX * width,
    y: minY * height,
    width: (maxX - minX) * width,
    height: (maxY - minY) * height,
  };
}

export function yawFrom(landmarks: Pt[]): number {
  const L = landmarks[33];
  const R = landmarks[263];
  const N = landmarks[1];
  if (!L || !R || !N) return 0;
  const eyeW = Math.abs(R.x - L.x) || 1e-6;
  return (N.x - (L.x + R.x) / 2) / eyeW;
}

export function regionBox(landmarks: Pt[], indices: number[], w: number, h: number, pad = 0.12) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const i of indices) {
    const p = landmarks[i];
    if (!p) continue;
    const x = p.x * w;
    const y = p.y * h;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  const bw = Math.max(8, maxX - minX);
  const bh = Math.max(8, maxY - minY);
  return {
    x0: Math.max(0, minX - bw * pad),
    y0: Math.max(0, minY - bh * pad),
    x1: Math.min(w, maxX + bw * pad),
    y1: Math.min(h, maxY + bh * pad),
  };
}
