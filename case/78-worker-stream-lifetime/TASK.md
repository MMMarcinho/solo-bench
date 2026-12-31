# 有状态加工流：一个传输故障结束整个流

一个离线文字加工器在专属 Node Worker 中累积数据。修复 client.mjs，使并发等待的请求正确结算；如果有状态的消息通道失效，不可继续用可能已经偏离的状态。

导出 `openStream(worker, {timeoutMs})`，其中 worker 是独占的 node:worker_threads Worker（可能有可观察包装，支持 on/off、postMessage、terminate），timeoutMs 是正整数。返回 `submit(payload)` 和 `close()`。submit 返回 Promise。每次调用向 worker 发送 `{id,payload}`；id 为互不重复的正安全整数，payload 原样发送。worker 可能异步乱序返回 `{id,value}` 或 `{id,error:字符串}`，且二者恰有一个字段（value 可为 null、false、0 等任意可克隆值）。收到有效、未结算的 id，分别 resolve(value) 或 reject(Error(error))。合法但未知/已结算的 id 不应影响其它请求。普通逻辑错误仅影响对应请求。

- 每个请求从 submit 调用起计时（不是收到前一条回复之后）；任何未完成请求达到 timeoutMs，整个流进入终止态。终止时所有尚未结算请求以 Error('timeout') 拒绝。
- close() 主动终止（Error('closed')）；worker 的 error、messageerror、非预期 exit、postMessage 同步抛错或格式非法的消息终止整个流（Error('transport')）。无效消息包括非对象、非正安全整数 id、缺失或同时包含 value 与 error、error 非字符串。
- 首个终止原因决定后续所有 submit 的拒绝理由。终止后一律不再发送新请求，也不能被迟到事件复活。调用 worker.terminate 恰好一次，清理所有尚未结算请求的计时器；重复 close() 无副作用。close() 不需等待退出。
- 不需要重新创建 worker、不重试、不改变 payload、无需支持取消单个请求；已结算请求不回退。
- 不要求某种数据结构，不要求监听器数量。请通过独立 Node 进程及真实 worker_threads 验证。

评测器观察真实传输次数、终止次数、Promise 结果与时间界限。隐藏变体仅改变合法 payload、返回顺序和故障组合。
