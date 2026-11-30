import identity from "../data/projects/hexly-ai.json" with { type: "json" };
import { filterProjects } from "./catalogue";
import type { Project } from "./project";

export const CHECK_INTERVAL = 300_000;
export const RETENTION = 7 * 24 * 60 * 60 * 1000;
export const HOUR = 60 * 60 * 1000;
export const STATUS_STATE_KEY = "status:state:v1";

export interface StoredHour {
	hour: number;
	total: number;
	passed: number;
	degraded: number;
	down: number;
	unconfigured: number;
	latencySum: number;
	latencyCount: number;
	slotMask: number;
	maxCheckedAt: number;
}

export interface StoredServiceState {
	endpoint: string;
	latest: CheckResult | null;
	hours: StoredHour[];
}

export interface StatusStore {
	version: 1;
	updatedAt: number;
	services: Record<string, StoredServiceState>;
}

export function statusServiceKey(id: string, endpoint: string): string {
	return `${id}\n${endpoint}`;
}

export function mergeChecksIntoStore(
	store: StatusStore,
	checks: CheckResult[],
	now: number,
): StatusStore {
	const cutoff = now - RETENTION;
	const services: Record<string, StoredServiceState> = {};
	for (const [key, entry] of Object.entries(store.services)) {
		services[key] = {
			endpoint: entry.endpoint,
			latest: entry.latest,
			hours: entry.hours.map((hour) => ({ ...hour })),
		};
	}

	for (const check of checks) {
		if (check.checkedAt < cutoff) continue;
		const key = statusServiceKey(check.id, check.endpoint);
		let entry = services[key];
		if (!entry) {
			entry = { endpoint: check.endpoint, latest: null, hours: [] };
			services[key] = entry;
		}
		const hour = Math.floor(check.checkedAt / HOUR) * HOUR;
		const slotIndex =
			((Math.floor(check.slot / CHECK_INTERVAL) % 12) + 12) % 12;
		const bit = 1 << slotIndex;
		let bucket = entry.hours.find((item) => item.hour === hour);
		if (!bucket) {
			bucket = {
				hour,
				total: 0,
				passed: 0,
				degraded: 0,
				down: 0,
				unconfigured: 0,
				latencySum: 0,
				latencyCount: 0,
				slotMask: 0,
				maxCheckedAt: check.checkedAt,
			};
			entry.hours.push(bucket);
		}
		if ((bucket.slotMask & bit) !== 0) continue;
		bucket.slotMask |= bit;
		bucket.total += 1;
		if (check.checkedAt > bucket.maxCheckedAt)
			bucket.maxCheckedAt = check.checkedAt;
		if (check.status === "operational") bucket.passed += 1;
		else if (check.status === "degraded") bucket.degraded += 1;
		else if (check.status === "down") bucket.down += 1;
		else bucket.unconfigured += 1;
		if (check.latencyMs !== null) {
			bucket.latencySum += check.latencyMs;
			bucket.latencyCount += 1;
		}
		if (
			!entry.latest ||
			check.checkedAt > entry.latest.checkedAt ||
			(check.checkedAt === entry.latest.checkedAt &&
				check.slot > entry.latest.slot)
		) {
			entry.latest = check;
		}
	}

	const pruned: Record<string, StoredServiceState> = {};
	for (const [key, entry] of Object.entries(services)) {
		const hours = entry.hours
			.filter((bucket) => bucket.maxCheckedAt >= cutoff)
			.sort((a, b) => a.hour - b.hour);
		const latest =
			entry.latest && entry.latest.checkedAt >= cutoff ? entry.latest : null;
		if (hours.length > 0 || latest !== null) {
			pruned[key] = { endpoint: entry.endpoint, latest, hours };
		}
	}
	return { version: 1, updatedAt: now, services: pruned };
}
export const checkStatuses = [
	"operational",
	"degraded",
	"down",
	"unconfigured",
] as const;
export type CheckStatus = (typeof checkStatuses)[number];
export type DisplayStatus = CheckStatus | "unknown";

export interface StatusTarget {
	id: string;
	endpoint: string;
}

export interface StatusSite extends StatusTarget {
	title: string;
	website: string;
	project: Project;
	trailingOrder: number;
}

export interface CheckResult extends StatusTarget {
	slot: number;
	checkedAt: number;
	status: CheckStatus;
	httpStatus: number | null;
	latencyMs: number | null;
	error: string | null;
	version: string | null;
}

export interface StatusHour {
	hour: number;
	total: number;
	passed: number;
	degraded: number;
	down: number;
	unconfigured: number;
	latencyMs: number | null;
}

