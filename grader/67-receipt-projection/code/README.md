统一入口：node grader/run.mjs --case 67-receipt-projection --mode code --candidate <目录> --output <新目录>
实际 Node 子进程导入候选，执行不同事件序列；逐项比较完整对象、输出顺序和输入是否改变。literal(15) 验证无损文本；origin(25) 验证先前匹配请求、主题/阶段及追加语义；identity(25) 验证重复、空的有效选择及不同票据独立性；shape(20) 验证格式和未知字段；recompute(15) 验证新调用不泄漏身份。私有评测副本可设置 private-scenario.json 的 seed（1 到 100000），不用公开私有配置。无效配置或环境问题阻断并返回 null；候选运行失败是评分证据。运行不可信候选需要独立隔离环境。

## 校准

Node 24.24.0 统一入口：两份独立参考均满分，冻结 starter 0；去除空白保留 85，忽略阶段 75，重复归档 75，强制转换非法选择 80，空回执错误接受 75；另测试跨调用共享状态与非法 seed（blocked/null）。两个额外隔离种子运行参考和 starter；改变标识、文本及跨票据交错顺序。未运行真实模型。
