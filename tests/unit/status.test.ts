import { describe, expect, it } from "bun:test";

import { readProjects } from "../../src/data/read-projects";
import { filterProjects } from "../../src/model/catalogue";
import { navigationPath, parseNavigation } from "../../src/model/navigation";
import {
	CHECK_INTERVAL,
	type CheckResult,
	currentStatus,
	healthEndpoint,
	historySlots,
	HOUR,
	hourStatus,
	type LivePath,
	mergeChecksIntoStore,
	parseStatusSnapshot,
	resolveLiveEndpoint,
	RETENTION,
	sampleTotals,
	SLOT_GRANULARITY_MS,
	type StatusHour,
	statusServiceKey,
	statusSites,
	type StatusSnapshot,
	statusTargets,
} from "../../src/model/status";

const now = Date.UTC(2026, 8, 11, 12);
const check: CheckResult = {
	id: "backy",
	endpoint: "https://backy.hexly.ai/api/live",
	checkedAt: now,
	slot: now,
	status: "operational",
	httpStatus: 200,
	latencyMs: 120,
	error: null,
	version: "1.0.0",
};
const hour: StatusHour = {
	hour: now,
	total: 12,
	passed: 12,
	degraded: 0,
	down: 0,
	unconfigured: 0,
	latencyMs: 120,
};
const snapshot: StatusSnapshot = {
	mode: "live",
	generatedAt: now,
	windowStart: now - RETENTION,
	intervalSeconds: 600,
	retentionDays: 7,
	services: [
		{ id: check.id, endpoint: check.endpoint, latest: check, history: [hour] },
	],
};

