# 工作流 06：精简 V 模型多 AI 协作开发规范（面向经济型模型防退化）

本工作流面向长期维护与后续自研场景迭代（例如 Web 声学原型模块化及 Android 端移植），将经典软件工程 V 模型精简为**三层对称验证架构**。核心目标：**即使将具体实现交给低成本 / 经济型 AI 模型执行，也无法绕过契约与自动化门禁，杜绝质量退化、范围蔓延与幻觉汇报**。

> 上位方法论见 [METHODOLOGY.md](METHODOLOGY.md)；全部工作流路由见 [README.md](README.md)。

---

## 1. 为什么采用精简 V 模型？

在多会话、多模型接力维护中，经济型模型最容易出现五类退化：
1. **需求漂移**：边写代码边擅自改需求、回退用户已拍板的文案或交互决定。
2. **文件踩踏**：多个执行者同时改同一个核心文件，引入静默覆盖或合并冲突。
3. **接口失配**：上游改了字段名或时序假设，下游未同步，导致运行时才暴露缺陷。
4. **口头验收**：只跑了编译就宣称“完成”，未做真实音视频/UI/设备验证，甚至编造哈希。
5. **红线遗漏**：无意间带入本机绝对路径、设备序列号、禁用媒体或错误品牌称谓。

精简 V 模型通过**左 V 逐级收口契约、右 V 逐级机器强校验、编排与独立审验分离**，将质量保障从“依赖单次模型发挥”转为“依赖可执行门禁”。

---

## 2. 精简 V 模型三层对称结构

```text
  [左 V · 冻结与分解（高推理模型 / 维护者）]              [右 V · 验证与锁版（机器脚本 + 独立验证者）]

  L1 需求与红线冻结 (Spec Freeze)  <====================>  R1 端到端全量 QA 与基线锁版 (E2E QA & Lock)
       │   • 用户拍板决策 / 禁词与合规清单                      ▲   • 全量自动化 QA + 真实视听/设备复核
       │   • 非功能红线（时长/帧率/包体/安全区）                │   • 两段式基线记录 + 导出闸门 5/5
       ▼                                                        │
  L2 接口 / Schema 契约 (Contract) <====================>  R2 集成 / 模拟器 / 音频冒烟 (Integration Smoke)
       │   • JSON Schema / TypeScript 接口 / Java 桥接签名      ▲   • 跨模块联调 / 模拟器冒烟 / 响度与黄金音频回归
       │   • 明确输入输出样例与数值容差                         │   • 零 FATAL / 零布局碰撞 / 零削波
       ▼                                                        │
  L3 原子任务卡 + 单文件锁 (Task)  <====================>  R3 静态与契约门禁 (Static & Contract Gate)
       │   • 单一职责 + 明确可改文件白名单                      ▲   • tsc / py_compile / bash -n / validateTimeline
       │   • 明确不可改文件黑名单 + 机器可判定 DoD              │   • 红线正则扫描 + diff 边界核查
       └───────────────────►  [ 实现层 · 单一职责执行（可交由经济型 AI） ]  ───────────────────┘
```

---

## 3. 经济型 AI 防退化七条铁律（Anti-Degradation Guardrails）

1. **单文件独占锁（Zero-Collision Ownership）**：每张任务卡显式列出 `Allowed Files` 与 `Forbidden Files`；同一时间绝不让两个执行者写同一文件。
2. **契约先行，实现滞后（Contract Before Code）**：未冻结 L2 接口/Schema 前禁止下发实现任务；字段增删必须先由架构/流水线侧更新契约并通过类型检查。
3. **单一变更目标与 Diff 上限**：每张原子任务卡只解决一个正交问题（如“仅更新 `0000-version.py` 与 `env.sh`”或“仅抽取某单一音频模块”），禁止顺手重构无关代码。
4. **机器可判定完成定义（Executable DoD）**：禁止使用“优化体验”“代码更整洁”等主观验收词；每张卡必须绑定可重复执行的命令与明确通过阈值（退出码 0、数值区间、文件校验和）。
5. **作者不自审（Independent Verifier）**：实现者跑通本地自检后，必须由**只读独立验证者**复跑门禁并抽检真实输出（截图、音频、视频、APK 签名/版本号、diff 范围），作者不得跳过审验直接锁版。
6. **证据三分法汇报（Evidence-First）**：所有交接与任务回报严格按 **「已验证 / 未验证 / 偏差」** 三栏呈现；遇权限或环境阻塞时立即停在干净状态并如实标注，**严禁编造未运行命令的输出或未渲染文件的 SHA-256**。
7. **口味决策走实验室/试听包**：凡涉及主观审美（音色、语速、画面构图、声景配比），禁止 AI 单方面替用户定调，必须先输出可对比的试听/试看样本与参数表，由用户拍板后再冻结进 L1。

---

## 4. 可复用原子任务卡模板（下发给经济型 AI）

每次派发具体编码、文档或构建子任务时，直接复制并填满下方模板（缺任何一项不得开工）：

