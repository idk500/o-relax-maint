# 工作流 03：项目主页、公开仓脱敏同步与导出闸门

本工作流覆盖 `docs/index.html` 项目主页维护、GitHub Pages 发布验证、私有工作区到公开仓库（`idk500/o-relax-maint`）的脱敏同步、双层 `.gitignore` 防护以及强制 5 项导出闸门。

> 上位方法论见 [METHODOLOGY.md](METHODOLOGY.md)；全部工作流路由见 [README.md](README.md)。

---

## 1. 三仓职责隔离（严禁混用）

| 本地目录 | Git 远端 | 职责与操作边界 |
| :--- | :--- | :--- |
| `$WS/orelax-re/maint/` | 私有本地仓（不公开推送） | 补丁开发、APK 构建（含原始 2.2.29 APK 引用与 `out/` 构建产物）、基线验证。**绝不把 `maint` 的 git 历史直接推送到公开仓**。 |
| `$WS/orelax-re/public/` | `https://github.com/idk500/o-relax-maint.git`（`main`） | 脱敏公开仓库：仅含原创补丁与代码（`patches/`、`java/`、`stubs/`、`scripts/`、`assets-src/`、`docs/`、`promo/` 干净源码）。提交身份固定为 `idk500 <idk500@users.noreply.github.com>`。 |
| `$WS/orelax-re/page/` | `https://github.com/idk500/idk500.github.io.git` | 维护者个人主页路径占位，**项目日常更新绝不修改此仓库或远端**。 |

---

## 2. 品牌称谓与法务边界（`OPPO` vs `oddo`）

| 文档 / 载体范围 | 使用称谓 | 原因与要求 |
| :--- | :--- | :--- |
| `public/README.md`、`public/docs/index.html`、GitHub Release Notes、`docs/workflows/` 法务说明 | **`OPPO`** | 法律免责声明、版权归属与致谢条款必须保留真实权利主体名，避免主体失真。 |
| `promo/src/`（字幕/卡片/封面）、`promo/WORKFLOW.md`、`publish.md`、B 站投稿标题与简介 | **`oddo`** | 社区视频与社媒内容统一使用社区昵称；旁白朗读通过 `lines.json` 的 `speak` 字段校正读音，屏幕文字仍显示 `oddo`。 |

通用红线：公开仓与主页永远不包含原始安装包、音视频媒体或内部实验性占位名称；公开仓库不发布内置内容包的 offline APK。

---

## 3. 项目主页与公开 README 同步维护

每次维护版功能或文案更新时，保持 `public/README.md`（含中文主体与 English summary）与 `public/docs/index.html` 严格一致：

1. **新系统与跨设备适配**：客观写明原版自 2023 年 12 月后再未更新、修复非 OPLUS 系统启动崩溃（**非 ColorOS 手机不再闪退，也可正常使用**）、适配 Android 16 流体云定时通知与系统媒体卡片、界面帧率上限 60 fps（坚持客观事实措辞，避免臆测原厂态度或泛化崩溃原因）。
2. **离线底座**：如实表述「默认内置场景目录、联网时更新；配合独立离线内容包可实现场景内置离线播放；公开版在线安装包仅内置场景目录、不含音视频内容包，联网后按原版方式下载」。
3. **媒体会话**：使用「通知栏媒体控制、**摘下/断开耳机自动暂停**」（同时覆盖有线与蓝牙 TWS 耳机）。
4. **源码说明**：在 `public/README.md` 列出 `patches/`、`java/com/orelax/maint/`、`stubs/`、`scripts/`、`assets-src/`、`docs/`、`docs/baselines/`、`docs/workflows/`、`promo/`。
5. **图片白名单**：`public/docs/` 下仅允许保留合规静态截图 `docs/shot-*.jpg`（当前为 `docs/shot-picker.jpg` 与 `docs/shot-about.jpg`），其他 `.png`/`.jpg` 均会被导出闸门拦截。

---

## 4. 390 px 移动端视口 CDP 自检

修改 `public/docs/index.html` 后，必须在 390 px 移动端宽度下验证零横向溢出与排版完整。

**关键坑点**：macOS 上无头 Chrome 的最小窗口宽度为 500 px，直接传 `--window-size=390,844` 无法测出真实 390 px 布局，必须通过 **Chrome DevTools Protocol (CDP)** 的 `Emulation.setDeviceMetricsOverride` 模拟设备视口：

```bash
# 1) 本地起静态服务（在 $WS/orelax-re/public/docs 下）
python3 -I -m http.server 18080 --bind 127.0.0.1

# 2) 使用 CDP 设定 390x844 @3x 移动视口并校验横向溢出：
#    - Emulation.setDeviceMetricsOverride({ width: 390, height: 844, deviceScaleFactor: 3, mobile: true })
#    - Page.navigate({ url: "http://127.0.0.1:18080/index.html" })
#    - Runtime.evaluate("document.documentElement.scrollWidth <= 390") -> 必须返回 true
#    - 检查 .hero / .buttons / .card / .shots 在 390px 下无文字截断或溢出
```