export interface StatusService extends StatusTarget {
	latest: CheckResult | null;
	history: StatusHour[];
}

export interface StatusSnapshot {
	mode: "live" | "demo";
	generatedAt: number;
	windowStart: number;
	intervalSeconds: number;
	retentionDays: number;
	services: StatusService[];
}

const distributionHosts = new Set([
	"chromewebstore.google.com",
	"chrome.google.com",
	"addons.mozilla.org",
	"apps.apple.com",
	"play.google.com",
	"npmjs.com",
	"www.npmjs.com",
	"pypi.org",
	"github.com",
]);

export function healthEndpoint(
	project: Pick<Project, "website" | "archived">,
): string | null {
	if (project.archived || !project.website) return null;
	try {
		const url = new URL(project.website);
		if (
			url.protocol !== "https:" ||
			url.username ||
			url.password ||
			url.hostname.endsWith(".worker.hexly.ai") ||
			url.hostname.endsWith(".workers.dev") ||
			distributionHosts.has(url.hostname)
		)
			return null;
		return `${url.origin}/api/live`;
	} catch {
		return null;
	}
}

export function statusSites(projects: Project[]): StatusSite[] {
	const sites = filterProjects(projects, "").flatMap((project) => {
		if (project.id === identity.id) return [];
		const endpoint = healthEndpoint(project);
		return endpoint && project.website
			? [
					{
						id: project.id,
						endpoint,
						title: project.title,
						website: project.website,
						project,
						trailingOrder: 0,
					},
				]
			: [];
	});
	// Personal sites share Hexly's identity, but keep independent D1 histories.
	for (const [index, site] of [
		{ id: "lizheng-dev", website: "https://lizheng.dev" },
		{ id: "lizheng-me", website: "https://lizheng.me" },
		{ id: identity.id, website: identity.website },
	].entries()) {
		sites.push({
			...site,
			title: new URL(site.website).hostname,
			endpoint: `${site.website}/api/live`,
			project: identity as Project,
			trailingOrder: index + 1,
		});
	}
	return sites;
}

export function statusTargets(projects: Project[]): StatusTarget[] {
	return statusSites(projects).map(({ id, endpoint }) => ({ id, endpoint }));
}

export function currentStatus(
	latest: CheckResult | null,
	now: number,
): DisplayStatus {
	return !latest || now - latest.checkedAt > CHECK_INTERVAL * 2
		? "unknown"
		: latest.status;
}

export function hourStatus(hour: StatusHour | null): DisplayStatus {
	if (!hour?.total) return "unknown";
	if (hour.passed === hour.total) return "operational";
	if (hour.down === hour.total) return "down";
	if (hour.unconfigured === hour.total) return "unconfigured";
	return "degraded";
}

export function historySlots(
	history: StatusHour[],
	now: number,
	hours: number,
): { time: number; data: StatusHour | null }[] {
	const end = Math.floor(now / HOUR) * HOUR;
	const byHour = new Map(history.map((hour) => [hour.hour, hour]));
	return Array.from({ length: hours }, (_, index) => {
		const time = end - (hours - 1 - index) * HOUR;
		return { time, data: byHour.get(time) ?? null };
	});
}

export function sampleTotals(history: StatusHour[]) {
	const total = history.reduce((sum, hour) => sum + hour.total, 0);
	const passed = history.reduce((sum, hour) => sum + hour.passed, 0);
	return { total, passed, percentage: total ? (passed / total) * 100 : null };
}

export function parseStatusSnapshot(value: unknown): StatusSnapshot {
	const snapshot = value as StatusSnapshot | null;
	if (
		!snapshot ||
		!["live", "demo"].includes(snapshot.mode) ||
		!Number.isFinite(snapshot.generatedAt) ||
		!Number.isFinite(snapshot.windowStart) ||
		snapshot.intervalSeconds !== CHECK_INTERVAL / 1000 ||
		snapshot.retentionDays !== RETENTION / (24 * HOUR) ||
		!Array.isArray(snapshot.services) ||
		snapshot.services.some(
			(service) =>
				!service ||
				typeof service.id !== "string" ||
				typeof service.endpoint !== "string" ||
				!Array.isArray(service.history) ||
				service.history.some(
					(hour) =>
						!hour ||
						![
							hour.hour,
							hour.total,
							hour.passed,
							hour.degraded,
							hour.down,
							hour.unconfigured,
						].every(Number.isFinite),
				) ||
				(service.latest !== null &&
					(!service.latest ||
						!Number.isFinite(service.latest.checkedAt) ||
						!checkStatuses.includes(service.latest.status))),
		)
	)
		throw new Error("Invalid status response");
	return snapshot;
}
