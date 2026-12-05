import type { Report } from "../types";

type Props = { report: Report; onRetake: () => void };

export function ReportView({ report, onRetake }: Props) {
  const mock = report.mode === "mock";
  return (
    <div className="shell">
      <div className="kicker">外观观察单</div>
      <h1>这次照片里看见的</h1>
      {mock && <div className="banner">样稿 · 非实测 · 下列卡片来自固定假数据，不是对你这张脸的分析结果</div>}
      <p className="lede">{report.disclaimer}</p>
      <p className="lede" style={{ fontSize: 13 }}>
        报告只在当前页面。没有回看链接。关掉页面后不会保存在本服务。
      </p>

      <div className="stack">
        {report.cards.map((card) => (
          <article className="card" key={card.id}>
            <span className={`stamp ${card.status}`}>
              {card.status === "observed" ? "所见" : "本次无法判断"}
            </span>
            <h2>{card.title}</h2>
            <div className="label">本次照片看见什么</div>
            <p>{card.seen}</p>
            <div className="label">什么可能影响观察</div>
            <p>{card.limits}</p>
            <div className="label">一般护理怎么做</div>
            <p>{card.care}</p>
          </article>
        ))}

        {report.education.map((ed) => (
          <article className="card" key={ed.id}>
            <span className="stamp cannot_judge">科普 · 非检测结果</span>
            <h2>{ed.title}</h2>
            <p>{ed.body}</p>
          </article>
        ))}

        <article className="clinic">
          <h2>{report.clinic.title}</h2>
          <p>{report.clinic.body}</p>
        </article>
      </div>

      <div style={{ height: 16 }} />
      <button className="btn" onClick={onRetake}>
        再拍一张（不会留下这一份）
      </button>
      <p className="lede" style={{ marginTop: 12, fontSize: 12 }}>
        {report.adult_only} 版本 {report.version}
        {report.provider_note ? ` · ${report.provider_note}` : ""}
      </p>
    </div>
  );
}
