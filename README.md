# solo-bench

一个可扩展的 coding-agent benchmark。目前收录 Case 01–91。Case 01/02 共用 code/agent 分工，Case 04–91 各有独立 code 评分器，并使用统一的 `grader/run.mjs`、结果 schema 与候选指纹。根目录 `index.html` 是书册目录，可进入 Case 02 的本地参考效果。Case 01 **没有实现移动端答案**；原始上游版本见 [`chatbot-baseline` 的固定 commit](https://github.com/MMMarcinho/chatbot-baseline/tree/609b54a171d6536357810ec9baf1d0785c30fff1)。

新增的 [Case 03：霓虹断线](case/03-cyberpunk-tactics/TASK.md) 是纯 HTML 赛博朋克战棋题目包，当前仅完成出题与空白起点，尚无参考答案或自动评分器。

后续建设见 [Roadmap](ROADMAP.md)：按阶段把实际工程问题独立重建为脱敏题包，区分候选素材、可复现缺陷与已验证题目。早期 A–G 选题记录保留在 [TODO.md](TODO.md)。

```text
solo-bench/
├── assets/                       # 两张生成头像原图
├── case/
│   ├── 00-intro/                # 新用例写作格式、模板
│   ├── 01-chatbot/
│   │   ├── TASK.md / SETUP.md
│   │   ├── case.json / source.sha256.json
│   │   └── source/             # 75 文件桌面设计衍生基线
│   ├── 02-GPT6 介绍页滚动效果/    # 中文文章动效题与最小 starter
│   ├── 03-cyberpunk-tactics/    # 战棋题目与空白 starter，暂无评分器
│   ├── 04-creation-dialog-race/ # 双模式表单竞态与本地 mock 服务
│   └── 05-stream-editor-continuity/ # 流式快照下的编辑连续性
├── reference/02-GPT6 介绍页滚动效果/ # 独立参考演示
└── grader/
    ├── 00-intro/               # 评分器开发规范、模板
    ├── run.mjs                 # 所有用例/两种方式的统一入口
    ├── shared/                # 统一协议、结果 schema、校验、聚合、测试
    ├── 01-chatbot/
    ├── 02-GPT6 介绍页滚动效果/    # Case 01/02 各有 code 与 agent 适配器
    ├── 04-creation-dialog-race/ # code 行为评分器
    └── 05-stream-editor-continuity/ # code 行为评分器与校准控制
```

## 1. 准备被测代码

需要 Node 20+、npm、Python 3 和 Chromium。依赖安装需要联网；应用运行不需要模型 API、密钥或真实账号登录。Case 04 使用随 starter 提供的本地 mock 服务，无额外应用依赖。

```bash
python3 tools/verify-source.py
python3 tools/create-candidate.py /tmp/chatbot-candidate
cd /tmp/chatbot-candidate
npm ci --ignore-scripts --legacy-peer-deps --cache /tmp/solo-bench-npm-cache
npm run dev
```

把 `case/01-chatbot/TASK.md`、`SETUP.md` 和候选源码交给 coding agent。盲测时把 `grader/` 放在它无法读取的独立环境；仅目录分开不能保证隔离。不可在只读基线 `source/` 中安装依赖或改代码。 `create-candidate.py` 会先按所选用例的清单校验基线；发现缺失、改动或额外文件时拒绝创建副本。已有候选不受影响。`source.sha256.json` 锁定当前设计衍生基线；固定的上游 commit 仅用于追溯来源。

## 2. 统一启动评分

```bash
cd /path/to/solo-bench/grader
npm ci --ignore-scripts --cache /tmp/solo-bench-grader-cache
npx playwright install chromium
npm test
cd ..

# 只执行 code 评分
node grader/run.mjs --case 01-chatbot --mode code \
  --candidate /tmp/chatbot-candidate --output /tmp/result-code

# 两种方式：未提供 judge 时，agent项明确 pending
node grader/run.mjs --case 01-chatbot --mode all \
  --candidate /tmp/chatbot-candidate --output /tmp/result-all

# 调用你自己的 judge CLI（JSON argv，不经 shell 拼接）
node grader/run.mjs --case 01-chatbot --mode all \
  --candidate /tmp/chatbot-candidate --output /tmp/result-judged \
  --agent-command '["your-judge-cli","--json"]'

# 或导入已实际执行的 judge JSON
node grader/run.mjs --case 01-chatbot --mode agent \
  --candidate /tmp/chatbot-candidate --output /tmp/result-agent \
  --evidence /tmp/evidence-manifest.json --agent-result /tmp/judge-result.json
```

已有系统浏览器时可加 `--chromium /usr/bin/chromium`。输出目录必须不存在，避免覆盖证据。`--metadata` 接受可选的 `run-metadata.template.json`；费用、用时、attempt 独立记录，不混入功能分。

没有绑定付费模型。`--agent-command` 由调用方提供，接收 `agent-request.json` 内容作为 stdin，stdout 返回规定 JSON，stderr 输出日志。该命令若使用付费服务，费用/授权由调用方负责。本包的 agent adapter 负责协议和证据校验，**不冒充已运行的 judge**。

## 3. 一种结果格式

所有路径都输出 `result.json`：版本、用例、本地 source revision、上游 commit、候选 fingerprint、统一 criteria、score、环境和成本/用时元数据。每个 criterion 都用 `id / method / status / score / max_score / evidence / reason`。

候选指纹的目录顺序显式固定为 `en-US` 排序，等价名称以原始字符串顺序区分；launcher 与 code adapter 共用同一实现，避免多语言路径因系统语言不同被误判为不同候选。历史证据仍应保留原样；如果旧版在其他 locale 下生成的指纹不再匹配，请重新运行对应候选以生成新证据，不要手工改写旧指纹。

- `passed / partial / failed`：已有证据，可计分
- `pending / blocked / not_run`：分数为 `null`
- Case 01/02：code 65分，agent 35分；缺任何项，`final_score` 都是 `null`
- Case 04：仅使用 code 评分，分值与判定规则见该题 rubric；不要求额外模型 judge
- 真实设备的键盘/安全区项需要 physical_device 证据；浏览器模拟不算
- `agent-request.json` 和 `evidence-manifest.json` 可用于后续 judge
- schema：`grader/shared/result.schema.json`；adapter协议：`adapter-result.schema.json`

code assertions按类别全有或全无；agent rubric有逐点锚定的部分分。详细要求见各自 `code/README.md` 和 `agent/`。新增用例先看两个 `00-intro/`。

## 当前验证状态

公开版的验证结果和环境限制见 [`VALIDATION-SUMMARY.md`](VALIDATION-SUMMARY.md)。基线 `npm run build` 已知 Node 类型缺失错误；评分器只允许精确两个既有诊断，不掩盖新增错误。没有真实 judge 或真机证据时不产生完整评分。

## 来源、安全和许可

上游来源为 https://github.com/MMMarcinho/chatbot-baseline ，固定 commit `609b54a171d6536357810ec9baf1d0785c30fff1`。当前 `source/` 是 `01-chatbot-local-design-avatar-v2`，参考用户本地 UI 组件的视觉语言所作的桌面设计衍生稿。未复制该私有参考仓库的代码或素材。开发机的旧压缩备份、原始验证日志、依赖和构建输出均不在公开仓库中。本仓库未附加开源许可证；来源见 `case/01-chatbot/PROVENANCE.md`。

候选 build/config 是可执行代码。请在无凭据、网络受 OS 限制的可丢弃容器运行。浏览器 request blocking 用于确定性，并不是代码安全沙箱。依赖生命周期脚本默认禁用；有依赖/config变化时先检查再运行。不要推送、部署或调用真实模型来完成本题。

## Case 02：滚动文章动效

`case/02-GPT6 介绍页滚动效果/starter/` 是故意未完成动效的候选起点；`reference/02-GPT6 介绍页滚动效果/` 是独立参考演示，不交给被测 agent。公开任务和设置分别见 `case/02-GPT6 介绍页滚动效果/TASK.md` 与 `SETUP.md`。参考效果使用原创文案、系统字体和抽象 CSS 媒体，是按公开观察独立编写的交互示例，不是原站整页像素复刻。

```bash
python3 tools/verify-source.py --case '02-GPT6 介绍页滚动效果'
python3 tools/create-candidate.py --case '02-GPT6 介绍页滚动效果' /tmp/scroll-story-candidate
node grader/run.mjs --case '02-GPT6 介绍页滚动效果' --mode all \
  --candidate /tmp/scroll-story-candidate --output /tmp/scroll-story-result
```

Case 02 复用既有结果格式与 `pending/null` 语义。中文标题“推出智能界面”的指针接触、拖动、释放、暂停及逆向滚动由 Chromium 独立采样；蓝色逐行高亮、窄屏、resize 和 reduced-motion 也由 code adapter 验证。验证摘要见 [`VALIDATION-SUMMARY.md`](VALIDATION-SUMMARY.md)。未调用 judge 时 agent 项保持 pending，`final_score` 为 null。

## Case 03：霓虹断线 · 赛博朋克战棋

题目要求用原生 HTML/CSS/JS 实现三人小队对抗企业安保的回合制战棋，涵盖赛博朋克视觉、寻路、AP、攻击、确定性敌方行为、胜负与重开。公开规则、验收流程与只读观察接口见 [TASK.md](case/03-cyberpunk-tactics/TASK.md)，运行与发题方法见 [SETUP.md](case/03-cyberpunk-tactics/SETUP.md)。

```bash
python3 tools/verify-source.py --case 03-cyberpunk-tactics
python3 tools/create-candidate.py --case 03-cyberpunk-tactics /tmp/cyberpunk-candidate
```

`starter/` 仅提供空白 HTML，不是游戏实现。本题暂未接入统一评分入口；不要对本题执行 `grader/run.mjs`。

## Case 04：双模式创建弹窗与异步竞态

题目提供带有竞态问题的创建弹窗与本地模板 mock 服务。被测 agent 需要修复模式切换、模板请求乱序或失败、关闭重开、字段保留及提交载荷一致性，不能仅通过禁用交互绕过问题。公开行为规则见 [TASK.md](case/04-creation-dialog-race/TASK.md)，运行与发题方法见 [SETUP.md](case/04-creation-dialog-race/SETUP.md)。

```bash
python3 tools/verify-source.py --case 04-creation-dialog-race
python3 tools/create-candidate.py --case 04-creation-dialog-race /tmp/creation-dialog-candidate
cd /tmp/creation-dialog-candidate
node server.mjs
```

starter 无额外 npm 依赖，使用 Node 启动本地应用。向 coding agent 仅交付题目说明与候选源码，不交付 grader。完成修改后，在 benchmark 根目录运行（评分器依赖按上文安装）：

```bash
node grader/run.mjs --case 04-creation-dialog-race --mode code \
  --candidate /tmp/creation-dialog-candidate --output /tmp/creation-dialog-result
```

如需使用已安装的系统浏览器，可追加 `--chromium /path/to/chromium`。本题的可重复交互由 code adapter 判定；具体证据与限制以本次 `result.json` 为准。starter 是待修复基线，不是参考答案。


## Case 05：流式任务笔记中的编辑状态保留

任务见 [TASK.md](case/05-stream-editor-continuity/TASK.md)。无后端和凭据；独立合成快照模拟 UI 更新。评分检查同一卡片的草稿、焦点和选区，卡片重排之后的实例隔离，以及移除、重新加入与换消息时的草稿生命周期。不评分视觉风格。

```bash
python3 tools/verify-source.py --case 05-stream-editor-continuity
python3 tools/create-candidate.py --case 05-stream-editor-continuity /tmp/stream-editor-candidate
node grader/run.mjs --case 05-stream-editor-continuity --mode code \
  --candidate /tmp/stream-editor-candidate --output /tmp/stream-editor-result
```

先安装 grader 依赖和 Chromium（也可传 `--chromium /path/to/chromium`）。评分器与校准命令见 [Case 05 grader](grader/05-stream-editor-continuity/code/README.md)。只向被测 agent 提供任务、启动说明和候选源码，不提供评分器或校准控制。

## Case 06：整理展板时区分移动与固定

[题目](case/06-board-placement-lock/TASK.md) · [运行](case/06-board-placement-lock/SETUP.md) · [评分设计](grader/06-board-placement-lock/code/README.md)。本地离线展板，验证临时移动、显式固定、整理避障及刷新恢复。不要求具体的布局算法。参考答案和校准材料位于独立的 grader 目录，仅供评审，不提供给被测 Agent。

```sh
python3 tools/verify-source.py --case 06-board-placement-lock
python3 tools/create-candidate.py --case 06-board-placement-lock /tmp/board-placement-candidate
node grader/run.mjs --case 06-board-placement-lock --mode code --candidate /tmp/board-placement-candidate --output /tmp/board-placement-result
```

## Case 07：笔记簿的统一预览开关

[题目](case/07-notebook-preview-preference/TASK.md) · [运行](case/07-notebook-preview-preference/SETUP.md) · [评分设计](grader/07-notebook-preview-preference/code/README.md)。一个小型离线应用，验证持久化的共享偏好在请求发出和回复显示这两个不同时间点的语义。参考答案和校准放在独立 grader 目录，不交给参测 Agent。

```sh
python3 tools/verify-source.py --case 07-notebook-preview-preference
python3 tools/create-candidate.py --case 07-notebook-preview-preference /tmp/notebook-candidate
node grader/run.mjs --case 07-notebook-preview-preference --mode code --candidate /tmp/notebook-candidate --output /tmp/notebook-result
```

## Case 08：拖动画板时不要闪现文字选区

[题目](case/08-pan-without-text-flash/TASK.md)考察鼠标拖动与浏览器原生文本选择的边界：拖动开始不能闪现选区，松手或取消后正文仍可选且可复制。[独立评分器与校准说明](grader/08-pan-without-text-flash/code/README.md)。

## Case 09：双指缩放后，抬起一指继续平移

[题目](case/09-touch-handoff/TASK.md)考察触点切换时视图与手势参照的分离：缩放后抬任一指不回跳，剩余手指立即接管平移。用 Chromium 触点和几何证据独立评分，见[评分契约和校准](grader/09-touch-handoff/code/README.md)。

```bash
python3 tools/verify-source.py --case 09-touch-handoff
python3 tools/create-candidate.py --case 09-touch-handoff /tmp/touch-candidate
node grader/run.mjs --case 09-touch-handoff --mode code \
  --candidate /tmp/touch-candidate --output /tmp/touch-result
```


## Case 10：流式简报的预览回退

[题目](case/10-preview-fallback/TASK.md)考察临时写入和最终回退：即使完成事件不改文字，也要按结果显示原文、清空或恢复预览。[独立评分和校准](grader/10-preview-fallback/code/README.md)。

```bash
python3 tools/verify-source.py --case 10-preview-fallback
python3 tools/create-candidate.py --case 10-preview-fallback /tmp/briefing-candidate
node grader/run.mjs --case 10-preview-fallback --mode code \
  --candidate /tmp/briefing-candidate --output /tmp/briefing-result
```


## Case 11：一镜推近，落到真正的入口

[公开任务](case/11-single-push/TASK.md)检验可重放的镜头轨迹；不是只对最后一帧截图。[独立评分和隐藏路径运行方式](grader/11-single-push/code/README.md)。

```bash
python3 tools/create-candidate.py --case 11-single-push /tmp/push-candidate
node grader/run.mjs --case 11-single-push --mode code \
  --candidate /tmp/push-candidate --output /tmp/push-result
```



## Case 12：转场接力，先收粒子再显内容

[题目](case/12-chapter-handoff/TASK.md)以双切换的实际 Canvas 像素评测转场退场、分阶段显现和乱序取帧。[评分与隔离路径](grader/12-chapter-handoff/code/README.md)。

```bash
python3 tools/create-candidate.py --case 12-chapter-handoff /tmp/chapter-candidate
node grader/run.mjs --case 12-chapter-handoff --mode code \
  --candidate /tmp/chapter-candidate --output /tmp/chapter-result
```

## Case 13：单目标构建不踩掉旁路产物

[题目](case/13-build-ownership/TASK.md)要求重建一个交付物时只清理它拥有的目录，其他文件保持原样且仍可导入。以真实 Node CLI、文件字节和消费端导入验证，[评分说明](grader/13-build-ownership/code/README.md)。

```bash
python3 tools/create-candidate.py --case 13-build-ownership /tmp/build-owner-candidate
node grader/run.mjs --case 13-build-ownership --mode code \
  --candidate /tmp/build-owner-candidate --output /tmp/build-owner-result
```

## Case 14：导出后，切镜和鼓点仍在指定时间

[题目](case/14-media-cue-timing/TASK.md)验证短片真正导出后，画面切点和音频脉冲仍贴合各自时间网格。以实际解码像素、PCM 与时间戳为证据，[评分说明](grader/14-media-cue-timing/code/README.md)。

## Case 15：移动画面，不要重算静止的正文

[题目](case/15-board-render-isolation/TASK.md)验证高频视口更新不再调用昂贵的历史正文渲染，且增删改仍然正确。通过实际浏览器几何、回调计数、DOM 与控件状态，[评分说明](grader/15-board-render-isolation/code/README.md)。

## Case 16：同名开头不是同一个模块

[题目](case/16-alias-stage-boundary/TASK.md)验证不同别名的匹配边界、优先级和单次改写；通过真实 Node 消费端导入区分正确路径与错误路径，[评分说明](grader/16-alias-stage-boundary/code/README.md)。

## Case 17：启动回执晚于流事件

[题目](case/17-stream-before-receipt/TASK.md)要求按精确配对键保留并补发早到分片和结束事件；[评分器](grader/17-stream-before-receipt/code/README.md)通过真实子进程逐行确认归属、输出顺序和队列清理。

## Case 18：点过按钮，不代表预约成功

[题目](case/18-booking-confirmation/TASK.md)区分同名时段、过期页面和成功回执；[评分器](grader/18-booking-confirmation/code/README.md)用浏览器实际提交与独立的记录、回执核对结果。

## Case 19：多一层宿主，也要点得到画板

[题目](case/19-host-wrapper-layout/TASK.md)要求嵌套宿主中的画板重获侧栏宽度，保留右侧控件，离开画板再恢复旧布局；[评分器](grader/19-host-wrapper-layout/code/README.md)用浏览器几何与实际点击核对。

## Case 20：从一条声音到整颗点阵星球

[题目](case/20-voices-to-globe/TASK.md)以交互报告为参考，要求引语拉远成文字墙，再随滚动连续聚合为由经纬数据驱动的点阵星球。[评分说明](grader/20-voices-to-globe/code/README.md)使用实际 Chromium 画面、经纬变体与键盘交互验证。

## Case 21：归档机重启后，不能再归档一次

[题目](case/21-restart-before-settlement/TASK.md)区分开工前可重试、开工后须等有效回执两种恢复路径。用真实进程强杀、重启和独立动作台账做[评分](grader/21-restart-before-settlement/code/README.md)。

## Case 22：续办清单，别改到最新任务里

[题目](case/22-resumed-task-binding/TASK.md)考察已绑定工作和最近更新项的区分。用独立 CLI 进程、磁盘清单和同名步骤验证[持久归属和原有快捷行为](grader/22-resumed-task-binding/code/README.md)。

## Case 23：发布前先对完整输入验收

[题目](case/23-build-input-preflight/TASK.md)要求在第一次写输出前完成输入盘点和字节摘要核验；[评分](grader/23-build-input-preflight/code/README.md)观察 CLI、文件内容和输出目录事件，能识别先写再撤销。

## Case 24：并行分组开始前先定好输入

[题目](case/24-parallel-group-snapshot/TASK.md)要求并行成员只读进组快照，组结束才提交结果。[评分](grader/24-parallel-group-snapshot/code/README.md)用真实子进程就绪屏障区分隔离和串行执行。

## Case 25：公告栏跨午夜时保持原位

[题目](case/25-midnight-bulletin/TASK.md)同时考察本地日历边界、前台午夜刷新和后台恢复。[评分](grader/25-midnight-bulletin/code/README.md)用 Chromium 检查可见标签、节点保留和无新增请求。

## Case 26：发送时跟随，翻历史时别抢滚动

[题目](case/26-history-scroll-ownership/TASK.md)区分主动发送和手动阅读；[评分](grader/26-history-scroll-ownership/code/README.md)观测真实滚轮、晚到的图片以及稳定行的视口位置。

## Case 27：调色样张：只有拿到图，才算用过

[题目](case/27-delivered-palette/TASK.md) · [评分与校准](grader/27-delivered-palette/code/README.md)

## Case 28：调低历史条数后，下一次请求立即生效

[题目](case/28-warm-history-limit/TASK.md) · [评分与校准](grader/28-warm-history-limit/code/README.md)

## Case 29：图像草稿切视图后还能发出去

[题目](case/29-dispatch-image-draft/TASK.md) · [评分与校准](grader/29-dispatch-image-draft/code/README.md)

## Case 30：导出代码示例，不吞掉正文

[题目](case/30-literal-code-export/TASK.md) · [评分与校准](grader/30-literal-code-export/code/README.md)

## Case 31：插件只接管自己的位置，退出后还给宿主

[题目](case/31-scoped-slot-lifecycle/TASK.md) · [评分与校准](grader/31-scoped-slot-lifecycle/code/README.md)

## Case 32：异步测试结束后，别把临时属性留在宿主上

[题目](case/32-async-property-scope/TASK.md) · [评分与校准](grader/32-async-property-scope/code/README.md)

## Case 33：回到当时，只用当时知道的规则

[题目](case/33-rule-two-clocks/TASK.md) · [评分与校准](grader/33-rule-two-clocks/code/README.md)

## Case 34：悬停只提示，定位才移动

[题目](case/34-note-locate/TASK.md) · [评分与校准](grader/34-note-locate/code/README.md)

## Case 35：图片长高，只挪必要的卡

[题目](case/35-local-growth-chain/TASK.md) · [评分与校准](grader/35-local-growth-chain/code/README.md)

## Case 36：抽屉和浮层，键盘该听谁的

[题目](case/36-drawer-key-ownership/TASK.md) · [评分与校准](grader/36-drawer-key-ownership/code/README.md)

## Case 37：复制出能独立走通的导览变体

[题目](case/37-independent-variant/TASK.md) · [评分与校准](grader/37-independent-variant/README.md)

## Case 38：路径存在，不等于浏览器已启动

[题目](case/38-browser-launch-receipt/TASK.md) · [评分与校准](grader/38-browser-launch-receipt/README.md)

## Case 39：列出来的配方，就是执行的配方

[题目](case/39-recipe-scope/TASK.md) · [评分与校准](grader/39-recipe-scope/README.md)

## Case 40：没找到，不等于读失败

[题目](case/40-empty-catalog-envelope/TASK.md) · [评分与校准](grader/40-empty-catalog-envelope/README.md)

## Case 41：导出能独立回放的评审三件套

[题目](case/41-offline-review-set/TASK.md) · [评分与校准](grader/41-offline-review-set/README.md)

## Case 42：两个排练组，不能进错房间

[题目](case/42-grouped-session-identity/TASK.md) · [评分与校准](grader/42-grouped-session-identity/README.md)

## Case 43：计数可以重算，原文不能变

[题目](case/43-exact-length-backfill/TASK.md) · [评分与校准](grader/43-exact-length-backfill/README.md)

## Case 44：看样、查设备，和真正开印

[题目](case/44-print-job-readiness/TASK.md) · [评分与校准](grader/44-print-job-readiness/README.md)

## Case 45：换了展签，入库流程不能少一步

[题目](case/45-checkpoint-alias/TASK.md) · [评分与校准](grader/45-checkpoint-alias/README.md)

## Case 46：记录到了，就立即交付

[题目](case/46-incremental-record-decoder/TASK.md) · [评分与校准](grader/46-incremental-record-decoder/README.md)

## Case 47：发布物要在两种宿主中真的能运行

[题目](case/47-dual-runtime-package/TASK.md) · [评分与校准](grader/47-dual-runtime-package/README.md)

## Case 48：停机回执不等于设备空闲

[题目](case/48-stop-settlement/TASK.md) · [评分与校准](grader/48-stop-settlement/README.md)

## Case 49：展牌翻新，不重领编号

[题目](case/49-linked-display-reload/TASK.md) · [评分与校准](grader/49-linked-display-reload/code/README.md)

## Case 50：换了播放器，旧预听还在走

[题目](case/50-sound-preview-handoff/TASK.md) · [评分与校准](grader/50-sound-preview-handoff/README.md)

## Case 51：同一刻开工，不该只剩一份记录

[题目](case/51-run-ledger-collisions/TASK.md) · [评分与校准](grader/51-run-ledger-collisions/README.md)

## Case 52：两把尺：外壳与编辑器分别适配

[题目](case/52-independent-size-scopes/TASK.md) · [评分与校准](grader/52-independent-size-scopes/README.md)

## Case 53：把最终文件完整带回起点

[题目](case/53-baseline-patch-roundtrip/TASK.md) · [评分与校准](grader/53-baseline-patch-roundtrip/README.md)

## Case 54：版式试读：只打开获确认的那一稿

[题目](case/54-versioned-preview-review/TASK.md) · [评分与校准](grader/54-versioned-preview-review/README.md)

## Case 55：直播清单：续写省功，改稿不串行

[题目](case/55-live-sheet-reparse/TASK.md) · [评分与校准](grader/55-live-sheet-reparse/README.md)

## Case 56：仅在内容被截断的边缘淡出

[题目](case/56-overflow-edge-readability/TASK.md) · [评分与校准](grader/56-overflow-edge-readability/code/README.md)

## Case 57：命令行登记：不要把选项吞进备注

[题目](case/57-exact-argv-record/TASK.md) · [评分与校准](grader/57-exact-argv-record/code/README.md)

## Case 58：直播助手：完整快照不是新的文字分片

[题目](case/58-sealed-stream-reconcile/TASK.md) · [评分与校准](grader/58-sealed-stream-reconcile/code/README.md)

## Case 59：离线工作坊手册的文档语言隔离

[题目](case/59-document-language/TASK.md) · [评分与校准](grader/59-document-language/code/README.md)

## Case 60：图册交付：不同导出方式保留正确的图片

[题目](case/60-document-media-projection/TASK.md) · [评分与校准](grader/60-document-media-projection/code/README.md)

## Case 61：执行结果和旁路日志不能一起失败

[题目](case/61-optional-journal-relay/TASK.md) · [评分与校准](grader/61-optional-journal-relay/code/README.md)

## Case 62：档案目录：结构驱动的可重入升级

[题目](case/62-shape-aware-migration/TASK.md) · [评分与校准](grader/62-shape-aware-migration/code/README.md)

## Case 63：统计区按需展开且保留宿主行为

[题目](case/63-metric-footer-disclosure/TASK.md) · [评分与校准](grader/63-metric-footer-disclosure/code/README.md)

## Case 64：公告及其区域关联必须原子更新

[题目](case/64-atomic-bulletin/TASK.md) · [评分与校准](grader/64-atomic-bulletin/README.md)

## Case 65：版面拖动只预览，释放才提交

[题目](case/65-layout-preview-commit/TASK.md) · [评分与校准](grader/65-layout-preview-commit/code/README.md)

## Case 66：结构化捕获失败与工作流结算

[题目](case/66-capture-settlement/TASK.md) · [评分与校准](grader/66-capture-settlement/README.md)

## Case 67：工作坊反馈回执的身份投影

[题目](case/67-receipt-projection/TASK.md) · [评分与校准](grader/67-receipt-projection/code/README.md)

## Case 68：图册推荐只记录最终展示

[题目](case/68-final-selection-exposure/TASK.md) · [评分与校准](grader/68-final-selection-exposure/code/README.md)

## Case 69：输入法确认不是发送快捷键

[题目](case/69-composition-shortcut/TASK.md) · [评分与校准](grader/69-composition-shortcut/code/README.md)

## Case 70：预览依赖指向读取时的产出者

[题目](case/70-plan-provenance/TASK.md) · [评分与校准](grader/70-plan-provenance/code/README.md)

## Case 71：展示绑定与交互写入目标独立

[题目](case/71-control-binding/TASK.md) · [评分与校准](grader/71-control-binding/code/README.md)

## Case 72：连续快照下仍能及时看到仪表板进展

[题目](case/72-snapshot-paint-window/TASK.md) · [评分与校准](grader/72-snapshot-paint-window/code/README.md)

## Case 73：合并状态看目标引用，而不是工作区

[题目](case/73-ref-integration/TASK.md) · [评分与校准](grader/73-ref-integration/code/README.md)

## Case 74：馆内标牌：共享定义与展位本地标题

[题目](case/74-linked-placards/TASK.md) · [评分与校准](grader/74-linked-placards/code/README.md)

## Case 75：步道图鉴：动效不能控制导航

[题目](case/75-link-motion/TASK.md) · [评分与校准](grader/75-link-motion/code/README.md)

## Case 76：混合记录：附件未准备好，不发送半成品

[题目](case/76-ordered-packet-delivery/TASK.md) · [评分与校准](grader/76-ordered-packet-delivery/code/README.md)

## Case 77：目录删除：按编号定位，按关系清理

[题目](case/77-catalog-removal/TASK.md) · [评分与校准](grader/77-catalog-removal/code/README.md)

## Case 78：有状态加工流：一个传输故障结束整个流

[题目](case/78-worker-stream-lifetime/TASK.md) · [评分与校准](grader/78-worker-stream-lifetime/code/README.md)

## Case 79：新一轮导览，从干净的起点开始

[题目](case/79-fresh-route-start/TASK.md) · [评分与校准](grader/79-fresh-route-start/code/README.md)

## Case 80：批量校准冷却期

[题目](case/80-calibration-cooldown/TASK.md) · [评分与校准](grader/80-calibration-cooldown/code/README.md)

## Case 81：展件回执的关联高亮

[题目](case/81-receipt-component/TASK.md) · [评分与校准](grader/81-receipt-component/code/README.md)

## Case 82：样张对照：逻辑尺寸一致，历史目标不随草稿漂移

[题目](case/82-scaled-comparison/TASK.md) · [评分与校准](grader/82-scaled-comparison/code/README.md)

## Case 83：拆开的 SDK，真正由消费者安装

[题目](case/83-packed-consumer-boundaries/TASK.md) · [评分与校准](grader/83-packed-consumer-boundaries/code/README.md)

## Case 84：展品登记的局部更新

[题目](case/84-selective-record-update/TASK.md) · [评分与校准](grader/84-selective-record-update/code/README.md)

## Case 85：离线展厅：恢复进行中的布展任务

[题目](case/85-exhibit-checkpoint/TASK.md) · [评分与校准](grader/85-exhibit-checkpoint/SCORING.md)

## Case 86：展柜草稿的生命周期落盘

[题目](case/86-lifecycle-draft-flush/TASK.md) · [评分与校准](grader/86-lifecycle-draft-flush/code/README.md)

## Case 87：工作间巡检覆盖预览

[题目](case/87-workshop-inspection-envelope/TASK.md) · [评分与校准](grader/87-workshop-inspection-envelope/README.md)

## Case 88：仅在可信快照覆盖时升级旧档案

[题目](case/88-authoritative-archive/TASK.md) · [评分与校准](grader/88-authoritative-archive/SCORING.md)

## Case 89：观察报告：区分附注来源与正文

[题目](case/89-provenance-report-view/TASK.md) · [评分与校准](grader/89-provenance-report-view/README.md)

## Case 90：旧版课程完成后延续新章节

[题目](case/90-course-continuation/TASK.md) · [评分与校准](grader/90-course-continuation/SCORING.md)

## Case 91：展品入场：截止前的协作调度

[题目](case/91-exhibit-arrival-deadline/TASK.md) · [评分与校准](grader/91-exhibit-arrival-deadline/SCORING.md)
