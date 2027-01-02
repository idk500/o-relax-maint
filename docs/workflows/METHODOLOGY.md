# O Relax 长期维护方法论（Master Methodology）

> 本方法论沉淀自 `com.oneplus.relax` 社区维护分支从 Round 1（v133）至 Round 7（v140）以及宣传片 v5 工程化重构的全周期实践。它定义了 O Relax 长期维护的六大工程支柱，所有具体操作规范见同目录工作流 [`README.md`](./README.md) 与 `01`–`05`。

---

## 1. 单一事实来源（Single Source of Truth, SSoT）

长期维护最大的熵增来源是**同一事实在多处手工复制并各自漂移**（版本号不一致、时间轴帧号写死、文案多处漏改）。本项目在每个子系统强制确立唯一真相源，其余产物全部由脚本派生：

| 子系统 | 唯一真相源（SSoT） | 自动派生与校验机制 |
|---|---|---|
| APK 版本身份 | `scripts/env.sh`（`MAINT_VC` / `MAINT_VN`）与 `patches/0000-version.py` | `scripts/verify.sh` 用 `aapt2` 强制断言产物与 `env.sh` 一致 |
| APK 补丁栈 | `patches/0000-*.py`…`0013-*.py` + `java/com/orelax/maint/` | 每次 `scripts/build.sh` 从原始 APK 全量重解包并按序号打补丁；每个锚点必须**恰好命中 1 次** |
| 宣传片时间轴与文案 | `promo/src/spec.ts` + `promo/src/lines.json` | 90 BPM（`BEAT=20f`）拍格由实测旁白 `vo.json` 推算，派生 `build/timeline.json`、16:9 / 9:16 成片与三比例封面；`dump_timeline.ts` 严格断言 |
| 宣传片发声与字幕 | `lines.json` 中的 `text`（屏幕字幕）与 `speak`（TTS 发音覆盖） | 字幕与读音解耦，缓存键包含 `text + speak + voice + rate + pitch` |
| 公开站点与文档口径 | `README.md` + `docs/index.html` + `docs/baselines/<vc>.md` | 同步后以 `promo/tools/export-gate.sh` 统一审查 |

**操作铁律**：任何涉及版本、时长、帧号、文案、坐标的改动，只改 SSoT 并重新派生；禁止直接手改 `build/timeline.json`、`src/generated/vo.json` 或解包目录 `build/decoded/`。

---

## 2. 证据优先与「已验证 / 未验证 / 偏差」三栏纪律

维护结论必须由**可复现证据**支撑（日志、SHA-256、FFmpeg 指标、截图、接触表、基线文件），严禁凭推理宣称“已生效”或“没问题”。

1. **三栏强制披露**：每次交付与每个基线文档（`docs/baselines/<vc>.md`）必须显式区分：
   - **已验证（Verified）**：给出精确构建哈希、测试设备/环境、具体日志行或测量数值。
   - **未验证（Not Verified）**：明确列出因设备、系统版本或权限未覆盖的边界（例如 Android 16 真机流体云、高版本 API 反射分支、尚未渲染的成片）。
   - **偏差（Deviations）**：记录任何与预期、旧文档或默认闸门的偏离（例如坐标漂移、白名单放行项），绝不静默掩盖。
2. **用真实路径验证，不靠旁路自欺**：如 Round 6 链接跳转教训——通过 `adb shell cmd package resolve-activity` 检查能绕过 Android 11+ 包可见性限制而给出假阳性，必须从 App 进程实际点击触发并读取 logcat 与 resumed activity。
3. **主观审美项实行「试听 / 实验室（Audition / Lab）机制」**：
   - 凡涉及主观品味的改动（TTS 音色与专名读法、BGM 风格、视觉配色与排版），**不得**直接拍板覆盖全量产物；
   - 必须先通过可控变量对比（如 `tools/tts.py --audition` 输出 3 组 12–13 秒混音样带，或 `tools/stills.ts` 输出双画幅审片接触表 `review/contact-*.png`）交由维护者耳测/目视选型，再全量固化。

