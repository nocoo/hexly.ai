import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export type Bump = "patch" | "minor" | "major";
export interface PipelineRun {
	databaseId: number;
	headSha: string;
	event: string;
}
export interface PipelineJob {
	name: string;
	conclusion: string;
}

export const pipelineRunFor = (runs: PipelineRun[], rev: string) =>
	runs.find((r) => r.headSha === rev && r.event === "push")?.databaseId;

export const hasSuccessfulReleaseJobs = (jobs: PipelineJob[]) =>
	["quality / Z1: Gate", "deploy / Deploy Worker"].every((name) =>
		jobs.some((j) => j.name === name && j.conclusion === "success"),
	);

export function parseVersion(value: string): [number, number, number] {
	if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(value))
		throw new Error(`Expected an X.Y.Z version, received: ${value}`);
	const parts = value.split(".").map(Number);
	if (!parts.every(Number.isSafeInteger))
		throw new Error("Version components must be safe integers.");
	return parts as [number, number, number];
}

export function releaseOptions(args: string[]) {
	const pos = args.filter((a) => a !== "--" && a !== "--dry-run");
	if (pos.length > 1)
		throw new Error("Pass only one bump type or explicit version.");
	const requested = pos[0];
	if (requested && !["patch", "minor", "major"].includes(requested))
		parseVersion(requested);
	return { requested, dryRun: args.includes("--dry-run") };
}

export function chooseVersion({
	current,
	requested,
	previous,
	changedLines,
	now,
}: {
	current: string;
	requested?: string;
	previous: { version: string; releasedAt: number } | null;
	changedLines: number;
	now: number;
}): string {
	const parts = parseVersion(current);
	if (requested && !["patch", "minor", "major"].includes(requested)) {
		const next = parseVersion(requested);
		for (const i of [0, 1, 2] as const) {
			if (next[i] > parts[i]) break;
			if (next[i] < parts[i])
				throw new Error("A release cannot lower the package version.");
		}
		return requested;
	}
	if (!requested && (!previous || previous.version !== current)) return current;
	const bump =
		requested ??
		(previous && (now - previous.releasedAt > 259_200_000 || changedLines > 500)
			? "minor"
			: "patch");
	if (bump === "major") return `${parts[0] + 1}.0.0`;
	if (bump === "minor") return `${parts[0]}.${parts[1] + 1}.0`;
	return `${parts[0]}.${parts[1]}.${parts[2] + 1}`;
}

export function releaseNotes(commits: { hash: string; subject: string }[]) {
	const groups = new Map<string, string[]>();
	const heads: Record<string, string> = {
		feat: "Features",
		fix: "Fixes",
		docs: "Documentation",
		test: "Tests",
	};
	for (const { hash, subject } of commits) {
		if (/^chore: release v?\d+\.\d+\.\d+$/.test(subject)) continue;
		const m = subject.match(/^(\w+)(?:\([^)]*\))?!?: (.+)$/);
		const head = heads[m?.[1] ?? ""] ?? "Maintenance";
		groups.set(head, [
			...(groups.get(head) ?? []),
			`- ${m?.[2] ?? subject} ([${hash.slice(0, 7)}](https://github.com/nocoo/hexly.ai/commit/${hash}))`,
		]);
	}
	return (
		[...groups]
			.map(([h, items]) => `### ${h}\n\n${items.join("\n")}`)
			.join("\n\n") || "- Initial release."
	);
}

