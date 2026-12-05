import type { ObservationCard, QualityReading, Report } from "../types";
import { ADULT_ONLY, CARE, CARDS, CLINIC, DISCLAIMER, EDUCATION, ORDER, type Grade } from "./copy";
import { detectStill } from "./face";
import { REGION_IDX, regionBox, type Pt } from "./overlay";
import type { FaceBox } from "./quality";

type Why = "face" | "small" | "blur" | "skin" | "light" | "default";

function grayAt(data: Uint8ClampedArray, i: number): number {
  return 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
}

function blur5(src: Float32Array, w: number, h: number): Float32Array {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      let n = 0;
      for (let k = -2; k <= 2; k++) {
        const xx = Math.min(w - 1, Math.max(0, x + k));
        s += src[y * w + xx];
        n += 1;
      }
      tmp[y * w + x] = s / n;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      let n = 0;
      for (let k = -2; k <= 2; k++) {
        const yy = Math.min(h - 1, Math.max(0, y + k));
        s += tmp[yy * w + x];
        n += 1;
      }
      out[y * w + x] = s / n;
    }
  }
  return out;
}

function inUnit(x: number, y: number, box: { x0: number; y0: number; x1: number; y1: number }): boolean {
  return x >= box.x0 && x < box.x1 && y >= box.y0 && y < box.y1;
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const a = values.slice().sort((m, n) => m - n);
  return a[Math.floor(a.length / 2)];
}

function blobToCanvas(blob: Blob): Promise<HTMLCanvasElement> {
  return createImageBitmap(blob).then((bmp) => {
    const canvas = document.createElement("canvas");
    canvas.width = bmp.width;
    canvas.height = bmp.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      bmp.close();
      throw new Error("无法读取照片");
    }
    ctx.drawImage(bmp, 0, 0);
    bmp.close();
    return canvas;
  });
}

function gradeFrom(score: number, a: number, b: number): Exclude<Grade, "cannot_judge"> {
  if (score < a) return "low";
  if (score < b) return "mid";
  return "high";
}

function card(id: string, grade: Grade, why: Why, note = ""): ObservationCard {
  const spec = CARDS[id];
  const unclear = spec.unclear[why] || spec.unclear.default;
  return {
    id,
    title: spec.title,
    region: spec.region,
    status: grade === "cannot_judge" ? "cannot_judge" : "observed",
    visibility: grade === "cannot_judge" ? null : grade,
    seen:
      grade === "cannot_judge"
        ? "本次无法判断"
        : spec.seen[grade] + note,
    limits: grade === "cannot_judge" ? unclear : spec.limits,
  };
}

export async function buildOnDeviceReport(
  blob: Blob,
  quality: QualityReading,
  box: FaceBox | null,
  photoUrl: string,
  mirrored = true,
  landmarks: Pt[] | null = null,
): Promise<Report> {
  const canvas = await blobToCanvas(blob);
  let face = box;
  let mesh = landmarks;
  if (!face || !mesh) {
    const detected = await detectStill(canvas);
    face = face ?? detected.box;
    mesh = mesh ?? detected.landmarks;
  }
  const cards = observeCanvas(canvas, face, quality, mesh);
  const seen = cards.filter((c) => c.status === "observed").length;
  const miss = cards.length - seen;
  const summary =
    seen === 0
      ? "这张照片条件不够，四项都无法判断。换个均匀的光，正对镜头再拍一次。"
      : `这张照片里，${seen} 项能看见，${miss} 项这次看不清。`;

  return {
    mode: "on-device",
    version: "0.3.0",
    disclaimer: DISCLAIMER,
    adult_only: ADULT_ONLY,
    session_only: true,
    stores_original_image: false,
    summary,
    photoUrl,
    photoMirrored: mirrored,
    landmarks: mesh ?? undefined,
    care: CARE,
    capture: {
      width: canvas.width,
      height: canvas.height,
      face_width_px: face?.width ?? quality.faceWidthPx,
      quality_ok: quality.ok,
      quality_notes: quality.notes,
    },
    cards,
    education: EDUCATION,
    clinic: CLINIC,
    privacy_summary: { sends_to_facepp_now: false, session_only_report: true },
    provider: "on-device",
    provider_note: "用五官网格锁住这张正脸，在这台手机里观察，照片没有上传。",
  };
}

