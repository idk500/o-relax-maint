# 工作流 05：NAS 增量备份、交接文档治理与长期 Backlog

本工作流覆盖局域网 NAS 只增不删冷备与双端 SHA-256 校验、跨会话 AI 交接文档生命周期管理、全项目红线治理总表，以及长期维护 Backlog 分级排期。

> 上位方法论见 [METHODOLOGY.md](METHODOLOGY.md)；全部工作流路由见 [README.md](README.md)。

---

## 1. NAS 增量备份标准作业

备份脚本位于 `$WS/orelax-re/tools/backup-to-nas.sh`，校验脚本位于同目录 `backup-to-nas.sh.verify.py`。

### 1.1 设计原则与目录布局

- **源端只读、目标端只增不删**：采用无 `--delete` 的增量 `rsync -rtL`，工作区里即便删除或重构旧文件，NAS 上仍保留历史副本。
- **逐文件双端 SHA-256 校验**：不信任 SMB 的 mtime 舍入，每次真跑结束都由 `python3 -I backup-to-nas.sh.verify.py` 对源端与目标端所有纳入文件逐一计算 SHA-256 并写入 `MANIFEST.sha256`。
- **三仓独立 Git Bundle**：自动对 `orelax-re/maint`、`orelax-re/public`、`orelax-re/page` 生成包含全部分支与历史引用的 `.bundle`，并逐一执行 `git bundle verify`。

默认目标路径 `/Volumes/personal_folder/Codes/orelax-maint/` 布局：

```text
/Volumes/personal_folder/Codes/orelax-maint/
  README.txt          备份说明与恢复步骤
  LATEST.txt          最近一次通过校验的运行时间戳与汇总
  workspace/          工作区代码、运行报告、交接文档与任务书镜像（排除 build/、node_modules/、remotion-probe/）
  content/            ${HOME}/Documents/O-Relax-content-backup-2027-01-01（365 文件 + 目录 + SHA256SUMS）
  inputs/             原始 2.2.29 APK（构建输入源）
  memory/             项目长期记忆文件
  bundles/            maint / public / page 三仓完整 git bundle
  runs/<stamp>/       log.txt、files.txt、MANIFEST.sha256、verify.txt
```

### 1.2 执行步骤（先彩排，后真跑）

前置检查：确认 SMB 共享已挂载且 NAS 剩余空间 **> 12 GiB**（脚本启动时会自动强校验，不足直接中止）。

```bash
# 1) 语法与变更彩排（不写任何文件，核对文件数与体积增量）
zsh -n "$WS/orelax-re/tools/backup-to-nas.sh"
zsh "$WS/orelax-re/tools/backup-to-nas.sh" --dry-run

# 2) 执行正式增量备份 + git bundle 校验 + 双端 SHA-256 校验
zsh "$WS/orelax-re/tools/backup-to-nas.sh"

# 3) 核验最新标记
cat /Volumes/personal_folder/Codes/orelax-maint/LATEST.txt
```

### 1.3 脚本维护与防回归要点

- **新文档必须入表**：在工作区根新增交接文档（如 `orelax-handover-YYYY-MM-DD[-rN].md`）、新的运行目录 `orelax-maint-runN-...` 或任务书时，务必同步加入脚本顶部 `ITEMS` 或 `FILES` 数组。
- **macOS openrsync / BSD `tr` 陷阱**（已修复，修改时勿回退）：
  - `plan_line()` 中必须保留 `LC_ALL=C tr '\n' '\0'`，防止中文文件名导致 macOS BSD `tr` 报 `Illegal byte sequence`。
  - `copy_file()` 中建目标父目录必须使用 `mkdir -p "$DEST/${2:h}"`（目标相对路径 `$2` 的目录部分，而非源绝对路径 `$1`）。
  - `rsync` 保留 `-L` 标志以跟随白名单内的原始 APK 符号链接，全局排除 `.DS_Store` 与 `__pycache__`。
- **与 `verify.py` 契约**：`files.txt` 每行严格为 `<dest relative>\t<source absolute>\t<comma-separated excludes>`；`verify.py` 保持 `python3 -I` 隔离模式执行。

### 1.4 灾备恢复路径

1. **恢复工作区文件**：直接从 NAS 的 `workspace/` 拷回所需目录或文件。
2. **恢复完整 Git 历史**：`git clone /Volumes/personal_folder/Codes/orelax-maint/bundles/orelax-re-maint-<stamp>.bundle maint`。
3. **重现 APK 构建**：将 `inputs/O Relax.apk` 放回 `maint/original/`，按 [01-apk-patch-release.md](01-apk-patch-release.md) 依次执行 `scripts/decode.sh` 与 `scripts/build.sh`。

---

## 2. AI 交接文档生命周期（只追加、不改旧）

跨会话或跨工具交接时，严格遵循 **Append-Only 日期链** 规则：

