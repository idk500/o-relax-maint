# 04 · Android 模拟器质检、中文环境切换与宣传片录屏工作流

> 返回：[工作流总索引](README.md) · [长期维护总方法论](METHODOLOGY.md) · 上游：[01 · APK 补丁与发版](01-apk-patch-release.md) · 下游：[02 · 宣传片与封面制作](02-promo-production.md) · 工程文档：[promo/WORKFLOW.md](../../promo/WORKFLOW.md) / [promo/README.md](../../promo/README.md)

本工作流覆盖 O Relax 社区维护版在无真机风险前提下的 **Android 模拟器冒烟质检、简体中文界面切换、高清晰静帧截图、宣传片实机录屏、30 fps CFR 转码、像素差分定帧与 WebView 栏裁切测量**全流程。

---

## 1. 安全红线（真机绝对隔离）

1. **严禁触碰任何物理真机**：若本机通过 USB/无线调试连有真机（`<serial>`），裸跑 `adb` 会直接命中真机或报多设备错误。**每一条 `adb` 命令都必须显式带 `-s emulator-5554`**。
2. **先定义隔离别名再执行**：在当前终端会话先统一声明变量，杜绝漏写 `-s`：
   ```bash
   SDK="${HOME}/Library/Android/sdk"
   EMU="${SDK}/emulator/emulator"
   ADB="${SDK}/platform-tools/adb -s emulator-5554"

   # 核对设备列表，确认仅操作 emulator-5554
   "${SDK}/platform-tools/adb" devices
   ```
3. **关于 `orelax-re/tools/emu-boot-and-run.sh` 的使用边界**：
   - 该脚本用于快速无头冒烟（`emu-boot-and-run.sh <apk> <tag> [keep-running]`），会拉起 `ncm_test`、安装 APK、启动 `MainActivity`、截首屏并导出 `logcat` 崩溃日志，结束后自动关机。
   - **注意两处限制**：该脚本未加 `-s emulator-5554`（连着真机时不要直接用），且未传 `-gpu host`（不适合录屏与视频场景渲染）。因此**有真机连接时及所有录屏任务，均按本文第 2–8 节显式命令执行**。
4. **内容与文案红线**：录屏与截图中禁止出现内部实验入口或无关调试文案；若录制宣传片素材，社区侧文案遵循 `oddo` 口径（见 [02-promo-production.md](02-promo-production.md) 与 [03-landing-page-public-sync.md](03-landing-page-public-sync.md)），同时避免在场景抽屉中刻意停留或放大第三方联名英文标题区域。
5. **严禁在录屏流程中重编 APK**：若模拟器未安装目标版本，直接安装已签名的成品离线 APK（`$WS/orelax-re/maint/out/O-Relax-maint-<vc>-offline.apk`），不临时修改代码重编。

---

## 2. 启动模拟器与环境核验（`ncm_test` + `-gpu host`）

### 2.1 无头硬件加速启动

录制视频背景（`TextureView` 海浪、彩色噪音动画）和运行 `screenrecord` 时**必须开启 `-gpu host`**，否则容易出现掉帧、绿屏或黑屏：

```bash
nohup "$EMU" -avd ncm_test \
  -no-window -no-audio -no-boot-anim -no-snapshot-save \
  -gpu host >/tmp/orelax-emu.log 2>&1 &
```

### 2.2 等待开机并核验系统与包版本

```bash
$ADB wait-for-device
$ADB shell 'while [ "$(getprop sys.boot_completed | tr -d "\r")" != "1" ]; do sleep 1; done; echo BOOTED'

# 核对分辨率、系统 API、页大小、ABI 与已安装的 O Relax 版本
$ADB shell '
  echo "wm=$(wm size | tr "\n" " ")"
  echo "sdk=$(getprop ro.build.version.sdk) abi=$(getprop ro.product.cpu.abi) page=$(getconf PAGE_SIZE)"
  dumpsys package com.oneplus.relax | grep -E "versionCode|versionName|targetSdk" | head -4
'
```

预期基线（以 v140 / `2.2.37-maint` 在 `ncm_test` 上为例）：
- `Physical size: 1080x2400`（`540×1200` 录屏为精确 1/2 整数缩放）
- `sdk=35`（Android 15）、`versionCode=140`、`versionName=2.2.37-maint`
- 若尚未安装目标版本，使用 `$ADB install -r -g "$WS/orelax-re/maint/out/O-Relax-maint-140-offline.apk"` 覆盖安装并自动授运行时权限。

