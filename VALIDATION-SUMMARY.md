# Validation summary

This public summary omits local paths, raw logs, screenshots, and archived work. Validation results are tied to the scope and revision actually checked; they are not coding-agent leaderboard results.

## 题库整体基线检查

```bash
python3 tools/verify-source.py --all
python3 -m unittest discover -s tools -p 'test_*.py'
```

`--all` 检查具有 `case.json` 的实际题包目录（不含 `00-intro`），逐题输出 JSON，包含题包 ID、缺失/改动文件、额外文件及读取错误；任一题失败时整体非零退出，但其余题仍会检查。符号链接不属于冻结源码，拒绝检查与复制。原有无参数及 `--case ID` 单题用法保持不变。以上检查不运行候选代码、不安装依赖，也不计功能分。

以 [年底整合版本](https://github.com/MMMarcinho/solo-bench/commit/ff865262b856b36b4efb4907c429b96457cf54ef) 的题库为输入，本次整体检查通过 91/91 道题、277/277 个冻结文件；91/91 道题独立候选创建通过，候选文件集合与各自冻结清单一致；工具回归测试 14/14 通过。

## Case 33–91：年底整合验收（2026-12-31）

[整合 PR #60](https://github.com/MMMarcinho/solo-bench/pull/60) 将 31 个独立 PR 的 59 道新题合入主分支。合并前在整合树上完成 59 道冻结源码及候选创建检查，并实际执行 177 次 code 评分：

- 每题两套参考实现均为 100/100，共 118 个满分参考结果。
- 59 个冻结缺陷起点均低于满分；最终运行无 blocked/null、候选修改或 launcher 诊断。
- 公共评分测试 48/48、候选工具测试 7/7 通过。原有题目未参与这一次 177 次重跑。

这是评分器校准与整合回归，不是模型成绩。Case 01 仍缺移动端参考答案，Case 02 的 agent 评审未执行，Case 03 尚无评分器，Case 04 的完整 Chromium 正反对照仍未验证。基线源文件检查通过不代表这些缺口已补齐。

## 历史验证（2026-10-10 首次同步前）


- `python3 tools/verify-source.py --case 01-chatbot`: 75/75 current source files matched the manifest, including both generated avatars. The Case 01 task remains unsolved in the starter.
- `python3 tools/verify-source.py --case '02-GPT6 介绍页滚动效果'`: 3/3 starter files matched the manifest.
- `node --test grader/shared/test/*.test.mjs`: 33 passed, 0 failed. These cover the shared result protocol, pending/null behavior, candidate fingerprint and Case 02 entry points.
- The Case 02 **reference demonstration**, served from the local project and sampled in headless Chrome at 1180×757 and 390×844, earned 65/65 on deterministic code checks. At the title's mid-drag position, a 10.5-second pause held the same pose and reverse scrolling retraced it. Screenshot pixels confirmed a rendered title pointer and line-based blue selection. Static-title, body-only, hidden-pointer, and delayed-timer negative controls failed their relevant checks. This is a check of the reference demonstration, not a score for the deliberately incomplete starter.

No agent visual judge was run, so its 35 points remain `pending` with `null` scores, and the final score remains `null`. No physical device, full-page comparison to the source site, or clean dependency installation was performed. Browser evidence used Node v24.21.0, Chrome 154.0.8037.98, and an app-bundled Playwright 1.57.0; the repository lock declares Playwright 1.62.1. An earlier Case 01 build relied on Node types outside an isolated checkout and must not be described as a clean-environment pass.

## Case 04：双模式创建弹窗与异步竞态

- 基线四个文件的 SHA-256 与独立候选复制通过。共享评分器 38 项测试通过（原有 33 项及新增 5 项）。
- 本地 HTTP 冒烟验证通过，覆盖静态资源、模板乱序、双模式提交和非法请求拒绝；Node 模拟 DOM 复现了基线的错误预览与错误提交，并区分了本地修复对照。未发布修复对照。
- 当前环境不允许系统 Chromium 初始化所需的 socket，云端浏览器也不能访问执行工作区的 loopback。统一评分入口已验证缺少浏览器时返回 `blocked`、分数为 `null`；**没有在本环境验证完整 Chromium 正反对照，也没有产生有效评分**。在有 Chromium 的环境按 README 执行 Case 04 行为评分。