describe("status coverage and history", () => {
	it("orders active endpoints with personal sites last and excludes unsupported hosts", () => {
		const projects = readProjects();
		expect(statusSites(projects).map((s) => s.id)).toEqual([
			...filterProjects(projects, "")
				.filter((p) => p.id !== "hexly-ai" && healthEndpoint(p))
				.map((p) => p.id),
			"lizheng-dev",
			"lizheng-me",
			"hexly-ai",
		]);
		const targets = statusTargets(projects);
		expect(targets).toHaveLength(46);
		expect(targets).toContainEqual({
			id: "cinemist",
			endpoint: "https://cinemist.hexly.ai/api/live",
		});
		expect(new Set(targets.map((t) => t.id)).size).toBe(targets.length);
		expect(targets).toContainEqual({
			id: "backy",
			endpoint: "https://backy.hexly.ai/api/live",
		});
		expect(targets).toContainEqual({
			id: "wooly",
			endpoint: "https://wooly.hexly.ai/api/live",
		});
		expect(targets).toContainEqual({
			id: "hexly-ai",
			endpoint: "https://hexly.ai/api/live",
		});
		expect(targets).toContainEqual({
			id: "pokepocket",
			endpoint: "https://pokepocket.hexly.ai/api/live",
		});
		const staticTargets = targets.filter((t) =>
			t.endpoint.endsWith("/live.json"),
		);
		const dynamicTargets = targets.filter((t) =>
			t.endpoint.endsWith("/api/live"),
		);
		expect(staticTargets).toHaveLength(12);
		expect(dynamicTargets).toHaveLength(34);
		expect(staticTargets.map((t) => t.id).sort()).toEqual([
			"basalt",
			"chamelo",
			"coffee",
			"dotty",
			"gaga",
			"linie",
			"lizheng-dev",
			"lizheng-me",
			"mao",
			"matrix",
			"zeppelin",
			"zoo",
		]);
		expect(
			targets.some((t) =>
				["hooky", "unseal", "uptime-kuma-skill"].includes(t.id),
			),
		).toBe(false);
		expect(
			healthEndpoint({
				website: "https://example.com/path?q=1#h",
				archived: false,
			}),
		).toBe("https://example.com/api/live");
		expect(
			healthEndpoint({
				website: "https://example.com/path?q=1#h",
				archived: false,
				livePath: "/live.json",
			}),
		).toBe("https://example.com/live.json");
		expect(resolveLiveEndpoint("https://example.com/sub", "/live.json")).toBe(
			"https://example.com/live.json",
		);
		expect(resolveLiveEndpoint("https://example.com")).toBe(
			"https://example.com/api/live",
		);
		for (const badPath of [
			"/health",
			"/api/live?x=1",
			"//evil.example/live.json",
			"live.json",
		])
			expect(() =>
				resolveLiveEndpoint("https://example.com", badPath as LivePath),
			).toThrow("Invalid livePath");
		expect(
			healthEndpoint({ website: "https://example.com", archived: true }),
		).toBeNull();
		for (const website of [
			null,
			"",
			"invalid",
			"http://example.com",
			"https://user:pass@example.com",
			"https://foo.worker.hexly.ai",
			"https://bar.workers.dev",
			"https://chromewebstore.google.com/detail/example",
			"https://www.npmjs.com/package/unseal",
		])
			expect(healthEndpoint({ website, archived: false })).toBeNull();
		const state = parseNavigation("/status/", "?q=backy", projects);
		expect(state.view).toBe("status");
		expect(navigationPath(state)).toBe("/status?q=backy");
	});

	it("evaluates staleness, hourly states, slots, totals, and snapshot validation", () => {
		expect(currentStatus(null, now)).toBe("unknown");
		expect(currentStatus(check, now + 2 * CHECK_INTERVAL)).toBe("operational");
		expect(currentStatus(check, now + 2 * CHECK_INTERVAL + 1)).toBe("unknown");
		expect(hourStatus(null)).toBe("unknown");
		expect(hourStatus({ ...hour, total: 0 })).toBe("unknown");
		expect(hourStatus(hour)).toBe("operational");
		expect(hourStatus({ ...hour, passed: 0, down: 12 })).toBe("down");
		expect(hourStatus({ ...hour, passed: 0, unconfigured: 12 })).toBe(
			"unconfigured",
		);
		expect(hourStatus({ ...hour, passed: 11, down: 1 })).toBe("degraded");
		const slots = historySlots([hour], now + HOUR, 24);
		expect(slots).toHaveLength(24);
		expect(slots[22]?.data).toEqual(hour);
		expect(slots[23]).toEqual({ time: now + HOUR, data: null });
		expect(sampleTotals([])).toEqual({ total: 0, passed: 0, percentage: null });
		expect(sampleTotals([hour, { ...hour, passed: 0, down: 12 }])).toEqual({
			total: 24,
			passed: 12,
			percentage: 50,
		});
		expect(parseStatusSnapshot(snapshot)).toEqual(snapshot);
		expect(
			parseStatusSnapshot({ ...snapshot, intervalSeconds: 300 })
				.intervalSeconds,
		).toBe(300);
		expect(
			parseStatusSnapshot({
				...snapshot,
				mode: "demo",
				services: [{ ...snapshot.services[0], latest: null, history: [] }],
			}).mode,
		).toBe("demo");
		for (const bad of [
			null,
			{},
			{ ...snapshot, mode: "other" },
			{ ...snapshot, generatedAt: Number.NaN },
			{ ...snapshot, windowStart: Number.POSITIVE_INFINITY },
			{ ...snapshot, intervalSeconds: 60 },
			{ ...snapshot, intervalSeconds: 900 },
			{ ...snapshot, retentionDays: 30 },
			{ ...snapshot, services: {} },
			...[
				null,
				{},
				{ id: 1 },
				{ id: "backy", endpoint: 3 },
				{ id: "backy", endpoint: check.endpoint, history: null },
				{ ...snapshot.services[0], latest: undefined },
				{ ...snapshot.services[0], latest: { ...check, checkedAt: "bad" } },
				{ ...snapshot.services[0], latest: { ...check, status: "good" } },
				{ ...snapshot.services[0], history: [null] },
				{ ...snapshot.services[0], history: [{ ...hour, total: "bad" }] },
			].map((s) => ({ ...snapshot, services: [s] })),
		])
			expect(() => parseStatusSnapshot(bad)).toThrow("Invalid status response");
	});

	it("preserves 5-minute slotMask bits during mid-hour 10-minute cutover", () => {
		const hourStart = Date.UTC(2026, 11, 28, 12, 0);
		const mk = (
			minute: number,
			status: CheckResult["status"] = "operational",
			checkedOffsetMs = 1_000,
		): CheckResult => ({
			...check,
			slot: hourStart + minute * 60_000,
			checkedAt: hourStart + minute * 60_000 + checkedOffsetMs,
			status,
		});
		expect(CHECK_INTERVAL).toBe(600_000);
		expect(SLOT_GRANULARITY_MS).toBe(300_000);
		// Existing 5-min samples at :00, :05, :10, :15 set bits 0, 1, 2, 3.
		const beforeCutover = mergeChecksIntoStore(
			{ version: 1, updatedAt: hourStart, services: {} },
			[mk(0), mk(5), mk(10, "down"), mk(15)],
			hourStart + 16 * 60_000,
		);
		const key = statusServiceKey(check.id, check.endpoint);
		expect(beforeCutover.services[key]?.hours[0]?.slotMask).toBe(
			0b0000_0000_1111,
		);
		// 10-min cadence after cutover writes even bits 4 (:20), 6 (:30), 8 (:40), 10 (:50); duplicate :20 is skipped.
		const afterCutover = mergeChecksIntoStore(
			beforeCutover,
			[mk(20), mk(20, "down"), mk(30), mk(40), mk(50)],
			hourStart + 51 * 60_000,
		);
		const bucket = afterCutover.services[key]?.hours[0];
		expect(bucket?.slotMask).toBe(0b0101_0101_1111);
		expect(bucket?.total).toBe(8);
		expect(bucket?.passed).toBe(7);
		expect(bucket?.down).toBe(1);
		expect(afterCutover.services[key]?.latest?.slot).toBe(
			hourStart + 50 * 60_000,
		);
		expect(
			sampleTotals([
				{
					hour: hourStart,
					total: bucket?.total ?? 0,
					passed: bucket?.passed ?? 0,
					degraded: bucket?.degraded ?? 0,
					down: bucket?.down ?? 0,
					unconfigured: bucket?.unconfigured ?? 0,
					latencyMs: 120,
				},
			]),
		).toEqual({ total: 8, passed: 7, percentage: 87.5 });
	});
});