---

## 5. GitHub Pages 部署与线上验收

项目主页托管于仓库 `/docs` 目录，地址固定为 `https://idk500.github.io/o-relax-maint/`。

1. **检查 / 启用 Pages**（仅首次或变更部署源时执行）：
   ```bash
   gh api repos/idk500/o-relax-maint/pages
   # 若返回 404，则启用 legacy /docs 分支部署：
   gh api -X POST repos/idk500/o-relax-maint/pages \
     -f build_type=legacy \
     -f "source[branch]=main" \
     -f "source[path]=/docs"
   ```
2. **线上生效验收**（推送后最多等待 10 分钟）：
   ```bash
   curl -s https://idk500.github.io/o-relax-maint/ | grep -c idk500
   # 预期 >= 3；同时对线上地址复测 390 px 移动端视口（scrollWidth <= 390）
   ```
3. **发布顺序铁律**：如果变更主页 URL，必须先完成 Pages 上线与存活验收，再修改 `MaintProject.java` 的 `URL_HOME` 并重建 APK，避免应用内链接指向 404。

---

## 6. `maint` & `promo` → `public` 脱敏同步与 `.gitignore` 纵深防御

### 6.1 脱敏规则

从 `maint/` 或 `promo/` 同步源码、文档、基线记录到 `public/` 前，必须确认：

- 本机家目录路径全部替换为 `${HOME}` 或 `$WS`（零个人绝对路径）。
- 真实测试设备序列号全部替换为 `<serial>`。
- 不带入任何密钥、令牌或凭据字段。
- 不复制任何二进制/媒体/构建缓存目录。

### 6.2 宣传片工程干净同步命令

```bash
SRC="$WS/orelax-re/promo"
DST="$WS/orelax-re/public/promo"

rsync -a --delete --exclude '__pycache__' --exclude '*.pyc' --exclude '.DS_Store' "$SRC/src/" "$DST/src/"
rsync -a --delete --exclude '__pycache__' --exclude '*.pyc' --exclude '.DS_Store' "$SRC/tools/" "$DST/tools/"
cp "$SRC/package.json" "$SRC/tsconfig.json" "$SRC/WORKFLOW.md" "$SRC/README.md" "$DST/"
rm -rf "$DST/public" "$DST/out" "$DST/build" "$DST/review" "$DST/node_modules" "$DST/package-lock.json"
```

### 6.3 `.gitignore` 双层防御

- 仓库根 `public/.gitignore`：拦截 `.DS_Store`、`__pycache__/`、`*.apk`、`*.mp3`、`*.mp4`、`*.ogg`、`*.relax`。
- 子工程 `public/promo/.gitignore`：拦截 `node_modules/`、`out/`、`build/`、`review/`、`public/*.mp4`、`public/*.png`、`.DS_Store`。

---

## 7. 强制 5 项导出闸门（每次提交前必跑）

脚本位于 `promo/tools/export-gate.sh`（同时存在于 `$WS/orelax-re/promo/tools/export-gate.sh`），对整个 `orelax-re/public` 目录执行 5 项硬检查，**任意一项非 0 即阻断提交**：

```bash
bash "$WS/orelax-re/public/promo/tools/export-gate.sh" "$WS/orelax-re/public"
```

| 检查项 | 拦截目标 | 通过标准 |
| :--- | :--- | :--- |
| `[1/5]` Private hash check | 私有测试设备标识 | `0 matches` |
| `[2/5]` Secrets & tokens check | GitHub PAT / OAuth 令牌与鉴权凭据字段 | `0 matches` |
| `[3/5]` Large files (>2M) check | 超过 2 MB 的任意文件 | `0 files >2M` |
| `[4/5]` Local home path check | 硬编码本机家目录绝对路径 | `0 matches` |
| `[5/5]` Forbidden media & unexpected images | `.apk/.mp3/.mp4/.ogg/.relax/.wav/.mov/.webm` 及 `docs/shot-*.jpg` 之外的 `.png/.jpg/.jpeg` | `0 forbidden media / unexpected images` |

预期输出末尾必须为：`== EXPORT GATE PASSED (5/5)`。

---

## 8. 本地提交与远端推送纪律

1. 导出闸门 5/5 通过后，核对 `git status` 与 `git diff --stat`，再以公开身份在 `main` 分支执行**本地提交**：
   ```bash
   PUB="$WS/orelax-re/public"
   git -C "$PUB" add -A
   GIT_AUTHOR_NAME="idk500" GIT_AUTHOR_EMAIL="idk500@users.noreply.github.com" \
   GIT_COMMITTER_NAME="idk500" GIT_COMMITTER_EMAIL="idk500@users.noreply.github.com" \
     git -C "$PUB" commit -m "<清晰的英文/中文变更摘要>"
   git -C "$PUB" show --stat --oneline HEAD
   ```
2. **默认不执行 `git push`**：远端推送与 GitHub Release 草稿发布（`--draft=false`）属于对外发布动作，必须等待维护者人工复核并明确指令后再执行。
