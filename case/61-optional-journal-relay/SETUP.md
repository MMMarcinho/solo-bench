Node.js 20+，无依赖。运行 `node run.mjs - worker.mjs arg`（worker 是用户指定的 Node 脚本，例见下）。

```js
// 示例 worker.mjs（自行在候选目录外创建）
process.stdout.write(JSON.stringify({phase:'ready'})+'\n');
process.stderr.write('note\n');
process.exitCode=7;
```

开启旁路时传入本机 HTTP 收集端 URL，按 TASK 中的契约测试。评分器提供实际子进程与临时目录中的独立输入；无需把示例脚本提交到候选。
