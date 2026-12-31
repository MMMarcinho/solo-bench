# 独立 CLI 评分器

```sh
node grader/run.mjs --case 33-rule-two-clocks --mode code \
  --candidate /tmp/kiosk-candidate --output /tmp/kiosk-result
```

每次查询启动新的 Node 进程，读取评分器写入的合成档案。按独立预期核对退出码和 JSON 值，不导入候选源码、不依赖排序方式。每项只有该组全部探针成功才得分：

| 分数 | 外部行为 |
| --- | --- |
| 20 | 生效日决定优先级，未来规则只用于适用日期内的查询，已晚录的旧规则不抢占较新的生效日 |
| 25 | 按指定收录截止日重建同一生效日的不同视角，包括可知与未知的边界 |
| 20 | 同一生效日的更正按收录时间仲裁；重报和数组顺序不改结果 |
| 15 | 柜区隔离、没有合格记录时返回 null |
| 15 | 拒绝损坏档案、冲突三元组、无效参数；需先证明能完成一条有效查询 |
| 5 | 有效查询完成，档案文件字节及目录条目不被改动 |

公开评测使用未设置私有 seed 的默认夹具。在隔离的评分器副本中添加 `grader/33-rule-two-clocks/private-scenario.json`，格式为 `{"seed":整数}`（1–900000），可改变日期、标记、柜区和数组顺序；此文件不随候选发放。配置无效或 Node 子进程无法启动时返回 blocked/null。实际运行候选须有独立隔离环境；本评分器不是沙箱。未运行真实 Agent 或模型。

`reference/33-rule-two-clocks/kiosk.mjs` 是按约束扫描的参考答案。`controls/alternate.mjs` 先按收录日重建分区时间线；单独复制为候选目录的 `kiosk.mjs` 即可评分。`node grader/33-rule-two-clocks/controls/make.mjs <新目录> <control>` 生成错误控制，见下表。

## 校准

Node 24.24.0，统一入口，新目录运行。公开夹具和两套求值器替代夹具结果一致：

| 实现 | 分数 |
| --- | ---: |
| 参考答案 / 时间线实现 | 100 / 100 |
| 冻结 starter | 20 |
| `ignore-known`：读取截止日之后的条目 | 55 |
| `ignore-effective`：允许尚未生效的版本 | 80 |
| `receipt-first`：先比收录日 | 80 |
| `skip-correction`：同日不接受更正 | 80 |
| `wrong-scope`：跨柜区选规则 | 85 |
| `silent-conflict`：悄悄丢弃冲突记录 | 85 |
| `rewrite-archive`：正确返回结果但写入档案 | 95 |

缺少有效种子的私有夹具返回 blocked/null，不是候选失败。题目公开示例分别得出「柜台登记」和「柜台或预约」。
