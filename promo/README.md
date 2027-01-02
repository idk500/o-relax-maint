# O Relax 社区维护版 · 宣传片（Remotion，数据驱动）

成片 `out/O-Relax-promo-140.mp4`：1920×1080、30 fps、1620 帧（54 秒）、AAC 192k。
旁白（微软 edge-tts 晓晓）、BGM 与音效全部由代码合成，无任何第三方素材。

版本（`package.json` 固定）：remotion 4.0.553、@remotion/cli 4.0.553、react 19.3.1、react-dom 19.3.1。
渲染用本机已有的 Chrome Headless Shell，不联网下载浏览器：

```
$HOME/Library/Caches/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-mac-arm64/chrome-headless-shell
```

## 结构

- **`src/spec.ts` 是唯一的时间轴事实来源**：镜头表（title / points / clip / ending）、
  每个镜头的旁白行、lead/gap/tail、clip 的分段（srcStart/srcEnd）、音效 cue。
  镜头长度 = max(minBeats, 旁白实测时长向上取整到 90 BPM 拍格)（1 拍 = 20 帧）。
- `src/lines.json`：旁白文本。`src/generated/vo.json`：tools/tts.py 逐句生成音频后
  写出的逐字时间戳（WordBoundary）。
- `src/Promo.tsx` + `src/components/`：渲染层，全部从 timeline 读数据，不写死帧号。
  字幕、要点条目、音效都锚定在 `sayAt(lineId, word)`（说出口的那一帧），锚点拼错会抛错。
- `src/Cover.tsx`：三比例封面（16:9 / 4:3 / 9:16），同一份数据。
- 素材录屏在 `public/clipA.mp4`（选场景）、`clipB2.mp4`（混音面板）、`clipC.mp4`
  （关于页 → 打开项目主页），均为 540×1200 模拟器实录、转 30 fps CFR。

## 全链路重建

需要：Node、一个含 edge-tts / numpy / imageio-ffmpeg 的 venv（`export PROMO_PY=...`）。

```sh
bash tools/build.sh               # tsc -> TTS -> timeline -> 合成 -> 混音 -> 渲染 -> mux -> 封面
FORCE_TTS=1 bash tools/build.sh   # 改了 src/lines.json 后强制重生成旁白
```

分步：`tools/tts.py`（旁白）、`node tools/dump_timeline.ts`（时间轴校验输出）、
`tools/synth.py`（BGM/音效/旁白总线）、`tools/mix.sh`（sidechain 闪避 + loudnorm）、
`tools/stills.ts`（半分辨率审片静帧）、`tools/mux.sh`（视频 + 音轨合成）、
`tools/build.sh`（串起全部）。

## 修改要点

- 改文案 → `src/lines.json`（`FORCE_TTS=1` 重建）；改节奏/镜头 → `src/spec.ts`；
  改画面样式 → `src/theme.ts` / `src/layout.ts` / `src/components/`。
- 成片时长由旁白实测时长推导，改文本会自动改镜头长度并对齐到拍格。
- clip 的分段 `srcStart/srcEnd` 按素材文件内时间写（30 fps CFR 后的时间），
  转场帧用逐帧抽帧 + 像素扫描定位（`tools/stills.ts` 之外另用一次性脚本）。
- 素材录屏不进仓库（`public/*.mp4` 在 `.gitignore` 里），重建时先把三段录屏放回
  `public/`；v139 及更早的素材与成片归档在运行目录（run5/run6 的 `promo/clips/`）。

## 录素材（沿用 v139 的经验）

- 模拟器：`emulator -avd ncm_test -no-window -no-audio -no-boot-anim -no-snapshot-save -gpu host`
  （软件渲染下录屏只有 3–5 fps）。
- `screenrecord --size 540x1200 --bit-rate 6M` 只缩放录屏，点按坐标仍按 1080×2400 写。
- 录屏 `--time-limit` 到点前文件不收尾（无 moov），**等 5 秒以上再 pull**。
- 播放控件几秒自动隐藏：先点屏幕上半部唤醒，再点目标（听页点 (540,300) 唤醒）。
- 静态画面不产生新帧；想让画面多停留就滑动一下。
- v140 的听页实测坐标：☰ (985,296)、About O Relax 入口在设置页 (295,1573)、
  暂停键 (540,1598)、场景按钮 (540,2268)、混音按钮 (540,1935)。

## 发布前

- B 站投稿用 idk500 账号；成片与封面见 `out/`，标题/简介/标签见运行目录的
  `promo/publish.md`。
- 成片里的手机画面来自模拟器（AOSP、英文系统、WebView 测试浏览器），浏览器标题栏会显示
  "WebView Browser Tester"；想换成真机录屏，重录三段素材并同步调整 `spec.ts` 的分段。
