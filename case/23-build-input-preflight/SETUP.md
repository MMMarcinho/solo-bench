# 本地运行

需要 Node.js 20 或更高，无需安装依赖、联网或登录。从候选目录运行：

```sh
node publish.mjs gallery.json samples preview
```

`gallery.json` 与 `samples/` 是一个原始示例，当前起点对原样素材正常复制；修改、移除或添加素材可重现未完整验证的缺陷。请在候选副本中做实验，使用新输出路径；不要改冻结起点。评测会从独立目录用同一 CLI 和自有素材调用，不依赖这些固定示例名字。
