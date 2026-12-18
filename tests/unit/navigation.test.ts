import { describe, expect, it } from "bun:test";

import { readProjects } from "../../src/data/read-projects";
import {
	navigationPath,
	openProject,
	pageMeta,
	parseNavigation,
	resolveNavigation,
} from "../../src/model/navigation";

const projects = readProjects();
const parse = (pathname: string, search = "", hash = "") =>
	parseNavigation(pathname, search, projects, hash);

describe("shareable directory navigation", () => {
	it("parses defaults, brand, filters, and rejects invalid routes or params", () => {
		const home = {
			view: "directory",
			category: "all",
			query: "",
			sort: "curated",
			project: "frogie",
		} as const;
		expect(parse("/")).toEqual(home);
		expect(
			parse(
				"/",
				"?view=logos&category=wrong&sort=wrong&project=../bad&media=video",
			),
		).toEqual(home);
		for (const p of ["/projects/../bad", "/projects/UPPER", "/unknown"])
			expect(parse(p)).toEqual(home);
		const brand = parse("/brand/", "?category=ai&q=pew&sort=az", "#surfaces");
		expect(brand).toMatchObject({
			view: "brand",
			category: "all",
			query: "",
			sort: "curated",
			anchor: "surfaces",
		});
		expect(navigationPath(brand)).toBe("/brand#surfaces");
		expect(navigationPath(parse("/brand"))).toBe("/brand");
		expect(parse("/brand", "", "#surfaces")).toEqual(brand);
	});

	it.each([
		["/projects/pew", "?category=ai&sort=az", ""],
		["/", "?q=智能体&category=ai&sort=az", ""],
		["/logos", "?sort=az", ""],
		["/projects/pew", "", "#brand"],
		["/projects/pew", "", "#video-introduction"],
	])("round-trips %s%s%s", (pathname, search, hash) => {
		const state = parse(pathname, search, hash);
		const url = new URL(navigationPath(state), "https://hexly.ai");
		expect(parse(url.pathname, url.search, url.hash)).toEqual(state);
	});

	it("opens active/archived projects, resolves filters, and canonicalizes legacy links", () => {
		expect(
			openProject(parse("/", "?q=pew&category=ai"), {
				id: "backy",
				archived: false,
			}),
		).toEqual({
			view: "project",
			project: "backy",
			query: "",
			category: "all",
			sort: "curated",
		});
		const archived = { id: "uptime-kuma-skill", archived: true };
		expect(openProject(parse("/"), archived)).toMatchObject({
			project: archived.id,
			view: "project",
			category: "archive",
		});
		expect(parse(`/projects/${archived.id}`).category).toBe("archive");
		expect(
			parse(`/projects/${archived.id}`, "?category=extensions").category,
		).toBe("extensions");
		const pew = parse("/projects/pew");
		expect(
			resolveNavigation({ ...pew, query: "firefly" }, projects).project,
		).toBe("firefly");
		expect(
			resolveNavigation({ ...pew, query: "missing-project" }, projects).project,
		).toBe("pew");
		expect(parse("/projects/missing-project").project).toBe("missing-project");
		expect(parseNavigation("/logos", "", []).project).toBe("frogie");
		for (const [input, expected] of [
			[parse("/projects/pew/"), "/projects/pew"],
			[parse("/logos"), "/logos"],
			[parse("/"), "/"],
			[parse("/logos/frogie"), "/projects/frogie?category=archive#brand"],
			[parse("/frogie"), "/projects/frogie?category=archive"],
			[parse("/projects"), "/"],
			[
				parse("/logos/hermes-gateway-herdr"),
				"/projects/hermes-on-herdr?category=archive#brand",
			],
			[
				parse("/logos/frogie", "", "#overview"),
				"/projects/frogie?category=archive#overview",
			],
			[parse("/logos", "?media=video&sort=az"), "/logos?sort=az"],
		] as const)
			expect(navigationPath(input)).toBe(expected);
		expect(
			parse("/projects/pew", "?media=invalid", "#../bad").anchor,
		).toBeUndefined();
		expect([
			pageMeta("/", projects).title,
			pageMeta("/brand/", projects).title,
			pageMeta("/status", projects).title,
			pageMeta("/logos", projects).title,
			pageMeta("/projects/pew", projects).title,
			pageMeta("/projects/missing", projects).title,
		]).toEqual([
			"hexly.ai — A little universe of projects",
			"Brand — hexly.ai",
			"Service status — hexly.ai",
			"Logo gallery — hexly.ai",
			"Pew — hexly.ai",
			"Project not found — hexly.ai",
		]);
	});
});
