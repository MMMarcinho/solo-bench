# 独立评分
通过真实 npm pack、tar 解包、隔离 Node ESM 消费进程评估，禁用网络安装和生命周期脚本。参考答案不交给被测人。
- 核心 25：无 UI / 视图依赖的 core 独立安装和全部格式化输入、协议对象。
- 宿主 25：明确 runtime / peer 声明，实际不同本地宿主包，调用次数和返回对象身份。
- 兼容 20：真实旧入口与新入口的对象 / 函数身份及运行依赖。
- 分发 20：三个真实 tarball 的内容白名单、条件类型及导入路径实际存在，从消费者运行 Node 条件解析；不要求特定编译工具。
- 样式 10：独立消费者解析 CSS 导出并读取原字节。
每项使用全部断言通过才得分。工具不可用或候选指纹发生变化标 blocked/null。候选构建或安装后功能失败按实际观察计分。正式评分须将代码及其输入与候选隔离。

校准方式：复制 starter 到临时独立目录，分别用 reference/build.mjs 或 reference/alternate.mjs 替换其 build.mjs。统一 grader/run.mjs 指向候选副本和新的输出目录；仅把参考构建文件复制到副本。controls/make.mjs 针对主参考生成单一缺陷：dup-legacy（复制协议对象）、fake-host（假宿主）、no-css（错导出）、wrong-peer（不兼容 peer）、core-host（core 引入宿主）、no-types（丢类型入口）。基线仅有 core。正反校准的分数分别为两套参考 100、基线 25、各缺陷 80/75/90/75/50/80。
