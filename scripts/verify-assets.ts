import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { readProjects } from "../src/data/read-projects";
import socialCardsJson from "../src/data/social-cards.json" with {
	type: "json",
};
import { brandAsset, brandTextureAsset, rasterBrand } from "../src/model/brand";
import {
	brandManifestProblems,
	textureManifestProblems,
} from "../src/model/brand-manifest";
import { siteSocialImage } from "../src/model/discovery";
import { digest, pool, readInventory } from "./asset-storage";

const socialCards = socialCardsJson as {
	projects: Record<string, { path: string }>;
};
const readJson = async (path: string) =>
	JSON.parse(await readFile(path, "utf8"));

async function assertImage(
	path: string,
	width: number,
	height: number,
	format?: string,
) {
	const meta = await sharp(path).metadata();
	if (
		meta.width !== width ||
		meta.height !== height ||
		(format && meta.format !== format)
	)
		throw new Error(
			`Incorrect image ${path}: ${meta.format} ${meta.width}x${meta.height}`,
		);
}

const projects = readProjects();
for (const p of projects) {
	if (p.source.statusEvidence) {
		const bytes = await readFile(p.source.statusEvidence.path);
		const ev = JSON.parse(bytes.toString()) as {
			owner: string;
			repositories: { name: string; revision: string; archived: boolean }[];
		};
		const repo = ev.repositories.find((r) => r.name === p.repo);
		if (
			digest(bytes) !== p.source.statusEvidence.sha256 ||
			p.repository !== `https://github.com/${ev.owner}/${p.repo}` ||
			repo?.revision !== p.source.repositoryRevision ||
			repo?.archived !== p.archived
		)
			throw new Error(`Repository status evidence differs: ${p.id}`);
	}
	if (p.logo.original.endsWith(".svg")) {
		if (digest(await readFile(`public${p.logo.original}`)) !== p.logo.sha256)
			throw new Error(`Original SVG checksum changed: ${p.id}`);
	} else if (!/^[a-f0-9]{64}$/.test(p.logo.sha256)) {
		throw new Error(`Invalid recorded original SHA-256: ${p.id}`);
	}
	if (p.presentationIcon) {
		const icon = p.presentationIcon;
		const m = await readJson(`public${icon.root}/manifest.json`);
		const texOk =
			m.texture.sourceMethod === "authored-family-background"
				? m.texture.path === `${p.family?.root}/background.png`
				: ["png", "jpg"].some(
						(e) =>
							m.texture.path === `${p.brandTexture?.root}/texture-light.${e}`,
					);
		if (
			m.project !== p.id ||
			m.version !== icon.version ||
			m.foreground.sha256 !== p.family?.foreground.sha256 ||
			!texOk ||
			m.width !== icon.width ||
			m.height !== icon.height ||
			m.generationCalls !== 0 ||
			!m.inspection.opaqueForegroundRgbUnchanged
		)
			throw new Error(`Icon manifest disagrees with catalogue: ${p.id}`);
		for (const v of ["icon", "rounded"] as const)
			for (const s of [32, 64, 160, 256, 512, 1024])
				await assertImage(`public${icon.root}/${v}-${s}.webp`, s, s, "webp");
		await assertImage(`public${icon.root}/apple-touch-icon.png`, 180, 180);
	}
	if (p.brandTexture) {
		const tex = p.brandTexture;
		const m = await readJson(`public${tex.root}/manifest.json`);
		const problems = textureManifestProblems(m);
		const ref =
			p.logo.kind === "candidate"
				? m.reviewCandidate
				: m.officialProjectIdentity;
		if (
			problems.length ||
			m.project !== p.id ||
			m.version !== tex.version ||
			JSON.stringify(m.catalogue) !== JSON.stringify(tex) ||
			ref?.sha256 !== p.logo.sha256
		)
			throw new Error(
				`Texture manifest disagrees: ${p.id}: ${problems.join("; ")}`,
			);
		for (const theme of ["light", "dark"] as const)
			for (const [preview, size] of [
				[false, 1024],
				[true, 320],
			] as const)
				await assertImage(
					`public${brandTextureAsset(tex, theme, preview)}`,
					size,
					size,
					"webp",
				);
	}
	if (p.brandKit) {
		const kit = p.brandKit;
		const m = await readJson(`public${kit.root}/manifest.json`);
		if (m.project !== p.id || m.version !== kit.version)
			throw new Error(`Brand manifest disagrees: ${p.id}`);
		if (kit.method === "archived-artwork") {
			const problems = brandManifestProblems(m);
			if (problems.length) throw new Error(`${p.id}: ${problems.join("; ")}`);
			if (
				m.officialProjectIdentity.sha256 !== p.logo.sha256 ||
				m.campaignInterpretation.sha256 !== p.family?.foreground.sha256
			)
				throw new Error(`Brand identity roles disagree: ${p.id}`);
		}
		const required = [
			...(["mark", "wordmark", "lockup", "icon"] as const).flatMap((n) => [
				brandAsset(kit, n, "light"),
				brandAsset(kit, n, "dark"),
			]),
			...[
				...(rasterBrand(kit)
					? ["hero.webp", "hero-square.webp", "provenance.json"]
					: ["favicon.svg"]),
				...(kit.hero?.themed
					? ["hero-dark.webp", "hero-square-dark.webp"]
					: []),
				"favicon.ico",
				"apple-touch-icon.png",
				"guide.md",
				"license.txt",
				"space-grotesk-ofl.txt",
			].map((n) => `${kit.root}/${n}`),
		];
		for (const asset of required)
			if (!existsSync(`public${asset}`))
				throw new Error(`Missing brand delivery: ${asset}`);
	}
	for (const size of [32, 64, 160, 256, 512, 1024])
		await assertImage(
			`public${p.logo.display.replace(/1024\.webp$/, `${size}.webp`)}`,
			size,
			size,
		);
	const card = socialCards.projects[p.id];
	if (!card) throw new Error(`Missing social card: ${p.id}`);
	await assertImage(`public${card.path}`, 1200, 630, "jpeg");
	if ((await readFile(`public${card.path}`)).byteLength > 400_000)
		throw new Error(`Social image too large: ${p.id}`);
	if (p.family) {
		const root = `public${p.family.root}`;
		for (const size of [32, 64, 160, 256, 512, 1024])
			await assertImage(`${root}/icon-${size}.webp`, size, size);
		for (const name of [
			...(p.family.previous ? ["previous"] : []),
			"background",
			"transparent",
		])
			await assertImage(`${root}/${name}-1024.webp`, 1024, 1024);
	}
}
await assertImage(`public${siteSocialImage}`, 1200, 630, "jpeg");
if ((await readFile(`public${siteSocialImage}`)).byteLength > 400_000)
	throw new Error("Home social image too large");
const inventory = readInventory();
await pool(
	inventory.files,
	async (file) => {
		const data = await readFile(file.source);
		if (data.length !== file.bytes || digest(data) !== file.sha256)
			throw new Error(`CDN asset checksum mismatch: ${file.source}`);
	},
	16,
);
console.info(
	`Verified ${projects.length} projects and ${inventory.files.length} inventory entries.`,
);
