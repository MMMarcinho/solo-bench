# 独立评分器

统一入口：

```sh
node grader/run.mjs --case 76-ordered-packet-delivery --mode code --candidate <候选目录> --output <新目录>
```

评分器为每项启动独立 HTTP loopback 服务及真实候选子进程，服务控制读取延迟、媒体类型、缺失、错误和中断，并独立记录每次 POST 原始解码后的 JSON、Content-Type、响应时点和 stdout 回执。每组内连续发送多个 JSON 行，失败后的下一行使用同一进程。

- text_exact（20）：保留原字符串和非空块边界，忽略纯空白块。
- mixed_order（25）：不同媒体类型归一化、字节编码、重复引用及原始块顺序，并用不同读取延迟和拓扑避免把完成顺序当输入顺序。
- unsupported（20）：后段未知 block 或不支持的媒体类型必须有明确失败回执且零次 POST；同进程随后可正常交付。
- read_failure（20）：后段缺失、非成功 HTTP 状态、正文中断时均必须阻止交付；区分 missing/read-error，下一行仍可使用。
- settle（15）：空包不交付，接收端非成功明确失败、不重复 POST，成功后才回执。

评分不限制读图并行度或实现结构。本仓库的评分器仅提供固定、可重复的公开校准场景；正式评测另用独立评分环境。评分器环境不可启动为 blocked/null，候选执行失败为失败分数。

## 校准

Node 24 下统一入口实际运行：两个独立参考实现均在公开场景及两组隔离合法变体得 100；冻结 starter 为 0。独立控制 `controls/make.mjs` 生成 trim-text 80、reorder 75、skip-unsupported 80、skip-read-failure 80、false-success 85，扣分分别对应其独立故障。独立评测环境的无效配置返回 blocked/null。没有运行真实 Agent 或模型。
