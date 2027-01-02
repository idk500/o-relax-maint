# O Relax 宣传片 · 工作流资产（可复用）

> 本文是宣传片的完整生产流程沉淀，供后续版本迭代直接复用。
> 单一事实来源：`src/spec.ts`（时间轴/文案常量）+ `src/lines.json`（旁白文本）。
> 屏幕上没有一帧是硬编码的——一切由旁白实测时长推到 90 BPM 拍格上。

## 1. 项目结构

```
promo/
  src/spec.ts          时间轴引擎 + 文案常量（CHANGES/ENDING/CUES/shots/pieces）
  src/lines.json       旁白文本（15 行，edge-tts 逐行合成）
  src/generated/vo.json  字级时间戳（tools/tts.py 生成，勿手改）
  src/Promo.tsx        主合成；Cover.tsx 三比例封面；components/ 各镜头组件
  tools/tts.py         edge-tts（晓晓）+ WordBoundary 字级时间戳；改过的行自动重合成
  tools/synth.py       numpy 合成 BGM/SFX/旁白总线（48 kHz，确定性种子）
  tools/mix.sh         sidechaincompress 闪避 + loudnorm（-15 LUFS）
  tools/mux.sh         静音画面 + 音轨混流
  tools/build.sh       全链路：tsc → TTS → 时间轴 → 合成 → 混音 → 渲染 → 封面
  tools/dump_timeline.ts  打印时间轴（改 spec 后先跑这个核对拍格）
  clips/               录屏素材（clipA/clipB2/clipC，30 fps CFR，540×1200）
  out/                 成片 + 封面
```

Python 依赖在 `orelax-maint-run6-2027-01-02/.tools/venv`（edge-tts / numpy / imageio-ffmpeg）。

## 2. 全量重建（一条命令）

```bash
cd orelax-re/promo
PROMO_PY=<run目录>/.tools/venv/bin/python bash tools/build.sh
```

改了 `lines.json` 文本时 TTS 会自动重新合成对应行（按 text/voice/rate 缓存），
无需 `FORCE_TTS=1`。渲染用 playwright 的 chromium headless shell（build.sh 内置路径）。

## 3. 常见迭代的操作路径

| 想改什么 | 动哪里 | 之后 |
|---|---|---|
| 旁白文案 | `src/lines.json` | 直接 `build.sh`（字幕/拍格自动跟随） |
| 改进清单/片尾文案 | `spec.ts` 的 `CHANGES`/`ENDING` | 同上；注意 `vo` 列表要与 lines.json 的 id 对齐 |
| 原版镜头右侧截图 | `public/shot-listen.png`（clipA 0.75s 抽帧，540×1200，本地生成、不进公开仓） | 换素材重抽即可；`Promo.tsx` 只给 `original` 镜头传 `screenshot` |
| 转场/落点音效 | `spec.ts` 的 `CUES`（锚点：`shot`/`say`/`src` 三种） | `sayAt` 锚词必须在对应旁白里，否则报错 |
| 音色 | `tools/synth.py` | 只跑 build.sh 的 3/4/5 段即可，不必重渲染画面 |
| 换录屏素材 | 重录后转 30 fps CFR，逐段像素扫描找转场帧 | 更新 `spec.ts` 里对应 shot 的 `pieces`（srcStart/srcEnd） |
| 封面 | `src/Cover.tsx` | 只跑 build.sh 第 7 段（三个 remotion still） |

## 4. 固定口径（内容规范，勿回退）

- 品牌称谓：一律写 **oddo**（社区对 OPPO 的昵称），不写 OPPO。README/release-notes
  等法律免责文本除外（那里保留真实主体名）。
- 内置口径：说「**场景内置**，离线也有全部场景」，不说「目录内置为底」。
- 功能说明必须包含：Android 16 不闪退、杜比/异世界手动开启、场景内置、关于页直达、
  **摘下耳机自动暂停**、**适配流体云等新功能**。
- 封面「社区维护版」下方固定一行「**致敬曾经的 colorOS**」。
- 片尾：感谢 oddo 曾经的付出；非官方社区维护，与 oddo 无关联。

## 5. 音效约定

- 场景切换：**毛毡钢琴和弦**（`felt_chord`，Am9/Cmaj9/Fmaj7/G6 循环，滚奏 40 ms，
  软锤头 + 轻微失谐合唱）。不用电子 whoosh/pop 之类的突兀音效做转场。
- 条目落点：chime（钟片）锚在每行第一个字出口帧；混音器三轨落下用 pop；片尾 swell。

## 6. 踩过的坑（复用时必读）

1. `adb screenrecord` 提前 pull 会拿到没写 moov 的坏文件——录制结束后等 5–6 s 再 pull。
2. WebView 首开有 ~1.2 s 白屏，clipC 的 pieces 硬切跳过（srcStart 5.4 之后才接页面）。
3. 录屏素材必须先 CFR 化（`ffmpeg -r 30`），转场帧用 Python 逐帧扫饱和度/亮度差找。
4. edge-tts 每行独立请求，网络抖动脚本自带 3 次重试；一次改多行时可分批跑。
5. 混音后响度 -15 LUFS；BGM 总线 -27 dBFS RMS、旁白 -19 dBFS，sidechain 闪避保清晰。
6. 换模型/中断后重建：先 `node tools/dump_timeline.ts` 确认时间轴，再决定从哪段续跑。
7. 公开仓同步只提交 `src/` 与 `tools/`（不含 clips/ 录屏与 out/ 成片，媒体过导出闸门）。
8. macOS 自带 bash 3.2 的坑：空数组 + `set -u` 会报 unbound variable（build.sh 已改 if
   分支）；`ffmpeg | grep | head -1` 在 pipefail 下 head 提前关管会让 grep 吃 SIGPIPE
   退出 141，脚本尾部的 cosmetic 管道要加 `|| true`（mix.sh 已修）。
9. points 镜头排版余量：6 条 bullet 会压到字幕带，5 条以内节奏正常；加条目前先
   `dump_timeline.ts` 看 changes 镜头帧数并抽帧目检。

## 7. 发布件同步

成片与封面复制到 `orelax-maint-run6-<date>/promo/`（含 `publish.md`、`report.md`），
NAS 备份脚本 ITEMS 覆盖 run 目录与 orelax-re，`tools/backup-to-nas.sh` 增量跑即可。
