# 本地试跑
Node.js 24，无需安装依赖。在候选目录运行：
```sh
node --input-type=module -e "import {fork} from './fork.mjs'; import fs from 'node:fs'; console.log(fork(JSON.parse(fs.readFileSync('demo.json')), ['desk','map']))"
```
独立评分器需要 Chromium；它用可替换的合成导览数据并实际点击导航。候选无需提供浏览器或测试依赖。
