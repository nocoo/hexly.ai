import { describe, expect, it } from "bun:test";

import retiredSnail from "../../docs/sources/snail-retired-2026-09-13.json" with { type: "json" };
import {
	brandAsset,
	brandSourceLabel,
	brandTexture,
} from "../../src/model/brand";
import { catalogueProblems } from "../../src/model/catalogue";
import type { Project } from "../../src/model/project";

const project = retiredSnail as Project;
if (!project.brandKit || !project.family)
	throw new Error("Missing brand fixture");
const kit = project.brandKit;
const projectFamily = project.family;

describe("versioned brand identities", () => {
	it("validates brandKit metadata, versions, and hero constraints", () => {
		expect(catalogueProblems([project])).toEqual([]);
		expect(
			catalogueProblems([
				{
					...project,
					brandKit: { ...kit, sourceAdoptionRevision: "a".repeat(40) },
				},
			]),
		).toEqual([]);
		for (const damaged of [
			null,
			{ ...kit, version: "latest" },
			{ ...kit, root: "/brands/other/v1.0.0" },
			{ ...kit, root: "https://untrusted.test/brand" },
			{ ...kit, sourceAdoptionRevision: "main" },
			{ ...kit, description: { en: "Only English" } },
			{ ...kit, guidelines: null },
			{ ...kit, guidelines: [] },
			{ ...kit, guidelines: [null] },
			{ ...kit, guidelines: [{ title: { en: "Rule", zh: "规则" } }] },
			{ ...kit, method: "pretend-svg" },
			{ ...kit, previousVersion: "latest" },
			{ ...kit, previousVersion: kit.version },
			{ ...kit, previousVersion: undefined },
			{ ...kit, hero: undefined },
			{ ...kit, hero: null },
			{ ...kit, hero: { ...kit.hero, width: 0 } },
			{ ...kit, hero: { ...kit.hero, height: -1 } },
			{ ...kit, hero: { ...kit.hero, width: 1.5 } },
			{ ...kit, hero: { ...kit.hero, height: "1024" } },
			{ ...kit, hero: { ...kit.hero, alt: { en: "Only English" } } },
			{ ...kit, hero: { ...kit.hero, caption: { en: "Only English" } } },
		])
			expect(
				catalogueProblems([
					{ ...project, brandKit: damaged as unknown as Project["brandKit"] },
				]),
			).toContain("Invalid brand kit: snail");
		expect(catalogueProblems([{ ...project, family: undefined }])).toContain(
			"Invalid brand kit: snail",
		);
	});

	it("resolves assets, theme textures, and campaign source labels", () => {
		const nativeKit = {
			...kit,
			method: undefined,
			previousVersion: undefined,
			hero: undefined,
			version: "1.0.0",
			root: "/brands/snail/v1.0.0",
		};
		expect(
			catalogueProblems([
				{ ...project, brandKit: nativeKit, family: undefined },
			]),
		).toEqual([]);
		expect([
			brandAsset(nativeKit, "mark", "dark"),
			brandAsset(kit, "mark", "light"),
			brandAsset(kit, "icon", "dark"),
			brandAsset(kit, "lockup", "light"),
			brandAsset(kit, "wordmark", "dark"),
		]).toEqual([
			"/brands/snail/v1.0.0/mark-dark.svg",
			`${kit.root}/mark-512.webp`,
			`${kit.root}/icon-dark-512.webp`,
			`${kit.root}/lockup-light.webp`,
			`${kit.root}/wordmark-dark.svg`,
		]);
		expect(brandTexture({ brandKit: kit })).toEqual({
			"--brand-texture-light": `url("https://h.no.mt${kit.root}/texture-light.svg")`,
			"--brand-texture-dark": `url("https://h.no.mt${kit.root}/texture-dark.svg")`,
			"--brand-texture-opacity": 0.45,
		});
		expect(brandTexture({ brandKit: nativeKit })).toBeUndefined();
		expect(brandTexture({})).toBeUndefined();
		expect(
			brandTexture({
				brandKit: {
					...kit,
					texture: {
						name: { en: "S", zh: "底" },
						description: { en: "G", zh: "生" },
						format: "webp",
						display: "single",
						model: "gpt-image-2.5-flare",
					},
				},
			}),
		).toEqual({
			"--brand-texture-light": `url("https://h.no.mt${kit.root}/texture-light.webp")`,
			"--brand-texture-dark": `url("https://h.no.mt${kit.root}/texture-dark.webp")`,
			"--brand-texture-opacity": 0.45,
		});
		const cases: [Project, "en" | "zh", string][] = [
			[
				{ ...project, family: { ...projectFamily, series: "material" } },
				"en",
				"GPT Image · Object",
			],
			[
				{ ...project, family: { ...projectFamily, series: "material" } },
				"zh",
				"GPT Image · 实物",
			],
			[
				{ ...project, family: { ...projectFamily, series: "character" } },
				"en",
				"GPT Image · Animal",
			],
			[
				{ ...project, brandKit: { ...kit, method: undefined } },
				"zh",
				"原创矢量",
			],
			[
				{
					...project,
					family: { ...projectFamily, method: "retained-original" },
				},
				"en",
				"Retained original",
			],
			[
				{
					...project,
					family: { ...projectFamily, method: "reference-adaptation" },
				},
				"zh",
				"提供插画适配",
			],
		];
		for (const [p, locale, expected] of cases)
			expect(brandSourceLabel(p, locale)).toBe(expected);
	});
});
