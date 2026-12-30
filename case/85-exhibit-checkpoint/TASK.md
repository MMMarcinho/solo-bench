# 离线展厅：恢复进行中的布展任务

一个离线布展工具需要在关闭终端后恢复进度。当前保存仅保留部分角色，读取也未核对状态。请修复 `checkpoint.mjs`，允许换工具、增加工作人员、完成部分操作后继续工作，不得重新创建整个展厅。

## 公开命令契约

调用 `node checkpoint.mjs STORE.json`，标准输入为单个 JSON 对象，标准输出为单个 JSON 对象。每次调用均为新进程。STORE 是已存在的合法 JSON 对象，有 `preferences`、`history` 和可选的 `checkpoint`；后两者之外也可能有其他顶层字段。成功的 save 仅替换 checkpoint，所有其他字段保持值不变；load 不写文件。输入或 checkpoint 无效时输出 `{"ok":false,"error":"invalid"}` 且不改变任何文件字节；无需处理并发和外部 IO 故障。没有 checkpoint 或 checkpoint 为 null 时 load 输出 `{"ok":true,"state":null}`。

请求有两种：
- `{"op":"save","stage":{"id":"hall","width":8,"height":6},"state":...}`
- `{"op":"load","stage":{"id":"hall","width":8,"height":6}}`

stage.id 是非空字符串；width、height 为正安全整数。state 必须为以下结构（不丢弃额外 JSON 字段）：
- version 必须严格为 1；stageId 等于请求 stage.id；status 必须是 `active`（结束的阶段不允许保存或恢复）。
- step 是非负安全整数；workers 和 completed 必须为数组。工作人员 id 为非空字符串且全局唯一。每一项的 active 严格为布尔值。在岗工作人员 position 为 `{"x":整数,"y":整数}` 且在当前 stage 的边界内（从 0 开始），所有在岗位置彼此不重复；离岗人员 position 必须为 null。工作人员数量不固定。
- completed 的每一项为 `{"id":"操作标识","workerId":"工作人员标识",...}`。id 非空且唯一，workerId 必须指向 workers 中存在的人员（离岗者也可）。顺序及附加字段原样保留。
- save 成功返回 `{"ok":true}`，随后独立进程 load 返回 `{"ok":true,"state":原保存对象}`；二次 save 用新状态完整替换旧状态。不得自动纠正不合法的位置、阶段、版本、重复项或丢失的关联。
- 请求、stage 和 state/成员均为非数组对象；所有字段类型严格校验。未知 op 无效。

合理实现可以采用任意等价校验结构和持久化方法；不会按源码写法评分。