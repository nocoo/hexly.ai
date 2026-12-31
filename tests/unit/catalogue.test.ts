import { describe, expect, it } from "bun:test";

import projectOrder from "../../src/data/project-order.json" with { type: "json" };
import { readProjects } from "../../src/data/read-projects";
import {
	catalogueProblems,
	categoryCounts,
	destination,
	filterProjects,
	isChromeWebStoreProject,
	loadProjects,
	parseCatalogue,
	projectCategories,
	projectReadmePath,
	selectedProject,
} from "../../src/model/catalogue";
import type { Project, ProjectOverview } from "../../src/model/project";

const projects = readProjects();
const active = projects.filter((p) => !p.archived);
const frogie = projects.find((p) => p.id === "frogie");
if (!frogie?.family || !frogie.overview || !frogie.presentationIcon)
	throw new Error("Frogie fixture required.");
const frogieFamily = frogie.family;
const frogieOverview = frogie.overview;
const frogieIcon = frogie.presentationIcon;
const overview: ProjectOverview = {
	goal: { en: "Inspect network routes.", zh: "检查网络路由。" },
	techStack: [{ name: "TypeScript", role: { en: "CLI", zh: "命令行" } }],
	verified: {
		date: "2026-09-08",
		revision: "a".repeat(40),
		sources: ["package.json", "src/index.ts"],
	},
};

