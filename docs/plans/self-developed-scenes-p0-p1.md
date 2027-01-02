# 自研声景原型整合与 Android 端移植工程蓝图（P0 / P1 · 面向经济型 AI 交接）

> 本文档严格依据 [精简 V 模型多 AI 协作开发规范](../workflows/06-vmodel-dev-workflow.md) 编写，将下一阶段自研声景工程拆解为 **P0（Web 原型合并、模块化与黄金回归门禁）** 与 **P1（移植进入 O Relax Android 维护版核心与 E2E 门禁）**。
>
> 每张任务卡均锁定**精确文件范围、符号/行号锚点、数值容差与可执行验收命令**，经济型 AI 接手后可直接按卡执行，无需猜测架构意图。

---

## 0. 全局约束与红线（开工前必读）

1. **语言与技术栈**：**不用 Rust**（已明确放弃），不考虑 iOS。Android 端优先采用**纯 Java / GLES20**，避免引入新的原生 `.so` 加重 16 KB ELF 页对齐负担（若未来确需 C++/Oboe，必须强制 `-Wl,-z,max-page-size=16384`）。
2. **双仓与发布红线**：任何自研声景的私有资源、原始 APK 或离线内容包**永不上公开仓库 `orelax-re/public`**；对外文案与公开仓提交前必须 100% 通过 `bash promo/tools/export-gate.sh .`（5/5 零违规）；默认不自动 `git push`、不公开发布草稿 Release。
3. **真机与只读保护**：模拟器操作严格绑定 `-s emulator-5554`（绝不触碰真机 `<serial>`），用完必须 `adb -s emulator-5554 emu kill`；解包目录（`maint/build/decoded`、`apktool-roundtrip`、`unpacked`）只读；旧交接文档只读。
4. **口味决策走实验室**：凡涉及音色配比、混响湿度、画面亮度等主观感受，先产出可对比试听/试看样本与参数 JSON，由维护者拍板后再锁进基线，禁止 AI 擅自定调。
5. **证据三分法**：所有阶段汇报严格区分 **「已验证 / 未验证 / 偏差」**，绝不编造未运行命令的输出或哈希。

---

## 1. P0：Web 原型合并、模块化与黄金回归门禁（`bpm-noise-lab`）

### 1.1 现状基线与双 Worktree 拓扑

| Worktree 路径 | 分支 / HEAD | 工作树状态 | 规模与内容 |
| :--- | :--- | :--- | :--- |
| `${HOME}/.gemini/antigravity/scratch/bpm-noise-lab` | `main` (`77f584b`) | **脏（未提交 `+567/-78`，60 hunks）** | `2861L`，5 预设：`black-hole`、`sky-choir`、`velvet-strings`、`epic-brass`（旧版）、`zen-sky` |
| `${HOME}/.gemini/antigravity/scratch/bpm-noise-lab-wind-dawn` | `feat/wind-dawn` (`e1cb87c`) | 干净（领先 `77f584b` 共 15 个提交） | `4480L`，6 预设：升级 `epic-brass` → **「破晓列车」**（`94 BPM`, `prog: 5`）并新增 **「深海」**（`48 BPM`, `prog: 2`） |

### 1.2 27 处三方合并冲突完整裁决表（`merge-base = 77f584b`）

先对 `main` 脏工作树做不可破坏快照，再以 `feat/wind-dawn` 为严格超集解决全部 **27 个冲突块（`C01`–`C27`）**——经逐块审计，`main` 未提交改动无任何 `feat/wind-dawn` 缺失的独有能力：

