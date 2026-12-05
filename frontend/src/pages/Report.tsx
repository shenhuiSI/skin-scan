import { useEffect, useRef, useState } from "react";
import { drawTrack, fitCanvas } from "../lib/overlay";
import type { ObservationCard, Report } from "../types";

type Props = { report: Report; onRetake: () => void };

export function ReportView({ report, onRetake }: Props) {
  const example = report.mode === "mock";
  const [openId, setOpenId] = useState<string | null>(null);
  const [more, setMore] = useState<"care" | "edu" | "clinic" | null>("care");

  return (
    <div className="report">
      <p className="eyebrow">这张照片</p>
      <h1>看见的东西</h1>
      {example && <div className="banner">示例报告，不是对你这张脸的分析</div>}

      {report.photoUrl && (
        <ScanShot
          src={report.photoUrl}
          mirrored={report.photoMirrored !== false}
          landmarks={report.landmarks}
        />
      )}

      <p className="summary">{report.summary}</p>
      <p className="lede tight">{report.disclaimer}</p>

      <ul className="findings">
        {report.cards.map((card) => (
          <Finding
            key={card.id}
            card={card}
            open={openId === card.id}
            onToggle={() => setOpenId(openId === card.id ? null : card.id)}
          />
        ))}
      </ul>

      <section className="fold">
        <button type="button" className="fold-h" onClick={() => setMore(more === "care" ? null : "care")}>
          一般护理
        </button>
        {more === "care" && <p>{report.care}</p>}
      </section>

      <section className="fold">
        <button type="button" className="fold-h" onClick={() => setMore(more === "edu" ? null : "edu")}>
          这次没做的检测
        </button>
        {more === "edu" &&
          report.education.map((ed) => (
            <p key={ed.id}>
              <strong>{ed.title}。</strong>
              {ed.body}
            </p>
          ))}
      </section>

      <section className="fold">
        <button type="button" className="fold-h" onClick={() => setMore(more === "clinic" ? null : "clinic")}>
          {report.clinic.title}
        </button>
        {more === "clinic" && <p>{report.clinic.body}</p>}
      </section>

      <button className="btn" onClick={onRetake}>
        再拍一张
      </button>
      <p className="fine">
        {report.adult_only} {report.provider_note}
      </p>
    </div>
  );
}

function ScanShot({
  src,
  mirrored,
  landmarks,
}: {
  src: string;
  mirrored: boolean;
  landmarks?: { x: number; y: number }[];
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const img = imgRef.current;
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!img || !canvas || !wrap) return;

    const paint = () => {
      if (!img.naturalWidth) return;
      const ctx = fitCanvas(canvas, wrap.clientWidth, wrap.clientHeight);
      if (!ctx) return;
      drawTrack(
        ctx,
        wrap.clientWidth,
        wrap.clientHeight,
        img.naturalWidth,
        img.naturalHeight,
        mirrored,
        landmarks ?? null,
        true,
      );
    };
    if (img.complete) paint();
    else img.addEventListener("load", paint);
    window.addEventListener("resize", paint);
    return () => {
      img.removeEventListener("load", paint);
      window.removeEventListener("resize", paint);
    };
  }, [src, mirrored, landmarks]);

  return (
    <div className="scan-shot" ref={wrapRef}>
      <img ref={imgRef} src={src} alt="这次拍的正脸" className={mirrored ? "mirror" : ""} />
      <canvas ref={canvasRef} className="track" />
    </div>
  );
}

function Finding({
  card,
  open,
  onToggle,
}: {
  card: ObservationCard;
  open: boolean;
  onToggle: () => void;
}) {
  const miss = card.status === "cannot_judge";
  return (
    <li>
      <button type="button" className={`finding ${miss ? "miss" : "seen"}`} onClick={onToggle}>
        <span className="finding-mark">{miss ? "看不清" : "看见"}</span>
        <span className="finding-body">
          <span className="finding-title">
            {card.title}
            <i>{card.region}</i>
          </span>
          <span className="finding-seen">{miss ? card.limits : card.seen}</span>
        </span>
      </button>
      {open && !miss && <p className="finding-more">{card.limits}</p>}
    </li>
  );
}
