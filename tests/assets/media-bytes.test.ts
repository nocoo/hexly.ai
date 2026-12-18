import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";

import sharp from "sharp";

import { digest, publicUrl, readInventory } from "../../scripts/asset-storage";
import { readProjects } from "../../src/data/read-projects";
import { assetKeyForPath, assetUrl, cdnImage } from "../../src/model/assets";

const projects = readProjects();

describe("hydrated public CDN material bytes", () => {
	it("maps all inventoried assets, preserves logos, and verifies Chrome badge", () => {
		const inv = readInventory();
		expect(inv.files.some((f) => f.key.startsWith("archives/sources/"))).toBe(
			false,
		);
		for (const p of projects) {
			const delivery = cdnImage(p.logo.original, p.logo.display);
			const entry = inv.files.find((f) => f.path === delivery);
			expect(entry, p.id).toBeDefined();
			if (!entry) throw new Error(p.id);
			expect(digest(readFileSync(`public${delivery}`)), p.id).toBe(
				entry.sha256,
			);
			if (delivery.endsWith(".svg"))
				expect(entry.sha256, p.id).toBe(p.logo.sha256);
		}
		for (const f of inv.files.filter(
			(f) => f.path && !/\.(html|css|js)$/.test(f.path),
		)) {
			expect(assetKeyForPath(f.path ?? ""), f.source).toBe(f.key);
			for (const a of f.aliases ?? []) expect(assetKeyForPath(a)).toBe(f.key);
		}
		const badge = inv.files.find(
			(f) => f.path === "/badges/chrome-web-store/v1.0.0/chrome-web-store.png",
		);
		if (!badge) throw new Error("Missing Chrome Web Store badge.");
		expect(badge.role).toBe("third-party-badge");
		expect(badge.sha256).toBe(
			"fbf289fca885e58a1507cc8c69a9df68f35e83e683825b3ad6cd617b0a17d79c",
		);
		expect(digest(readFileSync(badge.source))).toBe(badge.sha256);
		const receipt = JSON.parse(readFileSync(badge.provenance ?? "", "utf8"));
		expect(receipt.source).toMatchObject({
			rightsHolder: "Google LLC",
			guidance: "https://developer.chrome.com/docs/webstore/branding",
		});
		expect(receipt.files[0]).toMatchObject({
			width: 340,
			height: 96,
			sha256: badge?.sha256,
		});
	});

	it("delivers lean WebP square/rounded icons, opaque apple-touch icons, and multi-size ICOs", async () => {
		for (const p of projects.filter(
			(p) =>
				p.presentationIcon &&
				(p.presentationIcon.width < 1024 ||
					["frogie", "rio", "coffee", "squirrel", "workflow-sdk"].includes(
						p.id,
					)),
		)) {
			const icon = p.presentationIcon;
			if (!icon) throw new Error(p.id);
			const square = sharp(`public${icon.root}/icon-1024.webp`);
			expect((await square.metadata()).width).toBe(1024);
			expect((await square.stats()).isOpaque).toBe(true);
			const rounded = sharp(`public${icon.root}/rounded-1024.webp`);
			expect((await rounded.metadata()).width).toBe(1024);
			const px = await rounded.ensureAlpha().raw().toBuffer();
			expect([px[3], px[(512 * 1024 + 512) * 4 + 3]]).toEqual([0, 255]);
			const apple = sharp(`public${icon.root}/apple-touch-icon.png`);
			expect((await apple.metadata()).width).toBe(180);
			expect((await apple.stats()).isOpaque).toBe(true);
			const ico = await readFile(`public${icon.root}/favicon.ico`);
			expect([ico.readUInt16LE(2), ico.readUInt16LE(4)]).toEqual([1, 6]);
			for (const [i, size] of [16, 32, 48, 64, 128, 256].entries()) {
				const at = 6 + i * 16;
				const start = ico.readUInt32LE(at + 12);
				expect(
					(
						await sharp(
							ico.subarray(start, start + ico.readUInt32LE(at + 8)),
						).metadata()
					).width,
				).toBe(size);
			}
		}
	});

	it.each(["hooky", "r2shot"])(
		"verifies %s store screenshot receipts, hashes, and aspect ratios",
		async (id) => {
			const shots = projects.find((p) => p.id === id)?.media?.screenshots ?? [];
			expect(shots).toHaveLength(3);
			const inv = readInventory();
			for (const shot of shots) {
				const receipt = JSON.parse(readFileSync(shot.source ?? "", "utf8"));
				expect(receipt.project).toBe(id);
				expect(receipt.source.revision).toMatch(/^[a-f0-9]{40}$/);
				expect(receipt.source.materialsVersion).toBe("2.0.0");
				expect(receipt.source.rights.license).toBe("MIT");
				for (const path of [shot.src, shot.preview, shot.thumbnail]) {
					const file = inv.files.find((f) => f.path === path);
					if (!file) throw new Error(`Missing screenshot: ${path}`);
					expect([file.role, file.provenance, assetUrl(path ?? "")]).toEqual([
						"project-media",
						shot.source ?? "",
						publicUrl(file),
					]);
					const bytes = readFileSync(file.source);
					expect(digest(bytes)).toBe(file.sha256);
					const art = receipt.artifacts.find(
						(a: { path: string }) => a.path === path,
					);
					const meta = await sharp(bytes).metadata();
					expect([art.sha256, art.bytes, meta.width, meta.height]).toEqual([
						file.sha256,
						bytes.length,
						art.width,
						art.height,
					]);
					expect((meta.width ?? 0) / (meta.height ?? 1)).toBeCloseTo(
						shot.width / shot.height,
						2,
					);
					if (path === shot.src)
						expect([file.sha256, meta.width, meta.height]).toEqual([
							receipt.source.sha256,
							shot.width,
							shot.height,
						]);
					else
						expect(art).toMatchObject({
							derivedFrom: receipt.source.sha256,
							transform: { crop: false, recolor: false },
						});
				}
			}
		},
	);
});
