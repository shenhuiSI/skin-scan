import type { PrivacyDoc, Report } from "../types";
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

export async function fetchDemoReport(): Promise<Report> {
  return staticReport();
}
