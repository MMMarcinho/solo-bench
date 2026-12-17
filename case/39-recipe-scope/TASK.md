# 列出来的配方，就是执行的配方

一家纸品工坊的标签工具有项目配方和个人配方。工作区之间可以定义同名配方。修复 `recipes.mjs`，让列表、查看和执行使用同一个选择规则。

- 项目配方位于当前工作区的 `.recipes/`，个人配方位于 `RECIPE_HOME` 指向的目录；目录不存在视为空。读取直接子级的 `.json` 文件。文件名只用于存储，以 JSON 的 `name` 为身份；各自作用域内名字唯一。项目同名优先，保留其他个人配方。无需支持向上找根目录或非法配置。
- 配方字段是 `{name,stamp}`，可选 `defaultBatch`。命令 `node recipes.mjs list` 输出按名称（ASCII 升序）排列的 JSON 数组，每项是 `{name,scope,stamp}`；`inspect NAME` 输出同样结构的一项，`scope` 为 `project` 或 `personal`。两种命令都不执行打印。
- `run NAME [BATCH]` 先决定同名赢家，再以显式输入优先、赢家自己的默认值其次确定批号；没有值就报缺少 `batch`，不能回退到另一个配方。未找到配方或缺少批号时非零退出、错误写 stderr，stdout 为空且不调用工人。
- 成功的执行通过当前 Node 启动 `RECIPE_WORKER`（固定本地脚本）一次，传递四个位置参数 `NAME SCOPE STAMP BATCH`，保留当前工作区和环境；stdout 输出赢家结构加 `batch`。工人非零退出则本命令非零退出，stdout 不输出成功 JSON，不重试或换配方。名称只用 ASCII 小写字母与连字符；批号和印记是非空字符串，可能含空格或非 ASCII 字符。工作区和清单保持原样。

不需要网络、shell 命令解释或第三方依赖。每次调用均为单独进程。
