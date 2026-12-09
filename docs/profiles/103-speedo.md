# 🐆 Speedo

## Profile

- Repository: [nocoo/speedo](https://github.com/nocoo/speedo)
- Website: No current website verified; navigation opens the repository.
- Website evidence: Not applicable
- Category: ai
- Archived repository: No; [repository status evidence](../../docs/sources/onboarding-roso-speedo-2026-12-09.json)
- English: Local-first dual-track ASR evaluation, statistical comparison and audio diagnostic workbench
- Chinese: 本地优先的双轨（Batch & Streaming）语音识别评估、统计显著性对比与听音诊断工作台
- Profile section: Recent Projects
- Profile revision: `7870a9720164d45cbb684d813cefcdb615d45622`
- Repository revision inspected: `b023416cdd2a3616584ef0b104b21e421a1716b9`

## Project goal

Provide a local-first, backend-neutral ASR evaluation and bad-case diagnostic workbench that decouples immutable Batch and Streaming execution traces from pure-TypeScript dual-track offline Zero-Cost Rescore, anchors streaming latency to external word alignments, and closes the loop with speaker-clustered Paired Bootstrap 95% confidence intervals and instant token audio slicing.

打造纯本地优先、后端中立的语音识别双轨评估与听音诊断台：将不可变 Batch/Streaming 运行轨迹与纯 TypeScript 离线零成本重算解耦，以物理词边界锚定流式延迟指标，并结合说话人聚类 Paired Bootstrap 显著性检验与点击错词秒播原声切片闭环诊断。

- [中文 README](https://github.com/nocoo/speedo/blob/main/README.md) · [English README](https://github.com/nocoo/speedo/blob/main/docs/README.en.md)
- Verified: 2026-12-09; [source revision](https://github.com/nocoo/speedo/tree/b023416cdd2a3616584ef0b104b21e421a1716b9)
- Source files: [`README.md`](https://github.com/nocoo/speedo/blob/b023416cdd2a3616584ef0b104b21e421a1716b9/README.md), [`docs/README.en.md`](https://github.com/nocoo/speedo/blob/b023416cdd2a3616584ef0b104b21e421a1716b9/docs/README.en.md), [`package.json`](https://github.com/nocoo/speedo/blob/b023416cdd2a3616584ef0b104b21e421a1716b9/package.json), [`packages/web/src/App.tsx`](https://github.com/nocoo/speedo/blob/b023416cdd2a3616584ef0b104b21e421a1716b9/packages/web/src/App.tsx), [`AGENTS.md`](https://github.com/nocoo/speedo/blob/b023416cdd2a3616584ef0b104b21e421a1716b9/AGENTS.md)

### Tech stack

| Technology | Role | 用途 |
| --- | --- | --- |
| Bun / bun:sqlite (WAL) | Dual-track Batch & Streaming runners, immutable trace persistence, pure-TS rescore engine and HTTP 206 audio range server | Batch 与 Streaming 双轨评测引擎、不可变轨迹落盘、纯 TS 离线重算与 HTTP 206 音频切片服务 |
| React 19 / Vite 8 / Basalt | Six-workspace diagnostic console with Pareto leaderboard, Bootstrap compare, stream timeline scrubber and Bad Case Studio | 六大工作区诊断台，涵盖帕累托榜单、Bootstrap 对比、流式时间轴逐帧回放与 Bad Case 工作室 |
| Azure MAI / Magpie AI Judge | Live dual-engine MAI-Transcribe evaluation paired with local Magpie group/workflow diagnostic reports | Azure MAI-Transcribe 双擎实测并集成局域 Magpie AI 评估中心 |

## Current logo

![Speedo source identity](https://h.no.mt/projects/speedo/identity/v1.0.0/speedo-family-2026-12-09-160-f4dfdabcdd1d.webp)

- Type: Owner-approved GPT Image raster identity; source-adopted bytes and generation provenance preserved
- Subject: Low-poly faceted poised adult cheetah portrait
- [Source](https://github.com/nocoo/speedo/blob/b023416cdd2a3616584ef0b104b21e421a1716b9/logo.png): `logo.png`
- [Preserved asset](https://h.no.mt/projects/speedo/identity/v1.0.0/speedo-family-2026-12-09-1024-8a311702a350.webp)
- Original dimensions: 1024 × 1024
- Original size: 810027 bytes
- SHA-256: `066a44ea6948160e7bb4b9ae40ab7750d0c26f6c57548510721c17411ab15375`
- Locally modified source: No
- Display derivatives: 32, 64, 160, and 1024 px WebP; contain-fit, transparent padding, no recoloring or cropping.

## Current palette

| Role | Value | Evidence |
| --- | --- | --- |
| primary | `#f1ab58` | Native b0f50243eba0847bb18e2e95faa107e9a13c389f4cd88c28ac905b55b3d4490b, sRGB pixel (1420, 920); artwork/logo-family/speedo/2026-12-09-02/palette.json |
| accent | `#d0873b` | Native b0f50243eba0847bb18e2e95faa107e9a13c389f4cd88c28ac905b55b3d4490b, sRGB pixel (1800, 1850); artwork/logo-family/speedo/2026-12-09-02/palette.json |
| accent | `#2a1a10` | Native b0f50243eba0847bb18e2e95faa107e9a13c389f4cd88c28ac905b55b3d4490b, sRGB pixel (1240, 1100); artwork/logo-family/speedo/2026-12-09-02/palette.json |
| accent | `#fde1b0` | Native b0f50243eba0847bb18e2e95faa107e9a13c389f4cd88c28ac905b55b3d4490b, sRGB pixel (1140, 1460); artwork/logo-family/speedo/2026-12-09-02/palette.json |

Theme tokens take precedence. Additional colors are sampled from the preserved artwork. A transparent background means the source does not define an opaque background; the gallery's surrounding paper is not part of the project palette.

## Current textured icons

![Speedo current icon](https://h.no.mt/projects/speedo/icons/v1.0.1/rounded-160.webp)

- [1024 px square WebP](https://h.no.mt/projects/speedo/icons/v1.0.1/icon-1024.webp) · [1024 px rounded WebP](https://h.no.mt/projects/speedo/icons/v1.0.1/rounded-1024.webp) · [Favicon ICO](https://h.no.mt/projects/speedo/icons/v1.0.1/favicon.ico) · [Apple touch](https://h.no.mt/projects/speedo/icons/v1.0.1/apple-touch-icon.png)
- [Manifest and checksums](https://h.no.mt/projects/speedo/icons/v1.0.1/manifest.json) · [Usage, resampling and source rights](https://h.no.mt/projects/speedo/icons/v1.0.1/guide.md)
- Native canvas 1024 × 1024; zero new image generation. Unchanged foreground colors over the approved light texture at 70% opacity. Continuous corners are already rendered for site use; use the square master for iOS. Smaller delivery sizes are resampled from the native master.
- Hexly presentation is adopted on this site. Source repositories retain their own recorded adoption state. Original identity archives below remain available.

## Current campaign texture

- Savanna red-oat grass / 东非草原红燕麦草: Wind-swept savanna red-oat grass blades and arching seed panicles sweep along the right margin of quiet matte mineral paper.
- 随风舒展的东非稀树草原红燕麦草叶与弧形草穗沿安静的矿物纸面右侧入画，与猎豹徽标的草原栖息地相呼应。
- Model: `gpt-image-2.5-flare`; independently generated light/dark full canvases, no crop or repeat.
- Independent texture pack v1.0.1; the original identity kit and its historical surfaces remain unchanged. Text-bearing surfaces use a separate layer at opacity 0.31.
- [Paper WebP](https://h.no.mt/projects/speedo/textures/v1.0.1/texture-light.webp) · [Night WebP](https://h.no.mt/projects/speedo/textures/v1.0.1/texture-dark.webp) · [Exact paper prompt](https://h.no.mt/projects/speedo/textures/v1.0.1/texture-light-prompt.txt) · [Exact night prompt](https://h.no.mt/projects/speedo/textures/v1.0.1/texture-dark-prompt.txt)
- [Manifest and hashes](https://h.no.mt/projects/speedo/textures/v1.0.1/manifest.json) · [Usage/rights](https://h.no.mt/projects/speedo/textures/v1.0.1/guide.md) · [Full-canvas specimens](https://hexly.ai/textures/speedo/v1.0.1/review.html)
- Hexly pages and promotional materials only. Preserve official Logo bytes/colors, product UI, and archived status. Reuse the files directly; no per-campaign generation is required.

## Refined identity

![Speedo refined preview](https://h.no.mt/logos/family/speedo/2026-12-09-02/01/icon-160.webp)

- Status: Adopted in the source project; updated 2026-12-09.
- Study `2026-12-09-02`, finishing `01`
- Refined subject: Low-poly faceted poised adult cheetah portrait
- Site path: `/projects/speedo#brand`; [local gallery](https://index.dev.hexly.ai/projects/speedo#brand)
- [Static review HTML](../../artwork/logo-family/speedo/2026-12-09-02/review.html)
- [Full process archive](https://github.com/nocoo/hexly.ai/tree/main/artwork/logo-family/speedo/2026-12-09-02)
- [Transparent foreground](https://h.no.mt/projects/speedo/identity/v1.0.0/speedo-family-2026-12-09-1024-8a311702a350.webp); SHA-256: `066a44ea6948160e7bb4b9ae40ab7750d0c26f6c57548510721c17411ab15375`
- [Square icon WebP](https://h.no.mt/logos/family/speedo/2026-12-09-02/01/icon-1024.webp), [rounded icon WebP](https://h.no.mt/logos/family/speedo/2026-12-09-02/01/rounded-1024.webp), [transparent foreground WebP](https://h.no.mt/projects/speedo/identity/v1.0.0/speedo-family-2026-12-09-1024-8a311702a350.webp)
- [Exact prompt](https://h.no.mt/logos/family/speedo/2026-12-09-02/01/prompt.txt), [public asset checksums](https://h.no.mt/logos/family/speedo/2026-12-09-02/01/manifest.json) (raw `raw.png` master cold-archived in Google Drive `My Drive/hexly.ai/04-masters-png/`)
- First project identity; no earlier independent Logo existed at intake.
- Generation: gpt-image-2.5-sunburst, native 1024 × 1024; transparent extraction and presentation are separate finishing steps.
- The finishing archive includes transparent, square, and rounded PNGs at 2048, 1024, 512, 256, 128, 64, 48, 32, 24, and 16 px. Sizes above 1024 px are explicitly recorded upscales; the native master retains its recorded resolution.
- Application previews use the refined square icon without extra padding, backgrounds, or circular masks. Artwork previews and downloads use its own transparent foreground, independently of the preserved source logo above.

### Refined palette

| Role | Value | Evidence |
| --- | --- | --- |
| background | `#d6d7cb` | artwork/logo-family/speedo/2026-12-09-02/presentation.json background.base; not a product UI token |
| primary | `#f1ab58` | Native b0f50243eba0847bb18e2e95faa107e9a13c389f4cd88c28ac905b55b3d4490b, sRGB pixel (1420, 920); artwork/logo-family/speedo/2026-12-09-02/palette.json |
| accent | `#d0873b` | Native b0f50243eba0847bb18e2e95faa107e9a13c389f4cd88c28ac905b55b3d4490b, sRGB pixel (1800, 1850); artwork/logo-family/speedo/2026-12-09-02/palette.json |
| accent | `#2a1a10` | Native b0f50243eba0847bb18e2e95faa107e9a13c389f4cd88c28ac905b55b3d4490b, sRGB pixel (1240, 1100); artwork/logo-family/speedo/2026-12-09-02/palette.json |
| accent | `#fde1b0` | Native b0f50243eba0847bb18e2e95faa107e9a13c389f4cd88c28ac905b55b3d4490b, sRGB pixel (1140, 1460); artwork/logo-family/speedo/2026-12-09-02/palette.json |

### Lower-right edge entry

A poised adult cheetah head and upper shoulder enter cleanly from the bottom-right corner, looking slightly left across generous upper-left breathing space.

蓄势沉稳的成年猎豹头肩从右下角入画，目光微向左前方凝视，保留左上方开阔留白。

### Broad natural savanna facets

Connected broad flat planes pair warm savanna gold, amber shoulder tones and cream muzzle facets with signature deep umber tear marks and sparse geometric spots.

舒展相连的平面切面以草原金、暖琥珀与米白吻部为基底，勾勒猎豹标志性深褐泪痕与克制几何斑点。

### Savanna red-oat grass

Wind-swept savanna red-oat grass blades and arching seed panicles sweep along the right margin of quiet matte paper; transparent UI marks exclude all background layers.

随风舒展的稀树草原红燕麦草与草穗沿安静纸面右侧入画，透明界面标记不含任何背景层。

Small-size observation: At 32 and 16 px the rounded cheetah ears, golden head silhouette and twin dark tear marks stay sharp and recognizable.

## Further refinements

Preserve the approved raster, original colors, complete silhouette, and exact generation/finishing records. Supporting textures remain separate. Published versions are immutable; generated raster artwork is not native SVG.

Use head portraits for large animals and optionally full-body poses for small animals. Compare artwork, app icon, sidebar, and favicon sizes in both themes before adopting a replacement. Preserve this reviewed composition and its archived predecessors.