| 冲突编号 | 类别 | `main` WT 现状 | `feat/wind-dawn` 现状 | 裁决与依据 |
| :--- | :--- | :--- | :--- | :--- |
| `C01`–`C05` | XY-Pad CSS & HTML | `height: 112px; overflow: hidden` + `.xy-q` | `height: 120px; overflow: visible` + 坐标轴箭头 + 移动端 `92px` 上限（`5b66fad`，满足 `<= 918px` 视口预算） | **取 `feat/wind-dawn`**（保移动端高度预算与轴标完整） |
| `C06`–`C10` | Worklet `windMode` 与 5 场景环境 DSP | `windMode: 0..1`（仅松风） | `windMode: 0..5` + `stepPineLayers` + 5 场景环境层 + 立体声阵风模型 + `curBpm` | **取 `feat/wind-dawn`**（严格超集） |
| `C11`–`C12` | `PRESETS` 5 → 6 场景 | 旧版 `epic-brass` | 「破晓列车」（`epic-brass`, `94 BPM`, `prog: 5`）+ 新增 `deep-sea`（`48 BPM`, `prog: 2`） | **取 `feat/wind-dawn`** |
| `C13`–`C15` | 阵风与模式路由辅助函数 | 缺失 | `isDawnMode()`、`isDeepMode()`、`windModeFor()`（`0=legacy, 1=zen-sky, 2=black-hole, 3=sky-choir, 4=velvet-strings, 5=deep-sea`）与共享阵风包络 | **取 `feat/wind-dawn`** |
| `C16`–`C20` | 叙事音效与 Compat 降级引擎 | 缺失 | 锁定毛毡 `PIANO`（`L2551`）、`triggerGlock`、深海 `whaleMoan`/`whaleUnit`/`triggerWhaleCall`/`triggerSonarPing`（`L2729–2878`，按 `974d8eb` 已去气泡）、列车 `ensureTrainBed`/`triggerRailClack`/`triggerTrainHorn`（`L2884–2956`）、完整 Compat 镜像 `ensureCompatAmb`/`stepCompatAmb`/`stepCompatPine`（`L3216–3523`，经 `PINE_K`/`AMB_K` 与 `×1.375` 粉噪补偿同步 Worklet） | **取 `feat/wind-dawn`** |
| `C21`–`C27` | `SCENE_UI` 文案与 `pushParams` | 固定标签 | 按场景泛化噪音标签并接入 `windModeFor()` | **取 `feat/wind-dawn`** |

**标准合并步骤（严禁直接覆盖丢弃 `main` 未提交改动）**：

```bash
cd "${HOME}/.gemini/antigravity/scratch/bpm-noise-lab"
# 1) 快照备份 main 未提交工作树
git checkout -b backup/main-wt-2027-01-02
git add -A && git commit -m "Snapshot: main working tree before feat/wind-dawn consolidation"
# 2) 切回 main 并将 feat/wind-dawn（e1cb87c）合入，保留清晰历史
git checkout main
git reset --hard 77f584b
git merge --no-ff feat/wind-dawn -m "Merge feat/wind-dawn (6 scenes, felt piano, train, deep-sea, compat parity)"
```

### 1.3 单文件 `index.html`（4480L）→ `src/` 模块化拆分蓝图

拆分原则：**先建立黄金回归基线，再按下方边界逐模块抽离，每拆一个模块即跑一次回归对比，确保音画输出零漂移**。

| 原 `feat/wind-dawn/index.html` 行段 | 目标模块路径 | 核心导出符号与契约 |
| :--- | :--- | :--- |
| `L1047–1618` | `src/audio/worklet-silk-air.js` | `SILK_AIR_WORKLET_CODE`（内联字符串或 Blob URL，含 `class SilkAirProcessor extends AudioWorkletProcessor`） |
| `L1624–1749` + `L1955–1967` | `src/presets/scenes.js` | `VOWELS`、`TIMBRE_NAMES`、`PROGRESSIONS`、`PRESETS`（6 场景）、`PINE_K`、`AMB_K` |
| `L1896–2249` | `src/audio/pad-engine.js` | `buildCathedralIR`、`buildPinkBuffer`、`buildWhiteBuffer`、`triggerChord`、`applyVowel`、`windModeFor` |
| `L2251–2546` | `src/audio/sfx-story.js` | `triggerBronzeBell`、`triggerCraneCall`、`triggerWoodfish`、`triggerFouDrum`、`triggerShipHorn`、`triggerSeagull`、`triggerGoldBowl` |
| `L2551–2728` | `src/audio/engines/piano-dawn.js` | 锁定毛毡 `PIANO` 参数与 `buildPianoIR`（2.2s 确定性暗混响）、`triggerGlock`、复音上限 `10`（桌面）/ `6`（移动） |
| `L2729–2878` | `src/audio/engines/deep-sea.js` | `whaleMoan`、`whaleUnit`、`triggerWhaleCall`、`triggerSonarPing`（保持无气泡策略 `974d8eb`） |
| `L2884–2983` | `src/audio/engines/train.js` | `ensureTrainBed`、`triggerRailClack`、`triggerTrainHorn`、`triggerSoftKick` |
| `L3123–3536` | `src/audio/compat-engine.js` | `startCompatClock`、`ensureCompatAmb`、`stepCompatAmb`、`stepCompatPine`（维持 `×1.375` 粉噪补偿） |
| `L4064–4250` | `src/visual/background.js` | `buildSeaBeams`、`buildDawnFlare`（中心像素峰值 `<= 0.97` 不变式 `aac3d0b`）、`drawBackground`（6 主题） |
| 其余 UI / 调度壳层 | `src/ui/` + `src/main.js` | XY-Pad、预设切换、场景标签与参数面板绑定 |

