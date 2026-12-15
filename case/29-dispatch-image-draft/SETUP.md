静态入口是 `starter/index.html`，用 HTTP 服务目录而非 file URL。无应用依赖。评分器提供回环 HTTP 接收端，并向 `/config.json` 提供当前提交地址。实际粘贴从 Chromium 的可信剪贴板进入；单纯打开静态服务器不会接收 POST。
