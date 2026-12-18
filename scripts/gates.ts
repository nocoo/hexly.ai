import { execFileSync, spawn } from "node:child_process";
import {
	cpSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";

import { stopProcessGroup } from "./isolation";

export interface Phase {
	label: string;
	command: string[];
	cwd?: string;
	timeout: number;
	env?: Record<string, string>;
}
export interface PushRef {
	localOid: string;
	remoteOid: string | null;
}
export class GateFailure extends Error {}

const zeroOid = /^0+$/;
const material =
	/\.(?:png|jpe?g|webp|avif|gif|ico|woff2?|ttf|otf|zip|pdf|pptx|mp3|wav|mp4|webm|mov|m4v|mkv|vtt)$/;
const budget = { commit: 60, push: 300 };

export function parsePushRefs(input: string): PushRef[] {
	const refs = new Map<string, PushRef>();
	for (const line of input.split("\n")) {
		const f = line.trim().split(/\s+/);
		if (f.length < 4) continue;
		const localOid = f[1] ?? "";
		if (!/^[0-9a-f]{40,64}$/.test(localOid) || zeroOid.test(localOid)) continue;
		const r = f[3] ?? "";
		const remoteOid =
			/^[0-9a-f]{40,64}$/.test(r) && !zeroOid.test(r) ? r : null;
		const existing = refs.get(localOid);
		if (!existing || (existing.remoteOid === null && remoteOid))
			refs.set(localOid, { localOid, remoteOid });
	}
	return [...refs.values()];
}

export const historyRange = (ref: PushRef) =>
	ref.remoteOid
		? `${ref.remoteOid}..${ref.localOid}`
		: `${ref.localOid} --not --remotes`;

export function capture(command: string[], cwd = process.cwd()): string {
	try {
		return execFileSync(command[0] ?? "", command.slice(1), {
			cwd,
			encoding: "utf8",
			stdio: ["ignore", "pipe", "pipe"],
		}).trim();
	} catch (error) {
		const e = error as { stderr?: string; message?: string };
		throw new GateFailure(
			`${command.join(" ")} failed: ${(e.stderr ?? e.message ?? "").trim()}`,
		);
	}
}

export async function runPhase(phase: Phase): Promise<void> {
	const started = performance.now();
	console.info(`Gate: ${phase.label} (timeout ${phase.timeout}s)`);
	await new Promise<void>((accept, reject) => {
		const child = spawn(phase.command[0] ?? "", phase.command.slice(1), {
			cwd: phase.cwd ?? process.cwd(),
			env: phase.env ?? process.env,
			stdio: ["ignore", "inherit", "inherit"],
			detached: true,
		});
		let timedOut = false;
		const timer = setTimeout(() => {
			timedOut = true;
			if (child.pid) void stopProcessGroup(child.pid).catch(() => {});
		}, phase.timeout * 1000);
		child.once("error", (err) => {
			clearTimeout(timer);
			reject(new GateFailure(`${phase.label} could not start: ${err.message}`));
		});
		child.once("exit", (code, signal) => {
			clearTimeout(timer);
			if (timedOut)
				return reject(
					new GateFailure(
						`${phase.label} exceeded its ${phase.timeout}s timeout`,
					),
				);
			if (code !== 0)
				return reject(
					new GateFailure(
						`${phase.label} failed (exit ${code ?? signal ?? "unknown"})`,
					),
				);
			accept();
		});
	});
	console.info(
		`Gate: ${phase.label} passed in ${((performance.now() - started) / 1000).toFixed(1)}s`,
	);
}

function gateEnv(snapshot: string): Record<string, string> {
	const env: Record<string, string> = {};
	for (const [key, value] of Object.entries(process.env)) {
		if (
			value !== undefined &&
			!/^GIT_(?:DIR|WORK_TREE|INDEX_FILE|PREFIX|OBJECT_DIRECTORY|ALTERNATE_OBJECT_DIRECTORIES)$/.test(
				key,
			)
		)
			env[key] = value;
	}
	return Object.assign(env, {
		CI: "true",
		PATH: `${join(snapshot, "node_modules/.bin")}:${process.env.PATH ?? ""}`,
		XDG_CACHE_HOME: join(snapshot, ".cache"),
		XDG_STATE_HOME: join(snapshot, ".cache"),
	});
}

export function assertToolchain(target: string): void {
	const manifest = JSON.parse(
		readFileSync(join(target, "package.json"), "utf8"),
	) as { packageManager?: string; engines?: Record<string, string> };
	const declared = /^bun@(\S+)$/.exec(manifest.packageManager ?? "")?.[1];
	if (!declared)
		throw new GateFailure(
			"package.json must declare packageManager bun@<version>.",
		);
	const installed = capture(["bun", "--version"]);
	const parts = declared.split(".");
	const compatible =
		installed === declared ||
		(parts.length < 3 && installed.startsWith(`${declared}.`)) ||
		installed.split(".").slice(0, 2).join(".") === parts.slice(0, 2).join(".");
	if (!compatible)
		throw new GateFailure(
			`Bun ${installed} does not match declared bun@${declared}.`,
		);
	const minimum = Number(
		/(\d+)/.exec(manifest.engines?.node ?? "")?.[1] ?? Number.NaN,
	);
	const major = Number(process.versions.node.split(".")[0]);
	if (!Number.isFinite(minimum) || major < minimum)
		throw new GateFailure(
			`Node ${process.versions.node} does not satisfy engines.node ${manifest.engines?.node ?? "(missing)"}.`,
		);
}

async function prepareDeps(repo: string, snapshot: string) {
	if (!existsSync(join(repo, "node_modules")))
		throw new GateFailure(
			"node_modules is required; run bun install --frozen-lockfile.",
		);
	const same = ["package.json", "bun.lock"].every(
		(p) =>
			existsSync(join(snapshot, p)) &&
			readFileSync(join(repo, p)).equals(readFileSync(join(snapshot, p))),
	);
	if (same) {
		mkdirSync(join(snapshot, "node_modules"), { recursive: true });
		for (const entry of readdirSync(join(repo, "node_modules"))) {
			if (!entry.startsWith("."))
				symlinkSync(
					join(repo, "node_modules", entry),
					join(snapshot, "node_modules", entry),
				);
		}
		symlinkSync(
			join(repo, "node_modules/.bin"),
			join(snapshot, "node_modules/.bin"),
		);
		for (const dir of [".cache", "node_modules/.vite"])
			mkdirSync(join(snapshot, dir), { recursive: true });
		return;
	}
	mkdirSync(join(snapshot, ".cache"), { recursive: true });
	await runPhase({
		label: "dependency install (isolated)",
		command: ["bun", "install", "--frozen-lockfile", "--ignore-scripts"],
		cwd: snapshot,
		timeout: 300,
		env: gateEnv(snapshot),
	});
}

function linkMaterials(repo: string, snapshot: string) {
	const files = capture(
		[
			"git",
			"ls-files",
			"--others",
			"--ignored",
			"--exclude-standard",
			"-z",
			"--",
			"public",
			"artwork",
			"src/fonts",
			"docs/screenshots",
		],
		repo,
	)
		.split("\0")
		.filter((p) => p && material.test(p));
	for (const p of files) {
		const target = join(snapshot, p);
		if (existsSync(target)) continue;
		mkdirSync(join(target, ".."), { recursive: true });
		symlinkSync(join(repo, p), target);
	}
}

async function runGate(group: string) {
	const repo = capture(["git", "rev-parse", "--show-toplevel"]);
	const started = performance.now();
	let stageStarted = started;
	const stagePhase = async (
		stage: keyof typeof budget,
		phase: Phase,
		cwd?: { cwd: string; env: Record<string, string> },
	) => {
		const left = Math.floor(
			budget[stage] - (performance.now() - stageStarted) / 1000,
		);
		if (left < 5)
			throw new GateFailure(
				`${phase.label} was not run: the ${budget[stage]}s stage budget is spent`,
			);
		await runPhase({
			...phase,
			timeout: Math.min(phase.timeout, left),
			label:
				phase.timeout > left
					? `${phase.label} (capped to ${left}s)`
					: phase.label,
			...(cwd ?? {}),
		});
	};
	const retainEvidence = (snapshot: string, revision: string) => {
		const dir = join(
			repo,
			".cloudflare/gate-evidence",
			`${new Date().toISOString().replace(/[:.]/g, "-")}-${revision.slice(0, 7)}`,
		);
		const kept: string[] = [];
		for (const name of [".test-results", "coverage"]) {
			const src = join(snapshot, name);
			if (!existsSync(src)) continue;
			cpSync(src, join(dir, name), { recursive: true });
			kept.push(name);
		}
		if (kept.length) console.error(`Gate: kept ${kept.join(", ")} at ${dir}`);
	};
	const withSnapshot = async (
		revision: string,
		create: () => string,
		run: (snapshot: string) => Promise<void>,
	) => {
		const snapshot = create();
		let failed = false;
		try {
			assertToolchain(snapshot);
			await prepareDeps(repo, snapshot);
			await run(snapshot);
		} catch (error) {
			failed = true;
			throw error;
		} finally {
			if (failed) retainEvidence(snapshot, revision);
			rmSync(snapshot, { recursive: true, force: true });
		}
	};

	if (group === "commit") {
		await stagePhase("commit", {
			label: "tracked materials",
			command: ["bun", "run", "assets:check-tracked"],
			timeout: 60,
		});
		await stagePhase("commit", {
			label: "staged secrets (G1)",
			command: [
				"gitleaks",
				"protect",
				"--staged",
				"--no-banner",
				"--redact",
				"--config",
				".gitleaks.toml",
			],
			timeout: 60,
		});
		await withSnapshot(
			"index",
			() => {
				const dir = mkdtempSync(join(tmpdir(), "hexly-index-"));
				capture(["git", "checkout-index", "--all", `--prefix=${dir}/`], repo);
				if (!existsSync(join(dir, "package.json")))
					throw new GateFailure("The Git index snapshot is empty.");
				return dir;
			},
			async (snapshot) => {
				const cwd = { cwd: snapshot, env: gateEnv(snapshot) };
				for (const phase of [
					{
						label: "purity guard",
						command: ["bun", "run", "check:purity"],
						timeout: 30,
					},
					{
						label: "types (S1)",
						command: ["bun", "run", "typecheck"],
						timeout: 120,
					},
					{
						label: "format (S2)",
						command: ["bun", "fmt", "--check", "--no-script"],
						timeout: 60,
					},
					{ label: "lint (S2)", command: ["bun", "run", "lint"], timeout: 60 },
					{
						label: "unit coverage (L1)",
						command: ["bun", "run", "test:coverage"],
						timeout: 120,
					},
				])
					await stagePhase("commit", phase, cwd);
			},
		);
	} else if (group === "push") {
		const refs = parsePushRefs(await new Response(Bun.stdin.stream()).text());
		if (!refs.length) {
			console.info("Gate: no pushed commit to verify (deleted refs only).");
			return;
		}
		for (const ref of refs) {
			stageStarted = performance.now();
			if (ref.remoteOid) {
				try {
					capture(
						["git", "rev-parse", "--verify", `${ref.remoteOid}^{commit}`],
						repo,
					);
				} catch {
					throw new GateFailure(
						`Cannot verify ${ref.localOid}: remote commit ${ref.remoteOid} is not available locally`,
					);
				}
			}
			const commits = Number(
				capture(
					["git", "rev-list", "--count", ...historyRange(ref).split(" ")],
					repo,
				),
			);
			if (!Number.isInteger(commits))
				throw new GateFailure(`Cannot count commits pushed by ${ref.localOid}`);
			await withSnapshot(
				ref.localOid,
				() => {
					const dir = mkdtempSync(join(tmpdir(), "hexly-push-"));
					const tar = join(dir, ".source.tar");
					capture(
						["git", "archive", "--format=tar", "--output", tar, ref.localOid],
						repo,
					);
					capture(["tar", "-xf", tar, "-C", dir]);
					if (!existsSync(join(dir, "package.json")))
						throw new GateFailure(
							`Commit ${ref.localOid} has no package.json.`,
						);
					return dir;
				},
				async (snapshot) => {
					linkMaterials(repo, snapshot);
					const cwd = {
						cwd: snapshot,
						env: { ...gateEnv(snapshot), RELEASE_REVISION: ref.localOid },
					};
					const phases: [
						Phase,
						{ cwd: string; env: Record<string, string> },
					][] = [
						[
							{
								label: "dependencies (G2)",
								command: [
									"osv-scanner",
									"scan",
									"source",
									"--lockfile",
									`${snapshot}/bun.lock`,
								],
								timeout: 120,
							},
							cwd,
						],
						[
							{
								label: "secrets in pushed tree (G1)",
								command: [
									"gitleaks",
									"dir",
									".",
									"--no-banner",
									"--redact",
									"--config",
									`${repo}/.gitleaks.toml`,
								],
								timeout: 120,
							},
							cwd,
						],
						...(commits > 0
							? [
									[
										{
											label: `secrets in ${commits} commit(s) (G1)`,
											command: [
												"gitleaks",
												"git",
												repo,
												"--log-opts",
												historyRange(ref),
												"--no-banner",
												"--redact",
												"--config",
												".gitleaks.toml",
											],
											timeout: 120,
										},
										{ cwd: repo, env: gateEnv(snapshot) },
									] as [Phase, { cwd: string; env: Record<string, string> }],
								]
							: []),
						[
							{
								label: "fixture bytes",
								command: ["bun", "run", "assets:prepare-test"],
								timeout: 120,
							},
							cwd,
						],
						[
							{
								label: "isolation",
								command: ["bun", "run", "check:isolation"],
								timeout: 30,
							},
							cwd,
						],
						[
							{
								label: "build (B1)",
								command: ["bun", "run", "build"],
								timeout: 120,
							},
							cwd,
						],
						[
							{
								label: "deploy dry run (P1)",
								command: ["bun", "run", "deploy:check"],
								timeout: 120,
							},
							cwd,
						],
						[
							{
								label: "integration (L3)",
								command: [
									"bunx",
									"playwright",
									"test",
									"--config",
									"playwright.http.config.ts",
								],
								timeout: 180,
							},
							cwd,
						],
						[
							{
								label: "e2e (L4)",
								command: ["bunx", "playwright", "test"],
								timeout: 240,
							},
							cwd,
						],
					];
					for (const [phase, ctx] of phases)
						await stagePhase("push", phase, ctx);
				},
			);
		}
	} else {
		throw new GateFailure("Expected gate: commit or push.");
	}
	console.info(
		`Gate: ${group} passed in ${((performance.now() - started) / 1000).toFixed(1)}s`,
	);
}

if (import.meta.main) {
	try {
		await runGate(process.argv[2] ?? "");
	} catch (error) {
		if (error instanceof GateFailure) {
			console.error(`Gate failed: ${error.message}`);
			process.exit(1);
		}
		throw error;
	}
}
