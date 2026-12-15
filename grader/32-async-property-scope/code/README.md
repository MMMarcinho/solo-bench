# 独立评分器

统一入口：`node grader/run.mjs --case 32-async-property-scope --mode code --candidate <路径> --output <新目录>`。

所有探针在同一个实际 Node 子进程顺序执行，既验证 await 后的可观察值，也检查异常身份和最终自有属性描述符。async_visible 20；两种异常恢复 25；自有属性形状 20；嵌套 25；锁定 10。评分器专用副本可放置 `private-scenario.json`，格式为 `{"seed": 正整数}`（1–100000），变换字符串/Symbol 键和对象标记，不能随候选分发。无效评测配置或无法启动 Node 返回 blocked。运行不可信候选时调用方必须提供隔离环境。

## 校准

Node 24.24.0、统一入口。公开与求值器替代输入下，两种参考实现均为 100，冻结 starter 为 0；`controls/make.mjs` 的提前清理为 30、仅成功清理为 50、按读取值恢复为 35。提前清理会在回调继续时暴露旧值；仅成功清理则让异常后的作用域继续泄漏；值副本会破坏 getter 与继承形状。无效评测参数的总分为 null。没有运行真实 Agent。
