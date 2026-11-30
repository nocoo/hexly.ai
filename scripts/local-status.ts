import { mkdir, writeFile } from "node:fs/promises";
import { readProjects } from "../src/data/read-projects";
import {
	CHECK_INTERVAL,
	type CheckResult,
	type CheckStatus,
	mergeChecksIntoStore,
	RETENTION,
	STATUS_STATE_KEY,
	statusTargets,
} from "../src/model/status";
import { localAssets } from "./local-assets";

const profiles = {
	dev: { env: "dev", port: 37048, inspector: 38048 },
	preview: { env: "dev", port: 37048, inspector: 38048 },
	http: { env: "test", port: 17048, inspector: 18048 },
	browser: { env: "test", port: 27048, inspector: 28048 },
} as const;

type LocalProfile = keyof typeof profiles;
const wrangler = ["node", "node_modules/wrangler/bin/wrangler.js"];

async function execute(args: string[]) {
	const child = Bun.spawn([...wrangler, ...args], {
		stdout: "pipe",
		stderr: "inherit",
		env: { ...process.env, CI: "true", WRANGLER_SEND_METRICS: "false" },
	});
	const output = await new Response(child.stdout).text();
	if ((await child.exited) !== 0) throw new Error(output);
}

export function buildDemoStore(now = Date.now()) {
	const lastSlot = Math.floor((now - 10_000) / CHECK_INTERVAL) * CHECK_INTERVAL;
	const samples = RETENTION / CHECK_INTERVAL;
	const checks: CheckResult[] = [];
	const targets = statusTargets(readProjects());
	for (const [index, target] of targets.entries()) {
		// A never-sampled service, a stale service, and gaps are intentional fixtures.
		if (target.id === "pew-game") continue;
		for (let i = 0; i < samples; i++) {
			if (target.id === "giraffe" && i < 4) continue;
			if (index % 5 === 0 && i >= 280 && i <= 310) continue;
			let status: CheckStatus = "operational";
			if (target.id === "gaga") status = "unconfigured";
			else if (target.id === "pew" && i < 12) status = "down";
			else if (target.id === "bogo" && i < 7) status = "degraded";
			else if (index % 4 === 0 && i >= 36 + index * 17 && i <= 42 + index * 17)
				status = "down";
			else if (index % 3 === 0 && i >= 1400 && i <= 1420) status = "degraded";
			const slot = lastSlot - i * CHECK_INTERVAL;
			checks.push({
				id: target.id,
				endpoint: target.endpoint,
				slot,
				checkedAt: slot + 1000,
				status,
				httpStatus:
					status === "down" ? 503 : status === "unconfigured" ? 404 : 200,
				latencyMs:
					status === "degraded"
						? 1600
						: 80 + ((index * 47) % 280) + ((i * 13) % 64),
				error:
					status === "down"
						? "http_error"
						: status === "unconfigured"
							? "not_found"
							: status === "degraded"
								? "reported_degraded"
								: null,
				version: "demo.1.0",
			});
		}
	}
	return mergeChecksIntoStore(
		{ version: 1, updatedAt: now, services: {} },
		checks,
		now,
	);
}

export async function seed(
	env: string,
	directory: string,
	executeCommand = execute,
) {
	const file = `${directory}/status-demo.json`;
	await writeFile(file, JSON.stringify(buildDemoStore()));
	await executeCommand([
		"kv",
		"key",
		"put",
		STATUS_STATE_KEY,
		"--binding",
		"STATUS_KV",
		"--env",
		env,
		"--local",
		"--persist-to",
		directory,
		"--path",
		file,
	]);
}

export async function startLocalStatus(profile: LocalProfile) {
	if (profile === "http" || profile === "browser")
		throw new Error("Test profiles require the owned test runner.");
	const { env, port, inspector } = profiles[profile];
	const directory = `.wrangler/${profile}`;
	// Vite serves development pages/material URLs; its Worker only needs the small build and KV.
	const assetsDirectory =
		profile === "dev" ? "dist" : await localAssets(profile);
	await mkdir(directory, { recursive: true });
	await seed(env, directory);
	console.info(
		`Local KV ready (${directory}); seven days of demo data, no live probes.`,
	);
	const child = Bun.spawn(
		[
			...wrangler,
			"dev",
			"--env",
			env,
			"--local",
			"--assets",
			assetsDirectory,
			"--ip",
			"127.0.0.1",
			"--port",
			String(port),
			"--inspector-port",
			String(inspector),
			"--persist-to",
			directory,
			"--test-scheduled",
		],
		{
			stdout: "inherit",
			stderr: "inherit",
			env: {
				...process.env,
				WRANGLER_SEND_METRICS: "false",
				// Large immutable test fixtures exhaust macOS native watcher handles.
			},
		},
	);
	if (env === "dev") {
		// Keep the local preview useful during long design sessions. Tests remain fixed.
		const timer = setInterval(() => {
			void seed(env, directory).catch(console.error);
		}, CHECK_INTERVAL);
		void child.exited.then(() => clearInterval(timer));
	}
	return child;
}

if (import.meta.main) {
	const profile = process.argv[2] ?? "preview";
	if (!(profile in profiles))
		throw new Error("Expected dev, preview, http, or browser.");
	if (profile === "http" || profile === "browser") {
		const { runTestStatus } = await import("./test-status");
		await runTestStatus(profile);
		process.exit(0);
	}
	const child = await startLocalStatus(profile as LocalProfile);
	for (const signal of ["SIGINT", "SIGTERM"] as const)
		process.on(signal, () => child.kill(signal));
	process.exit(await child.exited);
}
