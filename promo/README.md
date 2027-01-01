# O Relax 社区维护版 · 宣传片（Remotion）

成片 `out/O-Relax-promo-139.mp4`：1920×1080、30 fps、1500 帧（50 秒）、**无音轨**
（刻意不含 OPPO 的任何音频，BGM 在上传时另加）。

版本（`package.json` 固定）：remotion 4.0.553、@remotion/cli 4.0.553、react 19.3.1、react-dom 19.3.1。
渲染用本机已有的 Chrome Headless Shell，不联网下载浏览器：

```
$HOME/Library/Caches/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-mac-arm64/chrome-headless-shell
```

## 重渲染

```sh
npm install
npx remotion render src/index.jsx Promo out/O-Relax-promo-139.mp4 \
  --browser-executable="$HOME/Library/Caches/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-mac-arm64/chrome-headless-shell" \
  --codec=h264 --crf=15 --log=error
# 单帧
npx remotion still src/index.jsx Promo out/f440.png --frame 440 --browser-executable=<同上>
# 探测
npx remotion ffprobe out/O-Relax-promo-139.mp4
```

默认 CRF 下成片只有 4.8 MB（画面多为静态深色）；`--crf=15` 得到 6.5 MB、约 1.0 Mbps，文字更清楚，
上传前若平台会二次转码可再按需提高码率。渲染 1500 帧约 50 秒。

## 成片结构（`src/index.jsx`）

| 段 | 帧 | 内容 |
|---|---|---|
| 片头 | 0–90 | 「O Relax」160 px 强调色，副标题「社区维护版 · 2.2.36-maint」；0–30 淡入上移，75–90 淡出 |
| 原版 | 90–390 | 小标签「原版 O Relax」+ 3 条要点，第 i 条在 90+80·i 出现 |
| 画面 A | 390–570 | clipA，源 1.5 s → 17.1 s（2.6×）：暂停的聆听页 → 选场景面板 → 下滑、回滑 → 点白噪音开始播放 |
| 改进 | 570–930 | 小标签「维护版改进」+ 4 条要点 |
| 画面 B | 930–1110 | clipB，源 0 s → 6 s（1×）：青松古刹播放中 |
| 画面 C | 1110–1260 | clipC 剪成三刀：设置页 0.0–1.0 s（2×）、About 页 2.0–7.6 s（1.75×）、已加载的项目主页 10.2–13.2 s（2.31×），浏览器启动的白屏被硬切掉 |
| 片尾 | 1260–1500 | 主页地址 / 反馈渠道 / 致谢三行 + 底部免责一行；1260–1290 淡入，1470–1500 淡出 |

手机框：外框 470×928 圆角 48（`#16211f`），内屏 442×900 圆角 36；录屏 540×1200 裁掉顶部 40 px（状态栏）、
底部 60 px（导航栏），段内整体 scale 1.00→1.04。切换都是硬切。

## 素材（`public/`，不随源码公开）

| 文件 | 时长 | 内容 |
|---|---|---|
| `clipA.mp4` | 24 s 录制 | 聆听页（暂停）→ 选场景面板 → 下滑、回滑 → 点白噪音开始播放 → 关面板 |
| `clipB.mp4` | 18 s 录制 | 青松古刹播放中静置（先轻点一下让控件显示） |
| `clipC.mp4` | 22 s 录制 | 设置 → About 页（停 5 秒）→ 点第 4 行「Project page & feedback」→ 浏览器打开项目主页 → 页面上下滑一次 |

录法（模拟器，维护版 offline 构建，注入开关开，飞行模式关）：

```sh
emulator -avd ncm_test -no-window -no-audio -no-boot-anim -no-snapshot-save -gpu host   # 软件渲染下录屏只有 3–5 fps
adb -s emulator-5554 shell screenrecord --size 540x1200 --bit-rate 6M --time-limit 24 /sdcard/clipA.mp4 &
adb -s emulator-5554 shell input tap 540 2268      # 期间每 1–3 秒一个动作
adb -s emulator-5554 pull /sdcard/clipA.mp4 .
```

踩过的坑：

- `--size` 只缩放录屏，显示器仍是 1080×2400，点按坐标按 1080×2400 写。
- 播放控件几秒后自动隐藏，隐藏时第一下点击只是唤出控件。判断播放/暂停用
  `adb shell dumpsys media_session | grep -m1 -o 'state=[A-Z_]*'`，判断面板开合看截图左上角的收起箭头。
- 录屏文件的时间戳不等于墙钟（24 s 墙钟可能对应 30 s 文件），成片里的起止时间一律按文件内时间写，
  用逐秒抽帧（`npx remotion ffmpeg -ss <秒> -i public/clipX.mp4 -frames:v 1 f.png`）核对。
- 静态画面不产生新帧；想让画面多停留就滑动一下。
- 自带的 ffmpeg 是精简版，只有 `scale` 滤镜，没有 tile / fps。

## 换文案 / 调节奏

- 要点文字：`ORIGINAL`、`CHANGES` 数组（每条 ≤ 22 个汉字，60 px 一行放得下）。
- 片头副标题、片尾三行：`Opening`、`Ending` 组件。
- 每段画面的起止与倍速：`Promo` 里各 `Clip` 的 `startFrom`（源帧，按 30 fps 计）与 `rate`；
  源时间 = (startFrom + 段内帧 × rate) / 30。
- 颜色、字体：文件顶部常量（与主页一致）。

## 发布前

- 加 BGM 后再上传；B 站投稿用 idk500 账号。
- 成片里的手机画面来自模拟器（AOSP、英文系统、WebView 测试浏览器），浏览器标题栏会显示
  "WebView Browser Tester"；想换成真机录屏，按上表重录三段素材并同步调整 `startFrom` / `rate`。