---

## 3. 切换简体中文环境（`zh-CN`）与界面核验

AOSP 模拟器默认语言为 `en-US`，为保证宣传片与中文解说、字幕口径一致，录屏前须将模拟器切换为简体中文并实拍确认：

```bash
# 1) 提权并切换系统级 locale，重启 zygote（同步作用于系统、设置与 WebView）
$ADB root && sleep 2
$ADB shell 'setprop persist.sys.locale zh-CN; setprop ctl.restart zygote'

# 2) 等待 zygote 恢复（约 10–15s）并叠加应用级 locale（Android 13+ / API 33+）
sleep 8
$ADB shell 'while [ "$(getprop init.svc.zygote | tr -d "\r")" != "running" ]; do sleep 1; done; sleep 4'
$ADB shell 'getprop persist.sys.locale; cmd locale set-app-locales com.oneplus.relax --locales zh-CN'

# 3) 解锁并启动 O Relax
$ADB shell 'input keyevent 82; am force-stop com.oneplus.relax; am start -W -n com.oneplus.relax/com.coloros.relax.ui.MainActivity'
sleep 4
```

**强制目检门禁**：执行截图与 UI 树导出，确认应用已真正切换为中文（`聆听`、`夏日海边`、`30分钟`、`自由组合`、`设置`、`关于 O Relax`、`项目主页与问题反馈`），再进入录屏：

```bash
$ADB shell 'screencap -p /sdcard/verify_zh.png; uiautomator dump /sdcard/ui.xml >/dev/null'
$ADB pull /sdcard/verify_zh.png /tmp/verify_zh.png
$ADB shell 'grep -o "text=\"[^\"]*\"" /sdcard/ui.xml | grep -v "text=\"\"" | head -20'
```

---

## 4. 冒烟质检、自动隐藏控件与播放状态核查

### 4.1 播放态与崩溃快速核查

```bash
# 1) 检查当前前台窗口（确认未弹 ANR / 崩溃弹窗 / 权限遮挡）
$ADB shell dumpsys window | grep -E "mCurrentFocus|mFocusedApp" | head -4

# 2) 检查 MediaSession 播放状态（state=3 为 PLAYING，state=2 为 PAUSED）
$ADB shell dumpsys media_session | grep -A 25 "com.oneplus.relax"

# 3) 检查 logcat 致命异常与原生库错误（应为 0 行）
$ADB logcat -d | grep -E "AndroidRuntime|FATAL|Process com.oneplus.relax|Caused by|ClassNotFoundException|NoSuchMethodError|UnsatisfiedLinkError" | head -30
```

### 4.2 自动隐藏控件陷阱（关键）

- 在「聆听」页处于**播放中**时，约 5 秒无操作后界面控件（`30分钟` 胶囊、播放/暂停、混音按钮、右上角菜单）会自动淡出进入沉浸态。
- **常见失误**：在控件已经可见时盲目执行 `input tap 540 1200` 试图“唤醒”，反而会把控件点隐藏，导致紧随其后的菜单/混音点击全部落空。
- **规避做法**：
  - 录屏前优先通过 `uiautomator dump` 或刚执行过返回/切换后的确定态进入；
  - 若需要确定控件常驻（例如拍 `shot-listen.png` 或作为 `clipA` 起始帧），先切到**暂停态**，控件不会自动淡出。

---

## 5. 已实测 UI 坐标速查表（`1080×2400` 物理屏 · v140 `zh-CN`）

> 若更换 AVD 分辨率或 DPI，务必先跑一次 `uiautomator dump /sdcard/ui.xml` 重新核对 `bounds`。

