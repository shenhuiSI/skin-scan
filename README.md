# 肤况外观观察（原型）

手机网页：拍一张正脸，做拍前质检，用结果卡描述**照片里能看见的外观**。不是诊断，没有总分。

拍摄页用本机 Face Landmarker 把五官密网格贴在脸上（`.task` 在 `frontend/public/mediapipe/`，wasm 优先国内 npm 镜像，构建时也会拷进站点，不跑 Google）。首页会显示大约 13MB 的下载进度；「人脸识别已就绪」后再拍更稳。拍下的正脸在浏览器里观察毛孔、纹理、色泽、泛红。看不清就写「本次无法判断」。不是医疗设备。线上是本机观察，不是 Face++。Face++ 只能走带 Key 的服务端，不能写进 GitHub Pages。

## 本地运行

需要两扇窗口，或直接双击 `run.bat`。

```
D:\Python312\python.exe -m pip install -r backend\requirements.txt
D:\Python312\python.exe -m uvicorn app.main:app --reload --app-dir backend --port 8787
```

```
cd frontend
npm install
npm run dev
```

网页（HTTPS，手机请走这个）：

https://shenhuisi.github.io/skin-scan/

拍完出的是这张照片的观察，照片不上传。电脑摄像头只供开发预览，请用手机。相册也可以选一张正脸。

本地也可以只开一扇窗口（先 `npm run build`）：

```
D:\Python312\python.exe -m uvicorn app.main:app --app-dir backend --port 8787
```

然后打开 http://127.0.0.1:8787/

## 隐私（首版）

- 无账号。报告只在当前页，关掉即消失。
- 本服务：处理照片只为生成这一次观察；默认不写原图到磁盘。
- Face++：**当前未启用**，不发送照片。若以后接通，须书面确认对方是否留存、是否训练、处理地点和删除机制，并改同意文案。
- 仅 18 岁以上内测。

## Face++

电脑打开 [旷视控制台](https://console.faceplusplus.com.cn/) 用手机号注册，创建应用后复制 **API Key** 和 **API Secret**。皮肤分析要单独开通：基础版 `skinanalyze`、高阶版 `skinanalyze_advanced`、专业版。试用 Key 常会 403，需要充值或找售前开通测试。Key 放环境变量 `FACEPP_API_KEY` / `FACEPP_API_SECRET`，不要进 git、不要写进网页。字段映射见 `docs/facepp-mapping.md`。没见到真实 JSON 之前，不要把文档表格写成产品能力。
