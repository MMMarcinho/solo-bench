# 离线工作坊手册：由文档决定语言

这个工具导出一个无需网络的互动练习页。现有实现会错误地套用当前版本或浏览器的语言。修复入口 `node publish.mjs <bundle.json> <output.html> [snapshot-id]`。输出应为可以直接打开的独立 HTML，不修改输入。未指定快照时导出 working，指定时使用对应快照的完整文档。

输入 JSON 为 `{working:doc,snapshots:[{id,document:doc}]}`，其中 doc 包含 `title`、`body`、`fieldLabel` 三个非空字符串，以及可选 `locale`。ID 唯一。标题、正文、字段标签是作者内容，不翻译，不当成 HTML 解析，包含标点、尖括号、引号或非拉丁文字时仍保留。语言仅限 `en` 或 `fr`，缺省或缺少该字段时单独回退 `en`，不可从其他版本、浏览器或系统继承。

- 页面 `html[lang]`、互动区域 `#exercise[lang]` 与所选文档的有效语言一致。选择不同快照后，分别打开导出文件，不能互相受影响。
- 保留 `#title`、`#body`、`#answer-label`、`#answer`、`#send`、`#reset`、`#status`。按钮可按，字段可输入，标签与字段相关联；状态区域可被辅助技术识别。
- 预设交互文案如下，始终由导出文档的语言决定，不随打开它的浏览器语言改变。初始状态显示 Ready / Prêt；空值提交（纯空白也算空）显示 Enter an answer. / Saisissez une réponse.；有内容提交显示 Answer recorded. / Réponse enregistrée.，保留填写内容；重置清空输入并恢复初始状态。按钮文案 Submit / Envoyer、Reset / Réinitialiser。
- 对未知快照 ID 或选中文档中明确存在但不支持的 locale，退出码非零，不创建新的输出文件。不要求验证无关文档或更广泛的 JSON 格式错误。
- 无网络依赖、无需账户、无真实提交。不得修改已生成的其他 HTML 或源 JSON。
