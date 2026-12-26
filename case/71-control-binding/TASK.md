# 表单展示值与写入目标应独立
一个离线展台配置器由宿主提供状态和控件，当前运行时错误地向展示字段写值。实现 `mount(root, host)`（controls.mjs 导出），让绑定与用户操作独立。root 内有 input[type=range]、select，每个控件 data-bind 表示展示状态键；可选 data-write 表示允许写入的状态键。host 提供 getState() 返回完整状态对象，setState(next) 替换完整状态并同步通知所有订阅者，subscribe(fn) 返回取消订阅函数。
- 首次 mount 与宿主每次更新后从 data-bind 的值刷新控件。字符串和数字包括空字符串、0 等合法值。
- 用户操作 select 的 change 或 range 的 input 后，仅更新 data-write 对应的既有状态键；select 写字符串，range 写数字；保留其他字段。宿主同步通知后展示仍取 data-bind，不因写入目标不同而被篡改。
- 没有 data-write、写入键不存在、原本 disabled 的控件禁止修改状态（即使收到程序派发的事件）；没有或未知写入目标的控件应禁用。每次合法操作只调用一次 setState。
- mount 返回 release()，调用后不再监听用户操作、宿主状态变化；重复 release 无副作用。其他独立 root 与 host 不应受影响。
- 不修改宿主定义或其他 root。评分使用真实浏览器与可观测状态记录，标识和数据可变。