describe("project catalogue", () => {
	it("validates published catalogue, active overviews, textures, and categories", () => {
		expect(projects.length).toBeGreaterThan(0);
		expect(catalogueProblems(projects)).toEqual([]);
		expect(active.filter((p) => !p.overview || !p.brandTexture)).toEqual([]);
		for (const p of projects) expect(projectCategories).toContain(p.category);
	});

	it("keeps the curated prefix and recent Profile order without stale entries", () => {
		const prefix = [
			"raven",
			"pew",
			"xray",
			"firefly",
			"bat",
			"neo",
			"backy",
			"otter",
			"gecko",
			"dove",
			"lyre",
			"wooly",
			"surety",
			"life-ai",
			"zhe",
			"noheir",
			"ellie",
			"owl",
			"r2shot",
			"hooky",
			"meowth",
			"bogo",
			"octo",
			"fundly",
			"clip",
			"giraffe",
		];
		const recent = [
			"veil",
			"loft",
			"myna",
			"quill",
			"kiwy",
			"larky",
			"speedo",
			"roso",
		];
		const ordered = (items: Project[]) =>
			filterProjects(items, "").map((p) => p.id);
		expect(ordered(projects).slice(0, 37)).toEqual([
			...prefix,
			"piply",
			"cinemist",
			"picky",
			...recent,
		]);
		expect(ordered(projects.toReversed()).slice(0, 37)).toEqual([
			...prefix,
			"piply",
			"cinemist",
			"picky",
			...recent,
		]);
		expect(projectOrder.curated.slice(30, 46)).toEqual([
			"giraffe",
			"piply",
			"cinemist",
			"picky",
			"veil",
			"loft",
			"myna",
			...recent.slice(3),
			"snaky",
			"rooster",
			"ocelot",
			"gaga",
		]);
		expect(
			projectOrder.curated.filter((id) => !projects.some((p) => p.id === id)),
		).toEqual([]);
		expect(new Set(projectOrder.curated).size).toBe(
			projectOrder.curated.length,
		);
		expect(
			filterProjects(projects, "", "ai")
				.filter((p) => p.id === "cinemist" || recent.includes(p.id))
				.map((p) => p.id),
		).toEqual([
			"cinemist",
			"veil",
			"myna",
			"quill",
			"kiwy",
			"larky",
			"speedo",
			"roso",
		]);
		expect(
			filterProjects(projects, "", "tools").filter((p) => p.id === "loft"),
		).toHaveLength(1);
		expect(
			filterProjects(projects, "", "everyday").filter((p) => p.id === "picky"),
		).toHaveLength(1);
		expect(
			filterProjects(projects, "", "archive").some((p) =>
				recent.includes(p.id),
			),
		).toBe(false);
	});

	it("aligns active source sections and preserves npm and Play affordances", () => {
		const revision = "30ca155f7f2eee7b24aed3276aade92c00fd10be";
		for (const id of [
			"infospace",
			"base-ci",
			"base-cli",
			"base-mcp",
			"next-ai",
			"unseal",
		]) {
			const project = projects.find((p) => p.id === id);
			expect(project?.source.profileRevision).toBe(revision);
			expect(project?.source.profileSection).toBe(
				id === "unseal" ? "CLI Tools" : "Libraries & Infrastructure",
			);
		}
		const unseal = projects.find((p) => p.id === "unseal");
		expect(unseal?.source.description).toEndWith("`npm i -g unseal`");
		expect(unseal?.website).toBe("https://www.npmjs.com/package/unseal");
		expect(unseal?.description.en).toBe(
			"Find quarantined macOS apps and interactively remove their quarantine flags.",
		);
		const dreamro = projects.find((p) => p.id === "dreamro");
		expect(dreamro?.archived).toBe(true);
		expect(dreamro?.website).toBe("https://dreamro.hexly.ai");
	});

	it("resolves README paths and Chrome Web Store destinations", () => {
		const journey = projects.find((p) => p.id === "diorama-journey");
		if (!journey) throw new Error("Missing diorama-journey");
		expect([
			projectReadmePath(journey, "en"),
			projectReadmePath(journey, "zh"),
			projectReadmePath(frogie, "en"),
			projectReadmePath(frogie, "zh"),
		]).toEqual([
			"README.md",
			"README.zh-CN.md",
			"docs/README.en.md",
			"README.md",
		]);
		const explicit = {
			...frogie,
			overview: {
				...frogieOverview,
				verified: {
					...frogieOverview.verified,
					readmes: { en: "README.md", zh: "README.md" },
					sources: [...frogieOverview.verified.sources, "README.md"],
				},
			},
		};
		expect(projectReadmePath(explicit, "en")).toBe("README.md");
		expect(catalogueProblems([explicit])).toEqual([]);
		expect(
			projects
				.filter(isChromeWebStoreProject)
				.map((p) => p.id)
				.sort(),
		).toEqual(["hooky", "r2shot"]);
		for (const website of [
			null,
			"https://hexly.ai",
			"https://chromewebstore.google.com.example.com/detail/hooky",
			"https://example.com/?store=https://chromewebstore.google.com/detail/hooky",
		])
			expect(isChromeWebStoreProject({ website })).toBe(false);
		expect(destination(frogie)).toBe("https://github.com/nocoo/frogie");
		expect(destination({ ...frogie, website: "https://pew.md" })).toBe(
			"https://pew.md",
		);
	});

	it("filters, searches, sorts, counts, and selects without mutating input", () => {
		const before = [...projects];
		for (const q of [
			"frogie",
			"FROGIE",
			"ｆｒｏｇｉｅ",
			"🐸",
			"本地 工作台",
			"green frog",
		])
			expect(filterProjects(projects, q, "archive")).toContain(frogie);
		expect(filterProjects(projects, "  AI   agents  ", "ai")).toContain(frogie);
		expect(filterProjects(projects, "frogie", "games")).toEqual([]);
		expect(filterProjects(projects, "not-a-real-project")).toEqual([]);
		expect(filterProjects(projects, "  ")).toHaveLength(active.length);
		const az = filterProjects(projects, "", "all", "az");
		expect(az.map((p) => p.title)).toEqual(
			active.map((p) => p.title).toSorted((a, b) => a.localeCompare(b, "en")),
		);
		expect(projects).toEqual(before);
		const counts = categoryCounts(projects);
		expect(counts.all).toBe(active.length);
		expect(counts.all + counts.archive).toBe(projects.length);
		expect(counts.extensions).toBe(
			filterProjects(projects, "", "extensions").length,
		);
		expect(categoryCounts([]).all).toBe(0);
		expect(filterProjects(projects, "", "tools")[0]?.id).toBe("showtime");
		expect(filterProjects(projects, "", "tools", "az")).toEqual(
			filterProjects(projects, "", "tools").toSorted((a, b) =>
				a.title.localeCompare(b.title, "en"),
			),
		);
		expect(selectedProject(projects, "pew")?.title).toBe("Pew");
		expect(selectedProject(projects, "missing")).toBe(projects[0] ?? null);
		expect(selectedProject([], "missing")).toBeNull();
	});

	it("validates candidates, archives, presentation icons, README and status evidence", () => {
		expect(
			catalogueProblems([
				{
					...frogie,
					family: { ...frogieFamily, archive: "artwork/relative" },
				},
			]),
		).toContain("Invalid family archive link: frogie");
		expect(
			catalogueProblems([
				{
					...frogie,
					family: {
						...frogieFamily,
						archive: "/artwork/logo-family/frogie/review.html",
					},
				},
			]),
		).toEqual([]);
		const family = {
			...frogieFamily,
			status: "review" as const,
			previous: null,
			foreground: { ...frogieFamily.foreground, sha256: frogie.logo.sha256 },
		};
		const candidate = {
			...frogie,
			logo: { ...frogie.logo, kind: "candidate" as const },
			family,
		};
		expect(catalogueProblems([candidate])).toEqual([]);
		for (const invalid of [
			{ ...candidate, family: undefined },
			{ ...candidate, family: { ...family, status: "adopted" as const } },
			{ ...candidate, family: { ...family, previous: frogieFamily.previous } },
			{
				...candidate,
				family: {
					...family,
					foreground: { ...family.foreground, sha256: "a".repeat(64) },
				},
			},
		])
			expect(catalogueProblems([invalid])).toContain(
				"Invalid first-identity candidate: frogie",
			);
		for (const icon of [
			null,
			{ ...frogieIcon, version: "latest" },
			{ ...frogieIcon, root: "/icons/pew/v1.0.0" },
			{ ...frogieIcon, width: 900 },
			{ ...frogieIcon, height: 900 },
		])
			expect(
				catalogueProblems([
					{ ...frogie, presentationIcon: icon as Project["presentationIcon"] },
				]),
			).toContain("Invalid presentation icon: frogie");
		expect(catalogueProblems([{ ...frogie, archived: true }])).toEqual([]);
		expect(catalogueProblems([{ ...frogie, family: undefined }])).toContain(
			"Invalid presentation icon: frogie",
		);
		for (const readmes of [
			{ en: "README.md" },
			{ en: "README.md", zh: "missing.md" },
			null,
		])
			expect(
				catalogueProblems([
					{
						...frogie,
						overview: {
							...frogieOverview,
							verified: {
								...frogieOverview.verified,
								sources: [...frogieOverview.verified.sources, "README.md"],
								readmes,
							},
						},
					} as Project,
				]),
			).toContain("Invalid README evidence: frogie");
		const statusEvidence = {
			path: "docs/sources/checked.json",
			sha256: "a".repeat(64),
		};
		expect(
			catalogueProblems([
				{ ...frogie, source: { ...frogie.source, statusEvidence } },
			]),
		).toEqual([]);
		for (const bad of [
			null,
			{ ...statusEvidence, path: "../private.json" },
			{ ...statusEvidence, sha256: "missing" },
		])
			expect(
				catalogueProblems([
					{
						...frogie,
						source: { ...frogie.source, statusEvidence: bad },
					} as Project,
				]),
			).toContain("Invalid repository status evidence: frogie");
	});

	it("rejects damaged identities, malformed overviews, and HTTP load errors", async () => {
		const damaged: Project = {
			...frogie,
			id: "../bad",
			title: "",
			category: "unknown" as Project["category"],
			website: "javascript:alert(1)",
			logo: {
				...frogie.logo,
				original: "https://remote.test/a.png",
				sha256: "x",
				width: 0,
			},
			colors: { ...frogie.colors, primary: "red" },
		};
		expect(catalogueProblems([damaged]).length).toBeGreaterThanOrEqual(7);
		expect(
			catalogueProblems([
				{ ...frogie, livePath: "/health" as Project["livePath"] },
			]),
		).toContain("Invalid livePath: frogie");
		expect(catalogueProblems([frogie, frogie])).toContain(
			"Invalid or duplicate id: frogie",
		);
		for (const record of [
			{ ...frogie, emoji: "" },
			{ ...frogie, description: { en: "", zh: "" } },
		])
			expect(catalogueProblems([record])).toContain(
				"Incomplete identity: frogie",
			);
		expect(parseCatalogue(projects)).toEqual(projects);
		expect(() => parseCatalogue({})).toThrow("Catalogue must be a JSON array.");
		expect(() => parseCatalogue([{ ...frogie, id: "../bad" }])).toThrow(
			"Invalid or duplicate id: ../bad",
		);
		expect(catalogueProblems([{ ...frogie, overview: undefined }])).toEqual([]);
		const snap = { path: "docs/sources/snap.json", sha256: "b".repeat(64) };
		const unpub = { ...overview.verified, revision: null, snapshot: snap };
		expect(
			catalogueProblems([
				{ ...frogie, overview: { ...overview, verified: unpub } },
			]),
		).toEqual([]);
		for (const snapshot of [
			undefined,
			{ ...snap, sha256: "bad" },
			{ ...snap, path: "../p.json" },
			{ ...snap, path: "https://example.com/s.json" },
		])
			expect(() =>
				parseCatalogue([
					{
						...frogie,
						overview: { ...overview, verified: { ...unpub, snapshot } },
					},
				]),
			).toThrow("Invalid overview evidence: frogie");
		for (const bad of [
			null,
			{ ...overview, goal: { en: " ", zh: "检查。" } },
			{ ...overview, goal: { en: 123, zh: "检查。" } },
			{ ...overview, techStack: null },
			{ ...overview, techStack: [] },
			{ ...overview, techStack: [null] },
			{ ...overview, techStack: [{ name: " ", role: overview.goal }] },
			{ ...overview, techStack: [{ name: "Swift", role: { en: "App" } }] },
			{
				...overview,
				techStack: [...overview.techStack, ...overview.techStack],
			},
		])
			expect(() => parseCatalogue([{ ...frogie, overview: bad }])).toThrow(
				"Incomplete project overview: frogie",
			);
		for (const bad of [
			undefined,
			{ ...overview.verified, date: "yesterday" },
			{ ...overview.verified, revision: "main" },
			{ ...overview.verified, sources: null },
			{ ...overview.verified, sources: [] },
			{ ...overview.verified, sources: [" "] },
			{ ...overview.verified, sources: ["/etc/config"] },
			{ ...overview.verified, sources: ["../package.json"] },
		])
			expect(() =>
				parseCatalogue([
					{ ...frogie, overview: { ...overview, verified: bad } },
				]),
			).toThrow("Invalid overview evidence: frogie");
		await expect(
			loadProjects(async () => Response.json(projects)),
		).resolves.toEqual(projects);
		await expect(
			loadProjects(async () => new Response("", { status: 404 })),
		).rejects.toThrow("Catalogue HTTP 404");
	});
});
