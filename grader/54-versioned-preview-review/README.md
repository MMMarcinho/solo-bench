# 评分与校准

真实 Chromium 驱动表单和试读按钮。模拟确认服务只提供可排序的票据。以实际可见稿号、文字及控件状态判分，不检查候选实现的撤销方式。

- 普通流程 25：初次等待与拒绝不出现在页面，确认的交互能用。
- 稿号 30：保存立即清除；同文重存、改回与迟到确认不会沿用旧稿授权。
- 停止 25：待处理确认失效；同稿重新试读后迟到确认不能重开或重置状态。
- 最近请求 20：同稿并发核对先后，当前拒绝保留已开试读。

参考修复在 `reference/54-versioned-preview-review/` 和 `reference/54-versioned-preview-review/alt/`，将对应 `preview.mjs` 覆盖到一份 starter 副本。统一评分入口按 manifest 调用。独立运行：`node grader/54-versioned-preview-review/code/run.mjs --candidate <候选目录> --output <不存在的证据目录> [--chromium <路径>] [--seed <整数>]`。浏览器测试只加载候选目录白名单资源；正式盲测仍用独立评测环境，并只发送题目与 starter。

校准使用真实 Chromium：两套参考在公开及两组替代场景均为 100，冻结基线为 25；保存清屏却未使旧请求失效为 70，只停止画面为 75，同稿请求被错误合并为 80。修改冻结宿主或页面为 0；浏览器不可用则 blocked/null。私有配置可在隔离的 grader 用例目录提供 `private-scenario.json`（含非负整数 `seed`），不随候选公开。未运行真实 Agent。
