# O Relax 社区维护版 / O Relax community build

非官方的 O Relax 维护版：原版自 2023 年 12 月后再未更新，本维护版修复框架兼容并补齐新系统适配，让非 ColorOS 手机与新版本 Android 也能继续安心使用。
**本项目与 OPPO 没有任何隶属关系**，O Relax 的名称、程序与全部内容版权归原作者及其许可方所有。

- 项目主页：https://idk500.github.io/o-relax-maint/
- 问题反馈 / 功能建议：[Issues](https://github.com/idk500/o-relax-maint/issues)，
  或 B 站搜索 **idk500**
- 下载：[Releases](https://github.com/idk500/o-relax-maint/releases)（发布页有安装包与 sha256）

## 原版 O Relax 有什么

OPPO（含一加）的放松助眠应用，最后一个官方版本更新于 2023 年 12 月。应用里的主要功能：

- **聆听（listen）**：40 多个带画面的自然声场景（夏日海边、晨光森林、夜宿营地……）、
  音乐、白噪音/粉噪音等彩色噪音，支持杜比内容与离线下载
- **混音**：给场景叠加多条音轨并分别调音量，保存为自己的组合
- **定时关闭**：倒计时结束后自动停止播放
- **放松（unwind）**：减压小游戏
- **探索（explore）**：呼吸训练等
- **异世界**：需要另外下载内容包的 3D 场景

## 维护版做了什么（到 idk500-270102）

- **新系统与跨设备适配**：修复非 OPLUS 系统的启动崩溃（**非 ColorOS 手机不再闪退，也可正常使用**）、
  适配 Android 16 流体云（Live Updates）定时通知与系统媒体卡片、界面帧率上限 60 fps
- **内容不再"消失"**：杜比内容与异世界场景的机型检测可以手动绕过；目录同步出错后可在维护
  弹窗里重新同步（带确认，避免误删下载）
- **离线底座**：默认内置场景目录、联网时自动更新；配合另行提供的离线内容包可实现场景内置
  （封面与音频随包离线播放；公开版在线安装包仅内置场景目录，音视频联网后按原版方式下载）
- **媒体会话**：通知栏媒体控制、摘下/断开耳机自动暂停、音频焦点处理
- **维护弹窗**：关于页长按工具栏 1.2 秒打开，里面有各项开关、重新同步目录、复制诊断信息
- **关于页**新增「项目主页与问题反馈」入口

详细的逐版记录见 `docs/baselines/`。

## 安装须知

- 维护版与官方版的**签名不同**，不能覆盖安装：
  - 手机上已有官方 `com.oneplus.relax`：需先卸载官方版（**数据会丢失**），再装维护版
  - 官方 `com.coloros.relax`（ColorOS 系统）：可与维护版并存
- 要求 Android 8.0（API 26）及以上；targetSdk 34
- 安装包签名用的是公开的 AOSP 测试密钥，不是 OPPO 的密钥

## 使用说明

- 维护弹窗：**暂停播放 → 左上角 ☰ → 设置 → 关于 O Relax → 长按顶部工具栏 1.2 秒**
- 各开关的含义见弹窗；改动杜比/异世界开关后需重新同步目录（弹窗里有确认提示）
- 遇到问题时点「复制诊断信息」，把它一并贴进 Issue

## 已知限制

- 离线冷启动约 1–3 分钟后才出现目录（要等应用自己的内置数据解码完成）
- 公开版不含内容包；异世界内容包仍需联网下载。内置内容包的离线完整版不在公开仓库发布，另行提供
- 异世界入口需要先打开一次探索页才会同步
- 流体云卡片样式只能在 ColorOS 16 真机上验证；场景封面未接入媒体会话
- 5 个原生库只有 4 KB 对齐，targetSdk 暂不能提升（16 KB 页设备上走兼容模式）

## 致谢

向 OPPO 团队致敬——从场景画面到声音设计，这款应用陪很多人度过了安静的夜晚。
这个维护版只是为了让它在新手机上继续可用。

## 源码说明

仓库里只有**我们自己写的部分**：`patches/`（对原版安装包的 smali 补丁）、`java/com/orelax/maint/`
（注入的 Java 模块）、`stubs/`（编译期桩）、`scripts/`（构建脚本）、`assets-src/`（目录数据快照）、
`docs/`（项目主页）、`docs/baselines/`（逐版记录）、`docs/workflows/`（长期维护方法论与操作工作流）、`promo/`（宣传片 Remotion 工程源码）。**不包含** OPPO 的原始安装包、任何音频/视频/图片内容；
完整构建需要自备原版 `com.oneplus.relax` 2.2.29 安装包。

## 免责声明

本项目为个人维护的非官方版本，与 OPPO 无隶属关系，不提供任何担保。O Relax 及其内容的
版权、商标权归 OPPO 及其许可方所有；本项目不主张任何权利，若权利人提出要求将立即删除。

## English summary

An unofficial community build that keeps O Relax (OPPO/OnePlus, last official update
December 2023) working on current Android: startup crash on non-OPLUS ROMs fixed (works on
non-ColorOS devices), Android 16 Live Update timer, MediaSession with auto-pause on headphone
disconnect, catalog re-sync, built-in scene catalog for offline first runs, an optional
offline content pack (not in the public APK), and a visible project link on the About page.
Feedback: GitHub Issues or Bilibili "idk500". Not affiliated with OPPO; O Relax and its
content belong to their authors. The repository contains only our own patches and code —
building requires your own copy of the original 2.2.29 APK.
