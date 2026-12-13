# 🥝 Kiwy

## Profile

- Repository: [nocoo/kiwy](https://github.com/nocoo/kiwy)
- Website: None (opens repository)
- Category: ai · Archived: No
- English: Local-first self-hosted STT & TTS model management platform and OpenAI-compatible loopback gateway
- Chinese: 面向本机的自托管 STT / TTS 语音模型管理平台与统一 OpenAI 兼容回环网关

## Project goal

Provide a local-only, loopback control plane and OpenAI-compatible audio gateway for self-hosted STT and TTS models—unifying heterogeneous isolated Python MLX/audio workers, deduplicated weight storage with zero path leakage, voice cloning libraries, resumable long-form synthesis jobs, and usage/disk auditing.

打造纯本机免鉴权的自托管语音模型控制面与 OpenAI 兼容回环网关：通过隔离 Python Worker 纳管 mlx-whisper、mlx-audio、Fish Drama 等异构 STT/TTS 引擎，集中治理去重权重仓、参考音色库、长播客断点合成与磁盘/用量审计。

- [中文 README](https://github.com/nocoo/kiwy/blob/main/README.md) · [English README](https://github.com/nocoo/kiwy/blob/main/docs/README.en.md) · Verified 2026-12-13

| Technology | Role | 用途 |
| --- | --- | --- |
| Bun / bun:sqlite (WAL) | Loopback OpenAI-compatible /v1 audio gateway, weight lifecycle/GC manager, voice store and async job orchestrator | OpenAI 兼容 /v1 回环语音网关、权重原子安装与 GC、参考音色库及异步长文本任务编排 |
| Isolated Python uv Workers (MLX) | Per-engine isolated mlx-whisper, mlx-audio STT/TTS and Fish Drama workers with idle TTL eviction and memory guards | 按引擎隔离的 uv 本地推理 Worker，支持空闲卸载、独占调度与启动前内存水位检查 |
| React 19 / Vite 8 / Basalt | Strict MVVM console for model registry, audio playground, voice profiles, deduplicated disk usage and RTFx analytics | 严格 MVVM 管理控制台，覆盖模型台账、音频试验场、音色资产、去重磁盘核算与调用审计 |

## Current logo

![Kiwy](https://hexly.ai/logos/display/kiwy-family-2026-12-13-160.webp)

- Kind: original · Subject: Low-poly faceted New Zealand brown kiwi portrait with a prismatic rainbow curved bill
- [Source](https://github.com/nocoo/kiwy/blob/839553778c1a266f7fea00853e64356183d33c6f/logo.png): `logo.png` · [Preserved asset](https://hexly.ai/logos/display/kiwy-family-2026-12-13-1024.webp)
- 1024 × 1024 · 1012590 bytes · SHA-256: `b96c26417779ab73ab2543eca79220b037446021efda85dcae94739a8bb2f7df`

| Role | Value | Evidence |
| --- | --- | --- |
| primary | `#ad5e33` | Native 46aa4c10833b52cd325e13b9a5945e6c5e4c3086a748a64e630cd4926b5d40e0, sRGB pixel (1640, 1060); artwork/logo-family/kiwy/2026-12-13-04/palette.json |
| accent | `#61321e` | Native 46aa4c10833b52cd325e13b9a5945e6c5e4c3086a748a64e630cd4926b5d40e0, sRGB pixel (1420, 620); artwork/logo-family/kiwy/2026-12-13-04/palette.json |
| accent | `#fdd763` | Native 46aa4c10833b52cd325e13b9a5945e6c5e4c3086a748a64e630cd4926b5d40e0, sRGB pixel (880, 960); artwork/logo-family/kiwy/2026-12-13-04/palette.json |
| accent | `#64b9fa` | Native 46aa4c10833b52cd325e13b9a5945e6c5e4c3086a748a64e630cd4926b5d40e0, sRGB pixel (260, 1480); artwork/logo-family/kiwy/2026-12-13-04/palette.json |

## Current textured icons

![Kiwy icon](https://h.no.mt/projects/kiwy/icons/v1.0.0/rounded-160.webp)

- [Square WebP](https://h.no.mt/projects/kiwy/icons/v1.0.0/icon-1024.webp) · [Rounded WebP](https://h.no.mt/projects/kiwy/icons/v1.0.0/rounded-1024.webp) · [Manifest](https://h.no.mt/projects/kiwy/icons/v1.0.0/manifest.json)

## Current campaign texture

- Silver fern & koru understory / 新西兰银蕨与卷芽林底 (`gpt-image-2.5-flare`)
- [Paper](https://h.no.mt/projects/kiwy/textures/v1.0.0/texture-light.webp) · [Night](https://h.no.mt/projects/kiwy/textures/v1.0.0/texture-dark.webp) · [Manifest](https://h.no.mt/projects/kiwy/textures/v1.0.0/manifest.json) · [Review](https://hexly.ai/textures/kiwy/v1.0.0/review.html)

## Refined identity

![Kiwy refined](https://h.no.mt/logos/family/kiwy/2026-12-13-04/01/icon-160.webp)

- Status: adopted · Study `2026-12-13-04` · Finishing `01` · Updated 2026-12-13
- [Review HTML](../../artwork/logo-family/kiwy/2026-12-13-04/review.html) · [Transparent](https://h.no.mt/logos/family/kiwy/2026-12-13-04/01/transparent-1024.webp) · [Prompt](https://h.no.mt/logos/family/kiwy/2026-12-13-04/01/prompt.txt)
