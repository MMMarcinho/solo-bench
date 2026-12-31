# 独立评分：图片长高，只挪必要的卡

隔离候选目录，仅向参测者提供 TASK、SETUP 和冻结 starter。评测端用 Node 和 Playwright 启动回环 HTTP 服务器，不向候选提供校准源，不需要外部网络。公开 grader 的样例可复现，不是保密输入；正式评测可在独立 grader 副本中配置 `private-scenario.json`（整数 seed 1–100000），只改变公开契约内的尺寸、间距、ID、顺序和缩放。评测端不读取候选源码来判断实现方式。

| 评分项 | 分数 | 证据 |
| --- | ---: | --- |
| 真实加载边界 | 20 | 初始卡片尺寸和相机来自配置；服务器持有请求时卡位不动；释放后 Chromium 解码的是正确尺寸的照片，指定卡实际增高。 |
| 最小连锁位移 | 35 | 第一张卡只与中间卡横向相交，中间卡再推后续卡；两个预留空隙均抵消相应推量。以本地坐标检查最小落点，不只检查最终没有重叠。 |
| 影响范围 | 25 | 远处卡保持不动；横向边缘恰好相接的旁路样例中，第一跳仍必须发生，但不能触发第二跳。 |
| 相机与静默路径 | 20 | 同高更新、重复载入、缩小和重新加载不会移动已稳定的卡；缩放只改变比例。验证真实说明更新、图片移除与解码、图片不重复，以及相机与卡片的几何。 |

从画板上 100 单位宽的参考轴将真实 DOM 几何反算为画板本地坐标。回环服务先独立验证合成 PNG 能被浏览器解码，再在完成待加载采样后释放照片。每项证据包含实测快照和相应预期；候选行为不符合契约是失败，浏览器、评测素材配置或底层证据不可用则 blocked/null。检测在真实事件和有限安定采样窗口内进行，不证明任意延迟、任意浏览器或用户设备上的正确性。

```sh
# 在仓库根目录安装 grader 锁定依赖，准备 Playwright Chromium 或传其可执行路径。
npm ci --prefix grader
d="$(mktemp -d)"
node grader/35-local-growth-chain/controls/make.mjs "$d/reference" reference
node grader/run.mjs --case 35-local-growth-chain --mode code --candidate "$d/reference" --output "$d/result"
# 使用系统 Chromium 时向同一命令追加 --chromium /path/to/chromium
```

独立正文路径：`reference` 在图片解码后按原始上下顺序结算所有局部约束；`observer` 观察实测高度，把新增的冲突沿相关边传播。两者不共享约束实现。用 `make.mjs` 的 `baseline`、`direct`、`global`、`fixed-delta`、`touching`、`screen-coordinates`、`repack` 分别检验：不处理叠加、只推近邻、整板堆叠、固定量近似、把恰好相接当相交、混用屏幕与画板尺度、普通通知复位。
