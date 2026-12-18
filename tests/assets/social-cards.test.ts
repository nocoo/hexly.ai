import { describe, expect, it } from "bun:test";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

import { readInventory } from "../../scripts/asset-storage";
import { copy } from "../../src/data/copy";
import identity from "../../src/data/projects/hexly-ai.json";
import { readProjects } from "../../src/data/read-projects";
import socialCards from "../../src/data/social-cards.json" with { type: "json" };
import { projectShareCard, siteShareCard } from "../../src/model/discovery";
import type { Project } from "../../src/model/project";
import {
	siteCardKey,
	socialCardFingerprint,
	socialCardIconPath,
	socialCardRendererSha,
} from "../../src/model/social-card";

const projects = readProjects();
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
const stem = (p: string) => (p.split("/").pop() ?? "").replace(/\.jpg$/, "");
const records = socialCards.projects as Record<
	string,
	{ path: string; bytes: number; sha256: string; fingerprint: string }
>;
const rendererSha256 = await socialCardRendererSha();

describe("share cards", () => {
	it("registers current, published cards for the home page and every project", async () => {
		expect(Object.keys(records).toSorted()).toEqual(
			projects.map((p) => p.id).toSorted(),
		);
		expect(socialCards.site.fingerprint).toBe(
			socialCardFingerprint({
				key: siteCardKey,
				title: `${copy.en.heroFirst} ${copy.en.heroSecond}`,
				description: "",
				category: "portfolio",
				archived: false,
				iconSha256: sha(
					await readFile(socialCardIconPath(identity as Project)),
				),
				rendererSha256,
			}),
		);
		expect(sha(await readFile(`public${socialCards.site.path}`))).toBe(
			socialCards.site.sha256,
		);
		expect(siteShareCard().image.url).toContain(stem(socialCards.site.path));

		const inv = new Map(readInventory().files.map((f) => [f.path, f]));
		const names = [
			socialCards.site.path,
			...Object.values(records).map((r) => r.path),
		];
		expect(new Set(names).size).toBe(names.length);
		const stale: string[] = [];
		for (const [id, rec] of [
			["site", socialCards.site],
			...Object.entries(records),
		] as const) {
			if (!/^\/og\/[a-z0-9-]+-\d{8}-[a-f0-9]{6}\.jpg$/.test(rec.path))
				stale.push(`${id}: bad name ${rec.path}`);
			if (inv.get(rec.path)?.sha256 !== rec.sha256)
				stale.push(`${id}: unpublished or hash mismatch ${rec.path}`);
		}
		for (const p of projects) {
			const rec = records[p.id];
			if (!rec) {
				stale.push(`${p.id}: not registered`);
				continue;
			}
			const fp = socialCardFingerprint({
				key: p.id,
				title: p.title,
				description: p.description.en,
				category: p.category,
				archived: p.archived,
				iconSha256: sha(await readFile(socialCardIconPath(p))),
				rendererSha256,
			});
			const bytes = await readFile(`public${rec.path}`).catch(() => null);
			if (rec.fingerprint !== fp) stale.push(`${p.id}: inputs changed`);
			if (!bytes || sha(bytes) !== rec.sha256 || bytes.length !== rec.bytes)
				stale.push(`${p.id}: bytes mismatch ${rec.path}`);
			expect(projectShareCard(p).image.url, p.id).toContain(stem(rec.path));
			expect(Object.hasOwn(p, "socialImage"), p.id).toBe(false);
		}
		expect(stale).toEqual([]);
	});
});
