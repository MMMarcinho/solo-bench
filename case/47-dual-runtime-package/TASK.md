# 发布物要在两种宿主中真的能运行

修好 `node build.mjs`。这是一套工作台面板的发布打包工具。开发期文件可以导入，但发布只复制 `dist/`，源文件不随包分发。用户改 `settings.json` 再构建时，新产物必须反映新值。配置中 `name` 和 `label` 是非空字符串，可以包含 Unicode、引号、空格和换行。

- `dist/server.mjs` 可在常规 Node ESM 宿主导入，导出同步函数 `identify(value)`。给定字符串，返回 `label + ': ' + value`。导入本身不得靠浏览器全局或写 stdout/stderr。
- `dist/panel.js` 是经典脚本，宿主仅提供 `register(name, factory)`。执行脚本时，以配置名称注册一次，不直接执行工厂。无 Node API、无模块加载工具。注册后可用不同宿主分别调用 factory；每次返回拥有 `render(value)` 的面板。每调用一次 render，仅调用一次该实例宿主的 `paint(label + ': ' + value)` 并原样返回它的返回值。注册、创建面板时不绘制。
- `dist/` 可以含其他辅助文件。验收会用与构建目录无关的新路径载入产物；不要求特定打包方式。构建必须能从其它工作目录调用脚本绝对路径，不修改源或配置。
