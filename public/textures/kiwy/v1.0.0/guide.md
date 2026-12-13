# Kiwy — Silver fern & koru understory

Graceful New Zealand silver fern fronds and coiled koru fiddleheads rest along the right margin of quiet matte mineral paper.

舒展的新西兰银蕨羽叶与温润卷曲的蕨类嫩芽（Koru）沿安静的矿物纸面右侧入画，与彩虹长喙几维鸟徽标的温带林底栖息地相呼应。

## Scope

This v1.0.0 texture pack is independent of the existing Logo/brand kit. It decorates Hexly project pages and Hexly-created campaigns; it does not change the product's identity, palette, UI, release or archived status. Preserve official Logo bytes and colors: b96c26417779ab73ab2543eca79220b037446021efda85dcae94739a8bb2f7df.

Matches Kiwy's New Zealand native forest floor brown-kiwi habitat with right-margin composition and quiet left 62% typography space, distinct from other bird foliage.

## Use

Use texture-light.webp or texture-dark.webp for full specimens. The raw native outputs are untouched 1024 × 1024 responses; the WebP files are whole-canvas delivery encodings. Use the -320.webp files for cards. Light and dark were generated independently with Azure OpenAI gpt-image-2.5-flare.

Keep aspect ratio 1:1, background-size: contain and background-repeat: no-repeat. Do not crop, stretch, mirror, patch edges or claim seamless repetition. Full specimens show the image at full opacity. Text-bearing regions use a separate background layer at opacity 0.3, softly masked at the left edge; text and Logo remain fully opaque. Use Hexly's real paper/ink tokens and minimum 4.5:1 normal text contrast. Measured worst-case contrasts at export are 5.285:1 light and 4.782:1 dark, including normal/hover surface colors before the mask.

## Exact generation and reuse

Read texture-light-prompt.txt and texture-dark-prompt.txt, plus the source request/response and raw-review records. light: the owner delegated acceptance and Codex inspected the raw canvas; no personal owner review is claimed. dark: the owner delegated acceptance and Codex inspected the raw canvas; no personal owner review is claimed. Reuse the accepted files directly instead of regenerating them for each campaign. Check manifest.json hashes before adopting.

Source batch: docs/brand-textures/2026-12-13-larky-kiwy/inventory.json
Original source study: artwork/brands/kiwy/texture-studies/2026-12-13-gpt-01
Existing identity kit: None; the archived original/emoji identity is retained.

Old kit texture URLs remain historical and byte-identical. New texture revisions use a new independent pack version and an updated Project.brandTexture reference. Publication receipts remain in docs/assets/publication.jsonl; recover exact URLs with bun run assets:r2 -- url /textures/kiwy/v1.0.0/manifest.json.
