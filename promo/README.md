# O Relax 社区维护版 · 宣传片工程（Remotion v5，数据驱动双画幅）

本工程用 Remotion 生成 O Relax 社区维护版（v140 / `idk500-270102`）的横版与竖版宣传片及三比例封面：

- 横版成片：`out/O-Relax-promo-140.mp4`（1920×1080 · 30 fps · 86.67 s · 2600 帧 · H.264 + AAC 192k，含 B 站右上角互动组件安全区）
- 竖版成片：`out/O-Relax-promo-140-9x16.mp4`（1080×1920 · 30 fps · 86.67 s · 2600 帧 · H.264 + AAC 192k，底部 220 px 平台安全区）
- 三比例封面：`out/cover-16x9.png`、`out/cover-4x3.png`（左下角 `>= 15%` 平台 UI 安全区留空）、`out/cover-9x16.png`

旁白（Microsoft `edge-tts`）、治愈环境 BGM 与毛毡钢琴/钟片音效全部由代码合成，无第三方版权音频素材。

运行环境（`package.json` 固定）：`"type": "module"`、`remotion 4.0.553`、`@remotion/cli 4.0.553`、`react 19.3.1`、`react-dom 19.3.1`。渲染默认复用本机 Playwright Chrome Headless Shell（可通过 `BROWSER_EXECUTABLE` 覆盖，不联网下载浏览器）：

```text
$HOME/Library/Caches/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-mac-arm64/chrome-headless-shell
```

## 目录与数据流

- **`src/spec.ts`（单一时间轴事实来源）**：定义 7 个镜头（`title` / `original` / `clipA` / `changes` / `clipB` / `clipC` / `ending`）、结构化要点（`ORIGINAL_ITEMS` 3 条、`CHANGE_ITEMS` 6 条）、片尾 5 行（`ENDING`）、视频分段（含 `cropTop`/`cropBottom`/`zoom`/`caption`）与 19 处音效 cue。镜头时长由旁白实测时长向上取整到 90 BPM 拍格（1 拍 = 20 帧）；卡片进场帧相对 `shot.start` 自动对齐旁白首词，字幕自动防重叠。
- **`src/lines.json` + `src/generated/vo.json`**：16 句旁白文本。支持 `text`（屏幕字幕）与 `speak`（TTS 发音覆盖，如 `end2` 屏幕显示 `向 oddo 敬礼。`、朗读按 `向欧多敬礼。`），可选 `voice`/`rate`/`pitch`；`tools/tts.py` 自动写入逐字 WordBoundary 时间戳。
- **`src/theme.ts` + `src/layout.ts` + `src/components/`**：深青柔光极光背景 + 呼吸进度条 + 毛玻璃 Bento 卡片 + 手机视口裁剪；`makeTokens(w, h)` 同时驱动 16:9（`Promo`）与 9:16（`Promo9x16`），无需维护两套逻辑。
- **`src/Cover.tsx`**：`Cover16x9` / `Cover4x3` / `Cover9x16` 共用一套封面文案与视觉体系。
- **`public/`（本机素材，不进公开仓）**：`clipA.mp4`、`clipB2.mp4`、`clipC.mp4`（540×1200、30 fps CFR 模拟器录屏）以及 `shot-listen.png`、`cover-mixer.png`（540×1200 静帧）。

## 快速命令

依赖：Node.js 22+ 与含 `edge-tts`、`numpy`、`imageio-ffmpeg` 的 Python 虚拟环境（`PROMO_PY`，默认自动探测项目 venv）。

```bash
# 全流程前台构建（tsc -> tts -> timeline -> audio -> render16x9 -> render9x16 -> covers -> stills -> qa）
bash tools/build.sh

# 分阶段运行（支持逗号组合）
bash tools/build.sh --only=tsc,timeline
bash tools/build.sh --only=audio,qa
bash tools/build.sh --only=render16x9,render9x16,covers,stills,qa

# 试听音色/读音对比包（输出 3 套 12–13s 混音样本到运行目录 audition/）
"$PROMO_PY" tools/tts.py --audition

# 确认音色后强制重生成全部 16 句旁白并重混重检
FORCE_TTS=1 bash tools/build.sh --only=tts,timeline,audio,qa

# 自动化质检与公开仓 5 项导出闸门
node tools/qa.ts --mode=static   # 时间轴 + 双画幅布局碰撞 + 文案红线
node tools/qa.ts --mode=audio    # 静态 + mix.wav LUFS/TP/零削波/死寂段
node tools/qa.ts --mode=full     # 全部 + 16:9/9:16 成片编码与 3 封面校验
bash tools/export-gate.sh ../public
```

完整方法论、口径红线、录屏要点与踩坑记录见 [WORKFLOW.md](WORKFLOW.md)。

## 录屏与素材说明

- 本仓库的 `.gitignore` 屏蔽了 `public/*.mp4`、`public/*.png`、`node_modules/`、`build/`、`out/`、`review/`；重建前需把录屏与截图放回 `public/`（历史归档位于运行目录 `promo/clips/`）。
- 模拟器录屏建议开启 `-gpu host`，录制 `screenrecord --size 540x1200 --bit-rate 6M` 结束后等待 5 秒以上再 `adb pull`，并转 `30 fps CFR`。
- `clipC` 在模拟器中打开项目主页时会带出系统 "WebView Browser Tester" 顶部栏，`src/spec.ts` 已为网页段配置 `cropTop: 162, cropBottom: 64` 进行视口级裁除；若换真机录屏，同步调整分段与裁剪参数即可。
- 长时间渲染请在前台直接执行，避免后台脱壳进程被 SIGTERM 中断。
