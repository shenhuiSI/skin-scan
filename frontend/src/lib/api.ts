import type { PrivacyDoc, QualityReading, Report } from "../types";
import { STATIC_PRIVACY, staticReport } from "./fixture";

function api(path: string): string {
  const base = import.meta.env.BASE_URL || "/";
  const root = base.endsWith("/") ? base : `${base}/`;
  return `${root}${path.replace(/^\//, "")}`;
}

async function liveGet<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(api(path));
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchPrivacy(): Promise<PrivacyDoc> {
  return (await liveGet<PrivacyDoc>("/api/privacy")) ?? STATIC_PRIVACY;
}

export async function fetchHealth(): Promise<{ mode: string; version: string }> {
  return (
    (await liveGet<{ mode: string; version: string }>("/api/health")) ?? {
      mode: "mock",
      version: "0.1.0-mock",
    }
  );
}

export async function fetchDemoReport(): Promise<Report> {
  return (await liveGet<Report>("/api/demo-report")) ?? staticReport();
}

export async function submitObserve(blob: Blob, quality: QualityReading): Promise<Report> {
  const health = await liveGet<{ mode: string }>("/api/health");
  if (!health) {
    return staticReport(quality);
  }
  const capture = {
    quality_ok: quality.ok,
    face_width_px: quality.faceWidthPx,
    face_count: quality.faceCount,
    sharpness: Math.round(quality.sharpness * 10) / 10,
    lighting: {
      luma: Math.round(quality.luma),
      luma_delta: Math.round(quality.lumaDelta),
    },
    track_width: quality.trackWidth,
    track_height: quality.trackHeight,
    quality_notes: quality.notes,
    yaw_hint: null,
  };
  const body = new FormData();
  body.append("photo", blob, "face.jpg");
  body.append("capture", JSON.stringify(capture));
  const res = await fetch(api("/api/observe"), { method: "POST", body });
  if (!res.ok) {
    let detail = "观察失败";
    try {
      const err = await res.json();
      detail = err.detail || detail;
    } catch {
      /* keep */
    }
    throw new Error(detail);
  }
  return res.json();
}
