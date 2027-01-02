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
   - `text` 永远原样渲染为屏幕字幕；`speak` 仅送给 `edge-tts` 控制专名读音（如 `end2.text = "向 oddo 敬礼。"`，`end2.speak = "向欧多敬礼。"`）。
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

经多轮试听（覆盖 `Xiaoxiao`、`Yunxi`、`Xiaoyi`、`HsiaoChen`、`Ava` 与不同 `oddo` 拼读方案），当前锁定主成片默认配置：
- **`zh-CN-XiaoxiaoNeural`**，`rate="-8%"`，`pitch="-3Hz"`，叠加 `mix.sh` 柔润人声暖度与齿音收敛 EQ；`end2` 屏幕写 `向 oddo 敬礼。`，朗读 `speak="向欧多敬礼。"`。

后续若需更换音色，先通过 `--audition` 生成对比包让维护者耳测选定，再更新 `tools/tts.py` 默认值或 `src/lines.json`，执行 `FORCE_TTS=1 bash tools/build.sh --only=tts,timeline,audio`。

### 3.2 确定性环境音轨与音效（`tools/synth.py`）

- 48 kHz 立体声纯 NumPy 合成（无第三方采样、无 `scipy` 依赖，镜像填充 FFT Butterworth 滤波 + 升余弦淡入淡出）。
- **BGM 织体**：温暖低通和声垫 + 稀疏毛毡钢琴动机 + 柔润低频托底 + 立体声合成海浪/微风粉噪底（约 `-38.5 dBFS`，180–1100 Hz），无机械感 FM 弹拨。
- **场景转场与提示音**：
  - 6 处场景切换（含进入片尾的温暖 `Cmaj9` 解决和弦）固定使用**毛毡钢琴和弦**（`felt`，逐谐波 `tau` 衰减，>99.7% 能量在 1 kHz 以下，**严禁电子 whoosh 或嘈杂噪音**）；
  - 要点进场用柔和钢片琴/马林巴 `chime`，混音加轨用轻盈水滴 `pop`。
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

### 4.1 B 站安全区与互动组件规范（参考 `fairy-video-kit`）

所有安全区坐标在 `src/layout.ts` 的 `BILIBILI_SAFE_ZONES` 与 `src/Cover.tsx` 的 `COVER_CONTENT_BOUNDS` 中单一定义，并在 `src/components/Guides.tsx`（仅审片叠加，绝不导出进成片）与 `tools/qa.ts` 中自动校验零碰撞：

- **正片时长底线**：最终成片时长硬性要求 **`>= 60.0 s`**（`>= 1800` 帧）。
- **外部配置原则**：B 站三连/关注/关联视频卡片及可选单题两选互动投票仅在 B 站创作中心后台配置，**绝不烧录进视频像素**；是否启用在 `publish.md` / `video-description.md` 中声明。
- **16:9 横版正片（1920×1080）**：
  - 章节间互动组件固定预留**右上角安全区** `interactiveTopRight: { x: 1360, y: 44, w: 500, h: 140 }`（不额外插入转场留白），全片 7 个镜头均保证 0 px 重叠。
  - 底部播放器控制条参考区 `playerBarBottom: { x: 0, y: 960, w: 1920, h: 120 }`。
- **9:16 竖版正片（1080×1920）**：
  - 底部 `220 px` 平台 UI / 手势安全区 `platformBottom: { x: 0, y: 1700, w: 1080, h: 220 }`，竖版双行字幕胶囊抬高至 `y < 1700`。
