import {
	CHECK_INTERVAL,
	type CheckResult,
	mergeChecksIntoStore,
	RETENTION,
	STATUS_STATE_KEY,
	type StatusHour,
	statusServiceKey,
	type StatusSnapshot,
	type StatusStore,
	type StatusTarget,
	type StoredServiceState,
} from "../src/model/status";

type ProbeFetch = (input: string, init: RequestInit) => Promise<Response>;
const MAX_BODY = 65_536;
const TIMEOUT = 8_000;
const jsonHeaders = {
	"Cross-Origin-Resource-Policy": "same-origin",
	"X-Content-Type-Options": "nosniff",
};
const reportedStatuses: Record<string, [CheckResult["status"], string | null]> =
	{
		ok: ["operational", null],
		healthy: ["operational", null],
		up: ["operational", null],
		operational: ["operational", null],
		degraded: ["degraded", "reported_degraded"],
		warn: ["degraded", "reported_degraded"],
		warning: ["degraded", "reported_degraded"],
		error: ["down", "reported_down"],
		unhealthy: ["down", "reported_down"],
		down: ["down", "reported_down"],
	};

export { STATUS_STATE_KEY, type StatusStore };

async function loadStore(kv: KVNamespace, now: number): Promise<StatusStore> {
	const raw = await kv.get<StatusStore>(STATUS_STATE_KEY, "json");
	return raw?.version === 1 && raw.services && typeof raw.services === "object"
		? raw
		: { version: 1, updatedAt: now, services: {} };
}

async function probe(
	target: StatusTarget,
	slot: number,
	fetchImpl: ProbeFetch,
): Promise<CheckResult> {
	const started = performance.now();
	let httpStatus: number | null = null;
	const result = (
		status: CheckResult["status"],
		error: string | null,
		version: string | null = null,
	): CheckResult => ({
		...target,
		slot,
		checkedAt: Date.now(),
		status,
		httpStatus,
		latencyMs:
			httpStatus === null ? null : Math.round(performance.now() - started),
		error,
		version,
	});
	try {
		const res = await fetchImpl(target.endpoint, {
			method: "GET",
			redirect: "manual",
			cache: "no-store",
			headers: {
				Accept: "application/json",
				"Cache-Control": "no-cache",
				"User-Agent": "hexly-status/1.0 (+https://status.hexly.ai)",
			},
			signal: AbortSignal.timeout(TIMEOUT),
		});
		httpStatus = res.status;
		if (!res.ok) {
			await res.body?.cancel();
			if (httpStatus >= 300 && httpStatus < 400)
				return result("unconfigured", "redirect");
			if ([401, 403, 404].includes(httpStatus))
				return result(
					"unconfigured",
					httpStatus === 404 ? "not_found" : "http_error",
				);
			return result(httpStatus === 429 ? "degraded" : "down", "http_error");
		}
		if (
			!/\bapplication\/(?:[\w.-]+\+)?json\b/i.test(
				res.headers.get("content-type") ?? "",
			)
		) {
			await res.body?.cancel();
			return result("unconfigured", "invalid_json");
		}
		const reader = res.body?.getReader();
		const decoder = new TextDecoder();
		let bytes = 0;
		let text = "";
		if (reader) {
			try {
				for (
					let step = await reader.read();
					!step.done;
					step = await reader.read()
				) {
					bytes += step.value.byteLength;
					if (bytes > MAX_BODY) {
						await reader.cancel();
						return result("unconfigured", "body_too_large");
					}
					text += decoder.decode(step.value, { stream: true });
				}
			} finally {
				reader.releaseLock();
			}
		}
		let body: unknown;
		try {
			body = JSON.parse(text + decoder.decode());
		} catch {
			return result("unconfigured", "invalid_json");
		}
		if (
			!body ||
			typeof body !== "object" ||
			!("status" in body) ||
			typeof body.status !== "string"
		)
			return result("unconfigured", "invalid_health");
		const version =
			"version" in body && typeof body.version === "string"
				? body.version.slice(0, 64)
				: null;
		const [status, error] = reportedStatuses[body.status.toLowerCase()] ?? [
			"unconfigured",
			"invalid_health",
		];
		return result(status, error, version);
	} catch (error) {
		return result(
			"down",
			error instanceof Error &&
				["TimeoutError", "AbortError"].includes(error.name)
				? "timeout"
				: "network",
		);
	}
}

export async function checkEndpoint(
	target: StatusTarget,
	slot: number,
	fetchImpl: ProbeFetch = fetch,
): Promise<CheckResult> {
	const first = await probe(target, slot, fetchImpl);
	return first.status === "down" || first.httpStatus === 429
		? probe(target, slot, fetchImpl)
		: first;
}

