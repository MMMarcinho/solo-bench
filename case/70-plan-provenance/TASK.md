# 预览依赖必须指向读取时的产出者

印刷工作台可离线查看工序计划，而不实际运行工序。旧版用整张计划最后一次登记的产出者为每次读取绘制依赖，导致后续覆盖改变了前面工序的依赖指向。修复静态预览。

调用 `node preview.mjs plan.json`，输入为 JSON 数组。单个普通工序形如 `{"id":"mix","reads":[{"kind":"sample","name":"tone"}],"sample":["shade"],"setting":["ink"]}`。reads、sample、setting 可省略（视为空）；sample、setting 两个产出命名空间彼此独立。有且仅有三种读取：sample、setting 读取对应名字；step 读取指定已完成工序 ID（每个 ID 唯一）。计划还可有 `{"id":"pair","members":[普通工序,...]}`，成员不嵌套、同组写入名字在各命名空间内不冲突。组 ID 不作为可读取的工序。所有输入结构合法。

输出 JSON 数组，普通工序和组内工序按原声明顺序各占一行，组容器无独立行。每行恰为 `{"id":"mix","group":null,"sources":[{"kind":"sample","name":"tone","owner":null}],"dependencies":[]}`。group 为所属组 ID 或 null。sources 与 reads 逐项对应；owner 为该工序开始前最近已完成的产出者 ID，未存在用 null。dependencies 为按 sources 顺序第一次出现的非 null owner 去重数组。每个普通工序先读取再发布自身产出；同组的所有成员都读取进组前同一已完成工序集合和命名空间，全部处理后才发布产出。未来产出、自身本次产出及组内其它成员本次产出均不可见；覆盖同名值时，之前生成的行保持不变。

仅做静态分析，不实际运行工序，成功退出码为 0；运行结束后，输入文件字节与工作目录最终保持不变。评分使用不同名称、操作长度、组次序与读写组合，允许任何正确分析实现。Node.js 20+，无依赖。
