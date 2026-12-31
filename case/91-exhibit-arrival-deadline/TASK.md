# 展品入场：截止前的协作调度

离线展览准备工具接收依时间排序的操作列表。当前实现会过早宣布完成，而且接待人员有时被重复安排至已占用的接待点。修复 `schedule.mjs`，输出每次操作处理后的状态。

## 协议

`node schedule.mjs` 从 stdin 读取一个 JSON 对象，stdout 仅输出 JSON 状态数组（每个操作对应一个快照，顺序与输入一致）。

输入：
- `deadline`：非负整数截止时刻（包含该时刻）；`arrivalAt`：接待人员可入场的最早时刻，非负整数，可大于截止时刻。
- `locations`：按优先级排列、无重复的非空接待点 ID 数组（允许空数组）；`blocked`：其中已被占用的接待点 ID 数组，无重复。
- `events`：对象数组，`at` 为非负整数，非递减（可以同一时刻多条）。`type` 为 `tick`（刷新）、`pack`（展品打包完成）、`check`（文件核对完成）或 `release`（释放已占用的接待点；带 `location` 字段，值来自 locations，重复释放无害）。
- 仅需处理上述合法输入；两个完成标记初始均为 false，不因重复操作而清零。

输出每项严格为 `{"status":"active","at":0,"packed":false,"checked":false,"arrival":null,"blocked":[]}` 形状。status 可为 active、complete、expired；arrival 为首次选中的接待点 ID 或 null，blocked 始终按 locations 顺序排列（初始输入可乱序）；它只记录外部占用，不因接待人员入场而新增项。

## 每条操作的处理顺序

1. 如果状态已是 complete 或 expired，忽略整个操作（包括时刻、释放与标记），返回完全相同的终态快照。
2. 更新 at。如果时刻严格大于 deadline，立即转为 expired，不执行该操作的副作用。
3. 否则处理事件：pack/check 分别设置自身标记；release 仅移除对应占用；tick 不修改标记或占用。两个标记都为 true 时立即转为 complete，不再处理本次接待安排。
4. 仅在仍为 active，且当前时刻 >= arrivalAt、arrival 为 null 时，选取 locations 中首个不被外部占用的点。若无可用点，则保持 null，等待下一条合法操作（可为同一时刻）。已经安排过的接待人员不得因为重复刷新、释放更高优先级位置或其他事件重新安排。

截止时刻本身允许操作；即使尚未完成也保持 active，首次超过截止才过期。两个完成标记独立于接待安排。批量空事件返回空数组。实现可以使用任意等价的状态机结构。
