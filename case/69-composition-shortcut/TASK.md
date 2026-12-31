# 输入法确认不是发送快捷键

现场记录编辑器支持 Ctrl+Enter 或 Meta+Enter 发送（普通 Enter 和 Shift+Enter 仍由 textarea 插入换行，发送按钮仍有效）。当前实现会在输入法编辑期间误触发发送，造成文字丢失或不完整记录。修复这个问题，保留正常发送和原生文本编辑行为。

## 契约

- [data-draft] 为可编辑 textarea，[data-send] 为发送按钮。保留 POST /receipt，JSON body 为 {"text": 完整原始草稿}；成功后清空已发送的草稿。对一次独立有效快捷键，非空草稿只发送一次。
- 自 compositionstart 至 compositionend（包括取消）期间，来自编辑器的组合键不得触发发送或取消输入法默认行为；同样，快捷键事件 isComposing 为 true 或旧兼容事件 keyCode 为 229 表示输入法处理，不得触发发送，即便 compositionend 已先到达。
- 组合结束后下一次独立合法 Ctrl+Enter / Meta+Enter 立即有效，不得使用会阻挡正常快速操作的固定时间冷却。不要修改或模拟输入法的提交过程，也不要自行替换文字。
- 普通 Enter、Shift+Enter 换行保留；按钮点击与按钮键盘激活继续工作。保持草稿原样（包括非 ASCII 字符及换行）。

评测运行真实浏览器，使用实际浏览器组合输入以及明示的兼容事件重放，另通过独立本地接收端核对请求次数与正文。兼容重放不等同真实操作系统输入法/旧浏览器设备验证。