**锁定毛毡钢琴参数常量（`src/audio/engines/piano-dawn.js`，禁止拆包时改动数值）**：

```js
export const LOCKED_PIANO = {
  tilt: 1.55, highBoost: 1.08, highFrom: 4, velBright: 0.35, inharm: 0.0003,
  t60: 3.5, decaySlope: 0.8, fastFrac: 0.25, attack: 0.014,
  hammerDb: -34, thumpDb: -30, unisonCents: 0.9,
  strings: 3, stringsMobile: 2, unisonPartials: 16, unisonPartialsMobile: 10,
  bodyDb: 2, bodyHz: 180, toneHz: 2600, width: 0.5, reverb: 0.3,
  level: 0.064, cap: 5.0, wetRef: 0.615, irSec: 2.2, poly: 10, polyMobile: 6,
};
```

### 1.4 单文件产物打包规范（`tools/bundle.mjs`）

为保留双击离线打开 `dist/index.html` 的零服务部署能力，新增零第三方依赖的 Node ESM 打包脚本 `tools/bundle.mjs`：
- 读取 `src/template.html`、`src/styles.css` 与拓扑排序后的 `src/**/*.js`（去除 `import/export` 或封装为单一 IIFE），确定性输出 `dist/index.html`。
- 禁止引入 Webpack/Vite 重型依赖链；输出末尾打印各模块行数与 `dist/index.html` SHA-256。

### 1.5 P0 黄金音画回归门禁（`tools/golden-regression.mjs`）

通过 Playwright Headless + `OfflineAudioContext`（或确定性 PRNG 种子离线渲染 15 秒片段）对全部 6 个场景自动执行以下 **5 项硬门禁**：

| 门禁编号 | 检查对象 | 通过阈值 |
| :--- | :--- | :--- |
| `G1` | 6 场景离线音频响度与防削波 | 真峰值 `<= -1.0 dBTP`、零削波；钢琴/轻鼓参考通道贴近 `-22 dB` 校准带（偏差 `<= ±1.5 dB`） |
| `G2` | Worklet 与 Compat 双引擎一致性 | 同场景同种子 15 s 渲染 RMS 与 3 频段（`<250 Hz` / `250–2 kHz` / `>2 kHz`）差值 `<= ±1.0 dB` |
| `G3` | 活跃振荡器峰值上限 | 任意时刻活跃振荡器计数 `<= 220`（延续 `68c32ad`/`4609869` 约束） |
| `G4` | 破晓光晕非饱和与移动端暗带 | `buildDawnFlare` 中心像素归一化亮度 `<= 0.97`（`aac3d0b`）；移动端顶部 200 px 亮度带 `∈ [40, 110]`（`a7f9f17`） |
| `G5` | 移动端视口高度预算 | CDP `390×844` 与 `<= 918px` 视口下零横向滚动、无主控裁切（`5b66fad`） |

### 1.6 P0 待耳测/目检未验证清单（拆分后交维护者拍板）

