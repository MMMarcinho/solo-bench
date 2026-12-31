# 展件回执的关联高亮
修复离线展件处理台的关联索引。多个回执有时通过中间回执间接关联，简单按标题或单个编号分组会丢失成员。交付 Node.js 命令行 `panel.mjs`，从 stdin 读取每行一个 JSON 命令，每个命令在 stdout 返回一行 JSON。进程始终只保存当前展示范围的数据。

命令：
- `{"op":"replace","scope":"north","nodes":[{"id":"a","role":"input","label":"相同","refs":[{"kind":"job","value":"101"}]}]}`：用整批新节点替换当前列表。节点 id 在当前列表内唯一。role 为 input 或 output；label 仅展示，不参与分组。refs 可空、可重复，kind 为 job、batch、ticket，value 为非空字符串。
- `{"op":"hover","id":"a"}`：将当前有效节点设为高亮目标。不存在则清除高亮。
- `{"op":"leave"}`：清除高亮。

每行输出 `{"scope":"north","selected":"a","groups":[["a"]],"highlighted":["a"]}`。初始 scope/selected 为 null，group/highlighted 为空数组。

- 只有 **kind 与 value 同时相同**的引用才构成无向连接；连接可跨角色，可多跳传递。所有节点（包括无引用节点）恰好出现在一个连通分组；每个唯一 id 仅出现一次。等值文本、重复引用不能合并不同节点或产生重复成员。
- 每个分组使用 JavaScript 默认字符串顺序排序 id；分组以各自第一个 id 排序。highlighted 也是所选节点当前完整分组的排序列表，没有有效选择即空列表。
- 同范围 replace 保留仍存在的 selected id，并根据新连接立即重算；删除节点或范围字符串改变时，即使新范围有同名 id 也清除选择。replace 支持任意顺序、在原节点间加桥或移除桥；不存在的连接不能残留。hover 不改变分组。
- 输入均合法（不必实现异常校验），不修改 stdin 输入数据，不访问网络或其他文件。无需浏览器和界面实现；输出代表界面用于渲染的只读快照。
