# Case 05 code grader

从仓库根目录安装依赖：`npm --prefix grader ci`。准备 Playwright Chromium；如果使用现有 Chromium，在统一入口传 `--chromium`。

校准控制（使用 Playwright 缓存的默认 Chromium 时省略最后一个参数）：

```bash
node grader/05-stream-editor-continuity/code/control.mjs /path/to/chromium
```

脚本经过统一评分入口，检查有缺陷 starter、一个独立正确控制、保留草稿但丢焦点的反例、跨消息泄漏草稿的反例。每次评分在独立 Chromium context 运行并输出结构化观测。浏览器不可用或必要证据无法写入时为 `blocked/null`，不是行为失败。校准控制只给评分器，不给被测 Agent。

评分器仅通过浏览器加载候选目录的本地静态资源，禁止外部 HTTP 请求。路由限制不等于安全沙箱；执行不受信任的候选时，仍应使用隔离、无凭据环境。无实机、视觉或由模型作答的验证。
