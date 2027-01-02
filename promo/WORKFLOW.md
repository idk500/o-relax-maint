# O Relax 宣传片 · v5 工作流资产（可复用）

> 本文是宣传片的完整生产与质检流程沉淀，供后续版本迭代直接复用。
> 单一事实来源：`src/spec.ts`（时间轴/结构化文案/分段/音效锚点）+ `src/lines.json`（16 句旁白与发音覆盖）。
> 屏幕上没有一帧是硬编码的——一切由旁白实测时长推到 90 BPM 拍格上，并自动派生 16:9 横版、9:16 竖版与三比例封面。
> 完整项目级维护方法论与全部操作工作流见 [docs/workflows/README.md](../docs/workflows/README.md)（其中宣传片端到端流程见 [02-promo-production.md](../docs/workflows/02-promo-production.md)）。

## 1. 项目结构

```text
promo/
  src/spec.ts               时间轴引擎 + 结构化文案（ORIGINAL_ITEMS / CHANGE_ITEMS / ENDING / CUES / SHOTS）
  src/lines.json            16 句旁白文本（支持 text 屏幕字幕与 speak 发音覆盖、可选 voice/rate/pitch）
  src/generated/vo.json     逐字时间戳（tools/tts.py 生成，勿手改）
  src/theme.ts              深青 + 柔光薄荷色板、毛玻璃材质、字幕胶囊与边缘光 token
  src/layout.ts             双画幅响应布局 makeTokens(w, h)（1920×1080 横版 & 1080×1920 竖版）
  src/Root.tsx              注册 Promo（16:9）、Promo9x16（9:16）、Cover16x9 / Cover4x3 / Cover9x16
  src/Promo.tsx             主合成（双画幅共用同一 TIMELINE 与组件树）
  src/Cover.tsx             三比例封面合成（共用封面卖点与视觉语言）
  src/components/           AmbientBackdrop / ProgressBar / Icons / Opening / Points / Phone / Clip / Ending / Captions / Guides
  tools/tts.py              edge-tts 旁白合成 + WordBoundary 时间戳 + --audition 试听包生成
  tools/synth.py            纯 NumPy FFT 治愈环境音轨/毛毡钢琴/音效/旁白总线（48 kHz，确定性种子）
  tools/mix.sh              人声预处理 + 仅对 BGM 闪避 + 真两遍 linear loudnorm（-15 LUFS / -1.5 dBTP）
  tools/mux.sh              静音 MP4 + build/mix.wav 混流（H.264 + AAC 192k 48 kHz）
  tools/dump_timeline.ts    导出 build/timeline.json 并执行严格时间轴断言（validateTimeline）
  tools/render.ts           单次 bundle 渲染 16:9 / 9:16 / 三比例封面（@remotion/bundler + renderer）
  tools/stills.ts           双画幅审片静帧（含逐条进场帧）+ review/contact-16x9.png & contact-9x16.png
  tools/qa.ts               自动化质检闸门（--mode=static|audio|full，输出 build/qa-report.json）
  tools/export-gate.sh      公开仓 5 项导出闸门（哈希/密钥/>2M/本机路径/禁用媒体）
  tools/build.sh            全链路调度器（支持 --only=... 分阶段前台执行）
  public/                   本机录屏与截图素材（gitignored，不进公开仓）
  build/                    中间产物（vo/、bgm.wav、sfx.wav、vo_bus.wav、mix.wav、timeline.json、qa-report.json）
  review/                   审片静帧与双画幅接触表
  out/                      最终成片（16:9 + 9:16）与三比例封面
```

Python 依赖位于运行目录 venv（`orelax-maint-run6-2027-01-02/.tools/venv`，含 `edge-tts` / `numpy` / `imageio-ffmpeg`）；`tools/build.sh` 会自动探测该路径，也可用 `PROMO_PY` 显式指定。录屏原始归档存放在运行目录 `promo/clips/`（而非 `promo/` 工程内）。

## 2. 构建与分阶段运行

