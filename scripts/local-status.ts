import { type ChildProcess, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { copyFile, link, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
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
import { filesIn, pool, readInventory } from "./asset-storage";
import {
	assertLocalIsolation,
	assertMarker,
	assertOwnedTest,
	assertTestCredentials,
	stopProcessGroup,
} from "./isolation";

const profiles = {
	dev: { env: "dev", port: 37048, inspector: 38048 },
	preview: { env: "dev", port: 37048, inspector: 38048 },
	http: { env: "test", port: 17048, inspector: 18048 },
	browser: { env: "test", port: 27048, inspector: 28048 },
} as const;

const wranglerJs = "node_modules/wrangler/bin/wrangler.js";

async function localAssets(profile: string, dir: string, owned = false) {
	if (owned) await mkdir(dir);
	else await rm(dir, { recursive: true, force: true });
	const inv =
		profile === "browser" ? [] : readInventory().files.filter((f) => f.path);
	const files = [
		...filesIn("dist").map((s) => ({ s, p: s.slice(4) })),
		...inv.map((f) => ({ s: f.source, p: f.path ?? "" })),
		...inv.map((f) => ({ s: f.source, p: `/${f.key}` })),
	];
	await pool(
		[...new Set(files.map(({ p }) => dirname(`${dir}${p}`)))],
		async (d) => void (await mkdir(d, { recursive: true })),
		32,
	);
	await pool(
		files,
		async ({ s, p }) => {
			const target = `${dir}${p}`;
			if (existsSync(target)) return;
			try {
				await link(s, target);
			} catch {
				await copyFile(s, target);
			}
		},
		64,
	);
	return dir;
}

export function buildDemoStore(now = Date.now()) {
	const lastSlot = Math.floor((now - 10_000) / CHECK_INTERVAL) * CHECK_INTERVAL;
	const samples = RETENTION / CHECK_INTERVAL;
	const checks: CheckResult[] = [];
	for (const [idx, target] of statusTargets(readProjects()).entries()) {
		if (target.id === "pew-game") continue;
		for (let i = 0; i < samples; i++) {
			if (target.id === "giraffe" && i < 4) continue;
			if (idx % 5 === 0 && i >= 280 && i <= 310) continue;
			let status: CheckStatus = "operational";
			if (target.id === "gaga") status = "unconfigured";
			else if (target.id === "pew" && i < 12) status = "down";
			else if (target.id === "bogo" && i < 7) status = "degraded";
			else if (idx % 4 === 0 && i >= 36 + idx * 17 && i <= 42 + idx * 17)
				status = "down";
			else if (idx % 3 === 0 && i >= 1400 && i <= 1420) status = "degraded";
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
						: 80 + ((idx * 47) % 280) + ((i * 13) % 64),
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

async function seed(
	env: string,
	dir: string,
	exec: (args: string[]) => Promise<unknown>,
) {
	const file = `${dir}/status-demo.json`;
	await writeFile(file, JSON.stringify(buildDemoStore()));
	await exec([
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
		dir,
		"--path",
		file,
	]);
}

async function runTestStatus(profile: "http" | "browser") {
	assertTestCredentials(process.env);
	const source = JSON.parse(readFileSync("wrangler.jsonc", "utf8"));
	assertLocalIsolation(source);
	const checkout = realpathSync(process.cwd());
	const parent = realpathSync(tmpdir());
	const runId = randomUUID();
	const root = mkdtempSync(join(parent, "hexly-test-"));
	const controller = new AbortController();
	const interrupt = () => controller.abort();
	process.once("SIGINT", interrupt);
	process.once("SIGTERM", interrupt);
	const owned = () => assertOwnedTest(root, parent, runId);
	const dir = join(root, "persist");
	const config = join(root, "wrangler.json");
	const env = Object.assign(
		Object.fromEntries(
			Object.entries(process.env).filter(([k]) =>
				["PATH", "HOME", "TMPDIR", "LANG", "LC_ALL", "SystemRoot"].includes(k),
			),
		),
		{
			CI: "true",
			WRANGLER_SEND_METRICS: "false",
			CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV: "false",
			XDG_CONFIG_HOME: join(root, "config"),
			CHOKIDAR_USEPOLLING: "1",
			CHOKIDAR_INTERVAL: "1000",
		},
	);
	const wrangler = join(checkout, wranglerJs);
	const run = async (args: string[], cleanup = false) => {
		owned();
		if (!cleanup) controller.signal.throwIfAborted();
		const proc = Bun.spawn(["node", wrangler, ...args, "--config", config], {
			cwd: root,
			env,
			stdout: "pipe",
			stderr: "inherit",
		});
		const out = await new Response(proc.stdout).text();
		if ((await proc.exited) !== 0)
			throw new Error(`Local command failed: ${out}`);
		return out;
	};
	const kvArgs = [
		"--binding",
		"STATUS_KV",
		"--env",
		"test",
		"--local",
		"--persist-to",
		dir,
	];
	const verifyMarker = async (cleanup = false) =>
		assertMarker(
			JSON.parse(
				(
					await run(["kv", "key", "get", "_test_marker", ...kvArgs], cleanup)
				).trim(),
			),
			runId,
		);
	let child: ChildProcess | undefined;
	let marked = false;
	let failure: unknown;
	try {
		writeFileSync(join(root, "owner"), runId, { mode: 0o600, flag: "wx" });
		owned();
		mkdirSync(dir, { recursive: true });
		const assetsDir =
			profile === "browser"
				? resolve(checkout, "dist")
				: await localAssets(profile, join(root, "assets"), true);
		writeFileSync(
			config,
			JSON.stringify({
				name: "hexly-ai-test",
				main: resolve(checkout, source.main),
				compatibility_date: source.compatibility_date,
				compatibility_flags: source.compatibility_flags,
				assets: { ...source.assets, directory: assetsDir },
				workers_dev: false,
				routes: [],
				triggers: { crons: [] },
				env: { test: { ...source.env.test } },
			}),
			{ mode: 0o600, flag: "wx" },
		);
		await run([
			"kv",
			"key",
			"put",
			"_test_marker",
			JSON.stringify({ env: "test", run_id: runId }),
			...kvArgs,
		]);
		await verifyMarker();
		marked = true;
		await seed("test", dir, (args) => run(args));
		await verifyMarker();
		controller.signal.throwIfAborted();
		const { port, inspector } = profiles[profile];
		child = spawn(
			"node",
			[
				wrangler,
				"dev",
				"--config",
				config,
				"--env",
				"test",
				"--local",
				"--ip",
				"127.0.0.1",
				"--port",
				String(port),
				"--inspector-port",
				String(inspector),
				"--persist-to",
				dir,
				"--test-scheduled",
			],
			{ cwd: root, env, stdio: "inherit", detached: true },
		);
		console.info(`Owned ${profile} state: ${root}; run ${runId}`);
		await new Promise<void>((accept, reject) => {
			child?.once("error", reject);
			child?.once("exit", (code) =>
				code === 0
					? accept()
					: reject(new Error(`Local Worker exited: ${code}`)),
			);
			controller.signal.addEventListener("abort", () => accept(), {
				once: true,
			});
		});
	} catch (err) {
		failure = err;
	} finally {
		process.removeListener("SIGINT", interrupt);
		process.removeListener("SIGTERM", interrupt);
		let stopped = true;
		try {
			if (child?.pid) await stopProcessGroup(child.pid, 1500);
		} catch (err) {
			failure ??= err;
			stopped = false;
		}
		if (marked && stopped) {
			try {
				await verifyMarker(true);
				owned();
				if (!failure) rmSync(root, { recursive: true });
			} catch (err) {
				failure ??= err;
			}
		}
		if (failure || !marked || !stopped)
			console.error(`Test state retained for inspection: ${root}`);
	}
	if (failure) throw failure;
}

async function runDevOrPreview(profile: "dev" | "preview") {
	if (profile === "dev") {
		const build = Bun.spawn(["bun", "run", "build"], {
			stdout: "inherit",
			stderr: "inherit",
		});
		if ((await build.exited) !== 0) process.exit(1);
	}
	const { env, port, inspector } = profiles[profile];
	const dir = `.wrangler/${profile}`;
	const assetsDir =
		profile === "dev"
			? "dist"
			: await localAssets(profile, `.wrangler/${profile}-assets`);
	await mkdir(dir, { recursive: true });
	const runWrangler = async (args: string[]) => {
		const proc = Bun.spawn(["node", wranglerJs, ...args], {
			stdout: "pipe",
			stderr: "inherit",
			env: { ...process.env, CI: "true", WRANGLER_SEND_METRICS: "false" },
		});
		const out = await new Response(proc.stdout).text();
		if ((await proc.exited) !== 0) throw new Error(out);
	};
	await seed(env, dir, runWrangler);
	console.info(
		`Local KV ready (${dir}); seven days of demo data, no live probes.`,
	);
	const worker = Bun.spawn(
		[
			"node",
			wranglerJs,
			"dev",
			"--env",
			env,
			"--local",
			"--assets",
			assetsDir,
			"--ip",
			"127.0.0.1",
			"--port",
			String(port),
			"--inspector-port",
			String(inspector),
			"--persist-to",
			dir,
			"--test-scheduled",
		],
		{
			stdout: "inherit",
			stderr: "inherit",
			env: { ...process.env, WRANGLER_SEND_METRICS: "false" },
		},
	);
	const timer = setInterval(
		() => void seed(env, dir, runWrangler).catch(console.error),
		CHECK_INTERVAL,
	);
	void worker.exited.then(() => clearInterval(timer));
	const vite =
		profile === "dev"
			? Bun.spawn(["bunx", "vite"], { stdout: "inherit", stderr: "inherit" })
			: undefined;
	const stop = () => {
		worker.kill();
		vite?.kill();
	};
	for (const s of ["SIGINT", "SIGTERM"] as const) process.on(s, stop);
	const code = vite
		? await Promise.race([worker.exited, vite.exited])
		: await worker.exited;
	stop();
	process.exit(code);
}

if (import.meta.main) {
	const profile = process.argv[2] ?? "preview";
	if (!(profile in profiles))
		throw new Error("Expected dev, preview, http, or browser.");
	if (profile === "http" || profile === "browser") await runTestStatus(profile);
	else await runDevOrPreview(profile as "dev" | "preview");
}