| 页面 | 目标元素 / 操作 | 资源 ID / 说明 | 实测坐标 / 手势 (`1080×2400`) |
|---|---|---|---|
| 聆听主界面 | 播放 / 暂停按钮 | `com.oneplus.relax:id/button_control` | `input tap 540 1598` |
| 聆听主界面 | 自由组合（混音）按钮 | `com.oneplus.relax:id/button_customize`（自然声场景可见） | `input tap 540 1939` |
| 聆听主界面 | 右上角侧边栏菜单 | `com.oneplus.relax:id/img_menu` | `input tap 985 168` |
| 聆听主界面 | 上滑打开场景选择抽屉 | 从底部箭头上方长距离上滑 | `input swipe 540 2160 540 300 400` |
| 场景选择抽屉 | 左上角收起箭头 | 回到当前选中场景的聆听页 | `input tap 95 165` |
| 场景选择抽屉 | `夏日海边` 卡片 | `环境音` 首卡（蓝海背景，支持混音） | `input tap 210 650` |
| 场景选择抽屉 | `白噪音` 卡片 | `颜色噪音` 首卡（首次点击选中，需点 `(95, 165)` 收起） | `input tap 220 1870` |
| 场景选择抽屉 | 横向浏览更多自然场景 | 沿 `环境音` 行左滑，不露出底部无关栏 | `input swipe 920 620 260 620 700` |
| 自由组合面板 | `重置` 按钮 | `com.oneplus.relax:id/button_reset` | `input tap 954 197` |
| 自由组合面板 | `大海`（青色音轨） | `自然` 第 2 行第 3 列波形图标 | `input tap 645 1340` |
| 自由组合面板 | `一群蝉鸣`（薄荷绿音轨） | `自然` 第 1 行第 1 列波形图标 | `input tap 152 1130` |
| 自由组合面板 | `炉火`（珊瑚红音轨） | `自然` 第 5 行第 1 列波形图标 | `input tap 152 1970` |
| 自由组合面板 | 收起混音回到播放页 | 露出 `30分钟` 定时胶囊 | `input keyevent 4` |
| 侧边栏菜单 | 左下角设置图标 | 进入 `设置` 页 | `input tap 185 2240` |
| 设置页 | `关于 O Relax` 行 | 版本号 `2.2.37-maint` 下方 | `input tap 300 1372` |
| 关于 O Relax | `项目主页与问题反馈`（第 4 行） | 打开 `idk500.github.io/o-relax-maint/` | `input tap 350 1330` |

---

## 6. 高分静帧与三段素材录屏规范

### 6.1 资产备份与归档目录约定

覆盖 `$WS/orelax-re/promo/public/` 前，先完整备份上一轮素材，所有原始录屏与转码成品按版本归档（`$WS/orelax-re/public/promo/.gitignore` 会阻止 `.mp4` / `.png` 进入公开代码仓）：

```bash
mkdir -p "$WS/<run-dir>/promo/clips/v4-backup" "$WS/<run-dir>/promo/clips/v5"
cp -n "$WS/orelax-re/promo/public/"* "$WS/<run-dir>/promo/clips/v4-backup/"
```

### 6.2 高分 PNG 静帧（`shot-listen.png`、`cover-mixer.png`）

不要从有损 MP4 抽帧做封面底图；直接用 `screencap -p` 抓取原生 `1080×2400` 无损 PNG，再用 `ffmpeg` Lanczos 缩至 `540×1200`：

- **`shot-listen.png`**：`夏日海边` 暂停态（展示 `聆听` / `夏日海边` / `30分钟` / 播放与混音按钮，海浪层次清晰）。
- **`cover-mixer.png`**：`自由组合` 面板点亮 `大海` + `一群蝉鸣` + `炉火`（形成灰/青/绿/红四列与右上角蓝色 `重置` 按钮，供 `Cover16x9` / `Cover4x3` / `Cover9x16` 复用）。

### 6.3 录屏通用命令与 `moov` 落盘红线

```bash
# 在模拟器 shell 内录制（分辨率 540x1200，码率 6 Mbps）
rm -f /sdcard/<clip>_raw.mp4
screenrecord --size 540x1200 --bit-rate 6000000 --time-limit 22 /sdcard/<clip>_raw.mp4 &
REC_PID=$!

# ... 执行有序交互手势 ...

kill -INT $REC_PID 2>/dev/null || true
wait $REC_PID 2>/dev/null || true

# 【强制红线】录制停止后必须等待 >= 6 秒再 pull，确保 moov atom 完整刷盘！
sleep 7
```

### 6.4 三段素材剧本与防掉帧要点

1. **`clipA.mp4`（场景切换与白噪音播放）**
   - 起始态：`夏日海边` 聆听页（控件可见），静置 ~1.2 s。
   - 上滑打开场景抽屉（停留 ~1.8 s）→ 横向平滑浏览 `环境音`（停留 ~1.4 s）→ 点击 `白噪音` 并收起抽屉进入播放页 → 停留 ~7.5 s，同时记录「控件可见」与「控件自然淡出后的纯波形画面」。
