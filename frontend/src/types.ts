export type CardStatus = "observed" | "cannot_judge";

export type ObservationCard = {
  id: string;
  title: string;
  status: CardStatus;
  seen: string;
  limits: string;
  region: string;
  visibility: "low" | "mid" | "high" | null;
};

export type Report = {
  mode: string;
  version: string;
  disclaimer: string;
  adult_only: string;
  session_only: boolean;
  stores_original_image: boolean;
  summary: string;
  photoUrl?: string;
  photoMirrored?: boolean;
  landmarks?: { x: number; y: number }[];
  care: string;
  capture: Record<string, unknown>;
  cards: ObservationCard[];
  education: { id: string; title: string; body: string }[];
  clinic: { title: string; body: string };
  privacy_summary: { sends_to_facepp_now: boolean; session_only_report: boolean };
  provider?: string;
  provider_note?: string;
};

export type PrivacyDoc = {
  title: string;
  adult_only: boolean;
  session_only_report: boolean;
  stores_original_image: boolean;
  sends_to_facepp_now: boolean;
  items: { who: string; purpose: string; retain: string; withdraw: string }[];
  also_check: string[];
  pipL_note: string;
};

export type QualityReading = {
  trackWidth: number;
  trackHeight: number;
  faceWidthPx: number | null;
  faceCount: number | null;
  faceFill: number | null;
  sharpness: number;
  luma: number;
  lumaDelta: number;
  detectorReady: boolean;
  notes: string[];
  ok: boolean;
};