export function observeCanvas(
  canvas: HTMLCanvasElement,
  box: FaceBox | null,
  quality: QualityReading,
  landmarks: Pt[] | null = null,
): ObservationCard[] {
  const unclearAll = (why: Why) => ORDER.map((id) => card(id, "cannot_judge", why));
  if (!box || box.width < 8 || box.height < 8) return unclearAll("face");

  const pad = 0.08;
  const x = Math.max(0, Math.floor(box.x - box.width * pad));
  const y = Math.max(0, Math.floor(box.y - box.height * pad));
  const w = Math.min(canvas.width - x, Math.ceil(box.width * (1 + pad * 2)));
  const h = Math.min(canvas.height - y, Math.ceil(box.height * (1 + pad * 2)));
  if (w < 80 || h < 80) return unclearAll("small");

  const crop = document.createElement("canvas");
  const scale = 280 / Math.max(w, h);
  crop.width = Math.max(32, Math.round(w * scale));
  crop.height = Math.max(32, Math.round(h * scale));
  const ctx = crop.getContext("2d", { willReadFrequently: true });
  if (!ctx) return unclearAll("default");
  ctx.drawImage(canvas, x, y, w, h, 0, 0, crop.width, crop.height);
  const img = ctx.getImageData(0, 0, crop.width, crop.height);
  const { data } = img;
  const cw = crop.width;
  const ch = crop.height;
  const n = cw * ch;

  const samples: number[] = [];
  for (let i = 0; i < data.length; i += 16) samples.push(grayAt(data, i));
  const midY = median(samples);

  const skin = new Uint8Array(n);
  let skinCount = 0;
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const yv = grayAt(data, i);
    const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
    const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
    const near = Math.abs(yv - midY) < 70;
    const chroma = cb > 70 && cb < 140 && cr > 125 && cr < 185;
    const notWhite = yv < 245 && r + g + b < 740;
    const notBlack = yv > 35;
    if (near && chroma && notWhite && notBlack) {
      skin[p] = 1;
      skinCount += 1;
    }
  }
  const skinFrac = skinCount / n;
  if (skinFrac < 0.18) return unclearAll("skin");

  const gray = new Float32Array(n);
  for (let p = 0, i = 0; p < n; p++, i += 4) gray[p] = grayAt(data, i);
  const blurred = blur5(gray, cw, ch);

  let tzone = { x0: 0.36, y0: 0.32, x1: 0.64, y1: 0.7 };
  let forehead = { x0: 0.28, y0: 0.08, x1: 0.72, y1: 0.28 };
  let left = { x0: 0.1, y0: 0.38, x1: 0.38, y1: 0.74 };
  let right = { x0: 0.62, y0: 0.38, x1: 0.9, y1: 0.74 };
  if (landmarks && landmarks.length > 300) {
    const toCrop = (rect: { x0: number; y0: number; x1: number; y1: number }) => ({
      x0: (rect.x0 - x) / w,
      y0: (rect.y0 - y) / h,
      x1: (rect.x1 - x) / w,
      y1: (rect.y1 - y) / h,
    });
    tzone = toCrop(regionBox(landmarks, REGION_IDX.nose, canvas.width, canvas.height));
    forehead = toCrop(regionBox(landmarks, REGION_IDX.forehead, canvas.width, canvas.height));
    left = toCrop(regionBox(landmarks, REGION_IDX.leftCheek, canvas.width, canvas.height));
    right = toCrop(regionBox(landmarks, REGION_IDX.rightCheek, canvas.width, canvas.height));
  }

  const acc = {
    tHf: 0,
    tN: 0,
    fHf: 0,
    fN: 0,
    cheekLap: 0,
    cheekN: 0,
    leftL: [] as number[],
    rightL: [] as number[],
    foreL: [] as number[],
    tA: 0,
    tAn: 0,
    fA: 0,
    fAn: 0,
    allA: 0,
    allAn: 0,
  };

  for (let py = 1; py < ch - 1; py++) {
    for (let px = 1; px < cw - 1; px++) {
      const p = py * cw + px;
      if (!skin[p]) continue;
      const u = px / cw;
      const v = py / ch;
      const hf = Math.abs(gray[p] - blurred[p]);
      const lap =
        Math.abs(
          4 * gray[p] - gray[p - 1] - gray[p + 1] - gray[p - cw] - gray[p + cw],
        );
      const i = p * 4;
      const a = data[i] - (data[i + 1] + data[i + 2]) / 2;
      acc.allA += a;
      acc.allAn += 1;

      if (inUnit(u, v, tzone)) {
        acc.tHf += hf;
        acc.tN += 1;
        acc.tA += a;
        acc.tAn += 1;
      }
      if (inUnit(u, v, forehead)) {
        acc.fHf += hf;
        acc.fN += 1;
        acc.fA += a;
        acc.fAn += 1;
        acc.foreL.push(gray[p]);
      }
      if (inUnit(u, v, left) || inUnit(u, v, right)) {
        acc.cheekLap += lap;
        acc.cheekN += 1;
      }
      if (inUnit(u, v, left)) acc.leftL.push(gray[p]);
      if (inUnit(u, v, right)) acc.rightL.push(gray[p]);
    }
  }

  const tHf = acc.tN ? acc.tHf / acc.tN : 0;
  const cheekLap = acc.cheekN ? acc.cheekLap / acc.cheekN : 0;
  const leftM = median(acc.leftL);
  const rightM = median(acc.rightL);
  const foreM = median(acc.foreL);
  const sideDelta = Math.abs(leftM - rightM);
  const cheekVsFore = Math.abs((leftM + rightM) / 2 - foreM);
  const tone = Math.max(sideDelta, cheekVsFore * 0.65);
  const localA = acc.tAn ? acc.tA / acc.tAn : 0;
  const foreA = acc.fAn ? acc.fA / acc.fAn : 0;
  const allA = acc.allAn ? acc.allA / acc.allAn : 0;
  const redDelta = localA - foreA;

  const small = (quality.faceWidthPx ?? box.width) < 200;
  const blur = quality.sharpness < 14;
  const splitLight = quality.lumaDelta > 30;

  const poreWhy: Why = !acc.tN ? "skin" : small ? "small" : blur ? "blur" : "default";
  const texWhy: Why = !acc.cheekN ? "skin" : small ? "small" : blur ? "blur" : "default";
  const toneWhy: Why = acc.leftL.length < 40 || acc.rightL.length < 40 ? "skin" : splitLight ? "light" : "default";
  const redWhy: Why = acc.tAn < 40 || acc.fAn < 20 ? "skin" : Math.abs(allA) > 42 && Math.abs(redDelta) < 6 ? "light" : "default";

  const poreGrade: Grade = poreWhy !== "default" ? "cannot_judge" : gradeFrom(tHf, 2.8, 6.2);
  const texGrade: Grade = texWhy !== "default" ? "cannot_judge" : gradeFrom(cheekLap, 9, 22);
  const toneGrade: Grade = toneWhy !== "default" ? "cannot_judge" : gradeFrom(tone, 7, 14);
  const redGrade: Grade = redWhy !== "default" ? "cannot_judge" : gradeFrom(Math.max(0, redDelta), 6, 14);

  let toneNote = "";
  if (toneGrade !== "cannot_judge") {
    if (leftM - rightM > 7) toneNote = "这张图里左侧脸颊看起来更深一点。";
    else if (rightM - leftM > 7) toneNote = "这张图里右侧脸颊看起来更深一点。";
  }

  return [
    card("pore_visibility", poreGrade, poreWhy),
    card("texture_visibility", texGrade, texWhy),
    card("local_uneven_tone", toneGrade, toneWhy, toneNote),
    card("local_redness", redGrade, redWhy),
  ];
}
