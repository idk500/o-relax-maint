# 01 · APK 补丁、构建、验证与发版工作流

> 覆盖 `com.oneplus.relax` 维护分支从建分支、升版本、打补丁、编译（离线版 / 在线版）、签名校验、模拟器冒烟、基线归档到 GitHub Release Draft 准备的完整闭环。
> 适用目录：私有维护仓 `$WS/orelax-re/maint/`（同步到公开仓根目录的 `java/`、`patches/`、`stubs/`、`scripts/`、`assets-src/`、`docs/baselines/`）。

---

## 1. 前置环境与目录约定

所有构建路径集中在 `scripts/env.sh`（被其他脚本 `source`，不单独执行）：

- **JDK 17**：`JAVA_HOME=/opt/homebrew/opt/openjdk@17`
- **Android SDK / Build-Tools 35**：`BT="${HOME}/Library/Android/sdk/build-tools/35.0.0"`、`ANDROID_PLATFORM=35`
  - **关键约束**：`bootclasspath` 与 `d8 --lib` 必须保持在 `android-35`（`targetSdk` 仍为 34，因 5 个原生 `.so` 仅 4 KB 对齐，暂不可升级至 16 KB 页要求）；切勿升级到 `android-36` 作为编译底库，否则会掩盖 Android 16 反射调用的必要性。
- **核心工具**：`$WS/orelax-re/tools/apktool.sh`、`$WS/orelax-re/tools/sign.sh`、`$WS/orelax-re/tools/resolve/cp2.txt`（baksmali classpath）。
- **原始底包**：`$MAINT/original/O Relax.apk`（`com.oneplus.relax` v2.2.29 / versionCode 132，**永不提交到公开仓**）。
- **签名证书**：沿用底包的公共 AOSP testkey（SHA-1 `61ed377e85d386a8dfee6b864bd85b0bfaa5af81`），确保新版本可直接覆盖安装 132–140 并保留用户数据。

---

## 2. 分支策略与版本号升级（SSoT 双点同步）

### 2.1 开新轮次分支

绝不在 `main` 上直接堆砌实验性修改；从上一轮基线分支切出新 `round-N` 分支：

```bash
cd "$WS/orelax-re/maint"
git checkout -b round-8 round-7
```

### 2.2 同步升级 `versionCode` / `versionName`

版本身份有且仅有两处真相源，必须成对修改（否则 `scripts/verify.sh` 会阻断构建）：

1. **`scripts/env.sh`**：
   ```bash
   MAINT_VC=141
   MAINT_VN="2.2.38-maint"
   ```
2. **`patches/0000-version.py`**：更新目标替换值（底包源值 `versionCode: 132` 与 `versionName: 2.2.29` 保持不变，因每轮均从原始 APK 重解包）：
   ```python
   for old, new in ((old_c, "versionCode: 141"), (old_n, "versionName: 2.2.38-maint")):
   ```
3. 同步更新 `scripts/env.sh` 中的 `RUN_DIR` 指向当前轮次运行记录目录。

---

## 3. 编写与维护补丁栈

### 3.1 分层原则

- **纯 Java 逻辑**放 `java/com/orelax/maint/*.java`（编译为 `classes2.dex` → 反汇编入 `smali_classes2/`）。
- **反混淆类编译桩**放 `stubs/`（仅作为 `javac -classpath` 输入，**绝不打入 dex**；`scripts/build-java.sh` 内置泄漏检查，若 `com/coloros/relax`、`w3/`、`y3/` 出现在 `build/classes/` 中会直接报错中止）。
- **最小 Smali 钩子**放 `patches/NNNN-name.py`：只做最小字节码桥接（调用 `com.orelax.maint.*` 静态方法），所有复杂分支和容错逻辑全部留在 Java 层。
- **锚点唯一性铁律**：每个 `patches/*.py` 的替换锚点必须断言 `count == 1`，拒绝模糊匹配；`scripts/apply-patches.sh` 按文件名升序使用 `python3 -I` 依次执行。

