# 混合记录：附件未准备好，不发送半成品

一个离线观测记录转接器接收文字、样张引用，再将完整数据包交给本地收集器。当前工具会忽略不认识的内容，导致收集器收到看似成功的半成品。修复 `forward.mjs`。

以 `node forward.mjs <服务地址>` 启动进程。stdin 是一系列独立的 JSON 行，每行形如 `{"id":"packet-a","blocks":[{"type":"text","text":"  观察记录  "},{"type":"image","asset":"sample-a"}]}`。ID 和 asset 是非空字母、数字、连字符组成的字符串，ID 在一次进程内唯一；block 还可能是其他 type。每行按输入顺序结算，stdout 恰好输出一行结果，待 stdin EOF 后正常退出 0。错误不应终止进程，也不能影响下一行。

- 文字只在其 `trim()` 结果非空时纳入包；保留原字符串及文字块边界。
- image 通过 `GET /assets/<asset>` 从给定服务读取，成功响应含二进制正文和 Content-Type。以分号前的部分去除首尾空白并转小写；仅支持 image/png、image/jpeg、image/webp、image/gif。正文按原始字节编码为标准 Base64；不猜测扩展名，不解码图片。包的块顺序必须和输入相同，包括重复引用。
- 只有完整准备成功且至少有一个有效块时，向同一服务 `POST /receive`，JSON 正文为 `{"id":"packet-a","blocks":[{"type":"text","text":"  观察记录  "},{"type":"image","mime":"image/png","base64":"AQI="}]}`，Content-Type 为 application/json。绝不能先发送部分内容再补齐，也不能将无效内容丢弃后继续发送。
- 其他 type 或不支持的媒体类型为失败 `unsupported`；读取 404 为 `missing`；其他非成功 HTTP 状态或读取异常为 `read-error`；没有有效块为 `empty`。这些失败必须 **零次** POST。不要求对同一行的附件读取顺序或次数，也不考察一行含多种不同错误时的错误优先级。
- POST 恰好一次；成功 HTTP 状态输出 `{"id":"packet-a","ok":true}`；POST 非成功或请求异常输出 `{"id":"packet-a","ok":false,"reason":"delivery-error"}`，不要自动重试。其他失败使用相同字段格式和上述 reason。只有接收服务确认后才能报告成功。

输入 JSON 格式正确、文字块字段完整、image 引用有效格式但可能不存在。服务只在本地，不需要网络账号、真实图片或第三方依赖。不得修改服务或增加额外 stdout 内容。