---

## 3. 自动化质量与安全闸门（Automated Quality & Safety Gates）

任何靠人工记忆维持的检查迟早会在迭代中漏检。每个关键节点均配备**非零退出即阻断**的自动化脚本：

| 阶段 | 自动化闸门 | 强制断言项 | 详见 |
|---|---|---|---|
| APK 编译 | `scripts/build-java.sh` | `javac` 失败即中止（无 `\|\| true`）；禁止 `stubs/` 泄漏进 `classes2.dex`；`bootclasspath` 锁定 `android-35` 保留 API 36 反射校验 | [01-apk-patch-release.md](./01-apk-patch-release.md) |
| APK 产出 | `scripts/verify.sh` | AOSP testkey SHA-1 指纹、包名 `com.oneplus.relax`、`versionCode` / `versionName` 与 `env.sh` 严格匹配，输出 SHA-256 | [01-apk-patch-release.md](./01-apk-patch-release.md) |
| 宣传片时间轴 | `promo/tools/dump_timeline.ts` | `item.frame` 严格递增且落在旁白首词退出帧 `±12f` 内；字幕零重叠；片段倍速在 `[0.4, 3.0]`；cue 不越界 | [02-promo-production.md](./02-promo-production.md) |
| 宣传片全量质检 | `promo/tools/qa.ts` | 时间轴 + 16:9/9:16 布局碰撞数学 + 文案红线 + 响度（`-15 ± 1.0 LUFS`、`≤ -1.0 dBTP`、零削波、时长 `±0.1s`、正文无 `>2.5s` 死寂）+ H.264/AAC 流与三封面尺寸 | [02-promo-production.md](./02-promo-production.md) |
| 公开仓导出 | `promo/tools/export-gate.sh` | 5 项零违规：私有设备标识、凭据/密钥、`>2 MB` 文件、本机绝对路径、禁用二进制与非白名单图片（仅放行 `docs/shot-*.jpg`） | [03-landing-page-public-sync.md](./03-landing-page-public-sync.md) |
| 异地备份 | `backup-to-nas.sh` + `verify.py` | 双向 SHA-256 清单核验 + git bundle 完整性校验 + `LATEST.txt` 指针更新 | [05-backup-handover-governance.md](./05-backup-handover-governance.md) |

**防回归原则**：线上或审片每发现一类严重缺陷（如 v4 中 `item.frame` 错减 `line.start` 导致 6 条要点同时弹出、或两遍 `loudnorm` 静默回退为 `dynamic`），修复后**必须把对应断言写入闸门脚本**，确保同类问题永不复发。

---

## 4. 两阶段基线与交接周期（Two-Stage Baseline & Handover Cycle）

长期演进遵循「**先稳基线、再做增量；先写证据、再移交上下文**」的节奏：

1. **分支隔离与两阶段基线**：
   - 长期稳定线以 `round-N` 分支推进（如 `round-5` → `round-6` → `round-7`），不直接污染 `main`；关键里程碑打只读 Tag（如 `oppo-relax-fix-v1`）。
   - 每个发版周期分两阶段沉淀基线：
     - **阶段一（构建与模拟器基线）**：在 `docs/baselines/<vc>.md` 记录源 commit、离线/在线两套 APK 的 SHA-256 与字节数、模拟器全项实测日志及已知偏差，作为可回滚的机器基线。
     - **阶段二（真机与公开同步基线）**：经用户明确授权完成真机复核后补录真机实测结果；公开仓同步只做 scrubbing 导出 + `export-gate.sh` 5/5 放行 + 本地 commit，Release 仅建 **Draft（草稿）**，最终 `git push` 与 Publish 永远由人类决定。
