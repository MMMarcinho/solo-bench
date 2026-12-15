# 评分方法

使用标准库启动真实 Node CLI，生成与起点无关的原始二进制素材和清单。每种损坏分别跑“空目标”和“旧目标”两条路径。损坏项目不会总在开头；指纹失配保持原字节长度。命令覆盖绝对与相对参数、嵌套文件、Unicode、空目录与已有无关文件。

| 独立项 | 分数 | 证据 |
| --- | ---: | --- |
| 合法输出 | 30 | 有效输入返回 0，实际输出目录与预期目录及文件哈希一致；原材料和无关备注不变。 |
| 文件集合完整性 | 25 | 缺项或多项返回 2；stderr 明确指认项目和正确相对路径。 |
| 字节完整性 | 20 | 同长度内容改变时返回 2；stderr 明确指认实际改变的项目。 |
| 预检顺序 | 25 | 所有无效构建都不改动实际目标路径，也没有创建后清理的瞬态事件；输入与清单不变。 |

每项全有或全无。目标最终状态由评测器递归观测；无效运行另用本地 `fs.watch` 观察父目录内目标名字、既有目标及其子目录。预先用独立事件验证观察器，不用程序输出推断是否写过。可审计证据在 `code/publication-trace.json`。文件系统观测无法用时返回 blocked/null；短程文件通知不是对任意操作系统/挂载点或异步后台进程的保证。

```sh
python3 tools/create-candidate.py --case 23-build-input-preflight /tmp/preflight-work
node grader/run.mjs --case 23-build-input-preflight --mode code --candidate /tmp/preflight-work --output /tmp/preflight-result
```

正式评测可在评测者隔离的副本中提供 `grader/23-build-input-preflight/private-scenario.json`；格式见 grader 的公开 fixture。只更换文件数据、相对路径和调用目录，TASK 要求不变。只把冻结起点、TASK 与 SETUP 发给被测者。不要把从公开仓库直接运行同一输入当成保密。未知程序需在无凭据的可丢弃环境运行。

校准可将任一 `reference/23-build-input-preflight` 中的 `publish.mjs` 覆盖到新候选，或用 `node grader/23-build-input-preflight/controls/make.mjs <variant> <candidate>` 写入反例。每次输出使用新目录。

在 Node 24/Linux 通过统一入口校准：两种独立参考实现（异步读取并保留已验证字节；同步遍历后复制）在公开及改组夹具均得 100；冻结起点 30；不拒绝多余文件 50；不检查摘要 55；先写再恢复 75（最终状态与参考相同，仍检测到瞬态事件）；写死公开输入名的对照从 100 降到 25。没有可用的有效评测夹具时返回 blocked/null。文件内容和发布前后状态的权重分别反映命令行为与写盘副作用，不能用正确的错误提示证明目标从未写入。
