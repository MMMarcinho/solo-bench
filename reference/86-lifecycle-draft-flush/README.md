# 参考答案

在独立候选目录中，将 `app.mjs` 或 `alternate.mjs` 复制为候选的 `app.mjs`；其他 starter 文件保留。两种实现分别使用挂载所有权对象检查与代际编号隔离，统一维护 dirty 标记、同步 flush 与定时器回收。不依赖具体运行内部结构。
