# Status page: storage and scheduling review

Status: migrated to Cloudflare Workers KV (`hexly-status`, binding `STATUS_KV`) on 2026-11-30 and updated to 10-minute cadence with exact `LivePath` support (`/api/live` | `/live.json`) on 2026-12-28; original D1 design approved on 2026-09-11 has been retired.

## KV storage architecture (current)

The ten-minute Cron (`*/10 * * * *`) is the sole writer (144 puts/day regardless of monitored site count), and `/api/status` only reads each service's `latest` check and UTC hourly aggregates over a rolling 7-day window. A single Workers KV key (`status:state:v1`) stores per-`(id, endpoint)` `latest` records and 7-day hourly buckets with 12-bit 5-minute `slotMask` deduplication (`SLOT_GRANULARITY_MS = 300_000`) and `maxCheckedAt` retention pruning. Keeping 5-minute bitmap slots allows 10-minute runs (`00/10/20/30/40/50`) to write even bits (`0, 2, 4, 6, 8, 10`) without colliding with existing 5-minute bits during mid-hour cutover. When a target migrates from `/api/live` to `/live.json`, `readStatus()` merges retained 7-day buckets from the legacy `${id}\n${origin}/api/live` key so history remains continuous until the legacy key expires naturally. Local `dev` and `test` environments bind isolated local-only KV namespaces (`00000000000000000000000000000004` / `00000000000000000000000000000005`) with a `_test_marker` ownership guard.

```mermaid
flowchart LR
    C[Cloudflare Cron: every 10 minutes] --> W[Existing Worker: probe /api/live or /live.json]
    W --> K[(Workers KV: status:state:v1)]
    K --> A[Worker: GET /api/status]
    A --> P[hexly.ai/status and status.hexly.ai]
```

## Fixed constraints

- Probe every ten minutes, with `*/10 * * * *` in `cloudflare.config.ts`.
- Retain a rolling seven days of hourly rollups and latest observations in KV.
- Monitor non-archived catalogue projects with an independent public website.
- Derive targets through a single `resolveLiveEndpoint(website, livePath)` helper
  with exact whitelist `type LivePath = "/api/live" | "/live.json"` (default
  `/api/live`), asserting `new URL(endpoint).origin === new URL(website).origin`.
- Links to package registries and app stores are not independent project sites.
- Exclude `*.worker.hexly.ai` and `*.workers.dev` backend/preview domains.
- Keep projects without a site visible in a separate coverage section, outside
  availability calculations. Archived projects are not displayed or probed.

### Owner-selected coverage, 2026-09-19

Ellie's website is `https://bbs.tongji.net`, using the Ellie identity. Life's
website is `https://life.hexly.ai`. Firefly retains `https://lizheng.blog` and its
existing target ID and history. Worker domains, BBS admin, Life ingest and other
unselected domains are not added.

Append `lizheng.dev`, `lizheng.me` and `hexly.ai` in that order, after all project
rows. Project rows follow the catalogue's curated order, not health severity or
alphabetical order; filtering preserves that order. These use the existing Hexly Logo and unique
IDs `lizheng-dev`, `lizheng-me`, `hexly-ai`; they are Status entries, not additional
project catalogue records. No `www` aliases or `status.hexly.ai` self-monitor are
added. Static-asset sites (`lizheng-dev`, `lizheng-me`, and A-class catalogue
projects with `livePath: "/live.json"`) probe `/live.json`; dynamic sites retain
`/api/live`.

`statusSites()` supplies the shared display metadata and `statusTargets()` strips
it to the ID/endpoint manifest used by the Worker, local fixtures and deployment
tooling. A separate stable ID per domain avoids collisions in `(project_id, slot)`.
New histories begin with the next scheduled probe and are never backfilled.

### Deployment inventory correction, 2026-09-12

The owner confirmed three existing Hexly-family deployments. Their catalogue
`website` fields now supply these targets through the same `healthEndpoint` →
`statusTargets` → build manifest → scheduled Worker path:

| Project ID | Public health endpoint | Deployment |
| --- | --- | --- |
| gecko | `https://gecko.hexly.ai/api/live` | Railway |
| neo | `https://neo.hexly.ai/api/live` | Docker/jp2 |
| wooly | `https://wooly.hexly.ai/api/live` | Docker/jp2 |

Their existing animal-series membership and catalogue order are preserved. No
separate target list, database registration, grouping, or probe behavior was
added. Wooly must use `/api/live`, never `/login`; a catalogue-backed unit test
asserts that exact URL. The HTTP suite checks that the built Worker feed uses
the catalogue targets.

[The bounded unauthenticated smoke record](sources/status-targets-2026-09-12.json)
uses the production probe implementation: manual redirects, an eight-second
timeout, a 64 KiB body limit, and at most two attempts. All three returned valid
HTTP 200 health JSON. No Access policy change was needed or made. These requests
did not write D1; production observations begin with the scheduled Cron after
deployment. Future failures remain visible under the existing status semantics.

The catalogue on 2026-09-11 contains 54 active projects, including 28 independent
websites and three distribution-page links. At this size, seven days contains at
most `28 × 12 × 24 × 7 = 56,448` scheduled check records, before retries. Retries
belong to their original check and do not add another statistical sample.

## Storage

The Worker stores all monitoring state in a single Workers KV key
(`status:state:v1`, schema `version: 1`) keyed by `${id}\n${endpoint}`:

