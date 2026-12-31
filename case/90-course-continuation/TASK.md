# 已结课的工坊又发布新章节

离线工坊课程保存了本地进度。当原来最后一课完成后，旧版本把状态标为已结课；新增课程时用户却无法继续。修复 `course.mjs`，使进度按新增章节恢复，同时保留已完成记录与用户设置。

调用 `node course.mjs STORE.json`，标准输入是一个请求 JSON，标准输出是一个结果 JSON。每次调用都是新进程；STORE 是已存在的 JSON 文件。

请求为 `{"op":"resume"|"complete"|"continue"|"replay","catalog":[{"id":"...", "credit":1},...],"stage":"..."}`。catalog 是非空数组，按课程顺序排列，id 是唯一非空字符串，credit 是非负安全整数，目录 credit 总和也为安全整数；新版目录只能在原目录结尾追加，旧章节 id 和 credit 不变。stage 仅在 complete 和 replay 时必填。

存储结构为 `{"version":1,"completed":["a"],"phase":"done","current":null,"preferences":{...},"equipment":{...},...}`。旧版 version 1 与现版 version 2 字段相同；completed 必须为目录的连续前缀。其他顶层字段（含 preferences 和 equipment）原样保留。状态约束：

- practice：current 为紧随 completed 的章节 id，尚未完成。
- interlude：至少已完成一课，尚有下一课；current 为下一课 id。
- done：至少已完成一课，current 为 null；在旧发布版本完成的前缀可能短于现目录。

操作：
1. resume：迁移 version 到 2。若 done 且目录追加了章节，直接转为 practice，current 指向第一个未完成章节，不进入 interlude。其他状态不变。若无变化则不写文件。
2. complete：仅 practice 且 stage 等于 current 时有效，追加此课到 completed；若还有课则进入 interlude，current 指向下一课；否则 done/current:null。必须先 resume 到 version 2，且 done 状态不能自动开启新课。
3. continue：仅 version 2 的 interlude 有效，进入 practice（current 不变）。
4. replay：仅 version 2 且 stage 在 completed 中有效，查看已完成的章节；不能改变主进度、设置、已完成集合或文件字节。它可以在 practice/interlude/done 中使用。

成功输出 `{"ok":true,"state":完整操作后存储对象,"unlocked":[...],"credit":数字,"view":字符串或null}`。unlocked 按目录顺序列出全部 completed，再追加 current（如非 null）；credit 是 completed 中各课 credit 的和，不存储、不累计重复奖励；view 在 replay 时为 stage，其余为 null。成功写入应保留非进度字段。无变化的 resume 与 replay 是只读，不可重写原文件。输入/状态不合法、操作不允许时输出 `{"ok":false,"error":"invalid"}` 且不得修改原文件字节。catalog、stored version、completed 前缀、phase/current 组合需严格验证；preferences/equipment 为非数组对象；额外字段不校验。无需处理并发或外部 IO 故障。
