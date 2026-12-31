# 本地运行

Node.js 24；无需安装依赖。在 starter 目录执行：

```sh
export RUN_LEDGER="$(mktemp -d)/sample"
node ledger.mjs record "Quartet" 100 ok
node ledger.mjs list
```
