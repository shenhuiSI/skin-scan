import { useEffect, useRef, useState } from "react";
import { detectFace, detectStill, ensureDetector } from "../lib/face";
import { buildOnDeviceReport } from "../lib/observe";
import { analyzeFrame, analyzeSource, snapshotJpeg, type FaceBox } from "../lib/quality";
import type { QualityReading, Report } from "../types";

type Props = {
  onReport: (report: Report) => void;
  onBack: () => void;
};

export function Capture({ onReport, onBack }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<FaceBox | null>(null);
  const [quality, setQuality] = useState<QualityReading | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [detectorReady, setDetectorReady] = useState(false);
  const [hint, setHint] = useState("正对镜头，把脸放进圈里");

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
          boxRef.current = useBox;
          const q = analyzeFrame(videoRef.current, useBox, ok);
          if (det.count > 1) {
            q.notes = ["画面里只能有一张脸", ...q.notes];
            q.ok = false;
          }
          q.faceCount = ok ? det.count : null;
          setQuality({ ...q });
          setHint(q.ok ? "可以拍了" : q.notes[0] || "把脸放进圈里");
        };
        tick();
        timer = window.setInterval(tick, 220);
      } catch {
        setErr("打不开摄像头。请允许权限，或改从相册选一张正脸。");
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
    detectorReady &&
    quality!.faceCount === 1;

  async function finish(blob: Blob, q: QualityReading, box: FaceBox | null, mirrored: boolean) {
    const photoUrl = URL.createObjectURL(blob);
    try {
      const report = await buildOnDeviceReport(blob, q, box, photoUrl, mirrored);
      onReport(report);
    } catch (e) {
      URL.revokeObjectURL(photoUrl);
      throw e;
    }
  }

  async function shoot() {
    const video = videoRef.current;
    if (!video || !quality) return;
    setBusy(true);
    setErr("");
    setHint("正在看这张照片");
    try {
      const blob = await snapshotJpeg(video);
      await finish(blob, { ...quality, ok: true }, boxRef.current, facing === "user");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "没能完成观察");
      setBusy(false);
    }
  }

  async function onAlbum(file: File) {
    setBusy(true);
    setErr("");
    setHint("正在看这张照片");
    try {
      const bmp = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      canvas.width = bmp.width;
      canvas.height = bmp.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("无法读取照片");
      ctx.drawImage(bmp, 0, 0);
      bmp.close();
      const detected = await detectStill(canvas);
      const q = analyzeSource(canvas, canvas.width, canvas.height, detected.box, true);
      if (detected.count !== 1) {
        setErr("这张照片里没有找到一张正脸。换一张正对镜头的素颜照。");
        setBusy(false);
        return;
      }
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("读取失败"))), "image/jpeg", 0.92);
      });
      await finish(blob, q, detected.box, false);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "这张照片读不了");
      setBusy(false);
    }
  }

  const q = quality;
  const front = facing === "user";

  return (
    <div className="stage">
      <video ref={videoRef} className={front ? "mirror" : ""} playsInline muted autoPlay />
      <svg className="oval" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        <defs>
          <mask id="hole">
            <rect width="100" height="100" fill="white" />
            <ellipse cx="50" cy="46" rx="28" ry="36" fill="black" />
          </mask>
        </defs>
        <rect width="100" height="100" fill="rgba(16, 22, 24, 0.5)" mask="url(#hole)" />
        <ellipse
          cx="50"
          cy="46"
          rx="28"
          ry="36"
          fill="none"
          className={q?.ok ? "rim ok" : "rim"}
        />
      </svg>

      <div className="stage-top">
        <button className="icon-btn" type="button" onClick={onBack} aria-label="返回">
          ←
        </button>
        <button
          className="icon-btn"
          type="button"
          onClick={() => setFacing(front ? "environment" : "user")}
          aria-label="切换镜头"
        >
          ↻
        </button>
      </div>

      <p className={`hint ${q?.ok ? "ready" : ""}`}>{busy ? "正在看这张照片" : hint}</p>

      <div className="stage-bottom">
        {err && <p className="error glass">{err}</p>}
        <button className="shutter" disabled={!canShoot} onClick={shoot} aria-label="拍摄">
          <span />
        </button>
        <button className="text-link light" type="button" onClick={() => fileRef.current?.click()}>
          从相册选一张正脸
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) onAlbum(file);
          }}
        />
      </div>
    </div>
  );
}