2. **`clipB2.mp4`（混音节奏与 30 分钟定时）**
   - 起始态：`夏日海边` 播放中，打开 `自由组合` 并先点 `重置` 清空至仅剩 `固定底音`。
   - 录制开始后按解说顺序「海浪、蝉鸣、篝火」严格留出 **~2.5 s 间隔**：
     - `t=2.2 s` 点 `大海` `(645, 1340)` → 等 `2.6 s`
     - `t=4.8 s` 点 `一群蝉鸣` `(152, 1130)` → 等 `2.6 s`
     - `t=7.4 s` 点 `炉火` `(152, 1970)` → 四列静置 `3.8 s`
     - `t=11.2 s` 按返回键 `input keyevent 4` 回到 `夏日海边` 播放页露出 `30分钟` 胶囊 → 停留 `3.2 s`。
3. **`clipC.mp4`（设置 → 关于页 → 项目主页）**
   - **Android VFR 静止掉帧陷阱**：`screenrecord` 仅在画面像素变化时写帧！若在完全静止的 `设置` 页起录，整段 `设置` 画面可能一帧都不会被写入；WebView 加载完成后的静止画面同理。
   - **解法**：
     1. 保持 `夏日海边` 在后台**播放中**再进入 `设置`——`设置` 与 `关于 O Relax` 左侧露出的底层海浪会持续微动，保证全程有连续帧；
     2. 起始在 `设置` 停留 `1.8 s` → 点 `关于 O Relax` `(300, 1372)` 停留 `2.6 s`（完整展示 `版本：2.2.37-maint · 社区维护版` 与 4 行菜单）→ 点 `项目主页与问题反馈` `(350, 1330)` 等待 `5.0 s` 让深青网页渲染完成 → 执行一次轻柔短距滚动（`input swipe 540 1700 540 1480 1400`）并停留 `2.0 s`，既保持首屏标题与按钮在框内，又强制输出持续高清帧。

---

## 7. 30 fps CFR 转码、像素差分定帧与 WebView 栏测量

文件转码与像素分析全部在本机 Python 虚拟环境（仅依赖 `imageio-ffmpeg` 与 `numpy`，无需 `PIL`/`cv2`）内完成。

### 7.1 转为精确 30 fps CFR 与 540×1200 Lanczos 静帧

> 注：`imageio-ffmpeg` 内置的 FFmpeg 9+ 已弃用旧参数 `-vsync 0`，统一用 `-vf fps=30` 输出恒定帧率（CFR），确保 Remotion 的帧索引与 `src/spec.ts` 秒数 1:1 严格对齐。

```python
import subprocess, imageio_ffmpeg

ff = imageio_ffmpeg.get_ffmpeg_exe()

# 静帧无损缩至 540x1200
subprocess.run([
    ff, "-y", "-i", "shot_listen_1080.png",
    "-vf", "scale=540:1200:flags=lanczos",
    "shot-listen.png",
], check=True)

# 原始 VFR 录屏转为精确 30 fps CFR H.264（+faststart 便于前端与 Remotion 随机 seek）
subprocess.run([
    ff, "-y", "-i", "clipB2-raw.mp4",
    "-vf", "fps=30,scale=540:1200:flags=lanczos",
    "-c:v", "libx264", "-preset", "slow", "-crf", "16",
    "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an",
    "clipB2.mp4",
], check=True)
```

### 7.2 像素差分定位音轨落点与分段切点

直接通过 `ffmpeg` 管道读取 `rgb24` 原始帧为 `numpy` 数组，扫描每列音轨 ROI（`540×1200` 空间）与首帧的 MAE 差分，精确锁定 3 轨落地帧（`pop` 音效锚点）与面板收起稳定帧：

