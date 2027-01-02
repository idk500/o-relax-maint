# 02 · 宣传片与封面数据驱动生产工作流（v5）

> 覆盖 O Relax 社区维护版宣传片（16:9 横版 + 9:16 竖版）及三比例封面（16:9 / 4:3 / 9:16）的端到端生产、音频合成、自动化质检与投稿发布流程。
> 工程目录：`$WS/orelax-re/promo/`（同步至公开仓 `promo/`；详细工程速查另见 [`../../promo/WORKFLOW.md`](../../promo/WORKFLOW.md)）。

---

## 1. 数据驱动架构（SSoT）

宣传片内没有任何一帧是硬编码的。一切时间、字幕、动画和音效都从两个文件自动派生：

1. **`src/spec.ts`**（时间轴与结构化文案 SSoT）：
   - `FPS = 30`、`BPM = 90`、`BEAT = 20` 帧。
   - 每个镜头时长 = `max(minBeats, ceil((lead + lines + gaps + tail) / BEAT))` 拍，对齐 90 BPM 节拍。
   - 结构化内容：`ORIGINAL_ITEMS`（3 项）、`CHANGE_ITEMS`（6 项，含 `{text, tag, icon}`，同时保留 `ORIGINAL`/`CHANGES` 字符串数组兼容）、`ENDING`（5 行固定文案）、`SHOTS`、`CUES`。
   - **逐条进场公式**：`item.frame = Math.max(0, sayAt(tl, line.id, word) - shot.start - 8)`——**必须相对于 `shot.start`**（绝不能减去 `line.start`），同时输出 `lineStart` / `lineEnd` 供 `Points.tsx` 在朗读期间点亮当前卡片。
   - **字幕零重叠**：`buildTimeline()` 自动钳位相邻字幕 `[start, end)`，杜绝同屏叠字。
   - **片断级裁剪**：`PieceDef` / `TimedPiece` 支持 `cropTop` / `cropBottom` / `zoom` / `caption`（如 `clipC` 第 3 段设 `cropTop: 162, cropBottom: 64`，干净裁掉模拟器 "WebView Browser Tester" 栏与底部导航条）。
2. **`src/lines.json`**（16 句旁白 SSoT）：
   - 每条支持 `{ id, text, speak?, voice?, rate?, pitch? }`。
   - `text` 永远原样渲染为屏幕字幕；`speak` 仅送给 `edge-tts` 控制专名读音（如 `end2.text = "感谢 oddo 曾经的付出。"`，`end2.speak = "感谢 O-D-D-O 曾经的付出。"`）。
   - `wordExitMs()` / `sayAt()` 不区分大小写，优先匹配 `vo.words`（来自 `speak ?? text`），回退 `speak` → `text`。

---

## 2. 依赖与一键分阶段构建（`tools/build.sh`）

- **Python 环境**：运行目录 venv（`$WS/orelax-maint-run6-2027-01-02/.tools/venv/bin/python`，含 `edge-tts`、`numpy`、`imageio-ffmpeg`）；`build.sh` 会自动探测，也可显式传入 `PROMO_PY`。
- **Chromium 渲染内核**：`BROWSER_EXECUTABLE` 默认指向 `${HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-mac-arm64/chrome-headless-shell`。

```bash
cd "$WS/orelax-re/promo"

# 全量前台执行：tsc -> tts -> timeline -> audio -> render16x9 -> render9x16 -> covers -> stills -> qa
bash tools/build.sh

# 按阶段精准执行（支持逗号组合）
bash tools/build.sh --only=tsc,timeline
bash tools/build.sh --only=audio,qa
bash tools/build.sh --only=render16x9,render9x16,covers,stills,qa

# 修改音色 / 语速 / 音高后强制重生成全部 16 句旁白
FORCE_TTS=1 bash tools/build.sh --only=tts,timeline,audio
```

> **前台渲染铁律**：Remotion 渲染（`tools/render.ts`、`tools/stills.ts`）务必在**前台**运行，切勿放后台脱壳；长渲染（约 2 分钟）在后台易被外部会话管理器发送 SIGTERM 中断。

---

## 3. 音频生产：试听选型 → 治愈环境 DSP → 两遍线性响度

### 3.1 音色试听（`tools/tts.py --audition`）

