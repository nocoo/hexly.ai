import { describe, expect, it } from "bun:test";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

import sharp from "sharp";

import { readProjects } from "../../src/data/read-projects";
import { brandAsset, brandSourceLabel } from "../../src/model/brand";
import { brandManifestProblems } from "../../src/model/brand-manifest";
import type { Project } from "../../src/model/project";

const sha = (bytes: Buffer | string) =>
	createHash("sha256").update(bytes).digest("hex");
const kits = readProjects().filter(
	(p) => p.brandKit?.method === "archived-artwork",
);
const manifest = (project: Project) =>
	readFile(`public${project.brandKit?.root}/manifest.json`, "utf8").then(
		JSON.parse,
	);

describe("Hexly campaign brand archives", () => {
	it.each(
		kits.filter((p) =>
			["frogie", "basalt", "neo", "pokepocket", "pi-agent-policy"].includes(
				p.id,
			),
		),
	)(
		"$id delivers valid manifests, outlined wordmarks, WebP assets, and ICO",
		async (p) => {
			const kit = p.brandKit;
			if (!kit || !p.family) throw new Error("Missing collection kit");
			expect(brandManifestProblems(await manifest(p)), p.id).toEqual([]);
			for (const theme of ["light", "dark"] as const) {
				const wordmark = await readFile(
					`public${brandAsset(kit, "wordmark", theme)}`,
					"utf8",
				);
				expect(wordmark).not.toMatch(
					/<(text|image|script|foreignObject)\b|(?:href|src)=|@import|url\(/i,
				);
				for (const asset of ["mark", "icon", "lockup"] as const) {
					const meta = await sharp(
						`public${brandAsset(kit, asset, theme)}`,
					).metadata();
					expect(meta.format).toBe("webp");
					expect(meta.width).toBeGreaterThan(0);
				}
			}
			expect(
				(await sharp(`public${kit.root}/hero.webp`).metadata()).format,
			).toBe("webp");
			expect(
				(await sharp(`public${kit.root}/hero-square.webp`).metadata()).format,
			).toBe("webp");
			const ico = await readFile(`public${kit.root}/favicon.ico`);
			expect([ico.readUInt16LE(2), ico.readUInt16LE(4)]).toEqual([1, 6]);
			expect(brandSourceLabel(p, "en")).toBeTruthy();
		},
	);

	it("rejects identity substitution and product UI mutation in brand manifests", async () => {
		const frogie = kits.find((p) => p.id === "frogie");
		if (!frogie) throw new Error("Missing frogie");
		const m = await manifest(frogie);
		expect(brandManifestProblems(m)).toEqual([]);
		expect(
			brandManifestProblems({
				...m,
				scope: { ...m.scope, productUIChanged: true },
			}).length,
		).toBeGreaterThan(0);
		expect(
			brandManifestProblems({
				...m,
				officialProjectIdentity: {
					...m.officialProjectIdentity,
					sha256: sha("mutated"),
				},
			}).length,
		).toBeGreaterThan(0);
	});
});
