import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import cloudflareConfig from "../cloudflare.config";

export type LocalModeConfigs = Record<"dev" | "test", Record<string, unknown>>;

export function loadLocalConfigs(): LocalModeConfigs {
	const evaluate =
		typeof cloudflareConfig === "function"
			? cloudflareConfig
			: () => cloudflareConfig;
	return {
		dev: evaluate({ mode: "dev", isPreview: false }) as Record<string, unknown>,
		test: evaluate({ mode: "test", isPreview: false }) as Record<
			string,
			unknown
		>,
	};
}

export function assertLocalIsolation(configs: LocalModeConfigs): void {
	for (const name of ["dev", "test"] as const) {
		const entry = configs?.[name] as
			| { worker?: Record<string, unknown> }
			| undefined;
		const worker = entry?.worker;
		if (
			/"(?:r2|d1|service|durableObject|remote)"/.test(
				JSON.stringify(worker ?? {}),
			)
		)
			throw new Error(
				"Local tests must not bind remote resources or unreviewed storage.",
			);
		if (worker?.entrypoint !== "worker/gateway.ts")
			throw new Error("Only the reviewed gateway may run in local tests.");
		if (worker.name !== `hexly-ai-${name}` || worker.workersDev !== false)
			throw new Error(
				`The ${name} environment must be isolated as hexly-ai-${name}.`,
			);
		if (
			(worker.domains !== undefined &&
				(!Array.isArray(worker.domains) || worker.domains.length !== 0)) ||
			(worker.routes !== undefined &&
				(!Array.isArray(worker.routes) || worker.routes.length !== 0))
		)
			throw new Error("Local environments must not have production routes.");
		if (
			worker.triggers !== undefined &&
			(!Array.isArray(worker.triggers) || worker.triggers.length !== 0)
		)
			throw new Error(
				"Local environments must disable live probing and Cron triggers.",
			);
		const env = worker.env as
			| Record<string, Record<string, unknown>>
			| undefined;
		const statusMode = env?.STATUS_MODE;
		if (
			statusMode?.type !== "text" ||
			statusMode.value !== (name === "dev" ? "demo" : "test")
		)
			throw new Error(
				"Local environments must disable live probing and Cron triggers.",
			);
		const kvEntries = Object.entries(env ?? {}).filter(
			([, binding]) => binding?.type === "kv",
		);
		if (
			kvEntries.length !== 1 ||
			kvEntries[0]?.[0] !== "STATUS_KV" ||
			kvEntries[0]?.[1]?.id !==
				`0000000000000000000000000000000${name === "dev" ? 4 : 5}`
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
	assertLocalIsolation(loadLocalConfigs());
	console.info(
		"Isolation: local KV, separate persistence directories, no production bindings or live probes.",
	);
}
