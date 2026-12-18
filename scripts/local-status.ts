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
import { copyFile, link, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

import { Miniflare } from "miniflare";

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
	loadLocalConfigs,
} from "./isolation";

const profiles = {
	dev: { env: "dev", port: 37048, inspector: 38048 },
	preview: { env: "dev", port: 37048, inspector: 38048 },
	http: { env: "test", port: 17048, inspector: 18048 },
	browser: { env: "test", port: 27048, inspector: 28048 },
} as const;

const WORKER_OUTPUT_DIR = ".cloudflare/output/v1/workers/default";
const WORKER_BUNDLE = `${WORKER_OUTPUT_DIR}/bundle/index.js`;
const WORKER_ASSETS = `${WORKER_OUTPUT_DIR}/assets`;

async function localAssets(profile: string, dir: string, owned = false) {
	if (owned) await mkdir(dir);
	else await rm(dir, { recursive: true, force: true });
	const inv =
		profile === "browser" ? [] : readInventory().files.filter((f) => f.path);
	const files = [
		...filesIn(WORKER_ASSETS).map((s) => ({
			s,
			p: s.slice(WORKER_ASSETS.length),
		})),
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

function createWorkerInstance(opts: {
	scriptPath: string;
	assetsDir: string;
	persistDir: string;
	port: number;
	inspector: number;
	mode: "demo" | "test";
	kvId: string;
	compatibilityDate: string;
	compatibilityFlags: string[];
}) {
	return new Miniflare({
		host: "127.0.0.1",
		port: opts.port,
		inspectorPort: opts.inspector,
		resourcePersistencePath: opts.persistDir,
		workers: [
			{
				config: {
					name: "hexly-ai",
					compatibilityDate: opts.compatibilityDate,
					compatibilityFlags: opts.compatibilityFlags,
					manifest: {
						mainModule: "index.js",
						modules: {
							"index.js": {
								type: "esm",
								contents: readFileSync(opts.scriptPath, "utf8"),
							},
						},
					},
					env: {
						STATUS_MODE: { type: "text", value: opts.mode },
						STATUS_KV: { type: "kv", id: opts.kvId },
						ASSETS: { type: "assets" },
					},
					assets: {
						directory: opts.assetsDir,
						hasUserWorker: true,
						htmlHandling: "auto-trailing-slash",
						notFoundHandling: "single-page-application",
						runWorkerFirst: true,
					},
				},
			},
		],
	});
}

async function runTestStatus(profile: "http" | "browser") {
	assertTestCredentials(process.env);
	const configs = loadLocalConfigs();
	assertLocalIsolation(configs);
	const testWorker = configs.test.worker as {
		compatibilityDate: string;
		compatibilityFlags: string[];
		env: { STATUS_KV: { id: string } };
	};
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
	let mf: Miniflare | undefined;
	let marked = false;
	let failure: unknown;
	try {
		writeFileSync(join(root, "owner"), runId, { mode: 0o600, flag: "wx" });
		owned();
		mkdirSync(dir, { recursive: true });
		const assetsDir =
			profile === "browser"
				? resolve(checkout, WORKER_ASSETS)
				: await localAssets(profile, join(root, "assets"), true);
		const { port, inspector } = profiles[profile];
		mf = createWorkerInstance({
			scriptPath: resolve(checkout, WORKER_BUNDLE),
			assetsDir,
			persistDir: dir,
			port,
			inspector,
			mode: "test",
			kvId: testWorker.env.STATUS_KV.id,
			compatibilityDate: testWorker.compatibilityDate,
			compatibilityFlags: testWorker.compatibilityFlags,
		});
		const kv = await mf.getKVNamespace("STATUS_KV");
		const verifyMarker = async () =>
			assertMarker(await kv.get("_test_marker", "json"), runId);
		await kv.put(
			"_test_marker",
			JSON.stringify({ env: "test", run_id: runId }),
		);
		await verifyMarker();
		marked = true;
		await kv.put(STATUS_STATE_KEY, JSON.stringify(buildDemoStore()));
		await verifyMarker();
		controller.signal.throwIfAborted();
		await mf.ready;
		console.info(`Owned ${profile} state: ${root}; run ${runId}`);
		await new Promise<void>((accept) => {
			if (controller.signal.aborted) return accept();
			controller.signal.addEventListener("abort", () => accept(), {
				once: true,
			});
		});
		await verifyMarker();
	} catch (err) {
		failure = err;
	} finally {
		process.removeListener("SIGINT", interrupt);
		process.removeListener("SIGTERM", interrupt);
		let stopped = true;
		try {
			await mf?.dispose();
		} catch (err) {
			failure ??= err;
			stopped = false;
		}
		if (marked && stopped) {
			try {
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
	const configs = loadLocalConfigs();
	assertLocalIsolation(configs);
	const devWorker = configs.dev.worker as {
		compatibilityDate: string;
		compatibilityFlags: string[];
		env: { STATUS_KV: { id: string } };
	};
	const { port, inspector } = profiles[profile];
	const dir = `.cloudflare/state/${profile}`;
	const assetsDir =
		profile === "dev"
			? resolve(WORKER_ASSETS)
			: await localAssets(profile, `.cloudflare/state/${profile}-assets`);
	await mkdir(dir, { recursive: true });
	const mf = createWorkerInstance({
		scriptPath: resolve(WORKER_BUNDLE),
		assetsDir,
		persistDir: resolve(dir),
		port,
		inspector,
		mode: "demo",
		kvId: devWorker.env.STATUS_KV.id,
		compatibilityDate: devWorker.compatibilityDate,
		compatibilityFlags: devWorker.compatibilityFlags,
	});
	const kv = await mf.getKVNamespace("STATUS_KV");
	const seedKv = () =>
		kv.put(STATUS_STATE_KEY, JSON.stringify(buildDemoStore()));
	await seedKv();
	await mf.ready;
	console.info(
		`Local KV ready (${dir}); seven days of demo data, no live probes.`,
	);
	const timer = setInterval(
		() => void seedKv().catch(console.error),
		CHECK_INTERVAL,
	);
	const vite =
		profile === "dev"
			? Bun.spawn(["bunx", "vite"], { stdout: "inherit", stderr: "inherit" })
			: undefined;
	const controller = new AbortController();
	const stop = () => {
		clearInterval(timer);
		vite?.kill();
		controller.abort();
	};
	for (const s of ["SIGINT", "SIGTERM"] as const) process.once(s, stop);
	const code = vite
		? await vite.exited
		: await new Promise<number>((accept) => {
				if (controller.signal.aborted) return accept(0);
				controller.signal.addEventListener("abort", () => accept(0), {
					once: true,
				});
			});
	clearInterval(timer);
	vite?.kill();
	await mf.dispose();
	process.exit(code);
}

if (import.meta.main) {
	const profile = process.argv[2] ?? "preview";
	if (!(profile in profiles))
		throw new Error("Expected dev, preview, http, or browser.");
	if (profile === "http" || profile === "browser") await runTestStatus(profile);
	else await runDevOrPreview(profile as "dev" | "preview");
}
