# 局部更新展品登记

展馆的本地登记工具支持按 ID 更新单条记录。当前程序将请求中的空值当作未填写，并且覆盖已有标签，导致合法的清空操作失效。修好 `registry.py`，保留原来的命令行接口。

执行 `python3 registry.py <数据库路径> <展品ID> '<JSON 对象>'`。数据库已由调用方初始化，包含：

```sql
CREATE TABLE exhibits(id TEXT PRIMARY KEY, title TEXT NOT NULL, quota INTEGER NOT NULL, note TEXT NOT NULL);
CREATE TABLE tags(exhibit_id TEXT NOT NULL REFERENCES exhibits(id), position INTEGER NOT NULL, value TEXT NOT NULL, PRIMARY KEY(exhibit_id,position));
```

- 成功：退出码 0，stdout 恰好一个 JSON 对象，键为 `id,title,quota,note,tags`，反映提交之后的完整记录；标签按 position 升序。
- 失败：退出码非零，不输出成功回执，数据库的两张表必须保持原来的逻辑内容。
- 请求是 JSON 对象且只能包含 `title`（非空字符串）、`quota`（0–100 的整数，布尔值无效）、`note`（字符串，允许空字符串）、`tags`（不同的非空字符串组成的数组，允许空数组）。禁止更新 ID、未知字段及任何 null。缺少记录也应拒绝请求，不能隐式新建。JSON 中不允许重复键。
- 缺失字段保留原值；传入合法的 0、空字符串、空数组则需要主动更新。标签存在时按请求顺序完整替换，位置从 0 连续编号；未提供标签则原有记录与位置保留。其它展品及其标签始终不受影响。
- 所有改变一次事务提交，校验失败时连同先前的字段修改一起回滚。空对象合法，返回当前记录，不影响已有数据。
- 各次命令启动独立进程，不能依靠进程内存；不安装第三方依赖。

评测使用真实 SQLite 并在命令退出后直接核对内容，包括组合更新、重复更新、合法清空、字段缺失、错误输入与局部数据库写失败。在未展示的合法数据与路径组合下遵守上述契约。
