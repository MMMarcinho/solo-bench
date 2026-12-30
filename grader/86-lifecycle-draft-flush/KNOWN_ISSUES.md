# 校准与限制

使用统一 code runner 在实际 Chromium 验证；两个参考实现均为 100，冻结 starter 为 20。单缺陷控制：延迟提交 80，缺 pagehide 85，缺 visibilitychange 90，缺挂载前 flush 75，提前保存 60，重挂载后只读 85（所有权 10/25，而非旧评分器的 16/25）。缺浏览器时全部 code 项 blocked/null。

复现控制：从仓库根目录运行 `python grader/86-lifecycle-draft-flush/controls/make.py <新候选目录> <模式>`，模式依次为 late-submit、no-hide、no-visibility、no-owner-flush、early-save、read-only-remount。随后以新输出目录运行统一 grader，如 `node grader/run.mjs --case 86-lifecycle-draft-flush --mode code --candidate <候选目录> --output <输出目录> --chromium <Chromium可执行文件>`。可执行文件不存在时不得当作行为错误。

有控制的页面模拟不等于物理设备挂起；不评价操作系统强制进程终止时的行为。公开样例仅是可复制的开发检查；正式额外检查必须独立于候选环境。

评分器 1.0.1 修正提前中止的分母：重挂载只读案例中两项通过、一项交互失败、两项未能观测，五项共同构成固定分母。原两套参考、基线及五个控制的分数保持不变；缺浏览器仍是 blocked/null。