- [ ] **破晓列车相对电平**：铁轨节拍（`triggerRailClack`）、低频轰鸣（`ensureTrainBed`）与远景汽笛（`triggerTrainHorn`）的混音比例。
- [ ] **毛毡钢琴拆分等价性**：对比拆分前 `e1cb87c` 与拆分后 `dist/index.html` 的盲听 A/B 及 FFT 频谱差。
- [ ] **可选微环境层**：炉火/烛火微裂声与虫鸣/蝉鸣的密度与高频滚降点。

### 1.7 P0 原子任务卡（按序下发给经济型 AI）

| 任务卡 | Allowed Files | Executable DoD |
| :--- | :--- | :--- |
| **`P0-T1` 备份与 27 冲突合并** | `bpm-noise-lab` git refs & `index.html` | `backup/main-wt-2027-01-02` 存在；`git diff e1cb87c..main -- index.html` 为空；浏览器打开 6 场景零 console error |
| **`P0-T2` 黄金回归测试脚手架** | `tools/golden-regression.mjs`、`tests/golden-baseline.json` | 在未拆分 `index.html` 上跑通 `G1–G5` 全部 5 项并冻结基线 JSON |
| **`P0-T3` 音频内核拆分为 `src/audio/` 与 `src/presets/`** | `src/presets/scenes.js`、`src/audio/**` | 模块语法检查 0 错；`LOCKED_PIANO` 数值 100% 一致 |
| **`P0-T4` 视觉层与单文件打包器** | `src/visual/background.js`、`src/ui/**`、`tools/bundle.mjs` | `node tools/bundle.mjs` 输出 `dist/index.html`；`node tools/golden-regression.mjs` 对 `dist/index.html` **G1–G5 100% PASS** |
| **`P0-T5` 独立审验与耳测包生成** | 仅输出审验报告与对比样本（只读源码） | 独立验证者复跑 `G1–G5` + 产出「破晓列车/毛毡钢琴」试听样带交维护者拍板 |

---

## 2. P1：移植进入 O Relax Android 维护版核心（`orelax-re/maint`）

### 2.1 现有 Android 端挂钩与运行时架构（已验证基线）

`orelax-re/maint` 已具备极小侵入面积的 3 个 Smali 钩子与 4 个 Java 核心类，P1 严禁扩大 Smali 补丁面，所有新增场景与音频逻辑全部收敛在 `java/com/orelax/maint/`：

| 层级 | 文件 / 符号 | 现有契约与关键细节 |
| :--- | :--- | :--- |
| Smali 注入 | `patches/0008-scene-injection.py` | 挂钩 `e4/k.smali x(List,d)`（在线）与 `e4/b.smali <init>`（离线）→ `MaintScenes.injectCategories(List)` |
| Smali 播放代理 | `patches/0010-scene-player.py` | 挂钩 `j4/i0$o.smali onServiceConnected` → `ScenePlayer.wrap(Lw3/d;Ljava/lang/Object;)` |
| Smali 缓冲修复 | `patches/0011-texture-size.py` | 挂钩 `n3/b.smali k()` → `SurfaceTexture.setDefaultBufferSize(i(), h())`（修复 EGL 生产者继承 `1×1` BufferQueue 缺陷） |
| Java 场景目录 | `MaintScenes.java` | `Beans` 内部类隔离 R8 混淆类型；`WITH_DRAWN_SCENE` 编译期门控（v140 关闭）；`scene://<id>/video` 协议（`MediaResource.Type.VIDEO`, `"local"`） |
| Java 播放代理 | `ScenePlayer.java` | 代理 `w3.d`（`kind.ordinal() == 1` 判定视频）；通过 R8 字段 `s(a4.g) -> j([La4.f;) -> k(MediaPlayer).setSurface(null)` 剥离原版 `MediaPlayer`；经 `Fragment.R()` 计算播放键锚点并于首帧 `0 / +500 / +1500 ms` 重新对齐 |
| Java EGL 渲染 | `SceneRenderer.java` | `HandlerThread` + EGL14/GLES20 全屏四边形（`CONNECT_ATTEMPTS=40×100ms`、`STOP_WAIT_MS=300ms`）；支持 `MaintPrefs.sceneParams()` 热加载 `Params` JSON（17 floats + 3 RGB）；向 `MaintPrefs.diagnostics()` 上报 5s 滑动 avg/p95 fps |
| Java 调参入口 | `MaintSceneLab.java` | 仅开发开关可见（v140 已从常规维护弹窗隐藏），可用于真机/模拟器实时验证 `Params` JSON |

