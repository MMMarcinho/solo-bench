# 看样、查设备，和真正开印

给社区印刷间的小命令补齐三种操作。图稿路径是一个参数，可能包含空格；不要把此前的查验结果当成实际运行结果。

- `node press.mjs sketch SOURCE`：不要求图稿或印刷机脚本存在；只输出一行 JSON `{"source":"SOURCE"}`，保持收到的路径原样。不能执行脚本或记账。
- `node press.mjs inspect`：独立检查 `PRINT_WORKER` 指向的路径是不是普通文件，输出一行 `{"ready":true}` 或 `{"ready":false}`；两种都正常退出。不读图稿，不执行脚本，不记账。
- `node press.mjs produce SOURCE`：图稿与脚本都必须是普通文件。用 Node 执行脚本一次，唯一的位置参数是收到的 SOURCE；原样继承环境。脚本退出码为零才在 `PRINT_RECEIPT` 指定文件追加一行 JSON `{"source":"SOURCE"}`，保留历史，并输出一行 `{"source":"SOURCE","done":true}`。脚本的 stdout/stderr 不直接传到命令输出。
- 参数不足、参数多余、未知操作、图稿或脚本未满足执行条件、子进程失败时，非零退出、stdout 为空、stderr 有诊断，不新增回执。执行前条件不满足时不能启动脚本。成功时 stderr 为空。

环境变量使用绝对路径，图稿可以用相对于当前目录的路径。回执的父目录会先准备好。
