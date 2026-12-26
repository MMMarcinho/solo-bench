统一入口 `node grader/run.mjs --case 71-control-binding --mode code --candidate <目录> --output <新目录> --chromium <浏览器>`。评分通过真实 Chromium DOM 操作与宿主独立记录观察结果，不要求具体实现。展示字段与 select 写入目标 25，range 数值写入 20，禁用及未知写入目标 20，宿主刷新和独立实例 20，释放生命周期 15。每项采用独立浏览器上下文；私有评测可注入 seed（0–100000），变化绑定键、标签、数值及控件排列，不公开私有种子。评测基础设施不可用返回 blocked/null；候选无法执行为失败。

Node 24 / Chromium 真实运行：公开场景与两组额外独立场景，两种正确参考均为 100，冻结 starter 20。针对性反例：写到展示字段 40、范围值字符串化 80、忽视禁用/未知目标 80、释放时未解绑 85、取消宿主订阅 80；无效 seed blocked/null。没有运行真实模型。控制生成器位于 controls/make.mjs。
