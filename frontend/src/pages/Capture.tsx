import { useEffect, useRef, useState } from "react";
import { detectFace, ensureDetector } from "../lib/face";
import { analyzeFrame, snapshotJpeg } from "../lib/quality";
import { submitObserve } from "../lib/api";
import type { QualityReading, Report } from "../types";

type Props = { onReport: (report: Report) => void; onBack: () => void };

export function Capture({ onReport, onBack }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [quality, setQuality] = useState<QualityReading | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [manual, setManual] = useState(false);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [detectorReady, setDetectorReady] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: number | undefined;
    let dead = false;

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: facing },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
        });
        const video = videoRef.current;
        if (!video || dead) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        video.srcObject = stream;
        await video.play();
        const ok = await ensureDetector();
        if (!dead) setDetectorReady(ok);
        const tick = () => {
          if (dead || !videoRef.current) return;
          const det = detectFace(videoRef.current);
          const useBox = det.count === 1 ? det.box : null;
          const q = analyzeFrame(videoRef.current, useBox, ok);
          if (det.count > 1) q.notes = ["画面里超过一张脸", ...q.notes];
          if (det.count > 1) q.ok = false;
          q.faceCount = ok ? det.count : null;
          setQuality({ ...q });
        };
        tick();
        timer = window.setInterval(tick, 220);
      } catch {
        setErr("打不开摄像头。请允许权限后重试。加到主屏幕后是否要重新授权，以这台手机实测为准。");
      }
    }
    start();
    return () => {
      dead = true;
      if (timer) window.clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [facing]);

  const canShoot =
    Boolean(quality) &&
    !busy &&
    quality!.ok &&
    (detectorReady || manual) &&
    (quality!.faceCount === null || quality!.faceCount === 1);

  async function shoot() {
    const video = videoRef.current;
    if (!video || !quality) return;
    setBusy(true);
    setErr("");
    try {
      const blob = await snapshotJpeg(video);
      const report = await submitObserve(blob, { ...quality, ok: true });
      onReport(report);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "提交失败");
    } finally {
      setBusy(false);
    }
  }

  const q = quality;
  return (
    <div>
      <div className="shell" style={{ paddingBottom: 8, paddingTop: 12 }}>
        <div className="kicker">单张正脸</div>
        <h1 style={{ fontSize: 22, margin: "4px 0 6px" }}>把脸放进取景框</h1>
        <p className="lede" style={{ marginBottom: 8, fontSize: 13 }}>
          素颜、均匀光、摘眼镜、拨刘海、关美颜。质检查轨道实值和脸部像素。
        </p>
      </div>
      <div className="capture">
        <video ref={videoRef} playsInline muted autoPlay />
        <svg className="overlay" viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs>
            <mask id="hole">
              <rect width="100" height="100" fill="white" />
              <ellipse cx="50" cy="46" rx="28" ry="36" fill="black" />
            </mask>
          </defs>
          <rect width="100" height="100" fill="rgba(12,16,18,0.45)" mask="url(#hole)" />
          <ellipse cx="50" cy="46" rx="28" ry="36" fill="none" stroke="#9ad0c8" strokeWidth="0.6" />
        </svg>
        {q && (
          <div className="hud">
            <div>
              画面 <b>{q.trackWidth}×{q.trackHeight}</b>（轨道实值）
            </div>
            <div>
              脸宽 {q.faceWidthPx ?? "—"} px · 人数 {q.faceCount ?? "未检"}
            </div>
            <div className={q.ok ? "" : "bad"}>
              清晰 {q.sharpness.toFixed(0)} · 亮度 {q.luma.toFixed(0)} · 左右差 {q.lumaDelta.toFixed(0)}
            </div>
          </div>
        )}
        {q && q.notes.length > 0 && (
          <div className="notes">
            {q.notes.map((n) => (
              <div key={n}>{n}</div>
            ))}
          </div>
        )}
        {!detectorReady && (
          <label className="align-check">
            <input type="checkbox" checked={manual} onChange={(e) => setManual(e.target.checked)} />{" "}
            人脸检测未就绪：我已正对镜头，脸在取景框内。
          </label>
        )}
        <div className="shutter-wrap">
          <button className="shutter" disabled={!canShoot} onClick={shoot}>
            {busy ? "生成观察…" : "拍摄正脸"}
          </button>
        </div>
      </div>
      <div className="shell" style={{ paddingTop: 12 }}>
        {err && <p className="error">{err}</p>}
        <button className="btn-ghost" onClick={() => setFacing(facing === "user" ? "environment" : "user")}>
          切换镜头（当前 {facing === "user" ? "前置" : "后置"}）
        </button>
        <div style={{ height: 8 }} />
        <button className="btn-ghost" onClick={onBack}>
          返回说明
        </button>
      </div>
    </div>
  );
}


