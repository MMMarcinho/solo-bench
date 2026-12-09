# Case 08 浏览器评分

通过统一入口执行。测试并不读取实现细节，只观察实际浏览器事件、板的位置、Selection API 与剪贴板。

| 项目 | 分值 | 验收 |
| --- | ---: | --- |
| 跟手与结束 | 25 | 原生鼠标两轮拖动、反向位移、位置累积、纵轴不动；松手 / Escape 结束后不可再移动 |
| 拖动中无选区 | 35 | 按下前开始观察，用 selectionchange 和早期连续帧捕获非空原生选区；仅结束时清空不合格 |
| 松手后选择复制 | 20 | 独立场景，原生鼠标选中完整正文，复制并粘贴出相同正文 |
| Escape 后选择复制 | 20 | 换浏览器上下文，在仍按住时 Escape 后释放；相同正文仍可选可复制 |

轨迹收敛到 2 CSS px 容差。剪贴板先用独立页面写入唯一哨兵，防止恰好粘贴到上一轮的正文。没有可用 Chromium、有效帧采样或剪贴板自检时，对应项目为 blocked/null。本题观测的是 Selection API 在真实事件和帧机会上的结果，不宣称逐像素检测浏览器闪烁，也不代表真实触摸设备。

```sh
npm --prefix grader ci
npm --prefix grader exec -- playwright install chromium
python3 tools/create-candidate.py --case 08-pan-without-text-flash /tmp/pan-candidate
node grader/run.mjs --case 08-pan-without-text-flash --mode code --candidate /tmp/pan-candidate --output /tmp/pan-result
node grader/08-pan-without-text-flash/code/control.mjs
```

系统 Chromium 可通过统一入口的 `--chromium /path/to/chromium` 或校准脚本的第一个参数使用。校准包括两种正确实现、冻结 starter、仅结束时清除选区、全页禁选、无实际移动、Escape 后禁选、Escape 不结束、第二次拖动丢失位移，以及浏览器缺失。
