# 计数可以重算，原文不能变

社区展签库把长度作为可开关的观测字段，不用于筛选或拒绝记录。现在测量用字符数，历史展签的长度也不会回填。修复 CLI：

- `node labels.mjs measure on|off` 开启时为所有既有展签重算长度（包括已有错误长度）；关闭时为所有展签清除长度，`units` 统一为 0。重复调用语义不变。新进程继续遵循已保存的开关。
- `node labels.mjs revise ID TITLE BODY KEYWORDS_JSON` 修改现有展签的三个文本字段。开启时立即写入修改后的长度；关闭时仍为 0。其它展签、未知字段和顺序保持不变。
- 长度必须以随附的 `meter.mjs` 为准：按 title、body、keywords 原顺序取非空字符串，用一个普通空格连接，再整体交给 `measure`。空字段指空字符串，不是纯空白。不要修剪、不做字符近似，不分别计数字段。
- `node labels.mjs show` 将完整库作为 JSON 输出。库路径来自 `LABEL_FILE`；格式为含布尔 `enabled`、数组 `rows` 的 JSON 对象，每条有唯一字符串 id、字符串 title/body、字符串数组 keywords 和数字 units。保留所有无关数据。输入及修改参数只考察这套有效格式，`show` 不应写回。

提交修复后的 CLI；附带测量模块不得修改。
