# 运行方式

使用 Python 3（含标准库 sqlite3），无需网络。可运行 `python3 init_sample.py sample.db` 生成示例数据库，再运行 `python3 registry.py sample.db prism '{"quota":0,"note":"","tags":[]}'`。不要修改初始化脚本或依赖示例的固定 ID；实现需要处理符合契约的任意数据库。
