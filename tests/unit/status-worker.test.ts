import {
	afterAll,
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "bun:test";

import { Miniflare } from "miniflare";

import {
	CHECK_INTERVAL,
	type CheckResult,
	HOUR,
	RETENTION,
} from "../../src/model/status";
import {
	checkEndpoint,
	checkTargets,
	readStatus,
	runStatusChecks,
	STATUS_STATE_KEY,
	statusResponse,
	type StatusStore,
	storeChecks,
} from "../../worker/status";
import { stubGlobal, unstubAllGlobals } from "../runtime-stubs";

const target = {
	id: "test-service",
	endpoint: "https://example.invalid/api/live",
};
const healthy = () =>
	Response.json({ status: "ok", name: "test-service", version: "1.2.3" });

afterEach(() => {
	vi.restoreAllMocks();
	unstubAllGlobals();
});

describe("public endpoint probes", () => {
	it("requires JSON health and bounds version length", async () => {
		const fetcher = vi.fn(async () => healthy());
		expect(await checkEndpoint(target, 0, fetcher)).toMatchObject({
			...target,
			slot: 0,
			status: "operational",
			version: "1.2.3",
			httpStatus: 200,
			error: null,
		});
		expect(fetcher).toHaveBeenCalledWith(
			target.endpoint,
			expect.objectContaining({
				redirect: "manual",
				cache: "no-store",
			}),
		);
		expect((fetcher.mock.calls[0] as unknown[] | undefined)?.[1]).toMatchObject(
			{ signal: expect.any(Object) },
		);
		expect(
			((fetcher.mock.calls[0] as unknown[] | undefined)?.[1] as RequestInit)
				.signal,
		).toBeInstanceOf(AbortSignal);
		expect(
			(
				await checkEndpoint(target, 0, async () =>
					Response.json({ status: "healthy", version: "x".repeat(100) }),
				)
			).version,
		).toHaveLength(64);
	});

	it.each([
		[
			"html",
			200,
			"<html>SPA</html>",
			"text/html",
			"unconfigured",
			"invalid_json",
			1,
		],
		[
			"bad-json",
			200,
			"{",
			"application/json",
			"unconfigured",
			"invalid_json",
			1,
		],
		[
			"no-status",
			200,
			'{"name":"x"}',
			"application/json",
			"unconfigured",
			"invalid_health",
			1,
		],
		[
			"unknown",
			200,
			'{"status":"surprise"}',
			"application/json",
			"unconfigured",
			"invalid_health",
			1,
		],
		[
			"degraded",
			200,
			'{"status":"degraded"}',
			"application/json",
			"degraded",
			"reported_degraded",
			1,
		],
		[
			"down",
			200,
			'{"status":"down"}',
			"application/json",
			"down",
			"reported_down",
			2,
		],
		["302", 302, null, "", "unconfigured", "redirect", 1],
		["404", 404, null, "", "unconfigured", "not_found", 1],
		["401", 401, null, "", "unconfigured", "http_error", 1],
		["403", 403, null, "", "unconfigured", "http_error", 1],
		["429", 429, null, "", "degraded", "http_error", 2],
		["503", 503, null, "", "down", "http_error", 2],
		[
			"oversize",
			200,
			"x".repeat(65_537),
			"application/json",
			"unconfigured",
			"body_too_large",
			1,
		],
	] as const)(
		"classifies %s (%i) -> %s",
		async (_label, httpStatus, body, type, status, error, calls) => {
			const fetcher = vi.fn(
				async () =>
					new Response(body, {
						status: httpStatus,
						headers: type ? { "content-type": type } : undefined,
					}),
			);
			expect(await checkEndpoint(target, 0, fetcher)).toMatchObject({
				status,
				error,
			});
			expect(fetcher).toHaveBeenCalledTimes(calls);
		},
	);

	it("retries network/timeout errors once without leaking messages and caps concurrency at 6", async () => {
		for (const name of ["Error", "TimeoutError", "AbortError"]) {
			const err = Object.assign(new Error("private upstream"), { name });
			const fetcher = vi.fn(async () => {
				throw err;
			});
			const res = await checkEndpoint(target, 0, fetcher);
			expect(res).toMatchObject({
				status: "down",
				error: name === "Error" ? "network" : "timeout",
				httpStatus: null,
				latencyMs: null,
			});
			expect(fetcher).toHaveBeenCalledTimes(2);
			expect(JSON.stringify(res)).not.toContain(err.message);
		}
		const recovery = vi
			.fn()
			.mockResolvedValueOnce(new Response(null, { status: 503 }))
			.mockResolvedValueOnce(healthy());
		expect((await checkEndpoint(target, 0, recovery)).status).toBe(
			"operational",
		);
		let active = 0;
		let max = 0;
		const targets = Array.from({ length: 20 }, (_, i) => ({
			...target,
			id: String(i),
		}));
		const results = await checkTargets(targets, 0, async () => {
			max = Math.max(max, ++active);
			await new Promise((r) => setTimeout(r, 5));
			active--;
			return healthy();
		});
		expect(max).toBe(6);
		expect(results.map((r) => r.id)).toEqual(targets.map((t) => t.id));
		expect(await checkTargets([], 0, async () => healthy())).toEqual([]);
	});
});

describe("Cloudflare KV retention and scheduled writes", () => {
	let mf: Miniflare;
	let kv: KVNamespace;
	let env: Env;
	const now = Date.UTC(2026, 8, 11, 12, 30);
	const result = (patch: Partial<CheckResult> = {}): CheckResult => ({
		...target,
		slot: now,
		checkedAt: now,
		status: "operational",
		httpStatus: 200,
		latencyMs: 123,
		error: null,
		version: "1.0.0",
		...patch,
	});
	const storedSamples = async () => {
		const store = await env.STATUS_KV.get<StatusStore>(
			STATUS_STATE_KEY,
			"json",
		);
		return store
			? Object.values(store.services).reduce(
					(s, e) => s + e.hours.reduce((t, h) => t + h.total, 0),
					0,
				)
			: 0;
	};
	beforeAll(async () => {
		mf = new Miniflare({
			workers: [
				{
					config: {
						name: "hexly-ai-test",
						compatibilityDate: "2026-09-06",
						manifest: {
							mainModule: "index.js",
							modules: {
								"index.js": {
									type: "esm",
									contents:
										"export default { fetch() { return new Response('ok'); } };",
								},
							},
						},
						env: {
							STATUS_KV: {
								type: "kv",
								id: "00000000000000000000000000000005",
							},
						},
					},
				},
			],
		});
		kv = (await mf.getKVNamespace("STATUS_KV")) as unknown as KVNamespace;
	}, 30_000);
	afterAll(async () => {
		await mf?.dispose();
	});
	beforeEach(async () => {
		await kv.delete(STATUS_STATE_KEY);
		env = {
			STATUS_KV: kv,
			STATUS_MODE: "test",
			ASSETS: {
				fetch: vi.fn(async () => Response.json([target])),
				connect: () => {
					throw new Error("No network connections in tests");
				},
			},
		};
	});

	it("deduplicates slots, breaks ties, prunes expired/changed records, and aggregates hours", async () => {
		await storeChecks(
			env.STATUS_KV,
			[
				result({ slot: now - RETENTION - 1, checkedAt: now - RETENTION - 1 }),
				result({ slot: now - CHECK_INTERVAL, checkedAt: now - CHECK_INTERVAL }),
				result({ status: "down", httpStatus: 503, error: "http_error" }),
			],
			now,
		);
		await storeChecks(env.STATUS_KV, [result()], now);
		const snap = await readStatus(env.STATUS_KV, [target], now, "live");
		expect(snap.services[0]?.latest?.status).toBe("down");
		expect(snap.services[0]?.history).toEqual([
			{
				hour: Math.floor(now / HOUR) * HOUR,
				total: 2,
				passed: 1,
				down: 1,
				degraded: 0,
				unconfigured: 0,
				latencyMs: 123,
			},
		]);
		expect(await storedSamples()).toBe(2);
		await kv.delete(STATUS_STATE_KEY);
		const latest = result({ slot: now - CHECK_INTERVAL, status: "degraded" });
		const neighbor = result({
			id: "neighbor",
			status: "unconfigured",
			latencyMs: null,
		});
		await storeChecks(
			env.STATUS_KV,
			[
				result({ checkedAt: now - 1, status: "down" }),
				latest,
				result({ slot: now - CHECK_INTERVAL * 2 }),
				neighbor,
			],
			now,
		);
		const snap2 = await readStatus(
			env.STATUS_KV,
			[target, { ...target, id: "neighbor" }],
			now,
			"live",
		);
		expect(snap2.services.map((s) => s.latest)).toEqual([latest, neighbor]);
		expect(snap2.services[1]?.history[0]?.latencyMs).toBeNull();
		await kv.delete(STATUS_STATE_KEY);
		await storeChecks(
			env.STATUS_KV,
			[
				result(),
				result({ id: "archived" }),
				result({ slot: 1, endpoint: "https://old.invalid/api/live" }),
				result({ slot: 2, checkedAt: now + HOUR }),
				result({ slot: 3, checkedAt: now - RETENTION - 1 }),
			],
			now - HOUR,
		);
		const snap3 = await readStatus(
			env.STATUS_KV,
			[target, { ...target, id: "new" }],
			now,
			"live",
		);
		expect(snap3.services[0]?.history[0]?.total).toBe(1);
		expect(snap3.services[1]).toMatchObject({ latest: null, history: [] });
		expect(snap3.windowStart).toBe(now - RETENTION);
	});

	it("preserves 7-day history across /api/live to /live.json path cutover", async () => {
		const staticTarget = {
			id: "chamelo",
			endpoint: "https://chamelo.hexly.ai/live.json",
		};
		const legacyEndpoint = "https://chamelo.hexly.ai/api/live";
		const prevHour = Math.floor(now / HOUR) * HOUR - HOUR;
		const curHour = Math.floor(now / HOUR) * HOUR;
		// Seed legacy /api/live history across previous hour and start of current hour.
		await storeChecks(
			env.STATUS_KV,
			[
				result({
					id: "chamelo",
					endpoint: legacyEndpoint,
					slot: prevHour,
					checkedAt: prevHour + 1_000,
					latencyMs: 100,
					version: "1.0.0",
				}),
				result({
					id: "chamelo",
					endpoint: legacyEndpoint,
					slot: curHour,
					checkedAt: curHour + 1_000,
					latencyMs: 200,
					version: "1.0.0",
				}),
				result({
					id: "chamelo",
					endpoint: "https://other.invalid/api/live",
					slot: prevHour,
					checkedAt: prevHour + 2_000,
					status: "down",
					httpStatus: 503,
					error: "http_error",
				}),
			],
			now,
		);
		// Before the first /live.json probe, readStatus falls back to legacy latest and 7-day history.
		const beforeProbe = await readStatus(
			env.STATUS_KV,
			[staticTarget],
			now,
			"live",
		);
		expect(beforeProbe.intervalSeconds).toBe(600);
		expect(beforeProbe.services[0]?.latest).toMatchObject({
			endpoint: legacyEndpoint,
			status: "operational",
			version: "1.0.0",
		});
		expect(beforeProbe.services[0]?.history).toEqual([
			{
				hour: prevHour,
				total: 1,
				passed: 1,
				degraded: 0,
				down: 0,
				unconfigured: 0,
				latencyMs: 100,
			},
			{
				hour: curHour,
				total: 1,
				passed: 1,
				degraded: 0,
				down: 0,
				unconfigured: 0,
				latencyMs: 200,
			},
		]);

		// After the first /live.json probe in the same hour, latest prefers new key and buckets merge.
		await storeChecks(
			env.STATUS_KV,
			[
				result({
					id: "chamelo",
					endpoint: staticTarget.endpoint,
					slot: curHour + CHECK_INTERVAL,
					checkedAt: curHour + CHECK_INTERVAL + 1_000,
					latencyMs: 40,
					version: "1.0.1",
				}),
			],
			now,
		);
		const afterProbe = await readStatus(
			env.STATUS_KV,
			[staticTarget],
			now,
			"live",
		);
		expect(afterProbe.services[0]?.latest).toMatchObject({
			endpoint: staticTarget.endpoint,
			status: "operational",
			version: "1.0.1",
		});
		expect(afterProbe.services[0]?.history).toEqual([
			{
				hour: prevHour,
				total: 1,
				passed: 1,
				degraded: 0,
				down: 0,
				unconfigured: 0,
				latencyMs: 100,
			},
			{
				hour: curHour,
				total: 2,
				passed: 2,
				degraded: 0,
				down: 0,
				unconfigured: 0,
				latencyMs: 120,
			},
		]);
	});

	it("handles test cleanup, manifest failure, scheduled writes, and read-only feed", async () => {
		const time = Date.now();
		const seed = () =>
			storeChecks(
				env.STATUS_KV,
				[result({ checkedAt: time - RETENTION - 1 })],
				time - HOUR,
			);
		const fetcher = vi.fn(async () => {
			throw new Error("Unexpected public fetch");
		});
		stubGlobal("fetch", fetcher);
		await seed();
		await runStatusChecks(env, time);
		expect(await storedSamples()).toBe(0);
		expect(env.ASSETS.fetch).not.toHaveBeenCalled();
		await seed();
		env.STATUS_MODE = "live";
		(
			env.ASSETS.fetch as ReturnType<typeof vi.fn<typeof env.ASSETS.fetch>>
		).mockResolvedValueOnce(new Response(null, { status: 503 }));
		await expect(runStatusChecks(env, time)).rejects.toThrow(
			"manifest unavailable",
		);
		expect(await storedSamples()).toBe(0);
		expect(fetcher).not.toHaveBeenCalled();
		stubGlobal(
			"fetch",
			vi.fn(async () => healthy()),
		);
		await runStatusChecks(env, time);
		const res = await statusResponse(env);
		expect(res.status).toBe(200);
		expect(res.headers.get("cache-control")).toBe("public, max-age=60");
		const body = await res.json<{
			mode: string;
			services: { latest: CheckResult }[];
		}>();
		expect(body.mode).toBe("live");
		expect(body.services[0]?.latest).toMatchObject({
			status: "operational",
			slot: Math.floor(time / CHECK_INTERVAL) * CHECK_INTERVAL,
		});
		env.STATUS_MODE = "demo";
		expect((await statusResponse(env)).headers.get("cache-control")).toBe(
			"no-store",
		);
		vi.spyOn(console, "error").mockImplementation(() => {});
		(
			env.ASSETS.fetch as ReturnType<typeof vi.fn<typeof env.ASSETS.fetch>>
		).mockRejectedValue(new Error("Asset read failure"));
		const failed = await statusResponse(env);
		expect(failed.status).toBe(503);
		expect(await failed.text()).not.toContain("Asset read failure");
	});
});
