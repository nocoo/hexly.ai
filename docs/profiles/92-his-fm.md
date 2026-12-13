# 🎧 his.fm

## Profile

- Repository: [nocoo/his.fm](https://github.com/nocoo/his.fm)
- Website: [https://his.fm](https://his.fm)
- Category: everyday · Archived: No
- English: An AI-collaboration Chinese podcast with a versioned prompt-slot studio
- Chinese: 由 AI 分工协作制作的中文播客，配套可版本化的提示词工作台

## Project goal

Publish a Mandarin podcast whose collecting, editing, voicing, artwork and production are handled by AI roles. Each role reads versioned prompt slots and writes episodes back through a scoped Agent API instead of an in-site generator.

发布一档普通话播客，采集、编辑、配音、封面与制片分别由 AI 角色承担。各角色读取可版本化的提示词槽，并通过带作用域的 Agent API 写回节目，而不是在站内一键生成。

- [中文 README](https://github.com/nocoo/his.fm/blob/main/README.md) · [English README](https://github.com/nocoo/his.fm/blob/main/docs/README.en.md) · Verified 2026-11-16

| Technology | Role | 用途 |
| --- | --- | --- |
| React / Vite | Listener site, player, transcript and admin console | 听众站点、播放器、逐字稿与后台 |
| Cloudflare Workers / D1 / R2 | Worker gateway, episode database and media delivery | Worker 网关、节目数据库与媒体分发 |
| Prompt slots / Agent API | Versioned role prompts with scoped read and write tokens | 带作用域读写令牌的版本化角色提示词 |
| @nocoo/basalt | Console and editor interface | 后台与编辑器界面 |

## Current logo

![his.fm](https://h.no.mt/projects/his-fm/identity/v1.0.0/his-fm-channel-160-1c93f55e7521.webp)

- Kind: original · Subject: Existing application icon
- [Source](https://github.com/nocoo/his.fm/blob/927170dfebc602ca6697dd514188c6f0c1136050/artwork/show-stillwood-20261022/podcast-cover-3000.jpg): `artwork/show-stillwood-20261022/podcast-cover-3000.jpg` · [Preserved asset](https://h.no.mt/projects/his-fm/identity/v1.0.0/his-fm-channel-1024-66fb745c6975.webp)
- 3000 × 3000 · 495570 bytes · SHA-256: `0a64cac84ab3bbb8a1c5bcb03976b516698cb41cfec0ea2cdd9c5b5e1372cd85`

| Role | Value | Evidence |
| --- | --- | --- |
| primary | `#333935` | Native 0a64cac84ab3bbb8a1c5bcb03976b516698cb41cfec0ea2cdd9c5b5e1372cd85, sRGB pixel (900, 300); RSS channel artwork |
| accent | `#ebebe1` | Native 0a64cac84ab3bbb8a1c5bcb03976b516698cb41cfec0ea2cdd9c5b5e1372cd85, sRGB pixel (1240, 1500); RSS channel artwork |
| accent | `#9b9772` | Native 0a64cac84ab3bbb8a1c5bcb03976b516698cb41cfec0ea2cdd9c5b5e1372cd85, sRGB pixel (2250, 150); RSS channel artwork |
| accent | `#8b7253` | Native 0a64cac84ab3bbb8a1c5bcb03976b516698cb41cfec0ea2cdd9c5b5e1372cd85, sRGB pixel (380, 2250); RSS channel artwork |
| accent | `#d0f66d` | apps/web/src/brand/themes.ts grove palette Lime; website token, not the artwork |

## Current campaign texture

- Stillwood paper / 林间纸面 (`gpt-image-2.5-flare`)
- [Paper](https://h.no.mt/projects/his-fm/textures/v1.0.3/texture-light.webp) · [Night](https://h.no.mt/projects/his-fm/textures/v1.0.3/texture-dark.webp) · [Manifest](https://h.no.mt/projects/his-fm/textures/v1.0.3/manifest.json) · [Review](https://hexly.ai/textures/his-fm/v1.0.3/review.html)
