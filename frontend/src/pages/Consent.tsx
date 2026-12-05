import { useEffect, useState } from "react";
import { fetchDemoReport, fetchHealth, fetchPrivacy } from "../lib/api";
import type { PrivacyDoc, Report } from "../types";

type Props = { onAgree: () => void; onDemoReport: (report: Report) => void };

export function Consent({ onAgree, onDemoReport }: Props) {
  const [doc, setDoc] = useState<PrivacyDoc | null>(null);
  const [mode, setMode] = useState("mock");
  const [err, setErr] = useState("");
  const [adult, setAdult] = useState(false);
  const [notDx, setNotDx] = useState(false);
  const [self, setSelf] = useState(false);
  const [third, setThird] = useState(false);
  const desktop = typeof window !== "undefined" && window.innerWidth > 720;

  useEffect(() => {
    Promise.all([fetchPrivacy(), fetchHealth()])
      .then(([p, h]) => {
        setDoc(p);
        setMode(h.mode);
      })
      .catch((e: Error) => setErr(e.message));
  }, []);

  const ready = adult && notDx && self && third && doc;

  return (
    <div className="shell">
      <div className="kicker">Skin appearance observation</div>
      <h1>这一次只看照片里能看见的东西</h1>
      <p className="lede">
        肤况外观观察。拍一张正脸，用结果卡写下外观。不是诊断，没有总分，也不推断水油或屏障。
      </p>
      {mode === "mock" && (
        <div className="banner">样稿 · 非实测 · 报告来自固定假数据，不会把照片发给 Face++</div>
      )}
      {desktop && (
        <div className="desk-warn">电脑摄像头距离远、细节不足，只供开发预览。请用手机打开本页做观察。</div>
      )}
      {err && <p className="error">{err}</p>}
      {doc && (
        <div className="stack">
          <div className="card">
            <div className="kicker">{doc.title}</div>
            {doc.items.map((item) => (
              <div className="privacy-block" key={item.who}>
                <h3>{item.who}</h3>
                <p>做什么：{item.purpose}</p>
                <p>保存多久：{item.retain}</p>
                <p>怎么结束：{item.withdraw}</p>
              </div>
            ))}
            <p className="lede" style={{ marginTop: 8, fontSize: 13 }}>
              {doc.pipL_note}
            </p>
          </div>
          <label className="check">
            <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} />
            <span>我已满 18 岁，作为知情同意的内测参与。</span>
          </label>
          <label className="check">
            <input type="checkbox" checked={notDx} onChange={(e) => setNotDx(e.target.checked)} />
            <span>我知道这不是医疗诊断，也不能替代就医。</span>
          </label>
          <label className="check">
            <input type="checkbox" checked={self} onChange={(e) => setSelf(e.target.checked)} />
            <span>我同意本服务处理这次照片：默认不存原图，报告只在当前页面，关掉即消失。</span>
          </label>
          <label className="check">
            <input type="checkbox" checked={third} onChange={(e) => setThird(e.target.checked)} />
            <span>
              我了解以后实测可能把照片发给旷视 Face++；当前样稿不会发送。对方是否留存要以书面条款为准，不能只看本页是否删图。
            </span>
          </label>
          <button className="btn" disabled={!ready} onClick={onAgree}>
            开始拍正脸
          </button>
          {mode === "mock" && (
            <button
              className="btn-ghost"
              onClick={() => {
                fetchDemoReport().then(onDemoReport).catch((e: Error) => setErr(e.message));
              }}
            >
              先看样稿报告（不拍照）
            </button>
          )}
        </div>
      )}
    </div>
  );
}