2. **只增不改的交接文档（Append-Only Handover）**：
   - 历史交接文档（`orelax-handover-YYYY-MM-DD.md`）视为不可变快照，绝不覆写旧档；
   - 新轮次产出带日期/修订号的后继交接文档（如 `orelax-handover-2027-01-02-r2.md`），并与工作流文档一起纳入 NAS 增量备份清单。详见 [05-backup-handover-governance.md](./05-backup-handover-governance.md)。

---

## 5. 多角色 / Swarm 分区与独立核验模式（Partitioning & Independent Verifier）

当一次重构跨越多个专业领域（如宣传片 v5 同时涉及管线/TS、DSP/TTS、Remotion 视觉、模拟器录屏与文档同步），采用**严格文件所有权分区 + 独立只读核验器（Verifier）**架构：

- **写权互斥（Zero File Collisions）**：按领域划分角色（Pipeline / Audio / Visual / Recorder / Docs），每个文件只归属单一作者，跨角色通过公开契约（如 `src/spec.ts` 导出接口、`lines.json` schema、录屏时间戳表）协作，杜绝并发覆盖。
- **独立只读核验器（Independent Verifier）**：核验角色对源码**严格只读**，不自行修 bug，只执行客观命令、听审音频、目检静帧/视频与查验红线，发现缺陷直接点名退回对应作者修复。
- **权限边界与优雅降级**：在受限/无人值守环境中，将纯本地计算与构建步骤留在沙箱内完成，仅把确实需要网络、ADB 或本地端口的单一命令隔离出来；一旦遇权限超时，立即保留已完成产物、诚实记录阻塞项与一键收尾命令，不强行绕过。

---

## 6. 法律、版权、品牌与隐私红线治理

以下红线在任何轮次均**不可妥协**：

1. **版权与零再分发**：原版 APK 与官方音视频素材版权归 **OPPO** 所有。公开仓库与公开 GitHub Release **严禁**包含官方音视频、离线内容包（`.relax` / `.mp3` / `.mp4` / `.ogg`）或原版未修改 APK；公开 Release 仅提供 `SLIM_PACK=0` 构建的在线版维护 APK（仅内置场景目录，媒体按原版路径在线拉取）。
2. **OPPO 与 `oddo` 的双轨口径**：
   - **法律免责、归属说明与技术文档**（公开仓库 `README.md`、`docs/index.html` 法律声明、Release Notes、本技术方法论）：保留真实法律主体名称 **OPPO**，清晰界定非官方关系。
   - **社区向宣传片与投稿文案**（`promo/src/spec.ts`、`promo/src/lines.json`、`promo/src/Cover.tsx`、B 站简介与封面）：一律使用社区称谓 **`oddo`**，不出现 `OPPO`。
3. **物理真机安全红线**：所有 `adb` 自动化命令必须显式携带 `-s emulator-5554`，**未经用户当场明确许可，绝对禁止对任何物理真机执行 `adb` 读写或安装操作**。
4. **公私严格隔离**：本机绝对路径（`${HOME}` 展开前的个人目录）、真实手机序列号、Token/凭据、原始录屏与构建中间产物严禁进入公开仓库，以 `.gitignore` + `export-gate.sh` 构成双重防线。
5. **外部发布人工最终确认**：禁止自动执行 `git push` 至公开远端，禁止自动将 GitHub Release Draft 点击 Publish；所有对外可见动作必须由项目维护者复核后手动放行。

---

## 相关工作流导航

- 总索引与速查路由：[README.md](./README.md)
- APK 补丁、构建、基线与草稿发布：[01-apk-patch-release.md](./01-apk-patch-release.md)
- 宣传片与封面数据驱动生产：[02-promo-production.md](./02-promo-production.md)
- 落地页验证与公开仓同步脱敏：[03-landing-page-public-sync.md](./03-landing-page-public-sync.md)
- 模拟器 QA、中文化与录屏切片：[04-emulator-qa-recording.md](./04-emulator-qa-recording.md)
- NAS 备份、交接文档与长期路线治理：[05-backup-handover-governance.md](./05-backup-handover-governance.md)
