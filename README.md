# 冬日来信 · 分享版

这是完整网页源码和运行资源，可部署到静态网站托管，也可以本地运行。

## 给朋友体验

直接发送发布后的网站链接。对方无需安装 Python、Node 或下载源码，使用浏览器打开即可。

默认有示例相册。每个人都可以在“回忆相册”里上传自己的照片，照片与心愿只保存在各自浏览器，不会共享给其他访客。本包不包含你浏览器中上传的私人照片。

摄像头手势可选，需要浏览器允许摄像头，使用 HTTPS 网站或 localhost；音乐要点击后才会播放。普通体验用鼠标即可。

## 源码本地运行

Windows：安装 Python 3 后解压整个压缩包，双击 `start.cmd`，会自动打开浏览器。保持启动窗口打开，关闭时按 Ctrl+C。

macOS / Linux：在此目录运行 `python3 server.py`，浏览器打开 http://127.0.0.1:8876/ 。

本机端口被其他程序占用时：`python server.py --port 8877`。

不要直接双击 `dist/index.html`，ES module、照片存储和摄像头需要 HTTP/HTTPS 环境。

## 部署为网站

`dist/` 是可直接部署的静态目录，包含 `index.html` 及所有脚本、音频和手势模型。上传整个 `dist/` 的内容到支持静态站点的平台，无需构建命令。设置发布目录为 `dist`；提供 HTTPS。所有资源采用相对路径。

## 代码位置

- `dist/src/main.js`：应用入口、相册、音乐和心愿交互。
- `dist/src/winter-effects.js` / `.css`：极光、流星、心愿动画。
- `dist/src/photo-filter.js`：暖色滤镜，保留原图并缓存显示副本。
- `dist/assets/scene-runtime.js`：在逆向部署代码基础上修改的 3D 场景及内嵌依赖。
- `dist/mediapipe/`：手势识别资源。
- `CREDITS.md`：原网页及第三方资源来源说明。

流畅模式为默认，`?high` 开启高清效果，`?eco` 使用更低负载。
