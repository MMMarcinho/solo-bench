# 独立评分说明
- compact 20：初始两栏和不同宽度第三栏，原始统计按钮、单行几何与关联范围。
- expand_and_native 30：实际 Enter 展开，文本 Range 每一行处于原按钮边界内；真实 Space 与点击执行详情动作，收起及草稿不变。
- editor_independence 15：交错展开和收起、文本更新重复 refresh，不共享状态或复制控制。
- rebuild 25：清空、重建、移除同名编辑器并重新插入，原展开的其他编辑器不受影响。
- dispose 10：插件生成节点与标记清理、保留原有 ID、按钮身份和回调。
采用 Chromium 的真实渲染与按键。评分器只提供公开契约中的不同合法宽度、数据、顺序；额外种子文件不发给候选，不提供私有输入内容。无法启动浏览器、无效评测配置、固定输入改变均为 blocked / null，而候选执行行为不正确为 failed。参考答案与基线、备用实现、控制样例均与候选隔离，未运行真实 coding agent。
```sh
node grader/run.mjs --case 63-metric-footer-disclosure --mode code --candidate /tmp/candidate --output /tmp/result --chromium /path/to/chromium
```
控制样例使用 `node grader/63-metric-footer-disclosure/controls/make.mjs <control> /tmp/new-control` 构造。

开发公开样本校准：两个独立参考实现均得 100，缺陷基线得 0；共享展开状态 60，展开仍截断 70，重建继承旧状态 75，未恢复 ID 90，复制按钮丢失原始身份/行为 45。评分记录可以区分正确结果与看似可用但有生命周期或交互缺陷的实现。

另两组不同的合法隐藏组合复验，两个参考实现、缺陷基线与五种错误控制的分数均与公开样本一致；无效种子和指定浏览器缺失返回 blocked/null。
