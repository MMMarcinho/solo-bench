Node.js 24+，无需依赖、网络或账号。在候选副本中修改 bulletin.mjs，保留 schema.sql 和 CLI 入口。初始化示例：

```sh
node -e 'new (require("node:sqlite").DatabaseSync)("sample.db").exec(require("node:fs").readFileSync("schema.sql","utf8"))'
node bulletin.mjs put sample.db '{"key":"demo","message":"Doors open","zones":["north","east"]}'
node bulletin.mjs get sample.db demo
```
正式评测仅提供 TASK、SETUP 和冻结 starter；评分器及参考答案独立保管。
