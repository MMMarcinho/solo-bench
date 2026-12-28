# 独立评分器
统一入口：`node grader/run.mjs --case 78-worker-stream-lifetime --mode code --candidate <候选目录> --output <新目录>`。

独立 Node 子进程使用真实 worker_threads，记录发送与 terminate 次数以及 Promise 结果；正常路径乱序、原样 payload、空值与局部失败（25）；最早超时联动及未来请求拒绝（25）；主动关闭（15）；真实 worker 崩溃/退出、错误消息及明确注入发送异常、messageerror（25）；重复/未知/终止后迟到事件（10）。故障组分别新建真实 Worker。本仓库评分器提供固定、可重复的公开校准场景；正式评测另用独立评分环境。Node 子进程/Worker 不可用时 blocked/null。

两种独立参考实现均为 100（公开与两组独立评测变体）；错例针对局部超时、重复终止、非法消息忽略、FIFO 关联、终止后继续发送。数字为评分器校准，非真实 Agent 成绩。

Node 24.24.0 校准：冻结基线 25，局部超时 75，重复终止 50，忽略非法消息 75，FIFO 关联 40，终止后继续发送 25。独立评测环境的无效配置返回 blocked/null。每个判分组使用独立实际运行，非静态代码匹配。
