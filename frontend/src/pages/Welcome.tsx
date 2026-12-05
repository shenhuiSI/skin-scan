import { useEffect, useState } from "react";
import { fetchDemoReport } from "../lib/api";
import { ensureDetector, onDetectorProgress, type DetectorProgress } from "../lib/face";
import { STATIC_PRIVACY } from "../lib/fixture";
import type { Report } from "../types";

type Props = { onStart: () => void; onDemo: (report: Report) => void };

export function Welcome({ onStart, onDemo }: Props) {
  const [adult, setAdult] = useState(false);
  const [notDx, setNotDx] = useState(false);
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState("");
  const [model, setModel] = useState<DetectorProgress>({ phase: "download", loaded: 0, total: 1 });
  const ready = adult && notDx;
  const doc = STATIC_PRIVACY;
  const mb = (n: number) => `${(n / 1048576).toFixed(1)}`;
  const modelLabel =
    model.phase === "ready"
      ? "人脸识别已就绪"
      : model.phase === "failed"
        ? `人脸识别没加载到：${model.error || "请稍后重试"}`
        : model.phase === "init"
          ? "正在启动人脸识别…"
          : `正在下载人脸识别 ${mb(model.loaded)} / ${mb(model.total)} MB`;

  useEffect(() => {
    const off = onDetectorProgress(setModel);
    void ensureDetector();
    return off;
  }, []);

  return (
    <div className="welcome">
      <header className="welcome-hero">
        <p className="eyebrow">单张正脸 · 本机观察</p>
        <h1>
          看这张照片里
          <br />
          能看见的东西
        </h1>
        <p className="lede">
          拍摄时会把五官网格贴在你脸上。毛孔、纹理、色泽、泛红看不清就写「本次无法判断」，不编总分。
        </p>
      </header>

      <ul className="facts">
        <li>素颜、均匀光、摘眼镜。网格贴上脸再拍</li>
        <li>分析在这台手机里完成，照片不上传</li>
        <li>关掉页面，报告一起消失</li>
      </ul>

      <label className="check">
        <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} />
        <span>我已满 18 岁</span>
      </label>
      <label className="check">
        <input type="checkbox" checked={notDx} onChange={(e) => setNotDx(e.target.checked)} />
        <span>我知道这不是医疗诊断，也不能替代就医</span>
      </label>

      {err && <p className="error">{err}</p>}

      <button className="btn" disabled={!ready} onClick={onStart}>
        拍一张正脸
      </button>
      <div className="load-meter" aria-live="polite">
        <span
          className="load-meter-bar"
          style={{
            width: `${Math.min(100, Math.round((model.loaded / Math.max(model.total, 1)) * 100))}%`,
          }}
        />
      </div>
      <p className={`fine ${model.phase === "failed" ? "error" : ""}`}>{modelLabel}</p>
      <p className="fine">照片留在这台手机。没有账号，没有回看。第一次大约 13MB，下次不用再下。</p>

      <button className="text-link" type="button" onClick={() => setOpen((v) => !v)}>
        {open ? "收起处理说明" : "照片怎么处理"}
      </button>
      {open && (
        <div className="detail">
          {doc.items.map((item) => (
            <p key={item.who}>
              <strong>{item.who}。</strong>
              {item.purpose}
              {item.retain}
            </p>
          ))}
          <p>{doc.pipL_note}</p>
        </div>
      )}

      <button
        className="text-link"
        type="button"
        onClick={() => {
          fetchDemoReport().then(onDemo).catch((e: Error) => setErr(e.message));
        }}
      >
        先看示例报告
      </button>
    </div>
  );
}
