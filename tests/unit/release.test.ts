import { describe, expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import {
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import {
	chooseVersion,
	hasSuccessfulReleaseJobs,
	parseVersion,
	pipelineRunFor,
	releaseNotes,
	releaseOptions,
	updateChangelog,
} from "../../scripts/release";

const now = Date.parse("2026-09-06T00:00:00Z");
const base = {
	current: "0.1.0",
	previous: { version: "0.1.0", releasedAt: now },
	changedLines: 1,
	now,
};

describe("release workflow and versioning", () => {
	it("verifies deploy config, pipeline run matching, and version policy", () => {
		const workflow = JSON.parse(
			execFileSync(
				"bun",
				[
					"-e",
					"console.log(JSON.stringify(Bun.YAML.parse(await Bun.file(process.argv[1]).text())))",
					".github/workflows/pipeline.yml",
				],
				{ encoding: "utf8" },
			),
		);
		const manifest = JSON.parse(readFileSync("package.json", "utf8"));
		expect(workflow.jobs.deploy.with).toMatchObject({
			"deploy-cli": "cf",
			"cf-version": "1.0.0",
			"artifact-path": ".cloudflare/output",
			"deploy-script": "bun run deploy:worker",
		});
		expect(workflow.jobs.deploy.with["wrangler-version"]).toBeUndefined();
		expect(workflow.jobs.deploy.with["d1-migrations"]).toBeUndefined();
		expect(manifest.scripts["deploy:worker"]).toBe("cf deploy --prebuilt");

		const cur = { databaseId: 20, headSha: "a".repeat(40), event: "push" };
		expect(
			pipelineRunFor(
				[
					{ ...cur, databaseId: 22, headSha: "b".repeat(40) },
					{ ...cur, databaseId: 23, event: "workflow_dispatch" },
					cur,
				],
				cur.headSha,
			),
		).toBe(20);
		expect(pipelineRunFor([], cur.headSha)).toBeUndefined();
		expect(
			hasSuccessfulReleaseJobs([
				{ name: "quality / Z1: Gate", conclusion: "success" },
				{ name: "deploy / Deploy Worker", conclusion: "success" },
			]),
		).toBe(true);
		expect(
			hasSuccessfulReleaseJobs([
				{ name: "quality / Z1: Gate", conclusion: "success" },
				{ name: "deploy / Deploy Worker", conclusion: "skipped" },
			]),
		).toBe(false);
		expect(
			hasSuccessfulReleaseJobs([
				{ name: "deploy / Deploy Worker", conclusion: "success" },
			]),
		).toBe(false);

		expect([
			chooseVersion({ ...base, previous: null }),
			chooseVersion({ ...base, current: "0.2.0" }),
			chooseVersion(base),
			chooseVersion({ ...base, changedLines: 500, now: now + 3 * 86_400_000 }),
			chooseVersion({ ...base, changedLines: 501 }),
			chooseVersion({ ...base, now: now + 3 * 86_400_000 + 1 }),
			chooseVersion({ ...base, requested: "patch", changedLines: 900 }),
			chooseVersion({ ...base, current: "2.3.4", requested: "minor" }),
			chooseVersion({ ...base, current: "2.3.4", requested: "major" }),
			chooseVersion({ ...base, requested: "0.1.0" }),
			chooseVersion({ ...base, requested: "2.0.0" }),
		]).toEqual([
			"0.1.0",
			"0.2.0",
			"0.1.1",
			"0.1.1",
			"0.2.0",
			"0.2.0",
			"0.1.1",
			"2.4.0",
			"3.0.0",
			"0.1.0",
			"2.0.0",
		]);
		for (const v of ["v1.0.0", "1.0", "1.0.0-beta", "01.2.3", "--unknown"])
			expect(() => parseVersion(v)).toThrow("X.Y.Z");
		expect(() => parseVersion("9007199254740992.0.0")).toThrow("safe integers");
		expect(() => chooseVersion({ ...base, requested: "0.0.9" })).toThrow(
			"lower",
		);
		expect(parseVersion("10.20.30")).toEqual([10, 20, 30]);
		expect(releaseOptions(["--", "minor", "--dry-run"])).toEqual({
			requested: "minor",
			dryRun: true,
		});
		expect(releaseOptions(["0.1.0"])).toEqual({
			requested: "0.1.0",
			dryRun: false,
		});
		expect(releaseOptions([])).toEqual({ requested: undefined, dryRun: false });
		expect(() => releaseOptions(["patch", "minor"])).toThrow("one bump");
		expect(() => releaseOptions(["--oops"])).toThrow("X.Y.Z");
	});

	it("generates release notes, updates changelogs, and runs dry-run cleanly", () => {
		const notes = releaseNotes([
			{ hash: "a123456789", subject: "feat(ui): add gallery" },
			{ hash: "b123456789", subject: "feat: add search" },
			{ hash: "c123456789", subject: "fix: repair download" },
			{ hash: "d123456789", subject: "docs: explain setup" },
			{ hash: "e123456789", subject: "test: cover release" },
			{ hash: "f123456789", subject: "chore: release v0.1.0" },
			{ hash: "g123456789", subject: "chore: configure deployment" },
			{ hash: "h123456789", subject: "Initial commit" },
		]);
		expect(notes.match(/### Features/g)).toHaveLength(1);
		for (const s of [
			"Features",
			"Fixes",
			"Documentation",
			"Tests",
			"Maintenance",
		])
			expect(notes).toContain(`### ${s}`);
		expect(notes).toContain(
			"add gallery ([a123456](https://github.com/nocoo/hexly.ai/commit/a123456789))",
		);
		expect(notes).not.toContain("release v0.1.0");
		expect(releaseNotes([])).toBe("- Initial release.");

		const updated = updateChangelog(
			"# Changelog\n\nHistory.\n\n## [0.2.0] - 2026-09-05\n\nOld.\n\n## [0.1.0] - 2026-09-01\n\nFirst.\n",
			"0.2.0",
			"2026-09-06",
			"New.",
		);
		expect(updated.match(/## \[0.2.0\]/g)).toHaveLength(1);
		expect(updated).toContain("New.");
		expect(updated).not.toContain("Old.");
		expect(updateChangelog("", "0.1.0", "2026-09-06", "First.")).toBe(
			"# Changelog\n\n## [0.1.0] - 2026-09-06\n\nFirst.\n",
		);

		const dir = mkdtempSync(join(tmpdir(), "hexly-release-test-"));
		const localVars = new Set(
			execFileSync("git", ["rev-parse", "--local-env-vars"], {
				encoding: "utf8",
			})
				.trim()
				.split("\n"),
		);
		const env = Object.fromEntries(
			Object.entries(process.env).filter(([k]) => !localVars.has(k)),
		);
		const git = (...args: string[]) =>
			execFileSync("git", args, { cwd: dir, encoding: "utf8", env }).trim();
		try {
			git("init", "-b", "main");
			expect(git("rev-parse", "--absolute-git-dir")).toBe(
				realpathSync(join(dir, ".git")),
			);
			git("config", "user.name", "Release Test");
			git("config", "user.email", "release@example.test");
			writeFileSync(
				join(dir, "package.json"),
				'{"name":"hexly.ai","version":"0.1.0"}\n',
			);
			git("add", "package.json");
			git("commit", "-m", "feat: create fixture");
			const head = git("rev-parse", "HEAD");
			const out = execFileSync(
				"bun",
				[resolve("scripts/release.ts"), "0.1.0", "--dry-run"],
				{ cwd: dir, encoding: "utf8", env },
			);
			expect(out).toContain("Release 0.1.0 → 0.1.0");
			expect(out).toContain("no files, refs, or remote resources changed");
			expect([
				git("status", "--porcelain"),
				git("rev-parse", "HEAD"),
				git("tag"),
			]).toEqual(["", head, ""]);
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});
});