调整旁白声音或专名读音前，先生成对比试听包（与新版治愈 BGM 混音并统一至 `-15 LUFS`，输出至运行目录 `promo/audition/`）：

```bash
"$PROMO_PY" tools/tts.py --audition
```

当前 3 组对照基线（12–13 秒片段，覆盖开场 + `end2` + 特性句）：
1. `01-yunxi-warm-ODDO.mp3`（推荐默认）：`zh-CN-YunxiNeural`，`-6%`，`-1Hz`，`O-D-D-O`；
2. `02-xiaoxiao-soft-ODDO.mp3`：`zh-CN-XiaoxiaoNeural`，`-8%`，`-3Hz`，`O-D-D-O`；
3. `03-yunxi-warm-Ohdo.mp3`：`zh-CN-YunxiNeural`，`-6%`，`-1Hz`，`Oh-do`（单变量发音对照）。

维护者耳测选定方案后，更新 `tools/tts.py` 默认值或 `src/lines.json`，执行 `FORCE_TTS=1 bash tools/build.sh --only=tts,timeline,audio`。

### 3.2 确定性环境音轨与音效（`tools/synth.py`）

- 48 kHz 立体声纯 NumPy 合成（无第三方采样、无 `scipy` 依赖，镜像填充 FFT Butterworth 滤波 + 升余弦淡入淡出）。
- **BGM 织体**：温暖低通和声垫 + 稀疏毛毡钢琴动机 + 柔润低频托底 + 立体声合成海浪/微风粉噪底（约 `-38.5 dBFS`，180–1100 Hz），无机械感 FM 弹拨。
- **场景转场与提示音**：
  - 5 处场景切换固定使用**毛毡钢琴和弦**（`felt`，逐谐波 `tau` 衰减，>99.7% 能量在 1 kHz 以下，**严禁电子 whoosh**）；
  - 要点进场用柔和钢片琴/马林巴 `chime`，混音加轨用轻盈水滴 `pop`，进片尾用呼吸 `swell`。
- **旁白总线**：按活跃语音帧（`> -42 dBFS`）做 RMS 归一化，导出 `build/vo_bus.wav`。

### 3.3 混音与混流（`tools/mix.sh` + `tools/mux.sh`）

- `tools/mix.sh` 执行三级处理：
  1. 旁白预处理：`85 Hz` 高通 + 轻量 `acompressor` + `alimiter`，降低波峰因数，防止两遍 `loudnorm` 退化；
  2. **仅对 BGM 施加平滑 sidechain 闪避**（15 ms / 520 ms / 4.5:1），不压制 `sfx` 钟片与转场和弦；
  3. **真两遍 `loudnorm`**（`I=-15:TP=-1.5:LRA=11`），强制断言 `normalization_type == "linear"`，为 AAC 192k 留足 ≥0.5 dB 真峰值余量。
- `tools/mux.sh <silent.mp4> <out.mp4>` 将静音 H.264 成片与 `build/mix.wav` 混流（`-c:v copy -c:a aac -b:a 192k -ar 48000 -shortest -movflags +faststart`），同时服务 16:9 与 9:16 两个画幅。

---

## 4. 双画幅渲染与三比例封面（`tools/render.ts`）

`src/Root.tsx` 注册了 5 个合成，由 `tools/render.ts` **单次 bundle** 连续渲染：

| 合成 ID | 尺寸 | 输出文件 | 说明 |
|---|---|---|---|
| `Promo` | 1920×1080 @ 30 fps | `out/O-Relax-promo-140.mp4` | 横版主片（`changes` 为 2×3 毛玻璃 Bento 网格） |
| `Promo9x16` | 1080×1920 @ 30 fps | `out/O-Relax-promo-140-9x16.mp4` | 竖版主片（`changes` 为 1×6 卡片栈，字幕最多 2 行居中胶囊） |
| `Cover16x9` | 1920×1080 PNG | `out/cover-16x9.png` | B 站横版封面 |
| `Cover4x3` | 1440×1080 PNG | `out/cover-4x3.png` | 4:3 信息流封面 |
| `Cover9x16` | 1080×1920 PNG | `out/cover-9x16.png` | 竖版短视频封面 |

录屏素材采集、中文化、30 fps CFR 转码、像素差分定帧与 WebView 顶栏高度测量详见 [04-emulator-qa-recording.md](./04-emulator-qa-recording.md)。