```markdown
### 原子任务卡：<TASK-ID> · <一句话目标>

- **执行角色**：<author-role>（只改白名单内文件）
- **独立审验**：<verifier-role>（只读）
- **对应 V 层**：L3 → R3 / R2

#### 1. 文件锁（严格遵守）
- **允许修改（Allowed）**：
  - `<path/to/file1>`
  - `<path/to/file2>`
- **禁止修改（Forbidden）**：
  - 上述列表之外的所有文件（尤其禁止触碰无关模块、旧交接文档、Release 草稿、远端推送）

#### 2. 冻结输入与接口契约（L1/L2）
- 依据文档/契约：`<spec/schema/handover 路径>`
- 必须满足的签名或数值约束：
  - `<例如：VERSION = 'idk500-270102'；duration >= 60.0s；LUFS -15.0 ± 1.0>`
- 禁用模式黑名单：
  - `<例如：禁止本机家目录路径、真实设备号、媒体进公开仓、未获授权 git push>`

#### 3. 机器可判定完成定义（Executable DoD）
按顺序执行以下全部命令，均须返回退出码 `0`：
1. `<静态/语法门禁命令，如 npx tsc --noEmit / bash -n / python3 -m py_compile>`
2. `<契约/专项门禁命令，如 node tools/qa.ts --mode=audio / bash scripts/verify.sh>`
3. `<边界与脱敏核查命令，如 bash promo/tools/export-gate.sh .>`

#### 4. 回滚与遇阻策略
- 遇权限/工具阻塞或门禁连续失败 2 次无法自愈：停止改动，保持 git 树可追溯，按「已验证 / 未验证 / 偏差」上报阻塞点与精确错误日志，严禁绕过检查。
```

---

## 5. 独立验证者门禁核查清单（映射到 O Relax 真实脚本）

独立验证者（只读）按所属子系统直接调用仓库现有门禁，不凭主观印象放行：

| 子系统 | R3 静态与契约门禁 | R2 集成 / 冒烟门禁 | R1 全量 E2E 与基线锁版 |
| :--- | :--- | :--- | :--- |
| **APK 补丁与构建**（[01](./01-apk-patch-release.md)） | `python3 -I` 锚点 `count==1` + `build-java.sh` 防桩泄漏检查 | `bash scripts/verify.sh`（签名/包名/`versionCode`/`versionName`）+ 模拟器 0 FATAL 冒烟 | 双变体（offline/online）SHA-256 写入 `docs/baselines/<vc>.md`（两段式提交） |
| **宣传片与封面**（[02](./02-promo-production.md)） | `npx tsc --noEmit` + `node tools/dump_timeline.ts` + `qa.ts --mode=static` | `node tools/qa.ts --mode=audio`（`-15±1 LUFS`、`≤-1.0 dBTP`、linear、零削波/死寂） | `node tools/qa.ts --mode=full` 100% PASS + 目检接触表/封面安全区 + 视听复核成片 |
| **主页与公开仓同步**（[03](./03-landing-page-public-sync.md)） | `grep` 红线与称谓核查（法律 `OPPO` / 社区 `oddo`） | CDP 390 px 视口 `scrollWidth <= 390` + 线上 Pages `curl` 核验 | `bash promo/tools/export-gate.sh .` **5/5 PASS** + 干净提交核对 |
| **模拟器 QA 与录屏**（[04](./04-emulator-qa-recording.md)） | 严格 `-s emulator-5554` 参数审查（绝不碰真机 `<serial>`） | `zh-CN` 截图 + `dumpsys media_session` + 像素差分切点校验 | 30 fps CFR 抽帧目检 + `adb -s emulator-5554 emu kill` 进程清零 |
| **NAS 备份与交接**（[05](./05-backup-handover-governance.md)） | `zsh -n backup-to-nas.sh` + `--dry-run` 变更量核查 | `git bundle verify` 三仓历史完整 | `python3 -I backup-to-nas.sh.verify.py` 双端 SHA-256 零差异 + `LATEST.txt` |
| **自研声景原型与移植**（下阶段 P0/P1） | 模块边界与类型/语法静态检查 + 参数表 Schema 校验 | 黄金音频回归门禁（确定性种子 FFT 频谱/RMS/峰均比容差）+ 浏览器双引擎冒烟 | Android 端帧率/功耗/内存实测 + 模拟器 0 FATAL 端到端回归 + 新基线锁版 |

---

## 6. 多 AI 协同与交接节奏

1. **规划与分解（Coordinator）**：冻结 L1/L2，按零冲突文件锁切分 L3 原子任务卡并并行下发。
2. **并行实现（Workers）**：严格在各自 `Allowed Files` 内落地并跑通本地 R3/R2 门禁，提交实测证据。
3. **只读独立审验（Verifier）**：复跑自动化门禁 + 真实视听/图像/日志核验；发现缺陷直接回指责任人坐标级返工，全部绿灯后签发 PASS。
4. **锁版与交接（Docs / Release）**：同步脱敏公开仓、过 `export-gate.sh` 5/5、更新基线/发布清单、执行 NAS 增量备份，并按 Append-Only 规则产出新一代日期交接文档。
