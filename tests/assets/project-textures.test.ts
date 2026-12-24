import { describe, expect, it } from "bun:test";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

import sharp from "sharp";

import { readProjects } from "../../src/data/read-projects";
import { agentGuide } from "../../src/model/agent-guide";
import { assetUrl } from "../../src/model/assets";
import {
	brandTexture,
	brandTextureAsset,
	projectTexture,
} from "../../src/model/brand";
import { textureManifestProblems } from "../../src/model/brand-manifest";
import { catalogueProblems } from "../../src/model/catalogue";
import type { Project } from "../../src/model/project";

const projects = readProjects();
const sha = (bytes: Buffer | string) =>
	createHash("sha256").update(bytes).digest("hex");
const json = async (path: string) => JSON.parse(await readFile(path, "utf8"));
const fixture = await json("public/textures/frogie/v1.0.0/manifest.json");

describe("independent campaign textures", () => {
	it.each(projects.filter((p) => p.brandTexture))(
		"$id exports approved light/dark pixels, contrast, and agent references",
		async (project) => {
			const texture = project.brandTexture;
			if (!texture) throw new Error(`Missing texture: ${project.id}`);
			const manifest = await json(`public${texture.root}/manifest.json`);
			expect(textureManifestProblems(manifest)).toEqual([]);
			expect(manifest.catalogue).toEqual(texture);
			const provenance = await json(`public${texture.root}/provenance.json`);
			expect(provenance.delivery).toMatchObject({
				crop: false,
				recolor: false,
				repeat: false,
			});
			expect(provenance.contrast.lightMinimum).toBeGreaterThanOrEqual(4.7);
			expect(provenance.contrast.darkMinimum).toBeGreaterThanOrEqual(4.7);
			for (const g of manifest.generations) {
				const request = await json(`public${g.request}`);
				const response = await json(`public${g.response}`);
				const review = await json(`public${g.approval}`);
				expect(request.promptSha256).toBe(
					sha(await readFile(`public${g.prompt}`)),
				);
				expect(response).toMatchObject({
					status: "succeeded",
					httpStatus: 200,
					outputs: [{ sha256: g.raw.sha256, width: 1024, height: 1024 }],
				});
				expect(review).toMatchObject({
					status: "approved",
					imageSha256: g.raw.sha256,
					acceptance: g.acceptance,
					ownerReviewedExactBytes: g.ownerReviewedExactBytes,
				});
				for (const size of [1024, 320]) {
					const bytes = await readFile(
						`public${brandTextureAsset(texture, g.theme, size === 320)}`,
					);
					expect(await sharp(bytes).metadata()).toMatchObject({
						width: size,
						height: size,
						format: "webp",
					});
					if (size === 320) expect(bytes.length).toBeLessThan(60_000);
				}
			}
			const guide = agentGuide(`/projects/${project.id}`, projects).body;
			expect(guide).toContain(assetUrl(`${texture.root}/manifest.json`));
		},
	);

	it("composites active family presentationIcons over brandTexture outside legacy set", async () => {
		const legacy = new Set([
			"ag-cli",
			"chamelo",
			"hackernews-on-this-day",
			"hexly-ai",
			"linie",
			"mao",
			"pi-superagent",
			"rhino",
		]);
		for (const p of projects) {
			if (p.archived || !p.family) continue;
			expect(p.brandTexture, p.id).toBeDefined();
			expect(p.presentationIcon, p.id).toBeDefined();
			if (legacy.has(p.id) || !p.presentationIcon) continue;
			const m = await json(`public${p.presentationIcon.root}/manifest.json`);
			expect(m.texture?.path, p.id).toMatch(
				new RegExp(
					`^/textures/${p.id}/v\\d+\\.\\d+\\.\\d+/texture-light\\.(png|jpg)$`,
				),
			);
			expect(m.texture?.opacity, p.id).toBe(0.7);
		}
	});

	it("validates texture selection, candidates, and malformed texture manifests", () => {
		const p = projects[0];
		if (!p) throw new Error("Missing fixture");
		const selected = { ...p, brandTexture: fixture.catalogue };
		expect(projectTexture(selected)).toEqual(fixture.catalogue);
		expect(brandTexture(selected)?.["--brand-texture-light"]).toContain(
			"/projects/frogie/textures/v1.0.0/texture-light-320.webp",
		);
		expect(projectTexture({})).toBeUndefined();
		for (const change of [
			null,
			{ root: "/textures/wrong/v1.0.0" },
			{ version: "next" },
			{ scope: "product-ui" },
			{ format: "svg" },
			{ display: "repeat" },
			{ model: "invented" },
			{ name: { en: "Only one" } },
			{ description: null },
			{ surfaceOpacity: 0 },
			{ surfaceOpacity: 1.1 },
		])
			expect(
				catalogueProblems([
					{
						...p,
						brandTexture:
							change === null ? null : { ...fixture.catalogue, ...change },
					} as Project,
				]),
			).toContain("Invalid project texture: frogie");

		const cand = { ...fixture.officialProjectIdentity, kind: "candidate" };
		const v2 = {
			...fixture,
			schemaVersion: 2,
			officialProjectIdentity: null,
			reviewCandidate: cand,
		};
		expect(textureManifestProblems(v2)).toEqual([]);
		for (const bad of [
			{ ...v2, schemaVersion: 1 },
			{ ...v2, reviewCandidate: undefined },
			{ ...v2, reviewCandidate: { ...cand, kind: "original" } },
			{ ...v2, officialProjectIdentity: fixture.officialProjectIdentity },
		])
			expect(textureManifestProblems(bad)).toContain(
				"Texture must retain original file and pixel hashes",
			);

		expect(textureManifestProblems(fixture)).toEqual([]);
		expect(
			textureManifestProblems({
				...fixture,
				generations: fixture.generations.map(
					(generation: Record<string, unknown>) => ({
						...generation,
						provider:
							"local Magpie through installed system0-image-generation-gpt",
					}),
				),
			}),
		).toEqual([]);
		const src = fixture.generations[0];
		for (const change of [
			null,
			[],
			{ schemaVersion: 2 },
			{ project: "../other" },
			{ version: "latest" },
			{ root: "/textures/other/v1.0.0" },
			{ scope: { ...fixture.scope, officialIdentityRecolored: true } },
			{
				officialProjectIdentity: {
					...fixture.officialProjectIdentity,
					rgbaSha256: "bad",
				},
			},
			{ files: [] },
			{ files: [...fixture.files, fixture.files[0]] },
			{
				files: [
					{ ...fixture.files[0], path: `${fixture.root}/../outside.png` },
				],
			},
			{ generations: [] },
			{ generations: [src, src] },
			{
				generations: [
					{ ...src, model: "handmade-svg" },
					fixture.generations[1],
				],
			},
			{
				generations: [
					{ ...src, ownerReviewedExactBytes: true },
					fixture.generations[1],
				],
			},
			{ generations: [{ ...src, crop: true }, fixture.generations[1]] },
			{
				generations: [{ ...src, provider: "invented" }, fixture.generations[1]],
			},
		])
			expect(
				textureManifestProblems(
					change && !Array.isArray(change) ? { ...fixture, ...change } : change,
				).length,
			).toBeGreaterThan(0);
	});
});
