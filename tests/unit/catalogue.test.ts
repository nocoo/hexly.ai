import { describe, expect, it } from "vitest";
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
import { statusTargets } from "../../src/model/status";

const projects = readProjects();
const active = projects.filter((project) => !project.archived);
const frogie = projects.find((project) => project.id === "frogie");
if (!frogie) throw new Error("Frogie is required as the reference identity.");
const overview: ProjectOverview = {
	goal: { en: "Inspect network routes.", zh: "检查网络路由。" },
	techStack: [{ name: "TypeScript", role: { en: "CLI", zh: "命令行" } }],
	verified: {
		date: "2026-09-08",
		revision: "a".repeat(40),
		sources: ["package.json", "src/index.ts"],
	},
};

describe("the imported project catalogue", () => {
	it("links both evidenced bilingual README layouts", () => {
		const journey = projects.find(
			(project) => project.id === "diorama-journey",
		);
		if (!journey) throw new Error("Missing Diorama Journey");
		expect(projectReadmePath(journey, "en")).toBe("README.md");
		expect(projectReadmePath(journey, "zh")).toBe("README.zh-CN.md");
		expect(projectReadmePath(frogie, "en")).toBe("docs/README.en.md");
		expect(projectReadmePath(frogie, "zh")).toBe("README.md");
	});
	it("recognizes the two evidenced Chrome store destinations without duplicating URLs", () => {
		expect(
			projects
				.filter(isChromeWebStoreProject)
				.map(({ id }) => id)
				.sort(),
		).toEqual(["hooky", "r2shot"]);
		for (const website of [
			null,
			"https://hexly.ai",
			"https://chromewebstore.google.com.example.com/detail/hooky",
			"https://example.com/?store=https://chromewebstore.google.com/detail/hooky",
		]) {
			expect(isChromeWebStoreProject({ website })).toBe(false);
		}
	});
	it("omits Snail after its bookmark and Connector capabilities merge into Zhe", () => {
		expect(projects.some((project) => project.id === "snail")).toBe(false);
		expect(projects.find((project) => project.id === "zhe")?.website).toBe(
			"https://zhe.to",
		);
	});
	it("includes the listed projects with bilingual metadata and local assets", () => {
		expect(projects.length).toBeGreaterThan(0);
		expect(catalogueProblems(projects)).toEqual([]);
	});
	it("rejects relative family.archive links that break under /projects/<id>", () => {
		if (!frogie.family) throw new Error("Missing family fixture");
		const relative = {
			...frogie,
			family: {
				...frogie.family,
				archive: "artwork/logo-family/frogie/2026-09-06-01",
			},
		};
		expect(catalogueProblems([relative])).toContain(
			`Invalid family archive link: ${frogie.id}`,
		);
		const rooted = {
			...frogie,
			family: {
				...frogie.family,
				archive: "/artwork/logo-family/frogie/2026-09-06-01/review.html",
			},
		};
		expect(catalogueProblems([rooted])).toEqual([]);
	});
	it("requires first-identity candidates to remain unadopted and match their reviewed foreground", () => {
		if (!frogie.family) throw new Error("Missing family fixture");
		const family = {
			...frogie.family,
			status: "review" as const,
			previous: null,
			foreground: { ...frogie.family.foreground, sha256: frogie.logo.sha256 },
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
			{ ...candidate, family: { ...family, previous: frogie.family.previous } },
			{
				...candidate,
				family: {
					...family,
					foreground: { ...family.foreground, sha256: "a".repeat(64) },
				},
			},
		])
			expect(catalogueProblems([invalid])).toContain(
				`Invalid first-identity candidate: ${frogie.id}`,
			);
	});
	it("provides a verified goal and stack for every active project", () => {
		expect(
			active.filter((project) => !project.overview).map(({ id }) => id),
		).toEqual([]);
		for (const project of active) {
			expect(catalogueProblems([project])).toEqual([]);
		}
	});
	it("finds projects by English, Chinese, emoji, repository name, and animal", () => {
		for (const query of [
			"frogie",
			"FROGIE",
			"ｆｒｏｇｉｅ",
			"🐸",
			"本地 工作台",
			"green frog",
		]) {
			expect(filterProjects(projects, query, "archive")).toContain(frogie);
		}
	});
	it("combines category and multiword search without changing the input", () => {
		const before = [...projects];
		expect(filterProjects(projects, "  AI   agents  ", "ai")).toContain(frogie);
		expect(filterProjects(projects, "frogie", "games")).toEqual([]);
		expect(filterProjects(projects, "not-a-real-project")).toEqual([]);
		expect(filterProjects(projects, "  ")).toHaveLength(active.length);
		expect(filterProjects(projects, "  ")).toEqual(
			expect.arrayContaining(active),
		);
		const sorted = filterProjects(projects, "", "all", "az");
		expect(sorted.map((project) => project.title)).toEqual(
			active
				.map((project) => project.title)
				.toSorted((a, b) => a.localeCompare(b, "en")),
		);
		expect(projects).toEqual(before);
	});
	it("hides archived repositories from All while keeping their categories", () => {
		const counts = categoryCounts(projects);
		expect(counts.all).toBe(projects.filter((p) => !p.archived).length);
		expect(counts.archive).toBe(37);
		expect(filterProjects(projects, "pika", "all")).toEqual([]);
		expect(
			filterProjects(projects, "pika", "archive").map((p) => p.id),
		).toEqual(["pika"]);
		expect(
			filterProjects(projects, "hermes", "all").map((p) => p.id),
		).not.toContain("hermes-on-herdr");
		expect(
			filterProjects(projects, "hermes", "archive").map((p) => p.id),
		).toEqual(["rooster", "hermes-on-herdr"]);
		expect(counts.libs).toBe(6);
		expect(
			filterProjects(projects, "", "libs")
				.map((project) => project.id)
				.toSorted(),
		).toEqual([
			"base-ci",
			"base-cli",
			"base-mcp",
			"infospace",
			"next-ai",
			"workflow-sdk",
		]);
		expect(counts.extensions).toBe(8);
		expect(
			filterProjects(projects, "", "extensions").map((project) => project.id),
		).toContain("diorama-journey");
		expect(counts.games).toBe(5);
		expect(counts.all + counts.archive).toBe(projects.length);
		expect(
			filterProjects(projects, "", "archive")
				.map((project) => project.id)
				.toSorted(),
		).toEqual(
			projects
				.filter((project) => project.archived)
				.map((project) => project.id)
				.toSorted(),
		);
		expect(filterProjects(projects, "uptime kuma")).toEqual([]);
		expect(filterProjects(projects, "uptime kuma", "extensions")).toHaveLength(
			1,
		);
		expect(counts.extensions).toBe(
			filterProjects(projects, "", "extensions").length,
		);
		expect(categoryCounts([]).all).toBe(0);
	});
	it("keeps archive state on the flag instead of a stored category", () => {
		for (const project of projects) {
			expect(projectCategories).toContain(project.category);
		}
		expect(
			projects.filter((project) => (project.category as string) === "archive"),
		).toHaveLength(0);
		expect(
			projects.filter((project) => (project.category as string) === "skills"),
		).toHaveLength(0);
	});
	it("selects a known identity and safely handles unknown or empty selections", () => {
		expect(selectedProject(projects, "pew")?.title).toBe("Pew");
		expect(selectedProject(projects, "missing")).toBe(projects[0]);
		expect(selectedProject([], "missing")).toBeNull();
	});
	it("places Showtime first in Tools while preserving the other curated positions", () => {
		const tools = filterProjects(projects, "", "tools");
		expect(tools[0]?.id).toBe("showtime");
		expect(tools.slice(1)).toEqual(
			filterProjects(
				projects.filter((project) => project.id !== "showtime"),
				"",
				"tools",
			),
		);
		const all = filterProjects(projects, "");
		const showtimeIndex = all.findIndex((project) => project.id === "showtime");
		expect(all[showtimeIndex + 1]?.id).toBe("infospace");
		expect(filterProjects(projects, "", "tools", "az")).toEqual(
			tools.toSorted((a, b) => a.title.localeCompare(b.title, "en")),
		);
	});
	it("places Rhino at the end of animals and Chamelo before templates", () => {
		const ids = filterProjects(projects, "").map((project) => project.id);
		const rhino = ids.indexOf("rhino");
		expect(ids[rhino - 1]).toBe("falcon");
		expect(ids[rhino + 1]).toBe("chamelo");
		expect(ids[rhino + 2]).toBe("dotty");
	});
	it("keeps Mico before the four appended tools and falls back to GitHub", () => {
		const ids = filterProjects(projects, "").map((project) => project.id);
		expect(ids.slice(-6)).toEqual([
			"mico",
			"mao",
			"hackernews-on-this-day",
			"pi-superagent",
			"ag-cli",
			"workflow-sdk",
		]);
		const mico = projects.find((project) => project.id === "mico");
		if (!mico) throw new Error("Mico is required.");
		expect(mico.category).toBe("ai");
		expect(mico.website).toBe("https://mico.hexly.ai");
		expect(destination(mico)).toBe("https://mico.hexly.ai");
		expect(catalogueProblems([mico])).toEqual([]);
	});
	it("keeps the three onboarding entries in Tools with adopted source identities", () => {
		for (const id of ["mao", "hackernews-on-this-day", "pi-superagent"]) {
			const project = projects.find((item) => item.id === id);
			if (!project) throw new Error(`Missing ${id}`);
			expect(project.category).toBe("tools");
			expect(project.source.profileRevision).toBe(
				"2275b837ffb57598ea93c424e3f8ee5e488ce406",
			);
			expect(project.source.profileSection).toBe("Recent Projects");
			expect(project.brandTexture?.model).toBe("gpt-image-2.5-flare");
			expect(catalogueProblems([project])).toEqual([]);
			if (id === "mao") {
				expect(project.website).toBe("https://mao.hexly.ai");
				expect(project.logo.kind).toBe("original");
				expect(project.family?.status).toBe("review");
			} else {
				expect(project.website).toBeNull();
				expect(project.logo.kind).toBe("original");
				expect(project.family?.status).toBe("adopted");
				expect(project.family?.previous).toBeNull();
			}
		}
		const targets = statusTargets(projects);
		expect(targets.find((target) => target.id === "mao")?.endpoint).toBe(
			"https://mao.hexly.ai/api/live",
		);
		expect(
			targets.some((target) => target.id === "hackernews-on-this-day"),
		).toBe(false);
		expect(targets.some((target) => target.id === "pi-superagent")).toBe(false);
	});
	it("uses evidenced website links and falls back to repository links", () => {
		expect(destination(frogie)).toBe("https://github.com/nocoo/frogie");
		expect(destination({ ...frogie, website: "https://pew.md" })).toBe(
			"https://pew.md",
		);
	});
	it("rejects incomplete records, duplicate identities, unsafe URLs, and invalid image evidence", () => {
		const damaged: Project = {
			...frogie,
			id: "../bad",
			title: "",
			category: "unknown" as Project["category"],
			website: "javascript:alert(1)",
			logo: {
				...frogie.logo,
				original: "https://remote.test/logo.png",
				sha256: "missing",
				width: 0,
			},
			colors: { ...frogie.colors, primary: "red" },
		};
		expect(catalogueProblems([damaged]).length).toBeGreaterThanOrEqual(7);
		expect(catalogueProblems([frogie, frogie])).toContain(
			"Invalid or duplicate id: frogie",
		);
		for (const field of ["emoji", "description"] as const) {
			const record =
				field === "emoji"
					? { ...frogie, emoji: "" }
					: { ...frogie, description: { en: "", zh: "" } };
			expect(catalogueProblems([record])).toContain(
				"Incomplete identity: frogie",
			);
		}
	});
	it("parses a published catalogue and rejects malformed payloads", () => {
		expect(parseCatalogue(projects)).toEqual(projects);
		expect(() => parseCatalogue({})).toThrow("Catalogue must be a JSON array.");
		expect(() => parseCatalogue([{ ...frogie, id: "../bad" }])).toThrow(
			"Invalid or duplicate id: ../bad",
		);
	});
	it("accepts verified overviews alongside legacy records without research", () => {
		const reviewed = { ...frogie, overview };
		expect(parseCatalogue([reviewed])).toEqual([reviewed]);
		expect(catalogueProblems([{ ...frogie, overview: undefined }])).toEqual([]);
	});
	it("accepts an unpublished project only with a checksummed local snapshot", () => {
		const verified = {
			...overview.verified,
			revision: null,
			snapshot: {
				path: "docs/sources/showtime-2026-09-10.json",
				sha256: "b".repeat(64),
			},
		};
		expect(
			catalogueProblems([{ ...frogie, overview: { ...overview, verified } }]),
		).toEqual([]);
		for (const snapshot of [
			undefined,
			{ ...verified.snapshot, sha256: "missing" },
			{ ...verified.snapshot, path: "../private.json" },
			{ ...verified.snapshot, path: "https://example.com/source.json" },
		]) {
			expect(() =>
				parseCatalogue([
					{
						...frogie,
						overview: { ...overview, verified: { ...verified, snapshot } },
					},
				]),
			).toThrow("Invalid overview evidence: frogie");
		}
	});
	it.each([
		null,
		{ ...overview, goal: { en: " ", zh: "检查网络路由。" } },
		{ ...overview, goal: { en: 123, zh: "检查网络路由。" } },
		{ ...overview, techStack: null },
		{ ...overview, techStack: [] },
		{ ...overview, techStack: [null] },
		{ ...overview, techStack: [{ name: " ", role: overview.goal }] },
		{
			...overview,
			techStack: [{ name: "Swift", role: { en: "Native app" } }],
		},
		{ ...overview, techStack: [...overview.techStack, ...overview.techStack] },
	])("rejects incomplete bilingual overviews: %j", (invalid) => {
		expect(() => parseCatalogue([{ ...frogie, overview: invalid }])).toThrow(
			"Incomplete project overview: frogie",
		);
	});
	it.each([
		undefined,
		{ ...overview.verified, date: "yesterday" },
		{ ...overview.verified, revision: "main" },
		{ ...overview.verified, sources: null },
		{ ...overview.verified, sources: [] },
		{ ...overview.verified, sources: [" "] },
		{ ...overview.verified, sources: ["/etc/config"] },
		{ ...overview.verified, sources: ["../package.json"] },
	])("requires dated, immutable source evidence: %j", (verified) => {
		expect(() =>
			parseCatalogue([{ ...frogie, overview: { ...overview, verified } }]),
		).toThrow("Invalid overview evidence: frogie");
	});
	it("loads the catalogue through HTTP and surfaces fetch failures", async () => {
		await expect(
			loadProjects(
				async () =>
					new Response(JSON.stringify(projects), {
						status: 200,
						headers: { "Content-Type": "application/json" },
					}),
			),
		).resolves.toEqual(projects);
		await expect(
			loadProjects(async () => new Response("", { status: 404 })),
		).rejects.toThrow("Catalogue HTTP 404");
	});
	it("requires every active project to carry an independent brandTexture pack", () => {
		const missingTexture = projects
			.filter((project) => !project.archived && !project.brandTexture)
			.map((project) => project.id);
		expect(missingTexture).toEqual([]);
	});
});
