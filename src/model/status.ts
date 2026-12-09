import identity from "../data/projects/hexly-ai.json" with { type: "json" };
import { filterProjects } from "./catalogue";
import type { Locale, Project } from "./project";

export const CHECK_INTERVAL = 300_000;
export const RETENTION = 7 * 24 * 60 * 60 * 1000;
export const HOUR = 60 * 60 * 1000;
export const STATUS_STATE_KEY = "status:state:v1";

const checkStatuses = [
	"operational",
	"degraded",
	"down",
	"unconfigured",
] as const;
export type CheckStatus = (typeof checkStatuses)[number];
export type DisplayStatus = CheckStatus | "unknown";

interface StatusCounts {
	total: number;
	passed: number;
	degraded: number;
	down: number;
	unconfigured: number;
}
interface StoredHour extends StatusCounts {
	hour: number;
	latencySum: number;
	latencyCount: number;
	slotMask: number;
	maxCheckedAt: number;
}
interface StoredServiceState {
	endpoint: string;
	latest: CheckResult | null;
	hours: StoredHour[];
}
export interface StatusStore {
	version: 1;
	updatedAt: number;
	services: Record<string, StoredServiceState>;
}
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
export interface StatusHour extends StatusCounts {
	hour: number;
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

export const statusServiceKey = (id: string, endpoint: string) =>
	`${id}\n${endpoint}`;

const countField: Record<CheckStatus, keyof StatusCounts> = {
	operational: "passed",
	degraded: "degraded",
	down: "down",
	unconfigured: "unconfigured",
};

export function mergeChecksIntoStore(
	store: StatusStore,
	checks: CheckResult[],
	now: number,
): StatusStore {
	const cutoff = now - RETENTION;
	const services: Record<string, StoredServiceState> = Object.fromEntries(
		Object.entries(store.services).map(([k, e]) => [
			k,
			{ ...e, hours: e.hours.map((h) => ({ ...h })) },
		]),
	);
	for (const c of checks) {
		if (c.checkedAt < cutoff) continue;
		const key = statusServiceKey(c.id, c.endpoint);
		let entry = services[key];
		if (!entry) {
			entry = { endpoint: c.endpoint, latest: null, hours: [] };
			services[key] = entry;
		}
		const hour = Math.floor(c.checkedAt / HOUR) * HOUR;
		const bit = 1 << (((Math.floor(c.slot / CHECK_INTERVAL) % 12) + 12) % 12);
		let bucket = entry.hours.find((h) => h.hour === hour);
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
				maxCheckedAt: c.checkedAt,
			};
			entry.hours.push(bucket);
		}
		if (bucket.slotMask & bit) continue;
		bucket.slotMask |= bit;
		bucket.total += 1;
		bucket.maxCheckedAt = Math.max(bucket.maxCheckedAt, c.checkedAt);
		bucket[countField[c.status]] += 1;
		if (c.latencyMs !== null) {
			bucket.latencySum += c.latencyMs;
			bucket.latencyCount += 1;
		}
		if (
			!entry.latest ||
			c.checkedAt > entry.latest.checkedAt ||
			(c.checkedAt === entry.latest.checkedAt && c.slot > entry.latest.slot)
		)
			entry.latest = c;
	}
	const pruned: Record<string, StoredServiceState> = {};
	for (const [key, e] of Object.entries(services)) {
		const hours = e.hours
			.filter((b) => b.maxCheckedAt >= cutoff)
			.sort((a, b) => a.hour - b.hour);
		const latest = e.latest && e.latest.checkedAt >= cutoff ? e.latest : null;
		if (hours.length || latest)
			pruned[key] = { endpoint: e.endpoint, latest, hours };
	}
	return { version: 1, updatedAt: now, services: pruned };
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
	const sites: StatusSite[] = filterProjects(projects, "").flatMap((p) => {
		const endpoint = p.id === identity.id ? null : healthEndpoint(p);
		return endpoint && p.website
			? [
					{
						id: p.id,
						endpoint,
						title: p.title,
						website: p.website,
						project: p,
						trailingOrder: 0,
					},
				]
			: [];
	});
	// Personal sites share Hexly's identity, but keep independent histories.
	for (const [i, site] of [
		{ id: "lizheng-dev", website: "https://lizheng.dev" },
		{ id: "lizheng-me", website: "https://lizheng.me" },
		{ id: identity.id, website: identity.website },
	].entries())
		sites.push({
			...site,
			title: new URL(site.website).hostname,
			endpoint: `${site.website}/api/live`,
			project: identity as Project,
			trailingOrder: i + 1,
		});
	return sites;
}

export const statusTargets = (projects: Project[]): StatusTarget[] =>
	statusSites(projects).map(({ id, endpoint }) => ({ id, endpoint }));

export const currentStatus = (
	latest: CheckResult | null,
	now: number,
): DisplayStatus =>
	!latest || now - latest.checkedAt > CHECK_INTERVAL * 2
		? "unknown"
		: latest.status;

export const hourStatus = (h: StatusHour | null): DisplayStatus =>
	!h?.total
		? "unknown"
		: h.passed === h.total
			? "operational"
			: h.down === h.total
				? "down"
				: h.unconfigured === h.total
					? "unconfigured"
					: "degraded";

export function historySlots(
	history: StatusHour[],
	now: number,
	hours: number,
): { time: number; data: StatusHour | null }[] {
	const end = Math.floor(now / HOUR) * HOUR;
	const byHour = new Map(history.map((h) => [h.hour, h]));
	return Array.from({ length: hours }, (_, i) => {
		const time = end - (hours - 1 - i) * HOUR;
		return { time, data: byHour.get(time) ?? null };
	});
}

export function sampleTotals(history: StatusHour[]) {
	const total = history.reduce((sum, h) => sum + h.total, 0);
	const passed = history.reduce((sum, h) => sum + h.passed, 0);
	return { total, passed, percentage: total ? (passed / total) * 100 : null };
}

export function parseStatusSnapshot(value: unknown): StatusSnapshot {
	const s = value as StatusSnapshot | null;
	const valid =
		!!s &&
		["live", "demo"].includes(s.mode) &&
		Number.isFinite(s.generatedAt) &&
		Number.isFinite(s.windowStart) &&
		s.intervalSeconds === CHECK_INTERVAL / 1000 &&
		s.retentionDays === RETENTION / (24 * HOUR) &&
		Array.isArray(s.services) &&
		s.services.every(
			(svc) =>
				!!svc &&
				typeof svc.id === "string" &&
				typeof svc.endpoint === "string" &&
				Array.isArray(svc.history) &&
				svc.history.every(
					(h) =>
						!!h &&
						[
							h.hour,
							h.total,
							h.passed,
							h.degraded,
							h.down,
							h.unconfigured,
						].every(Number.isFinite),
				) &&
				(svc.latest === null ||
					(!!svc.latest &&
						Number.isFinite(svc.latest.checkedAt) &&
						checkStatuses.includes(svc.latest.status))),
		);
	if (!valid) throw new Error("Invalid status response");
	return s;
}

export function formatStatusTime(
	time: number,
	locale: Locale,
	timeZone: string,
	withTime = false,
) {
	return new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : "en-GB", {
		month: "short",
		day: "numeric",
		timeZone,
		...(withTime
			? {
					hour: "2-digit",
					minute: "2-digit",
					hourCycle: "h23",
					timeZoneName: "shortOffset",
				}
			: {}),
	}).format(time);
}
