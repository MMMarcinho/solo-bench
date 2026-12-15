# 续办清单：别把上一项工作做到了最新任务里

社区活动组用一个离线 CLI 交接物资准备清单。两个活动都可能有同名步骤。打开已有交接，再有人更新另一场活动时，“继续”和“完成步骤”仍应指向交接中记录的活动。修复已有 CLI，保留从未建立交接时的快速入口。

## 公开契约

用 Node 运行 `node desk.mjs <目录> bind <任务ID>`、`node desk.mjs <目录> resume` 或 `node desk.mjs <目录> done <步骤ID> <备注>`。目录已存在，其中：

- `ledger.json` 是数组。任务形如 `{id, revision, status, steps}`；任务 ID 唯一，`revision` 是独立编辑器分配的非负整数；`status` 为 `open` 或 `closed`。步骤形如 `{id, done, note}`，步骤 ID 在该任务内唯一，可能在其他任务重复。保留任务、步骤上的其他 JSON 字段及数组顺序。
- `handoff.json` 若存在，形如 `{"taskId":"精确ID"}`。除明确执行 `bind` 外，不得写入或清除它。只有文件不存在时才走快捷路径：选 revision 最大的任务，并列取 ID 字符串字典序最前者。文件存在但 JSON 无效、缺有效 taskId，或 taskId 不匹配任何任务时，必须报错，不能回退到最新任务或部分匹配。
- `bind` 只按完整 ID 查找，并建立或替换交接；成功退出 0 并在 stdout 打印单个 JSON 对象 `{taskId}`。查找失败保留原交接和清单。它不会改动清单。
- `resume` 是只读的，退出 0 并输出 `{taskId,nextStepId,status}`，其中下一步是第一个未完成步骤，没有则为 null。所有步骤完成不代表任务已关闭。
- `done` 只更新解析到的任务中的精确步骤：将 done 设为 true，将 note 设为完整输入备注（包括空格、换行或 Unicode）。成功退出 0 并输出 `{taskId,stepId}`。不得改变任务状态、revision、其他步骤、其他任务或交接。目标步骤不存在即失败，即使其他任务里存在同名步骤。不要求同时写同一文件、回滚或复原已损坏清单。
- 失败使用非零退出状态，不输出成功 JSON，且清单和交接的字节不变。成功输出无额外日志。每次命令都从新的进程启动，不依赖进程内缓存；不需要联网、第三方包或安装服务。

## 本地示例

示例清单由你创建：`garden` 的 revision 为 1，`library` 为 2；两者各有未完成的 `check`。先 bind garden，再运行 done check 并填一条备注。清单中只有 garden 的 check 完成，resume 仍报告 garden；删掉示例的交接文件才恢复默认选 library。评分会用不同 ID、数组顺序、revision 和步骤状态，并通过独立的命令与磁盘检查结果，不要求特定文件写法或内部数据结构。