```python
import subprocess, imageio_ffmpeg, numpy as np

ff = imageio_ffmpeg.get_ffmpeg_exe()
raw = subprocess.check_output(
    [ff, "-i", "clipB2.mp4", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
    stderr=subprocess.DEVNULL,
)
frames = np.frombuffer(raw, dtype=np.uint8).reshape(-1, 1200, 540, 3)
f0 = frames[0].astype(np.float32)

def first_land(y0, y1, x0, x1, thr=12.0, start=0):
    ref = f0[y0:y1, x0:x1]
    for i in range(start, len(frames)):
        if float(np.mean(np.abs(frames[i, y0:y1, x0:x1].astype(np.float32) - ref))) > thr:
            return i
    return -1

# 540x1200 下的第 2 / 3 / 4 音轨柱状区
f_ocean   = first_land(220, 360, 135, 215)          # 如 v5 实测：frame 76  (2.533s)
f_cicadas = first_land(220, 360, 240, 320, start=f_ocean)   # frame 153 (5.100s)
f_fire    = first_land(220, 360, 345, 425, start=f_cicadas) # frame 229 (7.633s)
print(f"pop cues (sec): {f_ocean/30:.2f}, {f_cicadas/30:.2f}, {f_fire/30:.2f}")
```

分段裁剪原则：
- 在每段动作前留 `0.25–0.35 s` 预备帧、动作落地后留充足观赏停留，裁掉中间冗长静止等待与 WebView 白屏加载窗口；
- 校验每一段的 `srcEnd <= 视频总时长`，并且代入 `src/spec.ts` 后 `tools/dump_timeline.ts` 校验所有 `piece.rate` 落在 `[0.4, 3.0]` 区间内。

### 7.3 WebView 顶部栏与系统导航栏像素测量

AOSP 模拟器打开外链会调起 `org.chromium.webview_shell`（带 "WebView Browser Tester" 标题栏与白色地址栏）。同时用 **UI 树 + 逐行亮度扫描**双源核验裁切高度（`540×1200` 空间）：

1. **UI 树（`1080×2400` 除以 2）**：
   - 状态栏 `[0,0][1080,128]` → `0..64 px`
   - 标题栏 `WebView Browser Tester` `[0,128][1080,194]` → `64..97 px`
   - 地址栏 `url_field` `[0,194][1080,320]` → `97..160 px`
   - `android.webkit.WebView` 正文起点：`y = 320 / 2 = 160 px`
   - 底部三键导航栏 `navigationBarBackground` `[0,2274][1080,2400]` → 高度 `(2400 - 2274) / 2 = 63 px`
2. **像素行均值复核**：`y = 159` 为最后一行亮灰/白边框（RGB 均值 ~`232`），`y = 160` 即进入项目主页深青背景（RGB `[0, 15, 13]`）。
3. **结论**：在 `src/spec.ts` 的 `clipC` 网页段设置 `cropTop: 162, cropBottom: 64`，即可在手机视口内无痕隐藏系统 WebView 调试栏与底部导航栏，同时不裁掉网页横向文字。

### 7.4 逐帧目检门禁

在交付给宣传片工程前，从每段 CFR 成品的每个 piece 边界抽 1 帧 PNG 目检：
- 中文文字锐利无锯齿、无乱码、无中英混杂错误；
- 零白屏加载帧、零弹窗/ANR/权限提示、零 `moov` 损坏报错；
- `clipB2` 三轨顺序与旁白一致，末尾 `30分钟` 胶囊清晰完整。

---

## 8. 强制收尾清理与交付验收清单

### 8.1 停止模拟器（强制）

所有录屏与截图均已拉取并通过 `ffmpeg` 探测与目检后，**必须立即关闭模拟器**，避免常驻 `qemu` 进程占用内存与 GPU：

```bash
$ADB emu kill
# 确认设备已下线且无残留 qemu 进程
"${SDK}/platform-tools/adb" devices
pgrep -fl "qemu-system|emulator.*ncm_test" || echo "emulator cleanly stopped"
```

### 8.2 交付验收清单

- [ ] 全程仅操作 `emulator-5554`，未接触任何物理真机（`<serial>`）。
- [ ] 旧版素材已完整备份至 `clips/v4-backup/`，新素材原始与 CFR 文件已归档至 `clips/v5/`。
- [ ] 静帧（`shot-listen.png`、`cover-mixer.png`）与视频（`clipA.mp4`、`clipB2.mp4`、`clipC.mp4`）均为精确 `540×1200`，视频均为 `30 fps CFR`、`yuv420p`、`+faststart`。
- [ ] 已产出精确的 `srcStart` / `srcEnd` 分段表、`clipB2` 三轨 `pop` 锚点秒数、`clipC` WebView `cropTop` / `cropBottom` 像素值，并移交至 [02-promo-production.md](02-promo-production.md) 更新 `src/spec.ts`。
- [ ] 模拟器已通过 `adb -s emulator-5554 emu kill` 彻底关闭。
