# 参考实现

把本目录的 app.mjs 和 painter.mjs 覆盖到冻结 starter，按 SETUP 启动。引语层、图形层和原生滚动互相独立。短线和经纬点共用身份，按归一化位置在两种布局间插值；不累积滚动轨迹。使用 Canvas 2D 做正投影，不依赖 Three.js 或 WebGL。

也可以保留 app.mjs，把 alternate/painter.mjs 覆盖为候选的 painter.mjs。这个版本用不同的分布和插值、直接按 CSS 像素绘制，不依赖边界圆或经线装饰。
