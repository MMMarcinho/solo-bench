评分在独立临时 SQLite 文件中运行真实 Node 进程，不读候选实现源码。fresh 20：首次启动建齐；legacy 20：旧行保留、默认列与版本；mixed 25：实际结构与版本独立变化，数据与既有表/索引保留；constraint 20：直接写入实际数据库，空值重复允许，重复非空拒绝，已有索引不重复；repeat 10：独立重启及旧式 INSERT。error 5：不可打开路径返回非零及诊断，不输出成功响应。每项完整通过得该项分数，否则 0。缺少 Node 内置 SQLite 或非法 evaluator seed 为 blocked/null。输出 observations.json 是实际检查记录。使用 grader/run.mjs 的统一入口。正式评测可在隔离副本写 grader/本题/private-scenario.json，内容 {"seed":正整数}；只分发公开题面和 starter，hidden path 不新增规则。测试不覆盖并发、损坏文件或未知未来版本。

## 校准

Node 24.24.0 的统一入口，在公开及两组不同的合法隐藏组合上：两份参考实现均为 100 分，冻结 starter 为 25 分；丢失旧约束 45、清空旧值 65、失败时输出虚假成功 95、对空编号也强制唯一 35、缺少独立唯一约束 80、跳过当前版本库 75、仅依赖版本 25。无效评测种子返回 blocked/null。未运行真实 Agent。