export async function checkTargets(
	targets: StatusTarget[],
	slot: number,
	fetchImpl: ProbeFetch = fetch,
): Promise<CheckResult[]> {
	let cursor = 0;
	const results: CheckResult[] = [];
	await Promise.all(
		Array.from({ length: Math.min(6, targets.length) }, async () => {
			while (cursor < targets.length) {
				const i = cursor++;
				const target = targets[i];
				if (target) results[i] = await checkEndpoint(target, slot, fetchImpl);
			}
		}),
	);
	return results;
}

async function loadTargets(env: Env): Promise<StatusTarget[]> {
	const res = await env.ASSETS.fetch(
		new Request("https://hexly.ai/data/status-targets.json"),
	);
	if (!res.ok) throw new Error("Status target manifest unavailable");
	return res.json<StatusTarget[]>();
}

export async function storeChecks(
	kv: KVNamespace,
	checks: CheckResult[],
	now: number,
): Promise<void> {
	await kv.put(
		STATUS_STATE_KEY,
		JSON.stringify(mergeChecksIntoStore(await loadStore(kv, now), checks, now)),
	);
}

export async function runStatusChecks(
	env: Env,
	scheduledTime: number,
): Promise<void> {
	let checks: CheckResult[] = [];
	try {
		// Local and test schedules only exercise retention, never public endpoints.
		if (env.STATUS_MODE !== "live") return;
		checks = await checkTargets(
			await loadTargets(env),
			Math.floor(scheduledTime / CHECK_INTERVAL) * CHECK_INTERVAL,
		);
	} finally {
		await storeChecks(env.STATUS_KV, checks, Date.now());
	}
	console.info(
		JSON.stringify({
			event: "status_checks_complete",
			count: checks.length,
			scheduledTime,
		}),
	);
}

function legacyLiveKey(target: StatusTarget): string | null {
	try {
		const url = new URL(target.endpoint);
		if (url.pathname !== "/live.json") return null;
		return statusServiceKey(target.id, `${url.origin}/api/live`);
	} catch {
		return null;
	}
}

export async function readStatus(
	kv: KVNamespace,
	targets: StatusTarget[],
	now: number,
	mode: StatusSnapshot["mode"],
): Promise<StatusSnapshot> {
	const store = await loadStore(kv, now);
	const cutoff = now - RETENTION;
	const validLatest = (entry?: StoredServiceState) =>
		entry?.latest &&
		entry.latest.checkedAt >= cutoff &&
		entry.latest.checkedAt <= now
			? entry.latest
			: null;
	return {
		mode,
		generatedAt: now,
		windowStart: cutoff,
		intervalSeconds: CHECK_INTERVAL / 1000,
		retentionDays: 7,
		services: targets.map((target) => {
			const current =
				store.services[statusServiceKey(target.id, target.endpoint)];
			const legacyKey = legacyLiveKey(target);
			const legacy = legacyKey ? store.services[legacyKey] : undefined;
			const latest = validLatest(current) ?? validLatest(legacy);
			const buckets = new Map<
				number,
				{
					hour: number;
					total: number;
					passed: number;
					degraded: number;
					down: number;
					unconfigured: number;
					latencySum: number;
					latencyCount: number;
				}
			>();
			for (const entry of [legacy, current]) {
				for (const b of entry?.hours ?? []) {
					if (b.maxCheckedAt < cutoff || b.maxCheckedAt > now) continue;
					const existing = buckets.get(b.hour);
					if (existing) {
						existing.total += b.total;
						existing.passed += b.passed;
						existing.degraded += b.degraded;
						existing.down += b.down;
						existing.unconfigured += b.unconfigured;
						existing.latencySum += b.latencySum;
						existing.latencyCount += b.latencyCount;
					} else {
						buckets.set(b.hour, {
							hour: b.hour,
							total: b.total,
							passed: b.passed,
							degraded: b.degraded,
							down: b.down,
							unconfigured: b.unconfigured,
							latencySum: b.latencySum,
							latencyCount: b.latencyCount,
						});
					}
				}
			}
			const history: StatusHour[] = [...buckets.values()]
				.sort((a, b) => a.hour - b.hour)
				.map(({ latencySum, latencyCount, ...b }) => ({
					...b,
					latencyMs:
						latencyCount > 0 ? Math.round(latencySum / latencyCount) : null,
				}));
			return { ...target, latest, history };
		}),
	};
}

export async function statusResponse(env: Env): Promise<Response> {
	try {
		const live = env.STATUS_MODE === "live";
		const snapshot = await readStatus(
			env.STATUS_KV,
			await loadTargets(env),
			Date.now(),
			live ? "live" : "demo",
		);
		return Response.json(snapshot, {
			headers: {
				...jsonHeaders,
				"Cache-Control": live ? "public, max-age=60" : "no-store",
			},
		});
	} catch (error) {
		console.error(
			JSON.stringify({
				event: "status_read_failed",
				error: error instanceof Error ? error.message : "Unknown error",
			}),
		);
		return Response.json(
			{ error: "Status data is temporarily unavailable" },
			{ status: 503, headers: { ...jsonHeaders, "Cache-Control": "no-store" } },
		);
	}
}
