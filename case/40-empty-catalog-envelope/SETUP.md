# 本地运行

使用 Node.js 24，无需安装依赖。在候选副本运行：

```sh
fixture=$(mktemp)
printf '%s
' '[{"code":"A-2","label":"Copper mallet"}]' > "$fixture"
CATALOG_FILE="$fixture" node catalog.mjs find mallet --json
CATALOG_FILE="$fixture" node catalog.mjs find saw --json
rm "$fixture"
```

冻结版本第二条命令输出人读提示，修复后应输出空数组。
