# 运行

Node.js 22 或更新版本，无需安装依赖。在候选目录执行：

```sh
printf '%s\n' '"wax:2\nink:1"' '"wax:2\nink:12\n"' '"ink:0\n"' | node console.mjs
```

每行输入是一个 JSON 字符串，每行输出一个含 `records` 和 `work` 的 JSON 对象。候选目录指解包的 starter 目录。
