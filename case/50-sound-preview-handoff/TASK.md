# 50 · 换了播放器，旧预听还在走

音频目录的「预听」按钮使用宿主提供的播放器能力。工具栏可能先于播放器加载，播放器也可能在旧实例清理前换成新实例。修复 `preview.mjs` 导出的 `createPreview(host)`。只修改候选目录中的文件。

- `createPreview(host)` 同步调用一次 `host.subscribe(onAvailable)`，给工具栏返回同一个包含 `prepare(sound, signal)` 和 `reportFailure(error)` 的对象。宿主可能在订阅中同步通知，也可能稍后通知。每次调用 `onAvailable(player)` 都必须返回该次注册专用的清理函数。
- 每次通知使传入的播放器接管**后续**调用。旧清理函数（包括重复调用）不能清掉后来注册的播放器，即使两次是同一个对象。清理当前注册后不可用，不回退到老实例。
- `prepare` 必须总是返回 Promise；无播放器时拒绝，错误的 `code` 是 `PREVIEW_UNAVAILABLE`。有播放器时，在本次调用当下把原 `sound` 对象、原 `AbortSignal`、原方法接收者交给 `player.prepare`。成功时给回原句柄，失败时以原错误拒绝，包括播放器同步抛出的错误。切换/清理注册不重发、取消或改变已经委托的 Promise。
- `reportFailure(error)` 同步调用当前播放器的方法，保留接收者和参数原对象；无播放器则什么都不做。不要自行加载声音或补造句柄。

给定的宿主和播放器遵守上述接口。不需要实现播放器、定义 UI 或访问网络。开发时可用对象实现 `host.subscribe` 保存回调，手动通知一个带 `prepare` 和 `reportFailure` 的播放器。
