# 🐿️ Squirrel

## Profile

- Repository: [nocoo/squirrel](https://github.com/nocoo/squirrel)
- Website: [https://squirrel.hexly.ai](https://squirrel.hexly.ai)
- Category: tools · Archived: No
- English: Personal API key and token vault MCP server on Cloudflare Workers with OAuth 2.1 and Bot Bearer Tokens
- Chinese: 基于 Cloudflare Workers 的个人级 API Key / Token 托管 MCP 服务，支持 OAuth 2.1 与无头 Bot Token

## Project goal

Provide a personal API key and token vault on Cloudflare Workers that dispatches low-sensitivity credentials on demand to Gemini, Claude Code, Cursor and CI agents over Streamable HTTP MCP, OAuth 2.1 + PKCE and headless Bot Bearer Tokens with folder/secret ACLs, AES-256-GCM encryption and 90-day audit retention.

部署在 Cloudflare Workers 上的个人级 API Key / Token 托管服务，通过标准 Streamable HTTP MCP、OAuth 2.1 + PKCE 与无头 Bot Bearer Token 向 Gemini、Claude Code、Cursor 及自动化 Agent 按需分发低敏凭证，支持文件夹与单密钥细粒度授权、AES-256-GCM 加密及 90 天审计留存。

- [中文 README](https://github.com/nocoo/squirrel/blob/main/README.md) · [English README](https://github.com/nocoo/squirrel/blob/main/README.md) · Verified 2026-11-26

| Technology | Role | 用途 |
| --- | --- | --- |
| Hono / Cloudflare Workers | Streamable HTTP MCP endpoint, OAuth 2.1 authorization server and CF Access admin API | Streamable HTTP MCP 服务端、OAuth 2.1 授权服务与 Cloudflare Access 管理接口 |
| D1 / KV / AES-256-GCM | Encrypted secret storage with per-secret IV/AAD, OAuth KV state and 90-day audit log pruning | 独立随机 IV 与 AAD 的 AES-256-GCM 密钥加密存储、OAuth KV 状态与 90 天定时审计清理 |
| React 19 / Vite 8 / Basalt | Amber-themed vault console and OAuth scope approval UI | 琥珀色主题密钥托管控制台与 OAuth 作用域授权界面 |

## Current logo

![Squirrel](https://h.no.mt/projects/squirrel/identity/v1.0.0/squirrel-family-2026-11-26-160-9cd6b1048cdc.webp)

- Kind: original · Subject: Fragmented russet-orange squirrel head portrait
- [Source](https://github.com/nocoo/squirrel/blob/0b2869d9b4a8516808bca812394ecc1618949617/logo.png): `logo.png` · [Preserved asset](https://h.no.mt/projects/squirrel/identity/v1.0.0/squirrel-family-2026-11-26-1024-d9671397c7fb.webp)
- 1024 × 1024 · 661253 bytes · SHA-256: `e0b07713d9f3473bd9c27f3656d862cfbc601835cc8698a18e44db0e84287fbb`

| Role | Value | Evidence |
| --- | --- | --- |
| primary | `#f05423` | Native 15dee7abd4a3b0f9de35d4b688693424566a4c9f60f87f20cfdafba42b30993f, sRGB pixel (180, 820); artwork/logo-family/squirrel/2026-11-26-01/palette.json |
| accent | `#ed8129` | Native 15dee7abd4a3b0f9de35d4b688693424566a4c9f60f87f20cfdafba42b30993f, sRGB pixel (190, 940); artwork/logo-family/squirrel/2026-11-26-01/palette.json |
| accent | `#9d5431` | Native 15dee7abd4a3b0f9de35d4b688693424566a4c9f60f87f20cfdafba42b30993f, sRGB pixel (240, 320); artwork/logo-family/squirrel/2026-11-26-01/palette.json |
| accent | `#fbf3e0` | Native 15dee7abd4a3b0f9de35d4b688693424566a4c9f60f87f20cfdafba42b30993f, sRGB pixel (350, 990); artwork/logo-family/squirrel/2026-11-26-01/palette.json |

## Current textured icons

![Squirrel icon](https://h.no.mt/projects/squirrel/icons/v1.0.1/rounded-160-3103b8761ba7.webp)

- [Square WebP](https://h.no.mt/projects/squirrel/icons/v1.0.1/icon-1024-647790e85c89.webp) · [Rounded WebP](https://h.no.mt/projects/squirrel/icons/v1.0.1/rounded-1024-a3d0c71b7b62.webp) · [Manifest](https://h.no.mt/projects/squirrel/icons/v1.0.1/manifest.json)

## Current campaign texture

- Woodland oak canopy / 栎树与榛叶纸面 (`gemini-nano-banana-2.1`)
- [Paper](https://h.no.mt/projects/squirrel/textures/v1.0.0/texture-light.webp) · [Night](https://h.no.mt/projects/squirrel/textures/v1.0.0/texture-dark.webp) · [Manifest](https://h.no.mt/projects/squirrel/textures/v1.0.0/manifest.json) · [Review](https://hexly.ai/textures/squirrel/v1.0.0/review.html)

## Refined identity

![Squirrel refined](https://h.no.mt/logos/family/squirrel/2026-11-26-01/02/icon-160.webp)

- Status: adopted · Study `2026-11-26-01` · Finishing `02` · Updated 2026-11-26
- [Review HTML](../../artwork/logo-family/squirrel/2026-11-26-01/review.html) · [Transparent](https://h.no.mt/projects/squirrel/identity/v1.0.0/squirrel-family-2026-11-26-1024-d9671397c7fb.webp) · [Prompt](https://h.no.mt/logos/family/squirrel/2026-11-26-01/02/prompt.txt)
