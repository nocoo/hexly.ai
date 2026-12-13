# 🐆 Ocelot

## Profile

- Repository: [nocoo/ocelot](https://github.com/nocoo/ocelot)
- Website: [https://ocelot.hexly.ai](https://ocelot.hexly.ai)
- Category: tools · Archived: No
- English: Read-only Obsidian reader for public and private GitHub vaults
- Chinese: 面向 GitHub 公开与私有知识库的只读 Obsidian 阅读器

## Project goal

Read public and private Obsidian vaults from GitHub in a quiet, single-user web reader. Browse folders, follow wiki links and outlines, render math and diagrams, and apply new Git revisions explicitly while the source vault stays read-only. Production configuration is prepared; no deployed homepage is verified.

在安静的单用户网页阅读器里阅读 GitHub 上的公开和私有 Obsidian 知识库。浏览目录、跟随双链与大纲、查看公式图表，并主动应用新的 Git 版本，源知识库始终只读。生产配置已准备，尚无已验证的线上入口。

- [中文 README](https://github.com/nocoo/ocelot/blob/main/README.md) · [English README](https://github.com/nocoo/ocelot/blob/main/docs/README.en.md) · Verified 2026-09-11

| Technology | Role | 用途 |
| --- | --- | --- |
| TypeScript / React / Vite | MVVM web reader and static frontend builds | MVVM 网页阅读器与静态前端构建 |
| Basalt 2.1.7 / Pierre Trees | Controls, application layout and virtualized vault navigation | 控件、应用布局与知识库虚拟目录 |
| react-markdown / unified | GFM, frontmatter, Obsidian links, callouts and sanitized HTML | GFM、frontmatter、Obsidian 链接、提示块与 HTML 清理 |
| KaTeX / Mermaid | Mathematical notation and diagrams | 数学公式与图表 |
| Cloudflare Workers / Access | Owner authentication and read-only GitHub requests | 所有者身份验证与只读 GitHub 请求 |
| Cloudflare D1 / private R2 | Repository metadata and a rebuildable private cache | 仓库元数据与可重建的私有缓存 |
| Vitest / Playwright / Biome | Runtime coverage, browser accessibility and static checks | 运行时代码覆盖率、浏览器无障碍与静态检查 |

## Current logo

![Ocelot](https://h.no.mt/projects/ocelot/identity/v1.0.0/ocelot-160-ef26140991e8.webp)

- Kind: original · Subject: Warm-gold faceted ocelot watching a colorful paper bird
- [Source](https://github.com/nocoo/ocelot/blob/9d27eea583794ccda07dd2454c2a40302f86e227/logo.png): `logo.png` · [Preserved asset](https://h.no.mt/projects/ocelot/identity/v1.0.0/ocelot-1024-cd2c940d6ab8.webp)
- 2048 × 2048 · 4575584 bytes · SHA-256: `c593f3d709085a3fa2b5c6132cc6c43ac3bde3ebd084806137faa02a514ab4d5`

| Role | Value | Evidence |
| --- | --- | --- |
| primary | `#435e73` | src/views/styles.css :root --accent at 9d27eea583794ccda07dd2454c2a40302f86e227 |
| background | `#fefefd` | src/views/styles.css :root --paper at 9d27eea583794ccda07dd2454c2a40302f86e227 |
| accent | `#283440` | src/views/styles.css :root --ink at 9d27eea583794ccda07dd2454c2a40302f86e227 |
| background | `#e7d4b7` | Owner-authorized Ocelot presentation 2026-09-11-01/03; background.base in archived settings.json |
| accent | `#dba55d` | Native Ocelot output SHA-256 4c73d8f8bc72c14e02260cbddd8c49d8aa6c526c53d5aad449eb30d764f61d3a; opaque sRGB pixel (1000, 600); artwork/logo-family/ocelot/2026-09-11-01/palette.json |
| accent | `#e7b070` | Native Ocelot output SHA-256 4c73d8f8bc72c14e02260cbddd8c49d8aa6c526c53d5aad449eb30d764f61d3a; opaque sRGB pixel (940, 540); artwork/logo-family/ocelot/2026-09-11-01/palette.json |
| accent | `#ecdbbe` | Native Ocelot output SHA-256 4c73d8f8bc72c14e02260cbddd8c49d8aa6c526c53d5aad449eb30d764f61d3a; opaque sRGB pixel (1260, 1200); artwork/logo-family/ocelot/2026-09-11-01/palette.json |
| accent | `#1c1814` | Native Ocelot output SHA-256 4c73d8f8bc72c14e02260cbddd8c49d8aa6c526c53d5aad449eb30d764f61d3a; opaque sRGB pixel (650, 1080); artwork/logo-family/ocelot/2026-09-11-01/palette.json |
| accent | `#ed8052` | Native Ocelot output SHA-256 4c73d8f8bc72c14e02260cbddd8c49d8aa6c526c53d5aad449eb30d764f61d3a; opaque sRGB pixel (1690, 550); artwork/logo-family/ocelot/2026-09-11-01/palette.json |
| accent | `#e8a446` | Native Ocelot output SHA-256 4c73d8f8bc72c14e02260cbddd8c49d8aa6c526c53d5aad449eb30d764f61d3a; opaque sRGB pixel (1855, 480); artwork/logo-family/ocelot/2026-09-11-01/palette.json |
| accent | `#2b6672` | Native Ocelot output SHA-256 4c73d8f8bc72c14e02260cbddd8c49d8aa6c526c53d5aad449eb30d764f61d3a; opaque sRGB pixel (1790, 590); artwork/logo-family/ocelot/2026-09-11-01/palette.json |
| accent | `#917451` | Designed independent background motif, 22% opacity; artwork/logo-family/ocelot/2026-09-11-01/finishing/03/settings.json |

## Current textured icons

![Ocelot icon](https://h.no.mt/projects/ocelot/icons/v1.0.0/rounded-160-62d4095cfe81.webp)

- [Square WebP](https://h.no.mt/projects/ocelot/icons/v1.0.0/icon-1024-39101fa3ee91.webp) · [Rounded WebP](https://h.no.mt/projects/ocelot/icons/v1.0.0/rounded-1024-71eaccf5260a.webp) · [Manifest](https://h.no.mt/projects/ocelot/icons/v1.0.0/manifest.json)

## Current campaign texture

- Understory pages / 林下叶页 (`gpt-image-2.5-flare`)
- [Paper](https://h.no.mt/projects/ocelot/textures/v1.0.0/texture-light.webp) · [Night](https://h.no.mt/projects/ocelot/textures/v1.0.0/texture-dark.webp) · [Manifest](https://h.no.mt/projects/ocelot/textures/v1.0.0/manifest.json) · [Review](https://hexly.ai/textures/ocelot/v1.0.0/review.html)

## Brand archive (v1.0.0)

- [Light lockup](https://h.no.mt/brands/ocelot/v1.0.0/lockup-light.webp) · [Dark lockup](https://h.no.mt/brands/ocelot/v1.0.0/lockup-dark.webp) · [Manifest](https://h.no.mt/brands/ocelot/v1.0.0/manifest.json) · [Review](https://hexly.ai/brands/ocelot/v1.0.0/review.html)

Warm-gold faceted ocelot watching a colorful paper bird.

## Refined identity

![Ocelot refined](https://h.no.mt/logos/family/ocelot/2026-09-11-01/03/icon-160.webp)

- Status: adopted · Study `2026-09-11-01` · Finishing `03` · Updated 2026-09-11
- [Review HTML](../../artwork/logo-family/ocelot/2026-09-11-01/review.html) · [Transparent](https://h.no.mt/projects/ocelot/identity/v1.0.0/ocelot-1024-cd2c940d6ab8.webp) · [Prompt](https://h.no.mt/brands/ocelot/v1.0.0/prompt.txt)
