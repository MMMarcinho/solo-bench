# 运行

使用任意静态服务器打开 starter/index.html，无构建或网络依赖。允许修改 HTML、CSS 和 JavaScript。

保持现有 DOM 接口：`#pane-limit` 为面板最大宽度的数值输入，宿主更新后发出 input 事件；`#pane` 为可测的内容区域；保留导航 `#nav-wide` 与 `#nav-compact`、工具栏 `#tools-full` 与 `#tools-compact`、草稿 `#draft`。测试读取实际可见性以及面板内容宽度。控件不要求特定视觉样式。