### 3.2 现行补丁栈总览（截至 v140 / `idk500-270102`）

| 补丁 | 作用 |
|---|---|
| `0000-version.py` | 替换 `apktool.yml` 中 `versionCode` / `versionName` |
| `0001-guard-oplus-feature-config.py` | 保护 `OplusFeatureConfigManager` 调用（非 ColorOS 机型防崩溃） |
| `0002-oplus-shims.py` | 放宽系统反射异常捕获并保护文件管理器跳转 |
| `0003-content-gating.py` | 杜比内容与异世界场景开关、`MaintPrefs.init` 及关于页长按维护弹窗 |
| `0004-media-session.py` | MediaSession、通知渠道、定时倒计时、前台服务兜底、拔出/断开耳机自动暂停 |
| `0005-power.py` | 主界面 60 fps 帧率上限开关 |
| `0007-launcher-icon-png.py` | 将光栅化 PNG 图标写入 `res/mipmap-*` 供系统媒体卡片/流体云解码 |
| `0008-scene-injection.py` | 场景列表注入钩子（默认关闭） |
| `0009-timer-finish-hook.py` | 修复定时“延长”后到点不停止播放 |
| `0010-scene-player.py` | 播放器代理钩子（保留源码，默认停用） |
| `0011-texture-size.py` | 修复中间 `SurfaceTexture` 默认 1×1 缓冲尺寸 |
| `0012-builtin-catalog.py` | 首次离线冷启兜底加载 `assets/orelax/catalog-{zh,en}.json` |
| `0013-project-link.py` | 关于页追加“项目主页与问题反馈”入口（直达 `idk500.github.io/o-relax-maint/`） |

---

## 4. 一键构建：离线版 vs 在线版（`SLIM_PACK`）

`scripts/build.sh` 执行完整流水线：`decode.sh` → `apply-patches.sh` →（可选 `make-slim-pack.py`）→ `build-java.sh` → `apktool b` → `sign.sh` → `verify.sh`。

### 4.1 构建在线版（公开 Release 候选，`SLIM_PACK=0`）

不打包任何官方音视频素材，仅内置轻量场景目录 JSON，媒体按原版逻辑在线下载：

```bash
cd "$WS/orelax-re/maint"
SLIM_PACK=0 bash scripts/build.sh
cp "out/O-Relax-maint-${MAINT_VC}.apk" "out/O-Relax-maint-${MAINT_VC}-online.apk"
shasum -a 256 "out/O-Relax-maint-${MAINT_VC}-online.apk"
```

### 4.2 构建离线版（私有自用，`SLIM_PACK=1`，默认）

当 `$WS/orelax-re/mirror/relax` 本地镜像存在时，`make-slim-pack.py` 会按目录逐一校验 MD5 并打入 `assets/orelax/pack/<mediaId>/<typeCode>.relax` 与 `slim-pack.json`（约 123 文件 / 212 MB，**严禁上传至任何公开仓库或公开 Release**）：

```bash
cd "$WS/orelax-re/maint"
bash scripts/build.sh
cp "out/O-Relax-maint-${MAINT_VC}.apk" "out/O-Relax-maint-${MAINT_VC}-offline.apk"
shasum -a 256 "out/O-Relax-maint-${MAINT_VC}-offline.apk"
```

### 4.3 必过验证闸门（`scripts/verify.sh`）

`build.sh` 末尾会自动调用 `scripts/verify.sh`，独立复验亦可手动执行：

```bash
bash scripts/verify.sh
```

必须同时满足：
1. `apksigner verify --print-certs` 命中 SHA-1 `61ed377e85d386a8dfee6b864bd85b0bfaa5af81`；
2. `aapt2 dump badging` 匹配 `name='com.oneplus.relax'`、`versionCode='$MAINT_VC'`、`versionName='$MAINT_VN'`；
3. 打印最终 SHA-256 与 `VERIFY OK`。