- **封面左下角 >= 15% + 右下角时长角标安全区**：
  - `Cover16x9`（1920×1080）：左下角 `bottomLeftUi: { x: 0, y: 842, w: 730, h: 238 }`（38% 宽 × 22% 高）彻底留空（无文字/卖点胶囊/URL/免责），左侧主文 `y <= 804 < 842`，右下角手机框避开时长角标。
  - `Cover4x3`（1440×1080）：左下角 `bottomLeftUi: { x: 0, y: 842, w: 547, h: 238 }` 彻底留空，左侧主文 `y <= 780 < 842`，右下角同步避让。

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
- **布局与安全区碰撞**：1920×1080 与 1080×1920 两个画幅下，卡片组、手机框、片尾卡片均不与底部字幕胶囊、`BILIBILI_SAFE_ZONES`（16:9 右上角互动区 / 9:16 底部 220 px 安全区）重叠；`Cover16x9` 与 `Cover4x3` 左下角 >= 15% UI 安全区 100% 留空；正片总时长 `>= 60.0 s`。
- **音频指标**（`build/mix.wav` 及两份最终 MP4）：综合响度 `-15.0 ± 1.0 LUFS`、真峰值 `≤ -1.0 dBTP`、零削波（`max_volume < -0.05 dB`）、时长与 `timeline.json` 偏差 `≤ 0.1 s`、正文无 `> 2.5 s` 死寂段。
- **视频与封面**：1920×1080 与 1080×1920 均为 `30 fps`、`h264` + `aac ~192 kb/s`；三张封面 PNG 尺寸精确匹配。
- **文案红线**：`spec.ts` / `lines.json` / `Cover.tsx` 无臆测停更/泛化崩溃措辞、无 `OPPO`、版本号统一 `idk500-270102`、保留完整 6 条 `CHANGES` 与 5 行 `ENDING`（含 `向 oddo 敬礼`）、保留 `≥ 5` 处 `felt` 转场。

### 5.2 双画幅审片接触表（`tools/stills.ts`）

```bash
node tools/stills.ts          # 生成 review/16x9/*、review/9x16/*、guides-*.png 及 contact-16x9.png / contact-9x16.png
```

接触表强制采样**逐条进场检验帧**（`pre1` 0 条可见 → `only1` 仅第 1 条可见 → `after3` 仅前 3 条可见 → `all` 全 6 条可见）以及 `clipC` 网页段与安全线叠加帧。人工目检确认无逐条错位、无标题栏泄漏、无文字裁切后，方可进入归档与投稿。

---

## 6. 内容红线与投稿前核对清单

- **社区品牌称谓**：宣传片文案、封面与投稿简介一律写 **`oddo`**，不写 `OPPO`（法律免责页除外）。
- **客观措辞红线**：严格坚持事实表述——统一写「自 2023 年 12 月后再未更新」「非 ColorOS 手机不再闪退」「适配 Android 16 流体云与系统媒体卡片」，不使用臆测原厂停更态度或泛化描述系统崩溃范围的说法。
- **6 条改进清单（固定语义，勿回添「场景内置」）**：
  1. `非 ColorOS 手机不再闪退`
  2. `适配 Android 16 流体云与媒体卡片`
  3. `杜比内容与异世界场景可手动开启`
  4. `摘下耳机，自动暂停播放`
  5. `关于页直达项目主页与问题反馈`
  6. `60 帧轻量化 · 保留原版纯净体验`
- **封面必含元素**：`社区维护版` + 正下方 `致敬曾经的 colorOS`、`O Relax`、`idk500-270102 · Android 8.0 及以上`、3 枚卖点胶囊（`非 ColorOS 也能用`、`离线可用`、`多轨混音 · 定时关闭`）、`idk500.github.io/o-relax-maint`、`非官方社区维护，与 oddo 无关联`。
- **片尾 5 行**：主页地址、`GitHub Issues · B 站搜索 idk500`、`向 oddo 敬礼`、`还有什么改进的想法，欢迎在评论区留言`、`非官方社区维护，与 oddo 无关联`。
- **交付与公开仓同步**：
  1. 将最终成片（`O-Relax-promo-<vc>.mp4`、`O-Relax-promo-<vc>-9x16.mp4`）与 3 张封面同步至当轮运行目录并核对 `shasum -a 256`；
  2. 同步宣传片**纯源码**至公开仓 `promo/` 并执行 `bash tools/export-gate.sh ../public`（5/5 必过，详见 [03-landing-page-public-sync.md](./03-landing-page-public-sync.md)）；
  3. 投稿前按运行目录 `promo/publish.md` 核对 B 站标题、简介、标签与互动口径（不做额外置顶或刻意评论区运营）。
