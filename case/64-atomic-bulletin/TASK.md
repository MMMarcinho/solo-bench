# 公告及区域关联必须原子更新

场馆用 SQLite 保存公告，每条公告可关联多个区域。现有命令先写公告再替换区域，任意关联写入失败都可能留下半成品。请修复，保留现有 CLI 与数据库结构。

- `node bulletin.mjs put <数据库路径> '<JSON>'`：输入包含 key、message（非空字符串）、zones（非空字符串的数组）。重复区域归一，空数组清空关联。已有公告保持整数 id 不变，每次完整成功的更新 revision 加 1；新公告 revision 为 1。
- `node bulletin.mjs get <数据库路径> <key>`：返回一行 JSON：`{"key":...,"message":...,"revision":...,"zones":[...]}`，不存在返回 null。区域顺序不重要。put 成功返回同样结构。
- 成功退出码 0；失败非零、stdout 为空（不输出任何回执或诊断）、stderr 有诊断。get 不修改数据。

调用方按 schema.sql 创建数据库，可能安装区域约束或 RAISE(ABORT) 触发器拒绝指定关联。不得删除、暂停、修改或绕过调用方约束。必须从实际 SQLite 文件读取和写入。

任一步骤写入失败，旧公告的 message、revision、id 及全部原区域关联应完整保留，新建失败不得留下半成品；不相关公告不变。解除故障后相同写入应成功且只增加一次 revision。评测启动独立 CLI 进程，并用新 SQLite 连接核对持久状态，不限定事务写法。
