# 运行

需要 Python 3.10+、FFmpeg 和 ffprobe（支持 Matroska、FFV1 与 PCM）。不需要下载任何音频或 Python 依赖。

```sh
python3 export.py timeline.json sample.mkv
ffprobe -v error -show_streams sample.mkv
```

候选只收到 TASK、SETUP 和由 `tools/create-candidate.py` 创建的 starter 副本。不要修改原始冻结副本。
