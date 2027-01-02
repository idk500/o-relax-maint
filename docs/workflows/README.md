# O Relax 社区维护版 · 长期维护方法论与操作工作流索引

本目录沉淀了 O Relax 社区维护版（`idk500/o-relax-maint`）从补丁研发、双画幅宣传片生产、项目主页与公开仓治理，到模拟器质检录屏与 NAS 增量备份的完整工程方法论与可执行 SOP。

所有命令、脚本路径与验收门禁均与本仓库及工作区真实脚本逐一核对，可供维护者或后续接手的 AI 直接按图索骥。

---

## 快速路由表（目标 → 工作流 → 关键命令 → 必过闸门）

| 你的目标 | 工作流文档 | 关键命令 / 入口 | 必过闸门 |
| :--- | :--- | :--- | :--- |
| 理解整体工程哲学、SSoT、证据纪律与多 Agent 分工 | **[METHODOLOGY.md](METHODOLOGY.md)** | 全局上位规范（无单独命令） | 「已验证 / 未验证 / 偏差」三分法 + 独立验证方审计 |
| 开发 smali/Java 补丁、升级版本号、构建双变体 APK、写两段式基线与维护草稿 Release | **[01-apk-patch-release.md](01-apk-patch-release.md)** | `bash scripts/build.sh` / `SLIM_PACK=0 bash scripts/build.sh`、`bash scripts/verify.sh` | 0 FATAL 烟雾验收 + `docs/baselines/<vc>.md` 双哈希留痕 + Release 保持 Draft |
| 改动宣传片文案/旁白/音频/视觉、出 16:9+9:16 双画幅成片与三比例封面 | **[02-promo-production.md](02-promo-production.md)** | `bash promo/tools/build.sh --only=...`、`promo/tools/tts.py --audition`、`node promo/tools/qa.ts` | `validateTimeline()` + `qa.ts --mode=full` 100% PASS + 接触表与成片视听复核 |
| 更新项目主页 `docs/index.html`、公开 `README.md`、脱敏同步公开仓并部署 Pages | **[03-landing-page-public-sync.md](03-landing-page-public-sync.md)** | `bash promo/tools/export-gate.sh .`、CDP 390 px 视口校验、`git commit`（`idk500`） | `export-gate.sh` **5/5 全 0 违规** + 390 px `scrollWidth <= 390` + 不自动 `git push` |
| 启动 GPU 模拟器、切换中文环境、执行 UI 验收与 30 fps CFR 录屏/剪点检测 | **[04-emulator-qa-recording.md](04-emulator-qa-recording.md)** | `emulator -avd ncm_test ... -gpu host`、`adb -s emulator-5554 screenrecord`、`adb emu kill` | 严格绑定 `-s emulator-5554` + 录屏后等 6 s 再 pull + 结束后关闭模拟器 |
| 执行 NAS 局域网增量冷备、写跨会话交接文档、核对红线与排期长期 Backlog | **[05-backup-handover-governance.md](05-backup-handover-governance.md)** | `zsh $WS/orelax-re/tools/backup-to-nas.sh --dry-run` → 真跑 | `backup-to-nas.sh.verify.py` 双端 SHA-256 零差异 + 三仓 `git bundle verify` |
| 用精简 V 模型派发原子任务卡给经济型 AI 并防质量退化 | **[06-vmodel-dev-workflow.md](06-vmodel-dev-workflow.md)** | 按 L1→L3 任务卡模板派发 + 独立只读 Verifier 走 R3→R1 门禁 | 单文件独占锁 + 可执行 DoD 全绿 + 证据三分法回报 |

---

## 新会话快速启动（5 步上手）

1. **先读最新交接文档**：读取工作区根目录最新日期的 `orelax-handover-YYYY-MM-DD[-rN].md`（旧交接文档只读不改）。
2. **明确上位红线**：通读 [METHODOLOGY.md](METHODOLOGY.md) 与 [05-backup-handover-governance.md](05-backup-handover-governance.md) 的红线总表（真机保护、OPPO 资产不进公开仓、Release 保持草稿、默认不自动 `git push`）。
3. **按路由表进入对应 SOP**：根据当前任务直接执行 `01`–`05` 中的标准命令与脚本，不重复踩坑。
4. **先过自动化门禁再人工交付**：宣传片必过 `qa.ts`、公开仓提交必过 `export-gate.sh` 5/5、备份必过 `verify.py`。
5. **按「已验证 / 未验证 / 偏差」汇报**：所有未执行命令与未落地产物如实标注阻塞与待办，不编造哈希或验收结果。

---

## 仓库关联文档

- 项目总览与安装说明：[../../README.md](../../README.md)
- 项目主页源码：[../index.html](../index.html)（线上：`https://idk500.github.io/o-relax-maint/`）
- 逐版构建与验收基线：[../baselines/](../baselines/)（`134.md` – `140.md`）
- 下阶段工程蓝图（P0/P1 自研声景）：[../plans/self-developed-scenes-p0-p1.md](../plans/self-developed-scenes-p0-p1.md)
- 宣传片工程细则与速查：[../../promo/WORKFLOW.md](../../promo/WORKFLOW.md) · [../../promo/README.md](../../promo/README.md)
