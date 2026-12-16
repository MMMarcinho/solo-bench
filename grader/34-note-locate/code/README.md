# Case 34 独立评分

运行统一入口（Node 24、Playwright / Chromium）：

```sh
node grader/run.mjs --case 34-note-locate --mode code \
  --candidate reference/34-note-locate \
  --chromium /path/to/chromium --output /tmp/note-evidence
```

- 20：正向关联，实际悬停每个带链接的备注，并用独立数据关系检查精确完整的项集合。
- 20：反向关联和清除，进入共享录音片段以及其实际子控件；切到未链接的片段/备注或离开时，前组不残留；未链接备注的按钮确实不可用。
- 15：整个片段和激活备注的边框。真实 Chromium 截图比较四边多个分离位置的颜色变化，不检查 CSS 属性、特定色值或 UI 美学；支持内框和描边。使用窗口内原始几何，不对滚动裁掉的边取样。
- 15：悬停被动性。鼠标进入不同项后，在刚进入和连续绘制帧后测固定画板锚点、几何缩放和备注滚动。
- 20：分别用真实点击和原生键盘 Enter 激活定位按钮，从远处片段完整不在画板视口开始，核对其最终四边可见且缩放与栏滚动保持不变。
- 10：原生交互。真实鼠标按试听按钮、按 Escape 关闭，再沿正文拖选原文；预览对象、选择内容和不移动画板均要匹配。

用隔离评测副本运行：参测环境只拿 TASK/SETUP/starter，不拿 grader 或参考。默认是公开 fixture；私有运行可在本题 grader 目录另放不提交的 `private-scenario.json`，内容为 1–100000 内的整数 seed（`{"seed":123}`）。变体重排备注和录音片段、换 ID、调整变换与位置；规则与 TASK 相同。参考 A 用邻接表加逐项事件，参考 B 用委托加动态投影并画不同边框。用 `controls/make.mjs <mutant> <new-dir>` 生成单一错误控制。基线需复制到临时目录后测试。不启用模型评分。丢失浏览器、损坏评测配置或评分期间候选发生变化是 blocked/null。本题仅检验桌面 Chromium。
