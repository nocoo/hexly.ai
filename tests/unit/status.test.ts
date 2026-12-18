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
	parseStatusSnapshot,
	RETENTION,
	sampleTotals,
	type StatusHour,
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
	intervalSeconds: 300,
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
		expect(new Set(targets.map((t) => t.id)).size).toBe(targets.length);
		expect(targets).toContainEqual({
			id: "backy",
			endpoint: "https://backy.hexly.ai/api/live",
		});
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
			healthEndpoint({ website: "https://example.com", archived: true }),
		).toBeNull();
		for (const website of [
			null,
			"",
			"invalid",
			"http://example.com",
			"https://user:pass@example.com",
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
});
