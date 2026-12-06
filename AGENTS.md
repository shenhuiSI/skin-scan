# skin-scan — Agent 规则

面部「肤况外观观察」原型。给悦；对外中文。

## 原则

先验收指标能否稳定复现，再承诺报告展示什么。

- 首版：手机网页、单张正脸、拍前质检、非诊断。
- 候选指标：毛孔可见度、纹理可见度、局部色泽不均、局部泛红。
- 字段缺失或不合格：写「本次无法判断」。不准 0 分填补，不上总分/雷达。
- 只描述外观。不推断水油、屏障、敏感、黑眼圈成因。
- 固定模板，不接 LLM。就医文案固定展示，不由分数触发。
- 报告只存在当前会话。默认不把原图写盘。第三方（Face++）与自有处理分开写进同意文案。
- 拍照路径必须用这张照片在本机计算，不准回填固定假数据。`mode: mock` 只用于「示例报告」，界面必须标明不是对用户这张脸的分析。
- 拍摄必须画出跟着脸走的密网格（Face Mesh tessellation）；禁止只放一个不会动的引导椭圆冒充识别。
- 人脸模型 `.task` 放仓库 `frontend/public/mediapipe/`。wasm 构建时从 npm 拷进 dist；运行时优先 npmmirror，再同源，再 jsdelivr。不要去拉 Google Storage。
- 等摄像头授权不要写成「正在加载人脸模型」。模型进度在 Welcome 显示。
- 不把 Face++ 公开文档写成已验收能力。Face++ 只能走带 Key 的服务端，不能写进 GitHub Pages 前端。
- 未拍板前不要接视觉大模型、不要发照片到云、不要输出病名或总分。三条候选见 `docs/architecture.md`。

## 不要做

三连拍合成、8 维评分、综合分、历史对比链接、按图推荐功效成分、把公开 API 文档当成已验收字段。不要动 AWS `cat.cunkuan.dpdns.org` / value-converter。

## 命令

- 后端：`D:\Python312\python.exe -m uvicorn app.main:app --reload --app-dir backend --port 8787`
- 前端：`frontend` 里 `npm run dev`（`--host`，方便手机访问）
- 测试：`D:\Python312\python.exe -m pytest backend/tests -q`

## 深入文档

| 主题 | 文件 |
|------|------|
| 数据流、加载、三种报告 | `docs/architecture.md` |
| Face++ 字段（未验收） | `docs/facepp-mapping.md` |
| 内测门槛 | `docs/internal-test.md` |
