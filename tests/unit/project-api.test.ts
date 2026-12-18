import { describe, expect, it } from "bun:test";

import { readProjects } from "../../src/data/read-projects";
import { assetUrl, cdnImage } from "../../src/model/assets";
import {
	projectApi,
	projectApiPath,
	projectApiPrompt,
} from "../../src/model/project-api";

const projects = readProjects();
const project = (id: string) => {
	const result = projects.find((item) => item.id === id);
	if (!result) throw new Error(id);
	return result;
};
const logoOf = (res: ReturnType<typeof projectApi>, id: string) =>
	res.logos.find((l) => l.id === id);

describe("single-project integration contract", () => {
	it("uses repo names, preserves bilingual content, and separates identity vs campaign variants", () => {
		const life = project("life-ai");
		expect(
			projectApiPath({
				...life,
				repo: "LIFE.AI",
				repository: "https://github.com/NOCOO/life.ai",
			}),
		).toBe("/api/projects/nocoo/life.ai");
		expect(projectApi(life)).toMatchObject({
			schemaVersion: 1,
			id: "life-ai",
			owner: "nocoo",
			repo: "life.ai",
			github: life.repository,
			description: life.description,
		});
		const other = {
			...life,
			repository: "https://github.com/another-owner/life.ai",
		};
		expect(projectApiPath(other)).toBe("/api/projects/another-owner/life.ai");
		expect(projectApi(other).owner).toBe("another-owner");

		const rio = project("rio");
		const rioResult = projectApi(rio);
		expect(rioResult.icons).toEqual({
			small: assetUrl(`${rio.presentationIcon?.root}/rounded-64.webp`),
			large: assetUrl(`${rio.presentationIcon?.root}/rounded-512.webp`),
		});
		expect(logoOf(rioResult, "foreground-1024")).toMatchObject({
			width: 1024,
			background: "transparent",
			role: "project-identity",
		});
		expect(
			rioResult.logos
				.filter((l) => l.id.startsWith("background-"))
				.map((l) => l.width),
		).toEqual([32, 64, 160, 256, 512, 1024]);
		expect(logoOf(rioResult, "apple-touch-icon")).toMatchObject({
			background: "opaque",
			theme: "light",
			role: "hexly-campaign",
		});

		const basalt = project("basalt");
		const basaltResult = projectApi(basalt);
		expect(basaltResult.icons.small).toBe(
			assetUrl(`${basalt.presentationIcon?.root}/rounded-64.webp`),
		);
		expect(logoOf(basaltResult, "rounded-64")?.role).toBe("hexly-campaign");
		expect(logoOf(basaltResult, "original")?.url).toBe(
			assetUrl(cdnImage(basalt.logo.original, basalt.logo.display)),
		);
		expect(logoOf(basaltResult, "foreground-1024")?.role).toBe(
			"hexly-campaign",
		);
	});

	it("handles candidates, archived/limited identities, and prompts across every project", () => {
		const frogie = project("frogie");
		if (!frogie.family) throw new Error("Missing family");
		const cand = projectApi({
			...frogie,
			logo: { ...frogie.logo, kind: "candidate" as const },
			family: {
				...frogie.family,
				status: "review" as const,
				previous: null,
				foreground: { ...frogie.family.foreground, sha256: frogie.logo.sha256 },
			},
		});
		expect(cand.brand.source).toBeNull();
		expect(cand.brand.originalSha256).toBeNull();
		expect(logoOf(cand, "original")).toMatchObject({
			background: "transparent",
			role: "hexly-campaign",
		});
		expect(logoOf(cand, "foreground-1024")?.role).toBe("hexly-campaign");
		expect(logoOf(cand, "identity-64")?.role).toBe("hexly-campaign");

		const spa = projectApi(project("express-spa"));
		expect(spa).toMatchObject({
			archived: true,
			website: null,
			brand: { manifest: null },
		});
		expect(spa.logos).toHaveLength(7);
		expect(spa.logos.filter((l) => l.background === "opaque")).toHaveLength(0);
		expect(
			projectApi(project("infoviz")).logos.every(
				(l) => l.background === "original",
			),
		).toBe(true);
		expect(
			projectApi({ ...project("rio"), brandKit: undefined }).logos.some(
				(l) => l.id === "transparent-32",
			),
		).toBe(false);

		for (const p of projects) {
			const res = projectApi(p);
			expect(new Set(res.logos.map((l) => l.id)).size).toBe(res.logos.length);
			expect(res.logos.every((l) => l.url.startsWith("https://h.no.mt/"))).toBe(
				true,
			);
			for (const locale of ["en", "zh"] as const) {
				const prompt = projectApiPrompt(p, locale);
				for (const token of [
					`https://hexly.ai${projectApiPath(p)}`,
					`project.description.${locale}`,
					'background="transparent"',
					'role="hexly-campaign"',
					"one hour",
				])
					expect(prompt).toContain(token);
			}
		}
	});
});
