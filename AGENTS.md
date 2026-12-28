# hexly.ai

Bilingual project directory, identity archives, and status gateway on Cloudflare Workers + KV (`hexly-status`).
Docs: [README](README.md) · [Docs](docs/README.md) · [Identity](docs/02-identity-rules.md) · [Release](docs/05-release.md) · [Assets](docs/21-asset-storage.md) · [Maintenance](docs/29-project-maintenance.md) · [Retrospective](Retrospective.md)

## Commands & Pitfalls

- Dev: `bun run dev` (`https://index.dev.hexly.ai`, `7048` + local Miniflare Worker `37048`, demo KV); restart after catalogue edits.
- Cloudflare CLI (`cf@1.0.0`, `cloudflare.config.ts`): `bun run types` (`cf workers types` → `.cloudflare/types/index.d.ts`), `bun run build` (`cf build` → `.cloudflare/output/v1/workers/default/`), `bun run deploy:check` (`cf deploy --prebuilt --dry-run`), `bun run deploy:worker` (`cf deploy --prebuilt`).
- Static checks: `bun run check` (`bun fmt --check --no-script && bun lint --no-script --max-warnings=0 && bun run typecheck`), `bun run format` (read-only), `bun run format:write` (`bun fmt --no-script`).
- Tests: run `bun run assets:prepare-test` before `test:assets`; `test:browser` needs full Chromium (not `--only-shell`).
- Temp-repo tests must strip `git rev-parse --local-env-vars`; single cards need `social:build -- --project <id>`.

## Invariants

- **Status**: 10-min Cron + 7-day UTC KV rollups (5-min `slotMask`); visitors read-only; exact `LivePath` whitelist (`/api/live` | `/live.json`); exclude stores/Worker hosts; local demos never seed prod.
- **Catalogue**: `category` in `ai|tools|libs|everyday|design|games|extensions` + `archived` bool; align with `nocoo/nocoo`.
- **Identity & purity**: Original bytes/licenses rule; `check:purity` bans external code/docs in `docs/sources/` or `artwork/`.
- **Storage**: R2 (`h.no.mt`, Worker <20 MiB) holds Web-First CDN assets only; cold-archive 2048px/artwork to Drive (`cold-storage.json`).
- **Release & isolation**: `main` CD deploys `hexly.ai`/`status.hexly.ai`; tests check `_test_marker(env=test)` on `17048`/`27048`.

## Quality Exceptions

Follows `system1-quality` ([quality-slots.yml](.github/workflows/quality-slots.yml); `quality / Z1: Gate` on `main`; `.githooks/`).

- `L1 Unit`: 2 jobs (`L1` >=90/90% Bun LCOV lines/functions asset-free + `Catalogue & Media`); `L2 Runtime`: `N/A` (KV via Miniflare in `L1`); `B1`: `.cloudflare/output`; `P1`: `deploy:check` (`cf deploy --prebuilt --dry-run`).

## Skills

- [hexly-animal](.agents/skills/hexly-animal/SKILL.md): Web SaaS animal logos.
- [hexly-birds](.agents/skills/hexly-birds/SKILL.md): macOS app bird logos.
- [hexly-things](.agents/skills/hexly-things/SKILL.md): CLI/lib 3D logos.
- [hexly-logo-pipeline](.agents/skills/hexly-logo-pipeline/SKILL.md): shared logo contract.
- [hexly-brand-textures](.agents/skills/hexly-brand-textures/SKILL.md): card textures.
- [hexly-r2-media](.agents/skills/hexly-r2-media/SKILL.md): R2 CDN & Drive archive.
- [hexly-project-refresh](.agents/skills/hexly-project-refresh/SKILL.md): catalogue refresh.
- [hexly-site-entry](.agents/skills/hexly-site-entry/SKILL.md): family header link.
- [ip-as-logo](.agents/skills/ip-as-logo/SKILL.md): cute IP character logos.