### 2.2 关键缺口 #1：`scene://<id>/audio` 音频合成与播放架构

**现状缺口**：`ScenePlayer` 当前仅拦截 `MP4`（`kind.ordinal() == 1`）接管画面；`MUSIC`（`kind.ordinal() == 0`）仍退回静态内置音频。

**两档零 Rust / 零 16 KB JNI 风险方案**（推荐 **P1a 先落混合档，P1b 按需升级全实时 PCM 档**）：

1. **方案 P1a（推荐首发 MVP — 零 JNI 混合引擎）**：
   - **底层循环声床**：使用 P0 经 `OfflineAudioContext` 黄金管线离线导出的无缝循环 OGG（如 60–90 s 双端交叉淡化循环，放私有内容包或本地导入包，不进公开仓库），彻底消除手机端长时间合成的 CPU/电量抖动。
   - **轻量化纯 Java 叙事事件混音器（`SceneAudioEngine.java`）**：在 `ScenePlayer` 中拦截 `scene://<id>/audio`（`kind.ordinal() == 0`），通过单个低功耗 `AudioTrack`（48 kHz, `USAGE_MEDIA`）叠加非重复随机叙事短事件（毛毡钢琴单音、远景汽笛、鲸鸣、铜钟等），确保长听不腻。
   - **系统会话集成**：直接复用 `0004-media-session.py` 与 `0009-timer-finish-hook.py`，自动继承通知栏控制、流体云倒计时、音频焦点抢占、定时到点平滑淡出与有线/蓝牙耳机断开自动暂停。
2. **方案 P1b（全实时纯 Java PCM 引擎 — 按需演进）**：
   - 在 `Process.THREAD_PRIORITY_AUDIO` 线程运行固定块大小（如 512/1024 frames）的纯 Java DSP（粉噪状态机 + 二阶双二阶滤波 + 波表和声垫 + ≤6 复音毛毡钢琴），直接读取与 P0 同构的 `Params` JSON；依然零 JNI、零 16 KB ELF 页对齐风险。

### 2.3 关键缺口 #2：多场景 GLSL 着色器路由器（`SceneShaderRegistry.java`）

- 解除 `SceneRenderer.java` 中单一着色器硬编码，建立 `Map<String, SceneShaderSpec>` 路由表，按 URI `scene://<id>/video` 分发至 6 套轻量化 GLES20 片元着色器（`dawn-train`、`deep-sea`、`sky-choir`、`velvet-strings`、`black-hole`、`zen-sky`）。
- 所有着色器强制遵守统一 Uniform 契约：`u_res`、`u_time`、`u_anchor`（播放键中心归一化坐标）、`u_params[17]`、`u_colors[3]`，并保持与 P0 `background.js` 相同的中心非饱和亮度边界（`<= 0.97`）。

### 2.4 T6 遗留可靠性门禁（必须在 P1 同步关闭）

| T6 遗留项 | 工程改造要求 | 自动化验收标准 |
| :--- | :--- | :--- |
| **宿主 GPU 260–800 fps 未限速** | `SceneRenderer` 渲染循环改用 `Choreographer` 或单调时钟帧预算限速（默认上限 60 fps，可选 30 fps 省电档），不再盲目 `sendEmptyMessageDelayed(0, 33)` | 模拟器 `-gpu host` 与真机日志 `MaintPrefs.diagnostics()` 上报 5s avg/p95 fps 均落在 `[25, 65]` |
| **冷启动偶发画面静止** | 在 `ScenePlayer` / `SceneRenderer` 检测到 `ContentResolver` `FileNotFoundException` 或首帧超 1.5 s 未就绪时，自动触发单次安全重建与状态回写 | 连续 5 次冷启动恢复同一自研场景均产出 `SceneRenderer: EGL ready` 且连续出帧 |
| **无用占位资源清理与门控** | 未正式开放的场景继续由编译期开关严格隔离，不向普通用户界面暴露未完成条目 | `uiautomator dump` 确认关闭状态下界面零泄漏 |
| **音频会话与定时停播联动** | `SceneAudioEngine` 响应 `AUDIO_BECOMING_NOISY`、音频焦点丢失与定时器结束回调 | 模拟触发焦点丢失与定时到点后，`AudioTrack` 在 500 ms 内淡出停止且 `MediaSession` 切至 `state=2` |

