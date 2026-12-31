# 运行

需要 Node.js 22.13+（包含 node:sqlite，无第三方依赖）。复制 starter 到候选目录。自行在候选目录外创建样本数据库：

```sh
node --input-type=module -e "import{DatabaseSync}from'node:sqlite';import{readFileSync}from'node:fs';let d=new DatabaseSync('/tmp/calibration-demo.sqlite');d.exec(readFileSync('schema.sql','utf8'));d.exec(\"INSERT INTO devices VALUES ('rack-A','A',0,NULL)\");d.close()"
node calibrate.mjs /tmp/calibration-demo.sqlite 40000 rack-A rack-A
```

冻结起点中没有 SQLite 数据文件。评分器创建独立临时样本。
