import { useEffect, useRef, useState } from "react";
import {
  detectFace,
  detectStill,
  detectorError,
  detectorFailed,
  ensureDetector,
  isDetectorReady,
} from "../lib/face";
import { buildOnDeviceReport } from "../lib/observe";
import { drawTrack, fitCanvas, type Pt } from "../lib/overlay";
import { analyzeFrame, analyzeSource, snapshotJpeg, type FaceBox } from "../lib/quality";
import type { QualityReading, Report } from "../types";

type Props = {
  onReport: (report: Report) => void;
  onBack: () => void;
};

export function Capture({ onReport, onBack }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<FaceBox | null>(null);
  const lmRef = useRef<Pt[] | null>(null);
  const [quality, setQuality] = useState<QualityReading | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [detectorReady, setDetectorReady] = useState(false);
  const [hint, setHint] = useState("正在加载人脸模型…");
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let dead = false;
    let lastUi = 0;
    let ready = false;

    async function start() {
      setHint(isDetectorReady() ? "正在打开摄像头" : "正在加载人脸识别，第一次需要几秒");
      const modelP = ensureDetector().then((ok) => {
        if (dead) return ok;
        ready = ok;
        setDetectorReady(ok);
        if (!ok) {
          setErr(detectorFailed() ? `人脸模型没加载到。${detectorError()}` : "人脸模型还没准备好。");
          setHint("模型失败，可改从相册选一张正脸");
        }
        return ok;
      });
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
        if (dead) return;

        const tick = (now: number) => {
          if (dead) return;
          raf = requestAnimationFrame(tick);
          const v = videoRef.current;
          const overlay = overlayRef.current;
          const stage = stageRef.current;
          if (!overlay || !stage) return;
          const viewW = stage.clientWidth;
          const viewH = stage.clientHeight;
          if (!v?.videoWidth) {
            const idle = fitCanvas(overlay, viewW, viewH);
            if (idle) drawTrack(idle, viewW, viewH, 720, 1280, true, null, false, now);
            if (now - lastUi > 100) {
              lastUi = now;
              setHint(ready ? "正在打开摄像头" : "正在加载人脸识别，第一次需要几秒");
            }
            return;
          }
          const hit = ready ? detectFace(v) : { count: 0, box: null, landmarks: null, yaw: null };
          boxRef.current = hit.box;
          lmRef.current = hit.landmarks;
          const ctx = fitCanvas(overlay, viewW, viewH);
          const q = analyzeFrame(v, hit.box, ready);
          if (hit.count > 1) {
            q.notes = ["画面里只能有一张脸", ...q.notes];
            q.ok = false;
          }
          if (hit.yaw !== null && Math.abs(hit.yaw) > 0.16) {
            q.notes = ["请正对镜头，不要侧脸", ...q.notes];
            q.ok = false;
          }
          q.faceCount = ready ? hit.count : null;
          const ok = Boolean(q.ok && ready && hit.count === 1);
          if (ctx) {
            drawTrack(
              ctx,
              viewW,
              viewH,
              v.videoWidth,
              v.videoHeight,
              facing === "user",
              hit.landmarks,
              ok,
              now,
            );
          }
          if (now - lastUi > 100) {
            lastUi = now;
            setQuality({ ...q });
            setLocked(ok);
            setHint(
              !ready
                ? "正在加载人脸识别，第一次需要几秒"
                : ok
                  ? "五官已锁定，可以拍"
                  : hit.count === 0
                    ? "正在识别五官，请正对镜头"
                    : q.notes[0] || "把脸对正",
            );
          }
        };
        raf = requestAnimationFrame(tick);
        await modelP;
      } catch {
        if (dead) return;
        setErr("打不开摄像头。请允许权限，或改从相册选一张正脸。");
        setHint(ready ? "摄像头没打开，可以从相册选一张正脸" : "人脸识别还在加载，可先从相册选一张");
        void modelP.then((ok) => {
          if (dead) return;
          setHint(ok ? "摄像头没打开，可以从相册选一张正脸" : "人脸识别没加载到，可稍后重试或改用相册");
        });
        const idle = (now: number) => {
          if (dead) return;
          raf = requestAnimationFrame(idle);
          const overlay = overlayRef.current;
          const stage = stageRef.current;
          if (!overlay || !stage) return;
          const ctx = fitCanvas(overlay, stage.clientWidth, stage.clientHeight);
          if (ctx) {
            drawTrack(
              ctx,
              stage.clientWidth,
              stage.clientHeight,
              720,
              1280,
              true,
              null,
              false,
              now,
            );
          }
        };
        raf = requestAnimationFrame(idle);
      }
    }
    start();
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [facing]);

  const canShoot =
    Boolean(quality) && !busy && quality!.ok && detectorReady && quality!.faceCount === 1 && locked;

  async function finish(
    blob: Blob,
    q: QualityReading,
    box: FaceBox | null,
    landmarks: Pt[] | null,
    mirrored: boolean,
  ) {
    const photoUrl = URL.createObjectURL(blob);
    try {
      const report = await buildOnDeviceReport(blob, q, box, photoUrl, mirrored, landmarks);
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
    setHint("正在看这张脸上的毛孔和色泽");
    try {
      const blob = await snapshotJpeg(video);
      await finish(blob, { ...quality, ok: true }, boxRef.current, lmRef.current, facing === "user");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "没能完成观察");
      setBusy(false);
    }
  }

  async function onAlbum(file: File) {
    setBusy(true);
    setErr("");
    setHint("正在看这张脸上的毛孔和色泽");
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
        setErr("这张照片里没有锁到一张正脸。换一张正对镜头的素颜照。");
        setBusy(false);
        return;
      }
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("读取失败"))), "image/jpeg", 0.92);
      });
      await finish(blob, q, detected.box, detected.landmarks, false);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "这张照片读不了");
      setBusy(false);
    }
  }

  const front = facing === "user";

  return (
    <div className="stage" ref={stageRef}>
      <video ref={videoRef} className={front ? "mirror" : ""} playsInline muted autoPlay />
      <canvas ref={overlayRef} className="track" />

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

      <p className={`hint ${locked ? "ready" : ""}`}>{busy ? "正在看这张脸上的毛孔和色泽" : hint}</p>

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
