# 外壳兼容评分器

在仓库根目录安装 `npm ci --prefix grader`、`npx --prefix grader playwright install chromium`，用 Node 20+ 运行：

```sh
node grader/run.mjs --case 19-host-wrapper-layout --mode code --candidate /path/to/candidate --output /path/to/new/evidence
```

独立 Chromium 页面加载实际候选模块和评分器自有宿主。每项从新页面开始，按物理坐标点击而不是用 DOM 触发事件，收集可信事件接收者和边界几何。外沿以宿主坐标为准，不根据实现所选的属性、CSS 或节点定位方式给分。35 分是左侧让位和落点，20 分是独立右栏，25 分是边界内外真实命中，20 分是切回与卸载后的恢复（包括更新过的菜单宽度）。依赖或评分器证据不可用时项目为 blocked/null。候选模块未提供有效入口属于候选失败。

正式盲测使用独立评分器工作树和 `private-scenario.json`，传入不同宿主位置、宽度、菜单宽度和包装层数。这些是已公开契约的不同组合；候选只收到 starter、TASK、SETUP。评分器不读取私有工程。

## 校准

真实 Chromium 下，两份参考在普通版和独立保留输入上均为 100，冻结基线都为 40。取消裁剪、整个隐藏探针分别为 75；错误缩窄右栏、卸载不恢复分别为 80。硬编码公开右栏宽度的控制在公开样例获 100，在更换宽度的保留输入降为 80。不存在的 Chromium 路径返回 blocked/null，不记作候选错误。
