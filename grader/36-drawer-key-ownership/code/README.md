# 键盘控制权评分

| 验收 | 分值 | 可观察结果 |
| --- | ---: | --- |
| 抽屉循环 | 20 | 打开后的实际焦点、跳过动态不可操作的按钮、前后环绕 |
| 无效浮层 | 30 | 不同类型的残留节点在场时，抽屉仍处理 Tab 和 Escape |
| 有效浮层 | 30 | 浮层自行循环；第一次 Escape 只关闭浮层并回到正确触发器；选择仍可点击 |
| 抽屉关闭归还 | 20 | 换不同打开者后 Escape 回到本次打开者，关闭后页面恢复原生 Tab |

动作由 Playwright 发给真实 Chromium；判定来自可见状态与 DOM 焦点身份。评测使用冻结宿主，候选只提供 `ownership.mjs` 及其本地模块。每组单独新建浏览器上下文。缺少 Chromium 或评测配置损坏为 `blocked/null`；实现未达契约为该项失分，不以统计等待时间加分。没有模型调用、真实设备或外部账号。

```sh
cd grader && npm ci && npx playwright install chromium
cd ..
node grader/run.mjs --case 36-drawer-key-ownership --mode code \
  --candidate reference/36-drawer-key-ownership/main --output /tmp/quiet-hours-result
```

可以用 `--chromium /path/to/chromium` 指定浏览器。全套公开正反控制：
`bash grader/36-drawer-key-ownership/controls/check.sh /path/to/chromium`。

隔离评测器可放入私有 `private-scenario.json`（`{"seed":123}`）；省略时用公开路径。非零种子使用不同的抽屉身份、按钮顺序及额外的实际打开者，夹杂独立的外部浮层。不要把该文件、评测目录或参考答案提供给候选。公开 grader 只用于可重复开发校准，不构成保密边界。