```bash
cd orelax-re/promo

# 全量构建（默认前台执行：tsc -> tts -> timeline -> audio -> render16x9 -> render9x16 -> covers -> stills -> qa）
bash tools/build.sh

# 按阶段精准重跑（支持逗号组合：tsc|tts|timeline|audio|render16x9|render9x16|covers|stills|qa|all）
bash tools/build.sh --only=tsc,timeline
bash tools/build.sh --only=audio,qa
bash tools/build.sh --only=render16x9,render9x16,covers,stills,qa

# 强制重生成全部 16 句旁白（改音色/语速/音高后）
FORCE_TTS=1 bash tools/build.sh --only=tts,timeline,audio
```

- `tools/render.ts` 只 bundle 一次 `src/index.tsx`，再连续渲染 `Promo`、`Promo9x16` 与三张封面，避免重复打包开销。
- **前台渲染铁律**：Remotion 渲染务必在**前台**执行；后台脱壳进程在长渲染（约 2 分钟）期间易被外部环境发送 SIGTERM 中断。

## 3. 核心架构与数据契约

### 3.1 单一事实来源与逐条进场同步

- 镜头时长：`max(minBeats, ceil((lead + lines + gaps + tail) / BEAT))`（90 BPM，30 fps，1 拍 = 20 帧）。
- **条目进场帧公式**：`item.frame = Math.max(0, sayAt(tl, line.id, word) - shot.start - 8)`——必须相对于 `shot.start`（绝不可减去 `line.start`），保证卡片随每句旁白与钟片音效**逐条严格递增**浮现，并在 `[item.frame, item.lineEnd]` 期间保持当前讲解高亮。
- 字幕防重叠：相邻字幕 `[start, end)` 在 `spec.ts` 中自动钳位，杜绝同屏叠字。
- 每次修改 `spec.ts` 或 `lines.json` 后，先跑 `node tools/dump_timeline.ts`，内置 `validateTimeline()` 会校验：`item.frame` 严格递增且落在 `±12f` 锚点窗口内、字幕零重叠、piece 倍速在 `[0.4, 3.0]`、镜头无缝衔接、cue 不越界。

### 3.2 `speak` 与 `text` 分离 + 音色试听流程

- `src/lines.json` 每条支持 `{ id, text, speak?, voice?, rate?, pitch? }`：
  - `text` 永远作为屏幕字幕原样展示（例如 `end2.text = "向 oddo 敬礼。"`）。
  - `speak` 仅用于指导 TTS 读音（例如 `end2.speak = "向欧多敬礼。"`，避免误读成「奥抖」）。
  - `wordExitMs()` / `sayAt()` 不区分大小写，优先匹配 `vo.words`（来自 `speak ?? text`），回退 `speak` → `text`。
  - 缓存键覆盖 `text + speak + voice + rate + pitch`，改动任意一项自动局部重合成。
- **试听工作流**：换音色或读法前，先跑 `tools/tts.py --audition`，将候选方案与新版 BGM 混成 12–18 秒试听样带（统一 -15 LUFS）写入运行目录 `promo/audition/`，人工耳测确认后再执行 `FORCE_TTS=1` 全量生成 16 句。当前默认锁定方案：`zh-CN-XiaoxiaoNeural`、`rate="-8%"`、`pitch="-3Hz"`、`欧多`（配合 `mix.sh` 柔润人声暖度与齿音收敛 EQ）。

### 3.3 治愈环境音频管线（`synth.py` + `mix.sh`）

- **纯 NumPy DSP（无 scipy 依赖）**：镜像填充 FFT Butterworth 滤波 + 升余弦淡入淡出 + 修复左边界 `add()` 切片。
- **BGM 织体**：温暖低通和声垫 + 稀疏毛毡钢琴动机 + 温润低频托底 + 立体声合成海浪/微风粉噪底（约 -38.5 dBFS，180–1100 Hz），彻底取代机械感 FM 弹拨。
- **场景转场与点缀音效**：
  - 6 处场景切换（含进入片尾的温暖 `Cmaj9` 解决和弦）统一使用**毛毡钢琴和弦**（`felt_chord`，Am9/Cmaj9/Fmaj7/G6，逐谐波 `tau` 衰减，>99.7% 能量在 1 kHz 以下，禁用电子 whoosh 或嘈杂噪音）。
  - 条目落点：柔和钢片琴/马林巴钟片（chime）；混音器加轨：轻盈水滴波普（pop）。
