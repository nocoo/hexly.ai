# 🦊 Rosō

## Profile

- Repository: [nocoo/roso](https://github.com/nocoo/roso)
- Website: No current website verified; navigation opens the repository.
- Website evidence: Not applicable
- Category: ai
- Archived repository: No; [repository status evidence](../../docs/sources/onboarding-roso-speedo-2026-12-09.json)
- English: Local-first personal meeting intelligence workspace with dual-track transcription, timeline and plugins
- Chinese: AI 时代的本地个人会议智能基座，支持双轨实时转录、结构化时间线与多语言跨会议插件
- Profile section: Recent Projects
- Profile revision: `7870a9720164d45cbb684d813cefcdb615d45622`
- Repository revision inspected: `cc4cef897992bf6933089f797fad1b7ebed93b68`

## Project goal

Provide a local-first personal meeting intelligence substrate that non-invasively captures dual-track macOS system and microphone audio, runs real-time transcription and opt-in translation, evolves an AI-structured timeline workspace driven by selection notes, and extends single or multi-meeting reviews via Node ESM and multi-language stdio JSON-RPC 2.0 plugins.

打造本地优先的个人会议智能基座：非侵入采集 macOS 系统音频与麦克风双轨声音，在常驻 Daemon 中运行实时转录、按需翻译与划选批注驱动的 AI 时间线演进，并通过 Node ESM 及多语言 stdio JSON-RPC 2.0 插件支持单场与跨会复盘。

- [中文 README](https://github.com/nocoo/roso/blob/main/README.md) · [English README](https://github.com/nocoo/roso/blob/main/docs/README.en.md)
- Verified: 2026-12-09; [source revision](https://github.com/nocoo/roso/tree/cc4cef897992bf6933089f797fad1b7ebed93b68)
- Source files: [`README.md`](https://github.com/nocoo/roso/blob/cc4cef897992bf6933089f797fad1b7ebed93b68/README.md), [`docs/README.en.md`](https://github.com/nocoo/roso/blob/cc4cef897992bf6933089f797fad1b7ebed93b68/docs/README.en.md), [`package.json`](https://github.com/nocoo/roso/blob/cc4cef897992bf6933089f797fad1b7ebed93b68/package.json), [`apps/web/src/web/main.tsx`](https://github.com/nocoo/roso/blob/cc4cef897992bf6933089f797fad1b7ebed93b68/apps/web/src/web/main.tsx), [`AGENTS.md`](https://github.com/nocoo/roso/blob/cc4cef897992bf6933089f797fad1b7ebed93b68/AGENTS.md)

### Tech stack

| Technology | Role | 用途 |
| --- | --- | --- |
| Node.js 26 / SQLite FTS5 | Resident local daemon, crash-safe IncrementalWavWriter, dual SQLite vaults and cross-meeting search | 常驻本地 Daemon、断电安全的双轨 WAV 增量写入、双 SQLite 存储与跨会议 FTS5 检索 |
| React 19 / Vite 8 / Basalt | Read-first live workspace, review player, selection-note revision UI and visual settings | 只读优先实时会议工作台、双轨回听复盘、划选批注修订与可视化设置界面 |
| Go / Swift 6 (ScreenCaptureKit) | Native macOS dual-track audio bridge with device hot-swap and 16 kHz resampling | macOS 原生双轨音频采集桥，支持默认输入设备热插拔与 16 kHz 重采样 |

## Current logo

![Rosō source identity](https://h.no.mt/projects/roso/identity/v1.0.0/roso-family-2026-12-09-160-83386cca5900.webp)

- Type: Owner-approved GPT Image raster identity; source-adopted bytes and generation provenance preserved
- Subject: Low-poly faceted desert fennec fox portrait
- [Source](https://github.com/nocoo/roso/blob/cc4cef897992bf6933089f797fad1b7ebed93b68/logo.png): `logo.png`
- [Preserved asset](https://h.no.mt/projects/roso/identity/v1.0.0/roso-family-2026-12-09-1024-9ce126e47b1d.webp)
- Original dimensions: 1024 × 1024
- Original size: 722249 bytes
- SHA-256: `187df46184bba8ea77411105fea2ba84e77821ecb4c7b9329b18e8a9ed471a76`
- Locally modified source: No
- Display derivatives: 32, 64, 160, and 1024 px WebP; contain-fit, transparent padding, no recoloring or cropping.

## Current palette

| Role | Value | Evidence |
| --- | --- | --- |
| primary | `#d19255` | Native d2f7fceb7a4f70bd7faca09bc65b2ba150cc640ed79db08f0f238988eb93f339, sRGB pixel (450, 1280); artwork/logo-family/roso/2026-12-09-02/palette.json |
| accent | `#dc7a5e` | Native d2f7fceb7a4f70bd7faca09bc65b2ba150cc640ed79db08f0f238988eb93f339, sRGB pixel (1240, 750); artwork/logo-family/roso/2026-12-09-02/palette.json |
| accent | `#b17641` | Native d2f7fceb7a4f70bd7faca09bc65b2ba150cc640ed79db08f0f238988eb93f339, sRGB pixel (280, 1750); artwork/logo-family/roso/2026-12-09-02/palette.json |
| accent | `#fbf3db` | Native d2f7fceb7a4f70bd7faca09bc65b2ba150cc640ed79db08f0f238988eb93f339, sRGB pixel (660, 1160); artwork/logo-family/roso/2026-12-09-02/palette.json |

Theme tokens take precedence. Additional colors are sampled from the preserved artwork. A transparent background means the source does not define an opaque background; the gallery's surrounding paper is not part of the project palette.

## Current textured icons

![Rosō current icon](https://h.no.mt/projects/roso/icons/v1.0.1/rounded-160.webp)

- [1024 px square WebP](https://h.no.mt/projects/roso/icons/v1.0.1/icon-1024.webp) · [1024 px rounded WebP](https://h.no.mt/projects/roso/icons/v1.0.1/rounded-1024.webp) · [Favicon ICO](https://h.no.mt/projects/roso/icons/v1.0.1/favicon.ico) · [Apple touch](https://h.no.mt/projects/roso/icons/v1.0.1/apple-touch-icon.png)
- [Manifest and checksums](https://h.no.mt/projects/roso/icons/v1.0.1/manifest.json) · [Usage, resampling and source rights](https://h.no.mt/projects/roso/icons/v1.0.1/guide.md)
- Native canvas 1024 × 1024; zero new image generation. Unchanged foreground colors over the approved light texture at 70% opacity. Continuous corners are already rendered for site use; use the square master for iOS. Smaller delivery sizes are resampled from the native master.
- Hexly presentation is adopted on this site. Source repositories retain their own recorded adoption state. Original identity archives below remain available.

## Current campaign texture

- Desert acacia & tamarisk / 沙漠金合欢与柽柳叶: Feathery desert acacia leaflets, curving tamarisk sprigs and dry desert-sage leaves rest along the right margin of quiet matte mineral paper.
- 羽状沙漠金合欢小叶、细弯柽柳枝与干燥荒漠鼠尾草叶沿安静的矿物纸面右侧入画，与耳廓狐徽标的荒漠栖息地相呼应。
- Model: `gpt-image-2.5-flare`; independently generated light/dark full canvases, no crop or repeat.
- Independent texture pack v1.0.1; the original identity kit and its historical surfaces remain unchanged. Text-bearing surfaces use a separate layer at opacity 0.31.
- [Paper WebP](https://h.no.mt/projects/roso/textures/v1.0.1/texture-light.webp) · [Night WebP](https://h.no.mt/projects/roso/textures/v1.0.1/texture-dark.webp) · [Exact paper prompt](https://h.no.mt/projects/roso/textures/v1.0.1/texture-light-prompt.txt) · [Exact night prompt](https://h.no.mt/projects/roso/textures/v1.0.1/texture-dark-prompt.txt)
- [Manifest and hashes](https://h.no.mt/projects/roso/textures/v1.0.1/manifest.json) · [Usage/rights](https://h.no.mt/projects/roso/textures/v1.0.1/guide.md) · [Full-canvas specimens](https://hexly.ai/textures/roso/v1.0.1/review.html)
- Hexly pages and promotional materials only. Preserve official Logo bytes/colors, product UI, and archived status. Reuse the files directly; no per-campaign generation is required.

## Refined identity

![Rosō refined preview](https://h.no.mt/logos/family/roso/2026-12-09-02/01/icon-160.webp)

- Status: Adopted in the source project; updated 2026-12-09.
- Study `2026-12-09-02`, finishing `01`
- Refined subject: Low-poly faceted desert fennec fox portrait
- Site path: `/projects/roso#brand`; [local gallery](https://index.dev.hexly.ai/projects/roso#brand)
- [Static review HTML](../../artwork/logo-family/roso/2026-12-09-02/review.html)
- [Full process archive](https://github.com/nocoo/hexly.ai/tree/main/artwork/logo-family/roso/2026-12-09-02)
- [Transparent foreground](https://h.no.mt/projects/roso/identity/v1.0.0/roso-family-2026-12-09-1024-9ce126e47b1d.webp); SHA-256: `187df46184bba8ea77411105fea2ba84e77821ecb4c7b9329b18e8a9ed471a76`
- [Square icon WebP](https://h.no.mt/logos/family/roso/2026-12-09-02/01/icon-1024.webp), [rounded icon WebP](https://h.no.mt/logos/family/roso/2026-12-09-02/01/rounded-1024.webp), [transparent foreground WebP](https://h.no.mt/projects/roso/identity/v1.0.0/roso-family-2026-12-09-1024-9ce126e47b1d.webp)
- [Exact prompt](https://h.no.mt/logos/family/roso/2026-12-09-02/01/prompt.txt), [public asset checksums](https://h.no.mt/logos/family/roso/2026-12-09-02/01/manifest.json) (raw `raw.png` master cold-archived in Google Drive `My Drive/hexly.ai/04-masters-png/`)
- First project identity; no earlier independent Logo existed at intake.
- Generation: gpt-image-2.5-sunburst, native 1024 × 1024; transparent extraction and presentation are separate finishing steps.
- The finishing archive includes transparent, square, and rounded PNGs at 2048, 1024, 512, 256, 128, 64, 48, 32, 24, and 16 px. Sizes above 1024 px are explicitly recorded upscales; the native master retains its recorded resolution.
- Application previews use the refined square icon without extra padding, backgrounds, or circular masks. Artwork previews and downloads use its own transparent foreground, independently of the preserved source logo above.

### Refined palette

| Role | Value | Evidence |
| --- | --- | --- |
| background | `#d8d8cc` | artwork/logo-family/roso/2026-12-09-02/presentation.json background.base; not a product UI token |
| primary | `#d19255` | Native d2f7fceb7a4f70bd7faca09bc65b2ba150cc640ed79db08f0f238988eb93f339, sRGB pixel (450, 1280); artwork/logo-family/roso/2026-12-09-02/palette.json |
| accent | `#dc7a5e` | Native d2f7fceb7a4f70bd7faca09bc65b2ba150cc640ed79db08f0f238988eb93f339, sRGB pixel (1240, 750); artwork/logo-family/roso/2026-12-09-02/palette.json |
| accent | `#b17641` | Native d2f7fceb7a4f70bd7faca09bc65b2ba150cc640ed79db08f0f238988eb93f339, sRGB pixel (280, 1750); artwork/logo-family/roso/2026-12-09-02/palette.json |
| accent | `#fbf3db` | Native d2f7fceb7a4f70bd7faca09bc65b2ba150cc640ed79db08f0f238988eb93f339, sRGB pixel (660, 1160); artwork/logo-family/roso/2026-12-09-02/palette.json |

### Lower-left edge entry

An attentive fennec fox portrait enters from the bottom-left edge with oversized alert ears sweeping upward while clearing the upper-right breathing space.

警觉专注的耳廓狐头像从左下角入画，修长双耳自然舒展，同时保留右上方充足留白。

### Broad restrained anatomical facets

Broad connected flat facets carry natural desert sand, warm ochre, cream muzzle planes and a quiet terracotta inner-ear accent without outlines or surface texture.

相连的大块平面切面以自然沙金、暖赭、米白吻部为主体，仅在耳内以温和赤陶粉单点提气，无描边与肌理。

### Desert acacia & tamarisk

Sparse desert acacia leaflets and slender tamarisk sprigs rest along the right margin of quiet matte paper; transparent UI marks exclude all background layers.

稀疏的沙漠金合欢羽叶与柽柳细枝沿安静纸面右侧入画，透明界面标记不含任何背景层。

Small-size observation: At 32 and 16 px the signature oversized ears and pointed fox muzzle remain unmistakable while smaller cheek planes merge cleanly.

## Further refinements

Preserve the approved raster, original colors, complete silhouette, and exact generation/finishing records. Supporting textures remain separate. Published versions are immutable; generated raster artwork is not native SVG.

Use head portraits for large animals and optionally full-body poses for small animals. Compare artwork, app icon, sidebar, and favicon sizes in both themes before adopting a replacement. Preserve this reviewed composition and its archived predecessors.
