# 🚪 hermes on herdr

## Profile

- Repository: [nocoo/hermes-on-herdr](https://github.com/nocoo/hermes-on-herdr)
- Website: None (opens repository)
- Category: tools · Archived: Yes
- English: Run Hermes in Herdr with optional monitoring
- Chinese: 在 Herdr 中运行 Hermes，按需打开监控面板

## Project goal

Run a dedicated Hermes Gateway inside Herdr with explicit lifecycle control, persistent pause intent and JSON diagnostics. A compact startup page opens an optional hqtui monitor for multiple Profiles, with live status, CPU and memory trends.

在 Herdr 内运行专用 Hermes Gateway，提供明确的生命周期控制、持久暂停意图与 JSON 诊断。启动时先显示简洁状态页，按需打开 hqtui 面板，查看多个 Profile 的实时状态、CPU 和内存趋势。

- [中文 README](https://github.com/nocoo/hermes-on-herdr/blob/main/README.md) · [English README](https://github.com/nocoo/hermes-on-herdr/blob/main/docs/README.en.md) · Verified 2026-09-12

| Technology | Role | 用途 |
| --- | --- | --- |
| Python | Controller, pane supervisor and CLI | Controller、pane supervisor 与命令行 |
| hqtui | Optional responsive terminal dashboard and startup status page | 按需打开的自适应终端监控面板与启动状态页 |
| Unix sockets / JSONL | Bounded Herdr and Hermes control exchanges | 有时限的 Herdr 与 Hermes 控制通信 |
| flock / atomic JSON | Singleton locks, persistent intent and request deduplication | 单例锁、持久意图与请求去重 |
| psutil / PyYAML | Process identity, resource sampling and Profile configuration checks | 进程身份、资源采样与专用 Profile 配置预检 |
| Herdr plugin TOML | Development hooks, actions and pane registration | 开发用 hooks、actions 与 pane 注册 |
| unittest | Isolated process, RPC and terminal interaction tests | 隔离的进程、RPC 与终端交互测试 |

## Current logo

![hermes on herdr](https://h.no.mt/shared/site/v1.0.0/hermes-gateway-herdr-160-d0cc996ccd50.webp)

- Kind: original · Subject: Brushed-brass gateway with an ajar petrol enamel door, ivory terminal inlay and green status lens
- [Source](https://github.com/nocoo/hermes-on-herdr/blob/f14ddf11bf4ac4912830f0a7259fdd8a769e5a41/logo.png): `logo.png` · [Preserved asset](https://h.no.mt/shared/site/v1.0.0/hermes-gateway-herdr-1024-60fd77be06eb.webp)
- 2048 × 2048 · 4337945 bytes · SHA-256: `ba0a4a0a403d4775ce917290dc528884b0ac6666068ed0148f655777f815d719`

| Role | Value | Evidence |
| --- | --- | --- |
| background | `#dfe8ec` | Locally adopted hermes-gateway-herdr presentation 2026-09-11-01/01; background.base in archived settings.json |
| primary | `#2c3f52` | Native hermes-gateway-herdr output SHA-256 7991518e28d32082f552ae15d98be7279361257d60c1aaef0fd1e4668e3e20f9; opaque sRGB pixel (1050, 800); artwork/logo-family/hermes-gateway-herdr/2026-09-11-01/palette.json |
| accent | `#b08c5e` | Native hermes-gateway-herdr output SHA-256 7991518e28d32082f552ae15d98be7279361257d60c1aaef0fd1e4668e3e20f9; opaque sRGB pixel (1120, 305); artwork/logo-family/hermes-gateway-herdr/2026-09-11-01/palette.json |
| accent | `#e9dcc2` | Native hermes-gateway-herdr output SHA-256 7991518e28d32082f552ae15d98be7279361257d60c1aaef0fd1e4668e3e20f9; opaque sRGB pixel (1100, 1230); artwork/logo-family/hermes-gateway-herdr/2026-09-11-01/palette.json |
| accent | `#05560b` | Native hermes-gateway-herdr output SHA-256 7991518e28d32082f552ae15d98be7279361257d60c1aaef0fd1e4668e3e20f9; opaque sRGB pixel (1570, 400); artwork/logo-family/hermes-gateway-herdr/2026-09-11-01/palette.json |
| accent | `#7899a9` | Designed independent background motif, 30% opacity; artwork/logo-family/hermes-gateway-herdr/2026-09-11-01/finishing/01/settings.json |

## Current campaign texture

- A gateway work surface / 门框工作面 (`gpt-image-2.5-flare`)
- [Paper](https://h.no.mt/projects/hermes-on-herdr/textures/v1.0.0/texture-light.webp) · [Night](https://h.no.mt/projects/hermes-on-herdr/textures/v1.0.0/texture-dark.webp) · [Manifest](https://h.no.mt/projects/hermes-on-herdr/textures/v1.0.0/manifest.json) · [Review](https://hexly.ai/textures/hermes-on-herdr/v1.0.0/review.html)

## Brand archive (v1.0.0)

- [Light lockup](https://h.no.mt/brands/hermes-on-herdr/v1.0.0/lockup-light.webp) · [Dark lockup](https://h.no.mt/brands/hermes-on-herdr/v1.0.0/lockup-dark.webp) · [Manifest](https://h.no.mt/brands/hermes-on-herdr/v1.0.0/manifest.json) · [Review](https://hexly.ai/brands/hermes-on-herdr/v1.0.0/review.html)

Brushed-brass gateway with an ajar petrol enamel door, ivory terminal inlay and green status lens.

## Refined identity

![hermes on herdr refined](https://h.no.mt/logos/family/hermes-gateway-herdr/2026-09-11-01/01/icon-160.webp)

- Status: adopted · Study `2026-09-11-01` · Finishing `01` · Updated 2026-09-11
- [Review HTML](../../artwork/logo-family/hermes-gateway-herdr/2026-09-11-01/review.html) · [Transparent](https://h.no.mt/shared/site/v1.0.0/hermes-gateway-herdr-1024-60fd77be06eb.webp) · [Prompt](https://h.no.mt/brands/hermes-on-herdr/v1.0.0/prompt.txt)
