# 本地运行

需要 Node 20+，无需安装依赖。复制冻结 starter 后，在副本中运行：

```sh
node build.mjs lib fixtures
node build.mjs demo fixtures
node --input-type=module -e "import label from './dist/lib/index.mjs'; console.log(label)"
```

修复前最后一步报找不到文件；正确时打印 `灯塔模型`。可以再改 demo 输入，换附件名并只重建 demo，检查 lib 保持不变。