---

## 5. 自动化质检与双画幅审片（`tools/qa.ts` + `tools/stills.ts`）

### 5.1 三档自动化 QA 闸门（输出 `build/qa-report.json`）

```bash
# 仅静态闸门：时间轴断言 + 16:9/9:16 布局碰撞数学 + 文案红线
node tools/qa.ts --mode=static

# 静态 + 音频闸门：增加 build/mix.wav 响度/峰值/削波/时长/死寂段校验
node tools/qa.ts --mode=audio

# 全量发布闸门（必须 100% PASS，退出码 0）
node tools/qa.ts --mode=full
```

`--mode=full` 强制验收标准：
- **时间轴**：`item.frame` 严格递增且在 `±12f` 锚点窗口内、字幕零重叠、piece 倍速 `∈ [0.4, 3.0]`、`build/timeline.json` 与 `spec.ts` 总帧数一致。
- **布局碰撞**：1920×1080 与 1080×1920 两个画幅下，卡片组、手机框、片尾卡片均不与底部字幕胶囊或安全边距重叠。
- **音频指标**（`build/mix.wav` 及两份最终 MP4）：综合响度 `-15.0 ± 1.0 LUFS`、真峰值 `≤ -1.0 dBTP`、零削波（`max_volume < -0.05 dB`）、时长与 `timeline.json` 偏差 `≤ 0.1 s`、正文无 `> 2.5 s` 死寂段。
- **视频与封面**：1920×1080 与 1080×1920 均为 `30 fps`、`h264` + `aac ~192 kb/s`；三张封面 PNG 尺寸精确匹配。
- **文案红线**：`spec.ts` / `lines.json` / `Cover.tsx` 无禁词、无 `OPPO`、保留完整 6 条 `CHANGES` 与 5 行 `ENDING`、保留 `≥ 5` 处 `felt` 转场。

### 5.2 双画幅审片接触表（`tools/stills.ts`）

```bash
node tools/stills.ts          # 生成 review/16x9/*、review/9x16/*、guides-*.png 及 contact-16x9.png / contact-9x16.png
```

接触表强制采样**逐条进场检验帧**（`pre1` 0 条可见 → `only1` 仅第 1 条可见 → `after3` 仅前 3 条可见 → `all` 全 6 条可见）以及 `clipC` 网页段与安全线叠加帧。人工目检确认无逐条错位、无标题栏泄漏、无文字裁切后，方可进入归档与投稿。

---

## 6. 内容红线与投稿前核对清单

- **社区品牌称谓**：宣传片文案、封面与投稿简介一律写 **`oddo`**，不写 `OPPO`（法律免责页除外）。
- **6 条改进清单（固定语义，勿回添「场景内置」）**：
  1. `新系统适配：Android 16 不再闪退`
  2. `非 ColorOS 手机也可以使用`
  3. `杜比内容与异世界场景可手动开启`
  4. `关于页直达项目主页与问题反馈`
  5. `摘下耳机，自动暂停播放`
  6. `适配流体云等新功能`
- **封面必含元素**：`社区维护版` + 正下方 `致敬曾经的 colorOS`、`O Relax`、`2.2.37-maint · Android 8.0 及以上`、含 `离线可用` 的 3 枚卖点胶囊、`idk500.github.io/o-relax-maint`、`非官方社区维护，与 oddo 无关联`。
- **片尾 5 行**：主页地址、`GitHub Issues · B 站搜索 idk500`、`感谢 oddo 曾经的付出`、`还有什么改进的想法，也可以在评论区留言`、`非官方社区维护，与 oddo 无关联`。
- **交付与公开仓同步**：
  1. 将最终成片（`O-Relax-promo-<vc>.mp4`、`O-Relax-promo-<vc>-9x16.mp4`）与 3 张封面同步至当轮运行目录并核对 `shasum -a 256`；
  2. 同步宣传片**纯源码**至公开仓 `promo/` 并执行 `bash tools/export-gate.sh ../public`（5/5 必过，详见 [03-landing-page-public-sync.md](./03-landing-page-public-sync.md)）；
  3. 投稿前按运行目录 `promo/publish.md` 核对 B 站标题、简介、标签与互动口径（不做额外置顶或刻意评论区运营）。
