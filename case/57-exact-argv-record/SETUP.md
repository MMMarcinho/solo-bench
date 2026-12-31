Node.js 20+，不需要依赖或网络。复制 starter 到候选目录，从该目录运行：

```sh
REGISTER_STORE=./records.json node register.mjs put "Rack A" "check hinges" --rank 5
```

现有代码可以登记不带选项的记录，但没有准确的 argv 边界。只修改候选副本；评分器会从外部提供不同的登记文件并从真实 Node 进程检查结果。