1. **旧交接与旧报告只读**：绝不编辑既往交接文件（`orelax-handover-2027-01-01.md`、`orelax-handover-2027-01-02.md`、`orelax-handover-2027-01-02-r2.md`）或历史运行报告。
2. **新建带日期继任文档**：每次完成一轮里程碑或准备切换执行者时，在 `$WS/` 根目录新建 `orelax-handover-YYYY-MM-DD.md`（同日多轮加 `-r2`、`-r3`），并在开头指向最近一份旧交接。
3. **同步纳入备份**：创建新交接文件后立即将其加入 `backup-to-nas.sh` 的 `FILES` 数组。
4. **交接文档标准模板**：
   - `0. 硬性红线`：不可触碰的发布、法务、真机与导出纪律。
   - `1. 现状总表`：各仓库分支与最新 commit hash、APK 双变体 sha256、宣传片当前磁盘版本与校验、Pages 与 NAS 最近验证时间戳。
   - `2. 本轮用户拍板决定`：保留原话与落地含义，防止后续会话回退。
   - `3. 有序待办与阻塞说明`：明确前置条件、所需权限与一键续跑命令。
   - `4. 挂起由用户亲办事项`：手动投稿、发布草稿 Release、推送远端、删库等。
   - `5. 环境速查与文档索引`：venv 路径、工具脚本入口、关联基线文档。
5. **报告证据三分法**：所有阶段报告严格拆分 **「已验证 / 未验证 / 偏差」**——未在磁盘生成或未真实运行的产物绝不编造测试结论或哈希；未回答的设计偏好如采用 AI 默认值，必须显式标注。

---

## 3. 全项目红线治理总表（Redline Checklist）

每次发版、同步公开仓或跨会话收尾前逐条核对：

| 维度 | 红线条款 | 核查方式 |
| :--- | :--- | :--- |
| **法务与版权** | OPPO 原始 APK、音视频媒体、offline 完整内容包**永不上公开仓库**；不提前公开分发官方 CDN 内容；项目保持社区维护版定位。 | `export-gate.sh` 5/5 + `git show --stat` |
| **发布权限** | GitHub Release 保持 **Draft**（绝不自动 `--draft=false`）；公开仓默认只做本地提交，未获明确指令不执行 `git push`；不擅自删除任何仓库。 | `gh release view` / `git status -sb` |
| **称谓边界** | 法律免责、`public/README.md`、`docs/index.html`、Release Notes 保留真实主体 **`OPPO`**；社区宣传片与 B 站投稿文案统一写 **`oddo`**。 | `qa.ts --mode=static` + `grep` 自查 |
| **真机保护** | 对测试真机（`<serial>`）不清数据、不卸载、不降级；未经用户明确许可不对真机执行任何 `adb` 命令；root 与改偏好只在模拟器执行。 | 模拟器操作均绑定 `-s emulator-5554` |
| **只读与清理** | 解包参考目录（`maint/build/decoded`、`apktool-roundtrip`、`unpacked`）严格只读且不执行其代码；不触碰无关工程；模拟器用完即 `adb emu kill`。 | 进程检查 + `adb devices` |
| **基线留痕** | 每个候选 APK 版本必须先提交代码记 commit hash，再单独提交 `docs/baselines/<vc>.md` 记录完整 sha256、体积与验证结果。 | `docs/baselines/<vc>.md` |

---

## 4. 长期维护 Backlog 分级排期（T6 与系统演进）

将历史观察与长期技术债按风险与收益分为三档，便于后续按轮次认领：

### P1 · 真机验证与核心兼容性（高优先级，需用户授权真机）

- **真机端到端回归**：在与官方 `com.coloros.relax` 并存的真机上实测——关于页中文「项目主页与问题反馈」展示与浏览器跳转、offline 覆盖安装保留数据、有线与蓝牙 TWS 耳机摘下/断开自动暂停。
- **渲染帧率真机确认**：模拟器 `-gpu host` 下曾观测到场景渲染循环跑到 260–800 fps（自身未限速），需确认真机是否自然受系统 vsync 约束，决定是否补帧率上限。
- **ColorOS 16 流体云样式实测**：通知栏实时活动卡片样式仅能在 ColorOS 16 真机完整目检，后续系统小版本升级后复测。

### P2 · Android 系统演进与稳定性（中长期主线）

- **16 KB 内存页与 `targetSdk` 演进**：当前应用内 5 个原生 `.so` 库仅为 4 KB 对齐，制约 `targetSdk` 继续上调；需跟踪 Android 16/17 兼容层策略，评估重对齐或长期兼容方案。
- **WindowInsets 与边到边（Edge-to-Edge）适配**：为后续系统强制全屏边到边布局预留状态栏/导航栏安全区检查。
- **冷启动偶发画面静止排查**：曾复现一次冷启动恢复场景后画面静止（原版路径先报 `MediaPlayer` `ContentResolver` `FileNotFoundException`，重选场景即恢复），需定位时序根因。
- **离线首启后联网自动重取目录**：目前首次离线冷启动后再连网不会自动触发目录刷新，需重启应用（原版行为）；可在维护模块评估低侵入的网络恢复触发同步。

### P3 · 体验打磨与可选特性（按需排期）

- **精简包封面去重**：精简内容包与应用下载器存在 `<type>.relax` 与 `NN.relax` 封面重复（每场景约 0.4 MB），可评估按需去重以压缩包体。
- **异世界入口同步体验**：当前需先进入一次「探索」页才会同步异世界入口，可调研启动后静默预检查。
- **可选增强需求**：本地视频包导入（P5）、平板横屏开关（P6）。
- **官方 CDN 失效预案**：仅在官方 CDN 停止服务后，再根据当时的法务与用户决策重新评估离线内容分发机制；当前保持按需下载原版路线。
