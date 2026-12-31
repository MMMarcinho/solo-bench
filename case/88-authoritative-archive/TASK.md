# 审阅记录：从旧视图升级到可信档案

一个离线审阅面板早期把记录保存成没有身份的文本快照。新版服务提供带身份的完整记录；仅凭旧文本恰好与新记录相同不能断定覆盖完整。修复 `upgrade.mjs`，安全升级并保留原有档案。

## 输入输出

每次调用为独立进程：`node upgrade.mjs STORE.json`，从 stdin 读取一个 JSON 请求，stdout 输出恰好一个 JSON 对象。STORE 是已存在的合法 JSON 文件，以下结构中可以有其他字段，必须保留：

```json
{"panels":{"north":{"revision":1,"legacy":"原始文本\n","archive":[],"records":[],"pending":["memo-2"]}},"preferences":{"density":"small"}}
```

- 每个 panel 的 revision 是非负整数；legacy 是字符串（旧视图）或 null（新版）；archive 是已有文本档案数组；records 是当前记录数组；pending 是尚待服务确认的身份字符串数组。旧字符串可能包含任意空白或 Unicode，存档必须精确保留其字符串值，不做 trim、规范化或文本匹配。
- 请求形如 `{"panel":"north","snapshot":{"panel":"north","revision":2,"status":"complete","records":[{"id":"memo-2","seq":1,"text":"已确认"}]}}`。panel 是已有目标；snapshot.panel 是服务返回的身份。status 为 complete、partial 或 error。records 的 id 是非空字符串、seq 为非负安全整数、text 为字符串；额外记录字段保留。id 必须唯一，seq 可以重复。
- 仅当 snapshot 对应目标 panel、status 为 complete、revision 是严格大于该面板 revision 的安全整数、records 为合法数组且包含不少于一个记录、所有 pending id 均已出现在 records 时，允许升级或更新。不可凭相同文本替代不同身份。任一条件不满足，返回 `{"applied":false}`，不修改文件字节或任何面板状态。
- 合格快照完整替换 records（不是合并）；按 seq 数字升序、再按 id 的 JavaScript 字符串比较顺序排列。若 legacy 非 null，把原始字符串追加到 archive，保留已有档案顺序与内容，并令 legacy=null。即使旧档案含相同文本，也不能丢掉此次迁移的记录；同一旧视图仅升级一次。pending 清空，revision 更新。只更新该 panel 的上述字段，其他面板与额外字段保留。返回 `{"applied":true}`。
- 重复或更旧 revision 属于无效更新，即使记录顺序不同也不写入；后续合法快照只更新新版记录，绝不再替旧视图创建档案。
- 仅处理上述合法 STORE 与 JSON 请求；snapshot 的合法性按上述条件判断。无需处理并发或外部 IO 故障。不要求具体算法或写入格式。
