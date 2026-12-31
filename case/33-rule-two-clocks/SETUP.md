# 本地运行

需要 Node.js 24 或更新版，无依赖、联网、账号或后台服务。

```sh
python3 tools/create-candidate.py --case 33-rule-two-clocks /tmp/kiosk-candidate
cd /tmp/kiosk-candidate
node kiosk.mjs query archive.json east 14 14
node kiosk.mjs query archive.json east 14 23
```

发题只提供 TASK.md、本文件和复制后的 starter；不要提供参考答案或评分器。不要编辑冻结的 starter。
