Node.js 20+。复制 starter 到候选目录后从该目录执行：

```sh
node placards.mjs workspace.json '{"op":"define","id":"a","title":"Spring","body":"Seeds"}'
node placards.mjs workspace.json '{"op":"place","id":"p","definition":"a"}'
node placards.mjs workspace.json '{"op":"view"}'
```

使用新的数据文件重置测试；不修改冻结 starter。
