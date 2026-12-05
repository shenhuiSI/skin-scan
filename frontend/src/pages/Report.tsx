import { useState } from "react";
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
        <div className="portrait">
          <img
            src={report.photoUrl}
            alt="这次拍的正脸"
            style={report.photoMirrored === false ? { transform: "none" } : undefined}
          />
        </div>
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
