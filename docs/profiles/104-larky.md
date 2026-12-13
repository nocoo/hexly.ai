# 🐦 Larky

## Profile

- Repository: [nocoo/larky](https://github.com/nocoo/larky)
- Website: None (opens repository)
- Category: ai · Archived: No
- English: Universal Azure AI Identity-Translating Gateway
- Chinese: 通用 Azure AI 身份转换反向代理网关，支持全协议零缓冲直通与托管身份签发

## Project goal

Provide a lightweight Azure Container Apps reverse proxy and identity-translating gateway that verifies trusted callers with CIDR allowlists and constant-time SHA-256 proxy API keys, translates outbound auth to Microsoft Entra ID Managed Identity tokens or Key Vault secrets, and passes JSON REST, SSE, multipart audio, and bidirectional WebSockets upstream with zero buffering.

打造部署于 Azure Container Apps 的轻量级身份转换反向代理网关：入站校验 CIDR IP 白名单与恒定时间 SHA-256 代理密钥，出站通过 Managed Identity 签发 Entra ID 令牌或注入 Key Vault 密钥，零缓冲直通 JSON REST、SSE、Multipart 音频与双向 WebSocket 协议。

- [中文 README](https://github.com/nocoo/larky/blob/main/README.md) · [English README](https://github.com/nocoo/larky/blob/main/docs/README.en.md) · Verified 2026-12-13

| Technology | Role | 用途 |
| --- | --- | --- |
| Bun.serve / bun:sqlite (WAL) | Zero-buffer HTTP/SSE/Multipart/WebSocket reverse proxy, constant-time key guard, RPM limiter and Entra-only Blob SQLite sync | 全协议零缓冲代理转发、恒定时间鉴权与限流、本地 WAL SQLite 及 Entra-Only Azure Blob 原子同步 |
| @azure/identity / Entra ID | Deduplicated Managed Identity token cache for AI Foundry/OpenAI upstreams and SPA PKCE + JWKS Admin Console auth | 并发去重的 Managed Identity 令牌缓存及管理控制台 Entra ID SPA PKCE + JWKS 认证 |
| React 19 / Vite 8 / Basalt | MVVM Admin Console for declarative routes, scoped proxy keys, CIDR IP rules and metadata-only audit logs | 基于 @nocoo/basalt 的 MVVM 管理后台，集中管理声明式路由、代理密钥、IP 规则与审计日志 |

## Current logo

![Larky](https://hexly.ai/logos/display/larky-family-2026-12-13-160.webp)

- Kind: original · Subject: Low-poly faceted Eurasian skylark portrait with a prismatic rainbow crown crest
- [Source](https://github.com/nocoo/larky/blob/5e1f85286585d3fe3966c16151917d3e4ea7d2cb/logo.png): `logo.png` · [Preserved asset](https://hexly.ai/logos/display/larky-family-2026-12-13-1024.webp)
- 1024 × 1024 · 1004190 bytes · SHA-256: `5c51a1f015815ccb0ca328fc4577ce93da2462e8dc780836b824fcaec09fc3e4`

| Role | Value | Evidence |
| --- | --- | --- |
| primary | `#eaa764` | Native 1a2b56f52ba6d958e7fd44cfc5bde216aca12076212665d3809df88b6995dc96, sRGB pixel (680, 1080); artwork/logo-family/larky/2026-12-13-03/palette.json |
| accent | `#fc7a63` | Native 1a2b56f52ba6d958e7fd44cfc5bde216aca12076212665d3809df88b6995dc96, sRGB pixel (610, 330); artwork/logo-family/larky/2026-12-13-03/palette.json |
| accent | `#8aedfd` | Native 1a2b56f52ba6d958e7fd44cfc5bde216aca12076212665d3809df88b6995dc96, sRGB pixel (520, 560); artwork/logo-family/larky/2026-12-13-03/palette.json |
| accent | `#6e61df` | Native 1a2b56f52ba6d958e7fd44cfc5bde216aca12076212665d3809df88b6995dc96, sRGB pixel (420, 740); artwork/logo-family/larky/2026-12-13-03/palette.json |

## Current textured icons

![Larky icon](https://h.no.mt/projects/larky/icons/v1.0.0/rounded-160.webp)

- [Square WebP](https://h.no.mt/projects/larky/icons/v1.0.0/icon-1024.webp) · [Rounded WebP](https://h.no.mt/projects/larky/icons/v1.0.0/rounded-1024.webp) · [Manifest](https://h.no.mt/projects/larky/icons/v1.0.0/manifest.json)

## Current campaign texture

- Meadow ryegrass & clover / 草甸黑麦草与三叶草 (`gpt-image-2.5-flare`)
- [Paper](https://h.no.mt/projects/larky/textures/v1.0.0/texture-light.webp) · [Night](https://h.no.mt/projects/larky/textures/v1.0.0/texture-dark.webp) · [Manifest](https://h.no.mt/projects/larky/textures/v1.0.0/manifest.json) · [Review](https://hexly.ai/textures/larky/v1.0.0/review.html)

## Refined identity

![Larky refined](https://h.no.mt/logos/family/larky/2026-12-13-03/01/icon-160.webp)

- Status: adopted · Study `2026-12-13-03` · Finishing `01` · Updated 2026-12-13
- [Review HTML](../../artwork/logo-family/larky/2026-12-13-03/review.html) · [Transparent](https://h.no.mt/logos/family/larky/2026-12-13-03/01/transparent-1024.webp) · [Prompt](https://h.no.mt/logos/family/larky/2026-12-13-03/01/prompt.txt)
