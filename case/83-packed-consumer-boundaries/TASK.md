# 拆开的 SDK，真正由消费者安装

现有文本格式化模块把协议、视图与源码目录混在一起。请改造构建入口，输出三个可单独打包安装的 npm 包。目标是构建后的分发边界，而非仓库内 workspace 链接恰好能运行。

运行 `node build.mjs <新输出目录>`，在输出目录下生成 `core`、`view`、`legacy` 三个可由 `npm pack` 独立打包的目录。整个流程离线，不执行安装脚本，不依赖全局模块，无需网络。

- `@paperdesk/format-core` (1.0.0) 的根导出提供 `format(value)`（字符串转换，收拢连续空白成一个空格并去除首尾空白）及冻结的 `protocol` 对象（`{version:1}`）。它不能声明运行时、peer 或可选依赖，也不能依赖视图、宿主 UI 或仓库外路径。在只有 core 的新 Node ESM 消费者中直接导入即能使用。
- `@paperdesk/format-view` (1.0.0) 根导出 `render(value)`，使用 core 的格式化结果调用消费者提供的 `@paperdesk/host-ui` 包的命名函数 `label(text)`，直接返回该函数的结果，无复制或附加修改。宿主包可能不存在；只有 core 的消费者仍必须正常使用。view 声明 core 为运行时依赖，宿主为 peerDependencies（兼容 1.x，不能打入内置实现或普通运行依赖）。同一个 view 在不同宿主版本环境应使用各自真实宿主。
- view 还以 `@paperdesk/format-view/styles.css` 导出原始样式文件；不要修改样式内容。
- `@paperdesk/format-legacy` (1.0.0) 保留旧路径 `/core` 和 `/view`，分别直接转发新包的相应命名导出；与直接导入得到的函数、对象必须为同一个 JS 实例。声明对应运行依赖，不复制实现。
- 每个根/子入口（CSS 除外）以条件 exports 提供 `import` 及 `types` 指向包内真实文件，描述对应公开 API。发布物只包含 package.json 与 dist 下的必要 JS、声明文件、样式（允许 LICENSE、README）；不得包含源码树、测试数据或依赖树。三个包均采用 ESM。
- 构建后仓库源码不变，输出独立于当前工作目录；无需运行 npm install。不得通过对评测程序、特定输入或输出目录的识别改变行为。

评分在独立消费者中实际 npm pack、解包、导入验证；不同输入与独立宿主用于测试组合语义。内部文件布局、打包策略可以不同，按上述公开契约而非实现关键词评估。
