import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { basename, dirname, join } from "node:path";

export function assertLocalIsolation(config: Record<string, unknown>): void {
	if (
		/"(?:r2_buckets|d1_databases|services|durable_objects|remote)"/.test(
			JSON.stringify(config),
		)
	)
		throw new Error(
			"Local tests must not bind remote resources or unreviewed storage.",
		);
	if (config.main !== "worker/gateway.ts")
		throw new Error("Only the reviewed gateway may run in local tests.");
	const envs = config.env as
		| Record<string, Record<string, unknown>>
		| undefined;
	for (const name of ["dev", "test"] as const) {
		const env = envs?.[name];
		if (env?.name !== `hexly-ai-${name}` || env.workers_dev !== false)
			throw new Error(
				`The ${name} environment must be isolated as hexly-ai-${name}.`,
			);
		if (!Array.isArray(env.routes) || env.routes.length !== 0)
			throw new Error("Local environments must not have production routes.");
		const triggers = env.triggers as { crons?: unknown[] } | undefined;
		const vars = env.vars as Record<string, unknown> | undefined;
		if (
			!Array.isArray(triggers?.crons) ||
			triggers.crons.length !== 0 ||
			vars?.STATUS_MODE !== (name === "dev" ? "demo" : "test")
		)
			throw new Error(
				"Local environments must disable live probing and Cron triggers.",
			);
		const kv = env.kv_namespaces as Record<string, unknown>[] | undefined;
		if (
			!Array.isArray(kv) ||
			kv.length !== 1 ||
			kv[0]?.binding !== "STATUS_KV" ||
			kv[0].id !== `0000000000000000000000000000000${name === "dev" ? 4 : 5}`
		)
			throw new Error(
				"Local KV requires a dedicated binding and a local-only namespace ID.",
			);
	}
}

export function assertOwnedTest(root: string, parent: string, runId: string) {
	if (
		realpathSync(root) !== root ||
		dirname(root) !== realpathSync(parent) ||
		!basename(root).startsWith("hexly-test-") ||
		!lstatSync(join(root, "owner")).isFile() ||
		readFileSync(join(root, "owner"), "utf8") !== runId
	)
		throw new Error("Test directory ownership does not match.");
}

export function assertMarker(value: unknown, runId: string) {
	const marker =
		value && typeof value === "object" && !Array.isArray(value)
			? (value as Record<string, unknown>)
			: null;
	if (!marker) throw new Error("Missing test storage marker.");
	if (marker.env !== "test" || marker.run_id !== runId)
		throw new Error("Storage does not belong to this test run.");
}

export function assertTestCredentials(environment: NodeJS.ProcessEnv) {
	for (const [key, value] of Object.entries(environment))
		if (value && /^(CLOUDFLARE_|CF_|R2_|AWS_)/.test(key))
			throw new Error(`Production-capable environment is forbidden: ${key}`);
}

export async function stopProcessGroup(pid: number, timeout = 2000) {
	const alive = () => {
		try {
			process.kill(-pid, 0);
			return true;
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error;
			return false;
		}
	};
	for (const signal of ["SIGTERM", "SIGKILL"] as const) {
		try {
			process.kill(-pid, signal);
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error;
			return;
		}
		const deadline = Date.now() + timeout;
		while (alive() && Date.now() < deadline)
			await new Promise((accept) => setTimeout(accept, 25));
		if (!alive()) return;
	}
	throw new Error("Owned process group did not exit.");
}

if (import.meta.main) {
	assertLocalIsolation(JSON.parse(readFileSync("wrangler.jsonc", "utf8")));
	console.info(
		"Isolation: local KV, separate persistence directories, no production bindings or live probes.",
	);
}
