# 运行

需要 Node.js 22+ 和 Git，无依赖安装。候选工作区仅包含本题 starter。

```sh
node export.mjs <repo> <baseline> > handoff.patch
git -C <clean-checkout> apply /absolute/path/to/handoff.patch
```

干净副本必须位于 baseline。补丁为空代表无需应用。
