# 预约按钮点过了，预约真的保存了吗？

一个共享工坊提供几个同名开放时段。页面自动化负责根据受理单选择该时段，并向调用方返回网站的实际处理结果。当前实现只选第一个按钮，然后把点击完成当作预约成功。

修复 `book.mjs` 中的异步导出 `book(order, portal)`。`order` 包含三个不透明字符串 `{slotId,revision,requestId}`。使用受控页面提供的接口：

- `await portal.observe()` 返回当前页面的 `{revision,slots:[{id,label}]}`。按时段 ID 匹配，不按名称或顺序。视图版本不匹配或缺少目标时不得点击，返回 `{status:'stale'}`；不要替用户改订其他时段。
- `await portal.click(slotId,requestId)` 执行真实页面按钮的点击，等待提交尝试结束。`{accepted:true}` 只表示页面接手请求，不表示已经写入。有可能返回拒绝。一次调用最多点击一次；不要自作主张重试。
- `await portal.readReceipt(requestId)` 独立读取当前可查的回执，返回 `null` 或 `{slotId,revision,requestId,receiptId}`。不把空回执、不匹配的回执或空编号当作成功。页面接手后再调用，且必须等点击尝试结束；若得到与订单完全匹配且编号非空的回执，返回 `{status:'confirmed',receiptId}`，否则返回 `{status:'unconfirmed'}`。拒绝的点击也不能报告成功。

只修改候选实现。不要调用站点内部接口、改动页面数据或模拟服务端结果。通过上述接口即可完成，不需要模型、外部网站或账号。
