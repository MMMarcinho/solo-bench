# 图册推荐：只记录最后实际展示的条目

维护一个 SQLite 本地图册的推荐命令。现有版本在合并来源前就记录展示，导致重复计数、未实际展示的图册被计数，还改变本次排序。修复 `catalog.mjs`，保留 CLI 与数据库结构。

## 契约
- `node catalog.mjs select <数据库路径> '<JSON>'`，输入对象含 `room`（字符串）、`tags`（字符串数组，可空、可重复）、`limit`（非负整数）、`record`（布尔）、`receipt`（非空字符串）。
- 候选是 room 精确匹配或至少命中一个 tag 的图册，按整数 id 去重。计算查询开始时的分数 `priority - 2 * shown`，降序排列，同分按 id 升序；取前 limit 项。
- stdout 输出一行 JSON 数组，每项恰为 `{id, score}`，记录的是本次排序使用的分数，不是写入后的分数。成功退出码为 0。
- 只有 record 为 true 时，每个最终返回的 id 的 shown 加 1、last_shown 设为 receipt，且一次调用中只记录一次。未入选图册、tag 及其他字段不改变。record 为 false、limit 为 0、无匹配结果均保持全部逻辑记录、关联及数据库结构不变。
- `node catalog.mjs state <数据库路径>` 输出图册全表的 JSON 数组（按 id 升序，含原样所有字段），保持全部逻辑记录、关联及数据库结构不变。
- 调用者按 schema.sql 准备数据库；合法输入，无并发写入。评测以真实 CLI 进程和独立 SQLite 连接核对结果及持久状态。允许任意实现方式。