export function updateChangelog(
	existing: string,
	version: string,
	date: string,
	notes: string,
) {
	const sections = existing.trim().split(/(?=^## )/m);
	const preamble = sections[0]?.startsWith("# ")
		? sections.shift()?.trim()
		: "# Changelog";
	return `${[
		preamble,
		`## [${version}] - ${date}\n\n${notes}`,
		...sections
			.filter((s) => !s.startsWith(`## [${version}]`))
			.map((s) => s.trim())
			.filter(Boolean),
	].join("\n\n")}\n`;
}

async function main() {
	const repo = "nocoo/hexly.ai";
	const opts = releaseOptions(process.argv.slice(2));
	const env = { ...process.env };
	if (env.GH_CONFIG_DIR && !existsSync(env.GH_CONFIG_DIR))
		delete env.GH_CONFIG_DIR;
	const out = async (...cmd: string[]) => {
		const p = Bun.spawn(cmd, { stdout: "pipe", stderr: "pipe", env });
		const [stdout, stderr, code] = await Promise.all([
			new Response(p.stdout).text(),
			new Response(p.stderr).text(),
			p.exited,
		]);
		if (code !== 0) throw new Error(`${cmd[0]} failed: ${stderr.trim()}`);
		return stdout.trim();
	};
	const run = async (...cmd: string[]) => {
		const code = await Bun.spawn(cmd, {
			stdout: "inherit",
			stderr: "inherit",
			env,
		}).exited;
		if (code !== 0) throw new Error(`${cmd.join(" ")} failed (${code}).`);
	};
	if ((await out("git", "branch", "--show-current")) !== "main")
		throw new Error("Release from main.");
	if (await out("git", "status", "--porcelain"))
		throw new Error(
			"Commit the working tree before releasing or previewing a release.",
		);
	if (!opts.dryRun) {
		const origin = await out("git", "remote", "get-url", "origin");
		if (
			!/^((https:\/\/github\.com\/)|(git@github\.com:))nocoo\/hexly\.ai(?:\.git)?$/.test(
				origin,
			)
		)
			throw new Error("The origin must be nocoo/hexly.ai.");
		await run("gh", "auth", "status");
		await run("git", "fetch", "origin", "main", "--no-tags");
		await run("git", "merge-base", "--is-ancestor", "origin/main", "HEAD");
	}
	const manifest = JSON.parse(await readFile("package.json", "utf8"));
	const prevTag = (
		await out("git", "tag", "--merged", "HEAD", "--sort=-version:refname")
	)
		.split("\n")
		.find((t) => /^v\d+\.\d+\.\d+$/.test(t));
	const previous = prevTag
		? {
				version: prevTag.slice(1),
				releasedAt: Date.parse(
					(await out(
						"git",
						"for-each-ref",
						"--format=%(taggerdate:iso8601-strict)",
						`refs/tags/${prevTag}`,
					)) || (await out("git", "log", "-1", "--format=%cI", prevTag)),
				),
			}
		: null;
	const changedLines = prevTag
		? (await out("git", "diff", "--numstat", `${prevTag}..HEAD`))
				.split("\n")
				.reduce((n, l) => {
					const [a, r] = l.split("\t");
					return n + (Number(a) || 0) + (Number(r) || 0);
				}, 0)
		: 0;
	const version = chooseVersion({
		current: manifest.version,
		requested: opts.requested,
		previous,
		changedLines,
		now: Date.now(),
	});
	const tag = `v${version}`;
	if (
		(await out("git", "tag", "--list", tag)) ||
		(!opts.dryRun &&
			(await out("git", "ls-remote", "--tags", "origin", `refs/tags/${tag}`)))
	)
		throw new Error(
			`${tag} already exists; published tags are never overwritten.`,
		);
	const commits = (
		await out(
			"git",
			"log",
			"--reverse",
			"--format=%H%x09%s",
			prevTag ? `${prevTag}..HEAD` : "HEAD",
		)
	)
		.split("\n")
		.filter(Boolean)
		.map((l) => {
			const [hash = "", ...s] = l.split("\t");
			return { hash, subject: s.join("\t") };
		});
	const notes = releaseNotes(commits);
	console.info(
		`Release ${manifest.version} → ${version}; ${commits.length} commits since ${prevTag ?? "repository creation"}.`,
	);
	if (opts.dryRun) {
		console.info(
			`${notes}\n\nDry run: no files, refs, or remote resources changed.`,
		);
		return;
	}
	manifest.version = version;
	await writeFile("package.json", `${JSON.stringify(manifest, null, "\t")}\n`);
	const changelog = Bun.file("CHANGELOG.md");
	await writeFile(
		"CHANGELOG.md",
		updateChangelog(
			(await changelog.exists()) ? await changelog.text() : "",
			version,
			new Date().toISOString().slice(0, 10),
			notes,
		),
	);
	await run("bun", "install", "--lockfile-only", "--frozen-lockfile");
	await run("git", "add", "--", "package.json", "bun.lock", "CHANGELOG.md");
	if (await out("git", "diff", "--cached", "--name-only"))
		await run("git", "commit", "-m", `chore: release ${tag}`);
	const rev = await out("git", "rev-parse", "HEAD");
	await run("git", "push", "origin", "main");
	let runId: number | undefined;
	for (let i = 0; i < 18 && !runId; i++) {
		const runs: PipelineRun[] = JSON.parse(
			await out(
				"gh",
				"run",
				"list",
				"--repo",
				repo,
				"--workflow",
				"pipeline.yml",
				"--commit",
				rev,
				"--event",
				"push",
				"--json",
				"databaseId,headSha,event",
				"--limit",
				"10",
			),
		);
		runId = pipelineRunFor(runs, rev);
		if (!runId) await Bun.sleep(10_000);
	}
	if (!runId)
		throw new Error(`No pipeline run found for ${rev}. No tag was created.`);
	await run(
		"gh",
		"run",
		"watch",
		String(runId),
		"--repo",
		repo,
		"--exit-status",
		"--interval",
		"10",
	);
	const wf: { jobs: PipelineJob[]; url: string } = JSON.parse(
		await out(
			"gh",
			"run",
			"view",
			String(runId),
			"--repo",
			repo,
			"--json",
			"jobs,url",
		),
	);
	if (!hasSuccessfulReleaseJobs(wf.jobs))
		throw new Error(
			"Quality gate or production deployment did not succeed. No tag was created.",
		);
	await run("bun", "scripts/verify-deployment.ts", rev);
	await run("git", "tag", "-a", tag, rev, "-m", `hexly.ai ${tag}`);
	await run("git", "push", "origin", `refs/tags/${tag}`);
	const tmp = await mkdtemp(join(tmpdir(), "hexly-release-"));
	try {
		const notesFile = join(tmp, "notes.md");
		await writeFile(
			notesFile,
			`${notes}\n\n[Pipeline & verified deployment](${wf.url})\n`,
		);
		await run(
			"gh",
			"release",
			"create",
			tag,
			"--repo",
			repo,
			"--verify-tag",
			"--title",
			tag,
			"--notes-file",
			notesFile,
			"--latest",
		);
	} finally {
		await rm(tmp, { recursive: true, force: true });
	}
	console.info(`Published https://github.com/${repo}/releases/tag/${tag}`);
}

if (import.meta.main) await main();