- **混音与响度（`tools/mix.sh`）**：
  - 旁白总线按活跃语音帧（> -42 dBFS）归一化，进入 `85 Hz HPF + 轻度 acompressor + alimiter` 预处理，降低波峰因数。
  - **仅对 BGM 施加平滑 sidechain 闪避**（15 ms / 520 ms / 4.5:1），不压制 `sfx` 钟片与转场和弦。
  - 真两遍 `loudnorm`（`I=-15:TP=-1.5:LRA=11`），脚本强制断言 `normalization_type == "linear"`，为 AAC 192k 留足 0.5 dB 余量，确保成片真峰值 ≤ -1.0 dBTP。

### 3.4 视觉与双画幅排版

- **正片时长硬底线**：最终成片时长必须 **`>= 60.0 s`**（`>= 1800` 帧）。
- `Promo`（1920×1080）与 `Promo9x16`（1080×1920）共享同一 `TIMELINE`：
  - `original`：3 张毛玻璃卡片 + 真机预览框（16:9 左右分栏，9:16 上下堆叠）。
  - `changes`：6 条改进采用 **2×3 毛玻璃 Bento 网格**（16:9）与 **1×6 毛玻璃卡片栈**（9:16），不再受旧版单列 5 条上限约束；每张卡片带独立 SVG 图标与分类标签，安全避开底部字幕胶囊。
  - `Clip.tsx` 支持按片段设置 `cropTop` / `cropBottom` / `zoom` / `caption`；`clipC` 网页段通过 `cropTop: 162, cropBottom: 64` 干净裁去模拟器 "WebView Browser Tester" 标题栏与底部导航条，同时保持网页文本左右零裁切。
- **B 站安全区与互动组件规范（参考 `fairy-video-kit`，定义于 `src/layout.ts` `BILIBILI_SAFE_ZONES` 与 `src/Cover.tsx` `COVER_CONTENT_BOUNDS`）**：
  - 互动组件（三连/关注/关联视频/投票）仅在 B 站创作中心后台配置，绝不烧录进画面像素。
  - **16:9 章节右上角互动安全区**：固定 `{ x: 1360, y: 44, w: 500, h: 140 }`（不额外增加转场留白），全片 7 镜头 0 px 重叠；底部控制栏参考区 `y: 960..1080`。
  - **9:16 底部 220 px 安全区**：`y: 1700..1920` 为平台 UI / 手势区，竖版双行字幕胶囊位于 `y < 1700`。
  - **封面左下角 >= 15% 安全区**：`Cover16x9`（`x: 0..730, y: 842..1080`）与 `Cover4x3`（`x: 0..547, y: 842..1080`）彻底留空（无文字/胶囊/URL/免责），右下角同步避让时长角标；`Guides.tsx` 仅在审片静帧叠画安全线。

## 4. 常见迭代路径

| 想改什么 | 动哪里 | 之后执行 |
|---|---|---|
| 旁白文案或读音 | `src/lines.json`（改字幕动 `text`，改读音动 `speak`） | `bash tools/build.sh --only=tts,timeline,audio,qa` |
| 试听新音色/读法 | `tools/tts.py --audition` | 听 `audition/*.mp3`，确定后再 `FORCE_TTS=1` 全量重建 |
| 改进清单/片尾/镜头节奏 | `src/spec.ts`（`ORIGINAL_ITEMS` / `CHANGE_ITEMS` / `ENDING` / `SHOTS`） | `bash tools/build.sh --only=tsc,timeline,qa` 校验后再渲染 |
| BGM/SFX 音色与混音 | `tools/synth.py` / `tools/mix.sh` | `bash tools/build.sh --only=audio,qa` + `mux.sh`（不必重渲染画面） |
| 替换录屏或静帧素材 | 放回 `public/`（540×1200，视频 30 fps CFR），像素差分找转场帧 | 更新 `spec.ts` 对应 `pieces` 与 `CUES` 后验证 `timeline` 并渲染 |
| 调整封面 | `src/Cover.tsx` | `bash tools/build.sh --only=covers,qa` |

## 5. 自动化质检与公开仓闸门

