# 收到停机回执，不等于设备已停

一个扫描工位只允许一张工单占用设备。现有控制器在设备接受「停止」指令时就腾出了工位；下一张工单可能在前一张尚未停稳时开始。修好 `desk.mjs`，无需改设备。

`createDesk(device, clock, grace)` 返回 `{ start(id), stop() }`。工单 ID 是互不相同的非空字符串。工位空闲时，`start(id)` 同步返回 true，并调用一次 `device.begin(id)`；否则返回 false，不启动设备。订阅 `device.onSettled(fn)`（返回取消订阅函数）以获知实际结束；回调收到工单 ID，不匹配的通知不改变状态。未申请停止的工单正常结束也回到空闲。

- 空闲时 `stop()` 返回兑现为 `"idle"` 的 Promise。运行中第一次 `stop()` 只发一次 `device.interrupt(id)`，并从这次调用起计时；同一工单的重复停止调用得到相同的最终结果，不再发指令，也不重置期限。设备返回的是指令回执（可能拒绝），不是工单已结束的证明。
- 期限内收到本工单结束通知，所有等待的停止调用兑现为 `"settled"`，不强制清理。未收到则调用一次同步的 `device.force(id)`，随后兑现为 `"forced"`。`device.force` 返回时已释放设备。
- 停妥（自然、确认或强制）时撤销工单订阅和待触发的超时。晚到的指令回执、其他工单的通知不能污染新工单。`clock.setTimeout(fn, delay)` 和 `clock.clearTimeout(handle)` 用法同普通计时器。设备可以在 `begin` 或 `interrupt` 调用期间同步发出结束通知；所有通知由设备给出，不能用墙钟或模拟延时来代替。