---

## 5. 冒烟验证清单（模拟器优先，严禁越权触碰真机）

模拟器启动、`-s emulator-5554` 隔离、控件唤醒与关闭规范详见 [04-emulator-qa-recording.md](./04-emulator-qa-recording.md)。每轮发版前至少核对以下 6 项：

1. **覆盖安装与数据保留**：`adb -s emulator-5554 install -r -g out/O-Relax-maint-<vc>-offline.apk`，确认设置页版本号已更新、已有数据未丢失。
2. **首次离线包/目录导入**：检查 logcat 中 `OrelaxMaint` 日志（无 `skipped > 0` 错误，目录与资源正常加载）。
3. **核心播放与混音**：聆听页可正常起播、切场景、打开混音面板叠加多轨、开启定时关闭。
4. **关于页项目链接**：侧边栏 → 设置 → 关于 O Relax → 确认 4 行列表且第 4 行为“项目主页与问题反馈”，点击后通过 App 自身进程拉起浏览器打开 `https://idk500.github.io/o-relax-maint/`（验证 logcat `project link opened in the browser`）。
5. **维护弹窗开关**：长按关于页顶部工具栏，核对弹窗行项与设计一致（v140 为 6 个正式开关，不含已撤回实验入口）。
6. **零致命崩溃**：全程 `adb -s emulator-5554 logcat -d | grep -c "FATAL EXCEPTION"` 必须为 `0`。

> **真机测试边界**：涉及 Android 16 / ColorOS 流体云或真机耳机断开的行为，需在获得维护者明确许可后方可进行；未在真机执行的项一律如实写入基线的“未验证”章节。

---

## 6. 两阶段基线归档（`docs/baselines/<vc>.md`）

每次通过冒烟的构建都必须新增一份 `docs/baselines/<vc>.md`（模板参照 [../baselines/140.md](../baselines/140.md)），固定包含：

1. **元信息表**：私有仓源 commit（完整 40 位哈希与分支名）、父基线、`versionCode`/`versionName`/`targetSdk`/`minSdk`、签名 SHA-1、测试设备环境。
2. **APK 哈希表**：在线版与离线版各自的精确 `sha256` 与字节数。
3. **变更摘要（What is new）**：对应每条补丁或需求编号。
4. **已验证（Verified）**：贴出真实 logcat 关键行、uiautomator/页面核验数据、零 `FATAL EXCEPTION` 证据。
5. **偏差 / 未验证（Deviations / not verified）**：如实披露在线版是否单独装机、语言区域、真机未测项、导出闸门白名单说明等。
6. **给评审的提示**：列出改动文件清单与公开 Release 候选文件名。

---

## 7. GitHub Release 草稿政策（绝不自动发布）

1. **仅上传在线版**：Release 附件**只允许**包含 `out/O-Relax-maint-<vc>-online.apk` 及其 SHA-256 校验值；**严禁**上传离线版 APK 或官方资源包。
2. **永远保持 Draft（草稿）**：创建或更新 Release 时必须使用草稿态（`--draft`），并在 Release Notes 中明确标注：
   - 合法主体归属与非官方免责（保留 `OPPO`）；
   - 安装前提（`com.oneplus.relax`，AOSP testkey，与国行 `com.coloros.relax` 可共存）；
   - 本版变更清单与 APK SHA-256。
3. **人工最终放行**：是否点击 **Publish release**、以及是否执行公开仓 `git push`，完全交由项目维护者复核决定。
4. **后续联动**：APK 基线冻结后，依次执行 [03-landing-page-public-sync.md](./03-landing-page-public-sync.md)（更新落地页版本号与公开仓同步）、[02-promo-production.md](./02-promo-production.md)（必要时更新宣传片）及 [05-backup-handover-governance.md](./05-backup-handover-governance.md)（NAS 备份与交接）。
