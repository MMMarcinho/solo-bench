# 档案目录：数据库升级不能只看版本号

一个离线档案 CLI 正在从旧版 SQLite 表结构升级。现有启动器在新库创建最新表之后仍会依据旧版本号追加列；某些中途恢复的库也会重复添加列。

修复 `node catalog.mjs <数据库路径>`。该命令打开实际 SQLite 文件，成功时退出码 0，stdout 只输出 JSON `{"version":3}`；错误时非零退出、stderr 给出诊断，不得输出成功 JSON。

支持新库，以及旧版或部分升级状态（版本记录为 1、2 或 3，也可能没有记录）。只要求输入库的已有表符合下列基本结构，新增列可以各自独立地已存在或缺失；已有的非空编号无重复。
- `sheets(id INTEGER PRIMARY KEY, label TEXT NOT NULL)`，新列 `note TEXT NOT NULL DEFAULT ''`。
- `receipts(id INTEGER PRIMARY KEY, title TEXT NOT NULL)`，新列 `serial TEXT NOT NULL DEFAULT ''`。
- 版本使用 SQLite `PRAGMA user_version`，成功后为 3。
- 新库必须创建齐全；旧库只补缺列；当已有列存在时保留原值；所有旧行、ID 以及其他已有内容不丢失。新增列在旧行上的值为默认空字符串。
- `receipts.serial` 必须受数据库自身约束：允许多条空字符串，不允许相同非空值，即使直接通过 SQLite 写入。已有名为 receipt_serial 的正确约束时不要重复创建，也要处理已存在列但缺约束的库。
- 连续多次独立进程启动结果一致，升级后新增旧式 INSERT（省略新增列）仍可用，原有约束与不相关表不得被破坏。

允许重新组织升级逻辑；无需实现查询、联网、并发升级、损坏数据库恢复、回退或未知未来版本。不要把测试状态写进 CLI，必须实际操作传入的数据库文件。