```bash
# 1) 静态校验（时间轴 + 16:9/9:16 布局碰撞 + 文案红线）
node tools/qa.ts --mode=static

# 2) 音频校验（静态 + mix.wav LUFS -15±1 / TP <= -1.0 / 零削波 / 时长 / 死寂段）
node tools/qa.ts --mode=audio

# 3) 全量校验（含双画幅 MP4 编码参数与三张封面尺寸，写入 build/qa-report.json）
node tools/qa.ts --mode=full

# 4) 审片接触表（16:9 + 9:16 含逐条进场帧，人眼复核 review/contact-*.png）
bash tools/build.sh --only=stills

# 5) 同步源码至公开仓后的 5 项导出闸门（必须 5/5 全 0 违规）
bash tools/export-gate.sh ../public
```

## 6. 内容固定口径（红线，勿回退）

- **品牌称谓**：社区向宣传片与投稿文案一律写 **oddo**，不写 OPPO；公开仓库 `README.md`、`docs/index.html` 与 Release Notes 的法律免责条款保留真实主体名 **OPPO**。
- **客观措辞红线**：严格坚持事实表述——统一写「自 2023 年 12 月后再未更新」「非 ColorOS 手机不再闪退」「适配 Android 16 流体云与系统媒体卡片」，不使用臆测原厂停更态度或泛化描述系统崩溃范围的说法。
- **改进清单（6 条固定口径，勿回添「场景内置」）**：
  1. 非 ColorOS 手机不再闪退
  2. 适配 Android 16 流体云与媒体卡片
  3. 杜比内容与异世界场景可手动开启
  4. 摘下耳机，自动暂停播放
  5. 关于页直达项目主页与问题反馈
  6. 60 帧轻量化 · 保留原版纯净体验
- **离线口径**：改进清单不列「场景内置」，三比例封面保留「离线可用」卖点胶囊；公开版文档如实区分「在线安装包仅内置场景目录，独立离线内容包另行提供」。
- **封面固定元素**：「社区维护版」下方保留「**致敬曾经的 colorOS**」、版本号 `idk500-270102 · Android 8.0 及以上`、3 枚卖点胶囊（`非 ColorOS 也能用`、`离线可用`、`多轨混音 · 定时关闭`）、地址 `idk500.github.io/o-relax-maint`、底部 `oddo` 免责行。
- **片尾 5 行**：主页地址、GitHub Issues / B 站 idk500 反馈渠道、`向 oddo 敬礼`、`还有什么改进的想法，欢迎在评论区留言`、`非官方社区维护，与 oddo 无关联`。
- **转场音效**：6 处场景切换（含片尾解决和弦 `Cmaj9`）一律毛毡钢琴和弦（`felt`），不用电子 whoosh。
- **公开仓与发布纪律**：公开仓 `promo/` 仅同步干净源码与文档（`src/`、`tools/`、`package.json`、`tsconfig.json`、`WORKFLOW.md`、`README.md`），严禁同步 `public/` 媒体、`out/`、`build/`、`review/`、`node_modules/`、`__pycache__/`；提交前必过 `export-gate.sh` 5/5；不擅自推送远端，不修改 GitHub Release 草稿。

## 7. 踩坑备忘

1. `adb screenrecord` 到点后需等 5–6 秒写完 moov 再 `adb pull`，否则文件损坏；录屏必须 `-gpu host` 并统一转 `30 fps CFR`。
2. `clipC` WebView 首开白屏用 `pieces` 硬切跳过，顶部 "WebView Browser Tester" 栏与底部导航条由 `cropTop`/`cropBottom` 裁除。
3. macOS bash 3.2 下 `set -u` 遇空数组会报错、`set -o pipefail` 下 `cmd | head` 会触发 SIGPIPE 141；管道末尾必要时加 `|| true` 或改用 `awk`。
4. 两遍 `loudnorm` 若输入旁白波峰因数过高会自动退化为 `dynamic` 模式，必须先做轻量语音压缩/限幅并在 `mix.sh` 断言 `linear`。
5. `backup-to-nas.sh` 在 macOS BSD `tr` 下需 `LC_ALL=C tr '\n' '\0'`，且单文件 `copy_file` 目标目录取 `${2:h}`。
