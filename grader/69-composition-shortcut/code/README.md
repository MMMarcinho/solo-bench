统一入口：node grader/run.mjs --case 69-composition-shortcut --mode code --candidate <目录> --output <新目录> --chromium <可执行文件>。

独立本地接收端记录实际 POST 请求和正文，评分不读取候选的事件处理源码。实际 Chrome DevTools Protocol imeSetComposition / insertText 产出真实的组合文本变化、可信 compositionstart 与观察到的 compositionend；本环境的结束事件 isTrusted 为 false（不代表物理输入法），组合期间的快捷键及旧兼容事件使用明示的事件重放，结束后发送和普通编辑/按钮使用实际浏览器键盘点击。独立原生 textarea 先验证浏览器组合输入能力；失败则 blocked/null，不以普通字符串填充冒充组合输入。real_ime 30；modern 15；legacy 20；cancel 10；editing 15；button 10。各独立浏览器上下文检查发送请求次数、正文、草稿、输入法按键未 preventDefault。legacy 场景连续执行旧兼容事件和独立普通快捷键，中间不插入休眠。

## 校准结果

Node 24.24.0、Chromium158、统一入口：主参考与替代参考在默认及两组额外隔离场景均100；冻结 starter 均25。移除旧兼容防护80、只判断 isComposing 55、固定冷却25、禁用快捷键10。无效评估配置 blocked/null。真实设备、OS 输入法、旧 WebKit 行为未在本轮验证；事件重放仅验证声明的兼容轨迹。未运行真实模型。

独立 evaluator 副本可用 private-scenario.json 设置 seed（1–100000 正整数），改变中文文本、修饰键和视口；不要随候选分发此文件。正反控制可重复运行，运行不可信候选需独立隔离。
