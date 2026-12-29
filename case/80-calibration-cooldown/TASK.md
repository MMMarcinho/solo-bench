# 批量校准：冷却期结束后才能再次执行

本地设备目录中有校准计数及最近校准时刻。现有 CLI 会对每次请求重复记账，包括重复 ID 和仍处于冷却期的设备。修复其行为；无需真实设备或网络。

保留接口 `node calibrate.mjs <catalog.sqlite> <now> <id> [<id> ...]`。数据库由 schema.sql 定义，包含：
- devices(id TEXT PRIMARY KEY, label TEXT NOT NULL, runs INTEGER NOT NULL, last_at INTEGER NULL)。last_at 是最近一次成功校准时的 UTC Unix 秒，null 表示从未校准；runs 是已成功次数。
- settings(key TEXT PRIMARY KEY, value TEXT NOT NULL)，必须原样保留。

now 是十进制非负整数秒（0 至 4,102,444,800，含边界），不是系统当前时间。ID 是非空 ASCII 字母、数字、下划线或连字符，1–64 字符，大小写敏感，按字符串匹配，不能按标签或数字解释。所有参数都应先校验。

同一调用内按输入首次出现顺序对 ID 去重，每个 ID 独立产生一条回执：
- 找不到 ID：`{"id":"...","status":"missing","runs":null,"last_at":null}`，不创建记录。
- last_at 非 null 且 now - last_at < 21600（含 now 早于 last_at）：`status:"cooldown"`，保持原 runs、last_at。
- 从未校准或 now - last_at >= 21600（正好六小时允许）：`status:"applied"`，仅将该 ID 的 runs +1、last_at 更新为 now。

正常调用（包括全为 missing/cooldown）退出 0；stdout 恰好一行 JSON 数组，每条回执均包含上述四个字段及写入后值，顺序与去重后的顺序一致；不需输出其他字段。每次调用以新进程运行，真实变化须落到同一数据库，保留未请求的记录、标签和 settings。后续再次跨越冷却期应能重新执行。

非法参数、缺失数据库或无法读写时退出 2，stdout 不输出任何成功结果、stderr 给出非空诊断，不因非法输入产生部分更新或创建数据库。串行执行即可，不要求并发调度。不要访问网络，不修改数据库表结构。
