import {
	CHECK_INTERVAL,
	type CheckResult,
	mergeChecksIntoStore,
	RETENTION,
	STATUS_STATE_KEY,
	type StatusHour,
	type StatusSnapshot,
	type StatusStore,
	type StatusTarget,
	statusServiceKey,
} from "../src/model/status";

type ProbeFetch = (input: string, init: RequestInit) => Promise<Response>;
const MAX_BODY = 65_536;
const TIMEOUT = 8_000;

export { STATUS_STATE_KEY, type StatusStore };

function emptyStore(now: number): StatusStore {
	return { version: 1, updatedAt: now, services: {} };
}

async function loadStore(kv: KVNamespace, now: number): Promise<StatusStore> {
	const raw = await kv.get<StatusStore>(STATUS_STATE_KEY, "json");
	if (
		raw &&
		raw.version === 1 &&
		raw.services &&
		typeof raw.services === "object"
	)
		return raw;
	return emptyStore(now);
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
		const response = await fetchImpl(target.endpoint, {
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
		httpStatus = response.status;
		if (!response.ok) {
			await response.body?.cancel();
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
				response.headers.get("content-type") ?? "",
			)
		) {
			await response.body?.cancel();
			return result("unconfigured", "invalid_json");
		}
		const reader = response.body?.getReader();
		let bytes = 0;
		let text = "";
		const decoder = new TextDecoder();
		if (reader) {
			try {
				while (true) {
					const { done, value } = await reader.read();
					if (done) break;
					bytes += value.byteLength;
					if (bytes > MAX_BODY) {
						await reader.cancel();
						return result("unconfigured", "body_too_large");
					}
					text += decoder.decode(value, { stream: true });
				}
			} finally {
				reader.releaseLock();
			}
		}
		text += decoder.decode();
		let body: unknown;
		try {
			body = JSON.parse(text);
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
		const status = body.status.toLowerCase();
		const version =
			"version" in body && typeof body.version === "string"
				? body.version.slice(0, 64)
				: null;
		if (["ok", "healthy", "up", "operational"].includes(status))
			return result("operational", null, version);
		if (["degraded", "warn", "warning"].includes(status))
			return result("degraded", "reported_degraded", version);
		if (["error", "unhealthy", "down"].includes(status))
			return result("down", "reported_down", version);
		return result("unconfigured", "invalid_health", version);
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
				const index = cursor++;
				const target = targets[index];
				if (target)
					results[index] = await checkEndpoint(target, slot, fetchImpl);
			}
		}),
	);
	return results;
}

async function loadTargets(env: Env): Promise<StatusTarget[]> {
	const response = await env.ASSETS.fetch(
		new Request("https://hexly.ai/data/status-targets.json"),
	);
	if (!response.ok) throw new Error("Status target manifest unavailable");
	return response.json<StatusTarget[]>();
}

export async function storeChecks(
	kv: KVNamespace,
	checks: CheckResult[],
	now: number,
): Promise<void> {
	const current = await loadStore(kv, now);
	const next = mergeChecksIntoStore(current, checks, now);
	await kv.put(STATUS_STATE_KEY, JSON.stringify(next));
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

export async function readStatus(
	kv: KVNamespace,
	targets: StatusTarget[],
	now: number,
	mode: StatusSnapshot["mode"],
): Promise<StatusSnapshot> {
	const store = await loadStore(kv, now);
	const cutoff = now - RETENTION;
	return {
		mode,
		generatedAt: now,
		windowStart: cutoff,
		intervalSeconds: CHECK_INTERVAL / 1000,
		retentionDays: 7,
		services: targets.map((target) => {
			const entry =
				store.services[statusServiceKey(target.id, target.endpoint)];
			const latest =
				entry?.latest &&
				entry.latest.checkedAt >= cutoff &&
				entry.latest.checkedAt <= now
					? entry.latest
					: null;
			const history: StatusHour[] = (entry?.hours ?? [])
				.filter(
					(bucket) =>
						bucket.maxCheckedAt >= cutoff && bucket.maxCheckedAt <= now,
				)
				.map((bucket) => ({
					hour: bucket.hour,
					total: bucket.total,
					passed: bucket.passed,
					degraded: bucket.degraded,
					down: bucket.down,
					unconfigured: bucket.unconfigured,
					latencyMs:
						bucket.latencyCount > 0
							? Math.round(bucket.latencySum / bucket.latencyCount)
							: null,
				}));
			return { ...target, latest, history };
		}),
	};
}

export async function statusResponse(env: Env): Promise<Response> {
	try {
		const snapshot = await readStatus(
			env.STATUS_KV,
			await loadTargets(env),
			Date.now(),
			env.STATUS_MODE === "live" ? "live" : "demo",
		);
		return Response.json(snapshot, {
			headers: {
				"Cache-Control":
					env.STATUS_MODE === "live" ? "public, max-age=60" : "no-store",
				"Cross-Origin-Resource-Policy": "same-origin",
				"X-Content-Type-Options": "nosniff",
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
			{
				status: 503,
				headers: {
					"Cache-Control": "no-store",
					"Cross-Origin-Resource-Policy": "same-origin",
					"X-Content-Type-Options": "nosniff",
				},
			},
		);
	}
}
