# 工作坊记录：只归档真实提交的反馈回执

一个手工作坊的记录查看器从按时间排列的事件恢复参与者反馈。当前投影器直接展示返回值，造成错误回执、重复和不同讨论轮次的反馈混入。修复 `projection.mjs`，保留命名导出 `project(events)`，同步返回数组，不改变输入。

## 对外契约

`events` 是顺序数组，记录可能重播。每条事件可以是：

- `{kind:"request", topic, phase, ticket, action, form}`：topic、phase、ticket 均为非空字符串；action 必须为 `"feedback"` 才登记。form 是 JSON 字符串，解析为 `{fields:[{key},...]}`。字段 key 为非空字符串。忽略无效字段。每个 ticket 的请求至多出现一次，完全相同的记录可能重播。
- `{kind:"receipt", topic, phase, ticket, ok, operation, payload}`：只有与此前登记的 ticket、topic、phase 完全匹配且 `ok === true`、`operation === "append"` 的回执才能参与投影。payload 是 JSON 字符串，解析为 `{entries:[{key, choices, comment?},...]}`。未知、无效、错误或非追加事件不应产生反馈，也不能阻止后续合法回执。
- 忽略其他事件及非对象记录。顶层 request 的 form 或 receipt 的 payload 不合法时不产生记录。

对每份合法回执按 entries 顺序处理：key 必须是此请求字段列表中的精确非空字符串；choices 必须是字符串数组；comment 若存在，必须是字符串。将 choices 和非空 comment 按原顺序用换行连接，保留所有空格和 Unicode，不做 trim、排序或重写。若连接结果是空字符串则不输出。一个 ticket 内同一个 key 最多采用**第一条结构有效的记录**（即使这一条连接结果为空）；格式无效者不占用身份。不同 ticket 使用相同 key 是独立的反馈。请求/回执重复出现时已采用的身份不得重复输出；不同字段仍可在后续回执追加。

输出按实际被采用的事件顺序排列，每项恰为 `{topic, phase, ticket, key, text}`。例如登记 t1 的 a 后，收到 choices ["红","蓝"]、comment " 保留 "，结果文本为 "红\n蓝\n 保留 "。不依赖当前打开的讨论或最后一次请求；新调用从传入事件数组重新计算，不继承上次调用的状态。无效输入的处理仅限以上声明的 JSON/记录边界。

评分会使用不同的讨论、阶段和票据标识、反馈文本与事件组合；不要求特定数据结构或解析实现。
