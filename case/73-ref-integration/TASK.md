# 合并状态看目标引用，而不是工作区

发布检查工具要回答两个独立问题：原始修改提交是否是目标版本的祖先，以及目标版本中指定文件的内容是否与原始修改提交一致。现有工具把两者混为一谈。修复候选中的 `inspect.mjs`。

执行 `node inspect.mjs <仓库路径> <检查单.json>`，在 stdout 输出一个 JSON 对象。检查单包含：
- `revision`：已存在的完整提交 SHA。
- `target`：完整 Git 分支或标签引用（如 refs/heads/release 或 refs/tags/check），可不存在；标签可为 annotated tag。
- `paths`：一个非空、互不重复的仓库相对文件路径数组（可含空格和 Unicode）。原始提交中这些文件均为普通文件 blob。

目标存在且指向提交时，输出 `{"target":"<解析后的完整提交 SHA>","ancestry":true或false,"files":[{"path":"<输入路径>","matches":true或false},...],"complete":true或false}`。文件按输入顺序逐项返回；只比较目标提交与原始提交的原始 blob 内容，不考虑工作区、索引、提交时间或文件模式。目标中缺失路径或不是普通文件时算不匹配。complete 是所有文件匹配的布尔值，与 ancestry 无关。提交可能因 squash 或 cherry-pick 没有祖先关系但内容已齐全，也可能祖先关系成立却在后来部分撤销。

目标引用不存在或不能解析成提交时，成功输出 `{"target":null,"ancestry":null,"files":[],"complete":null}`，不要把未知当作否定。输入均为上述合法形式；不要求处理缺失的原始提交。只用本机 Git 和 Node，不能修改仓库（包括引用、索引、工作区或其他 Git 元数据），不执行网络操作，不添加额外字段。