### 2.5 P1 原子任务卡与 E2E 验收命令

| 任务卡 | Allowed Files (`orelax-re/maint/`) | Executable DoD |
| :--- | :--- | :--- |
| **`P1-T1` 渲染限速与着色器路由** | `java/com/orelax/maint/SceneRenderer.java`、`SceneShaderRegistry.java` | `bash scripts/build-java.sh` 零报错且防桩泄漏检查通过；`SceneRenderer` 单调时钟帧率受控 `<= 60 fps` |
| **`P1-T2` `scene://<id>/audio` 播放与混音** | `java/com/orelax/maint/ScenePlayer.java`、`SceneAudioEngine.java` | 拦截 `kind.ordinal()==0`；复用 `MediaSession` / 定时停播 / 耳机断开暂停；无新增 `.so` |
| **`P1-T3` 场景注册与特性门控** | `java/com/orelax/maint/MaintScenes.java`、`MaintPrefs.java`、`MaintSettings.java` | 默认特性开关行为符合发版决定；`0008`/`0010`/`0011` 补丁锚点 `count==1` |
| **`P1-T4` 双变体构建与模拟器 E2E 冒烟** | `out/*`（构建产物）、`docs/baselines/<vc>.md` | 见下方完整 E2E 命令链全部通过 |
| **`P1-T5` 脱敏同步公开仓与 NAS 冷备** | `orelax-re/public/`（仅源码/基线）、NAS 镜像 | `bash promo/tools/export-gate.sh .` **5/5 PASS** + `backup-to-nas.sh.verify.py` 零差异 |

**P1 完整 E2E 验收命令链（在 `$WS/orelax-re/maint` 执行）**：

```bash
# 1) 双变体构建与签名/版本硬校验（offline + online）
bash scripts/build.sh && cp out/O-Relax-maint-<vc>.apk out/O-Relax-maint-<vc>-offline.apk
bash scripts/verify.sh out/O-Relax-maint-<vc>-offline.apk

SLIM_PACK=0 bash scripts/build.sh && cp out/O-Relax-maint-<vc>.apk out/O-Relax-maint-<vc>-online.apk
bash scripts/verify.sh out/O-Relax-maint-<vc>-online.apk

# 2) GPU 模拟器隔离冒烟（严格 -s emulator-5554，绝不触碰真机）
ADB="${HOME}/Library/Android/sdk/platform-tools/adb -s emulator-5554"
$ADB install -r -g out/O-Relax-maint-<vc>-offline.apk
$ADB logcat -c
$ADB shell am start -W -n com.oneplus.relax/com.coloros.relax.ui.MainActivity
sleep 8

# 3) 断言 0 FATAL、EGL 就绪、帧率受控 [25,65]、MediaSession 播放态
$ADB logcat -d | grep -E "FATAL EXCEPTION|AndroidRuntime|UnsatisfiedLinkError" && exit 1 || true
$ADB logcat -d | grep -E "SceneRenderer: EGL ready|scene fps" | tail -10
$ADB shell dumpsys media_session | grep -A 15 "com.oneplus.relax"

# 4) 强制关闭模拟器
$ADB emu kill
```

---

## 3. 关联文档

- 上位方法论：[METHODOLOGY.md](../workflows/METHODOLOGY.md)
- 精简 V 模型任务卡与门禁模板：[06-vmodel-dev-workflow.md](../workflows/06-vmodel-dev-workflow.md)
- APK 补丁与两段式基线规范：[01-apk-patch-release.md](../workflows/01-apk-patch-release.md)
- 模拟器 QA 与录屏规范：[04-emulator-qa-recording.md](../workflows/04-emulator-qa-recording.md)
- NAS 增量备份与红线总表：[05-backup-handover-governance.md](../workflows/05-backup-handover-governance.md)