| Field | Purpose |
| --- | --- |
| `endpoint` | Exact public health-check URL, separating endpoint changes |
| `latest` | Most recent `CheckResult` (`slot`, `checkedAt`, `status`, `httpStatus`, `latencyMs`, `error`, `version`) |
| `hours[]` | UTC hourly buckets (`total`, `passed`, `degraded`, `down`, `unconfigured`, `latencySum`, `latencyCount`, `slotMask`, `maxCheckedAt`) |

`slotMask` retains 5-minute bitmap granularity (`SLOT_GRANULARITY_MS = 300_000`,
12 bits per hour). Ten-minute Cron schedules write even bits (`0, 2, 4, 6, 8, 10`),
so duplicate invocations are skipped and mid-hour cutover from 5-minute to
10-minute cadence never collides with previously recorded bits. Availability
percentages always compute `passed / total` across recorded samples.

After probing, `mergeChecksIntoStore()` updates the store and prunes buckets and
`latest` entries older than seven days (`RETENTION`), even if probes fail or the
target list is empty. Every `readStatus()` call applies the same 7-day cutoff and
merges any retained legacy `${id}\n${origin}/api/live` buckets when reading a
target whose endpoint is `/live.json`.

> Historical note: the initial 2026-09-11 design used a D1 `checks` table with
> composite key `(project_id, slot)`; it was retired on 2026-11-30 in favor of
> Workers KV to avoid D1 row-read and index write amplification.

## Scheduling and failure behavior

The Cron handler probes the fixed manifest targets on the server, with bounded
concurrency and per-request timeouts. A transient timeout or server failure gets
one retry within the same scheduled sample. A healthy response requires a
successful HTTP status and a JSON health response; an HTML SPA fallback must
never count as healthy. Current legacy formats and missing endpoints are shown
explicitly, without silently treating them as successful integrations.

The handler waits for its writes to finish. Visitors only read stored results;
opening or refreshing the status page does not trigger upstream probes. Cron is
configured with the deployment and continues without browser traffic. No
self-rescheduling alarm chain, external service, or secret write endpoint is
needed.

Missing samples are unknown. They are not fabricated as uptime or downtime.
Show sample availability together with sampling coverage. A last result older
than twenty minutes (2× the 10-minute check interval) is stale and must not
continue to claim current operational status. Latency represents this Cloudflare
probe, not a global average.

## Public page and API

- `GET /api/status`: bounded JSON containing latest results, seven-day totals,
  hourly history, coverage, and last-check time.
- Cache the public response briefly (60 seconds); preserve its original data
  timestamps so the UI can detect staleness even from a cached response.
- The React page uses the site's existing typography, themes, bilingual copy,
  navigation, project logos, and accessible controls.
- The top time-zone selector defaults to the browser's current IANA time zone
  and remembers a manual choice. Local follows the browser again. Last-check
  times, service details, hourly tooltips, and date labels use that choice.
  `Intl.DateTimeFormat` supplies each timestamp's actual offset, including
  daylight-saving transitions. Storage, hourly buckets, rolling windows, and
  availability calculations remain UTC; changing the display never regroups
  observations or changes totals.
- Provide system summary, service rows, seven-day history, response times, and
  endpoint integration details. All displayed history comes from real samples.
- Bind `status.hexly.ai` as another custom domain on the existing Worker and
  serve the status view at its root. Keep `hexly.ai/status` as a second entry.

## Validation before deployment

Use a separate local/test KV binding and explicit test fixtures. Verify archive
and distribution-link filtering, `LivePath` whitelist and origin assertions,
JSON versus HTML responses, timeouts, duplicate samples, mid-hour 5-min to
10-min `slotMask` compatibility, `/api/live` to `/live.json` 7-day history
continuity, rolling retention, missing data, and stale status. Check real KV
reads/writes in Miniflare, and browser layout/accessibility in both themes on
desktop and mobile. Production endpoints must not be called by automated tests.

## Local mock data

`bun run dev` starts Vite at `http://127.0.0.1:7048` and Miniflare at `37048`.
The local `/status` page reads the real Worker API against local Miniflare KV,
not an intercepted API response. `scripts/local-status.ts` seeds seven days of
synthetic checks, including outages, recovery, degraded responses, an
unconfigured endpoint, missing hours, and a never-sampled service.
The API marks the snapshot `mode: "demo"`; the page shows a visible disclosure.
Fixtures refresh every ten minutes in development and stay fixed during tests.

Production uses Workers KV namespace `hexly-status`
(`56e7ad47677447dfb4744ee72a13c579`). Local environments use fake IDs
(`00000000000000000000000000000004` / `00000000000000000000000000000005`) and
separate state paths under `.cloudflare/state/` or temp directories. Cron is
disabled in local configuration. Calling a local test schedule only prunes
expired data; public probes require `STATUS_MODE=live`.

Cloudflare manages the custom domain's DNS and TLS. The first public history is
empty until the first Cron run; it is never backfilled with fixtures.

## References

- [Cloudflare Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/)
- [Cloudflare Workers KV](https://developers.cloudflare.com/kv/)
- [UptimeFlare](https://github.com/lyc8503/UptimeFlare) — existing Cloudflare status
  application used as a reference, not a replacement for the site's design and
  deployment.
