# 怎么工作

给第一次接手的人。产品名对外是「肤况外观观察」，代码目录 `skin-scan`。

## 现在线上有什么

手机打开 https://shenhuisi.github.io/skin-scan/

1. Welcome：两勾同意。同时开始下载人脸识别（约 13MB）。等「人脸识别已就绪」再拍更稳。
2. Capture：本机 Face Landmarker（478 点）把密网格贴在脸上。锁到一张正脸才能快门。也可从相册选正脸。
3. Report：对**这张照片**做本机外观观察（毛孔、纹理、色泽、泛红）。看不清写「本次无法判断」。

照片留在浏览器，不上传。关掉标签页，报告消失。

## 三种报告来源

| 来源 | 何时 | 是不是这张脸 |
|------|------|----------------|
| `on-device` | 拍摄 / 相册 | 是。像素 + 档位模板 |
| `mock` | 首页「先看示例报告」 | 不是。界面必须标明示例 |
| `facepp` | 后端 `SKIN_OBSERVE_MODE=facepp` | **未接线**。没有 Key、没有真实 JSON 映射前不发照片 |

GitHub Pages 只有前端。Face++ Key 不能写进前端。

## 人脸识别怎么加载

- 模型文件：`frontend/public/mediapipe/face_landmarker.task`（进 git）。
- wasm：构建时从 `@mediapipe/tasks-vision@0.10.17` 拷进 `dist/mediapipe/wasm/`；开发态 Vite 中间件从 `node_modules` 提供。`public/mediapipe/wasm/` 不进 git。
- 运行时优先 `cdn.npmmirror.com` 上的 wasm（国内快），失败再同源，再 jsdelivr。禁止运行时拉 Google Storage。
- 先建 VIDEO 图；相册才懒加载 IMAGE。Welcome 预加载。

## 本机观察怎么算

`frontend/src/lib/observe.ts`：用网格取额 / 鼻 / 颊，YCbCr 皮肤掩膜，DoG 看毛孔，Laplacian 看纹理，L/a 看色泽和泛红。句子按低/中/高模板填，不是大模型写的，也不是旷视 JSON。

## 未拍板

悦要「AI 自动分析脸 + 医学角度」。三条路还没选：

1. 本机加强分区，仍非诊断、不上传。
2. 云端视觉大模型看图（脸会离开手机，须改同意文案）。
3. 接通 Face++ 皮肤分析 JSON，映射到现有四项。

无论哪条：不写确诊病名、不上严重度总分。
