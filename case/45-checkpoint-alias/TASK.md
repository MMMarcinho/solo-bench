# 换了展签，入库流程不能少一步

小型展馆用一条命令将待入馆的藏品放入馆藏架。状态代码 `arrival → inspection → shelf` 固定；各馆可自由命名展签，甚至将两个阶段命名成同一个词。

实现 `node shelve.mjs <ledger.json> <item-id>`。账本是 `{items:[{id, stage, labels:{arrival,inspection,shelf}}],receipts:[]}`，可含其他字段或已有收据。每一步必须用保护模块 `ledger.mjs` 的 `commit(file,id,from,to)` 独立落盘；用其 `load(file)` 读账本。不要改保护模块或自行写账本。

- 从 arrival 启动时，先完成 inspection，再完成 shelf；已有 inspection 时只补 shelf。在 shelf 上重复请求以成功退出，不写账本、不中断其他藏品。
- 若写入失败，命令以非零退出，不吞掉错误；已经落盘的 inspection 必须保留。下一次进程从磁盘继续，不重复写入 inspection。夹具可用环境变量 REFUSE_SHELF=1 模拟末步写入被拒。
- 未知藏品 ID 以非零退出，完全不写账本。只处理目标藏品。收据展示名称由夹具从该藏品的标签生成，不能用标签决定阶段。
