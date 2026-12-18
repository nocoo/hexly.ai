import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, relative } from "node:path";
import { parseArgs } from "node:util";

import { readProjects } from "../src/data/read-projects";
import { assetUrl, cdnImage } from "../src/model/assets";
import {
	brandAsset,
	brandSourceLabel,
	projectTexture,
} from "../src/model/brand";
import {
	isChromeWebStoreProject,
	projectReadmePath,
} from "../src/model/catalogue";

const link = (url: string) => {
	const r = assetUrl(url);
	return r.startsWith("/") ? `https://hexly.ai${r}` : r;
};

async function buildProfiles(filterIds?: string[]) {
	const projects = readProjects();
	for (const id of filterIds ?? [])
		if (!projects.some((p) => p.id === id))
			throw new Error(`Unknown project: ${id}`);
	await mkdir("docs/profiles", { recursive: true });
	const existing = await readdir("docs/profiles");
	let nextNum = Math.max(
		0,
		...existing.map((n) => Number(n.match(/^(\d+)-/)?.[1] ?? 0)),
	);
	const index = [
		"# Project profiles",
		"",
		`${projects.length} projects in \`src/data/projects/\`. Run \`bun run docs:profiles\` after edits.`,
		"",
		"| Project | Catalogue artwork | Source primary | Source background |",
		"| --- | --- | --- | --- |",
	];
	for (const p of projects) {
		const name =
			existing.find((n) => n.endsWith(`-${p.id}.md`)) ??
			`${String(++nextNum).padStart(2, "0")}-${p.id}.md`;
		const artLabel =
			p.brandKit?.method === "archived-artwork"
				? `${brandSourceLabel(p, "en")} campaign kit`
				: p.brandKit
					? "Brand kit"
					: p.family
						? p.family.status === "adopted"
							? "Adopted family"
							: "Refined preview"
						: p.logo.kind === "original"
							? "Original asset"
							: "Profile emoji";
		index.push(
			`| [${p.emoji} ${p.title}](${name}) | ${artLabel} | ${p.colors.primary} | ${p.colors.background} |`,
		);
		if (filterIds && !filterIds.includes(p.id)) continue;

		const sections: string[] = [
			`# ${p.emoji} ${p.title}\n\n## Profile\n\n- Repository: [nocoo/${p.repo}](${p.repository})\n- ${isChromeWebStoreProject(p) ? "Chrome Web Store" : "Website"}: ${p.website ? `[${p.website}](${p.website})` : "None (opens repository)"}\n- Category: ${p.category} · Archived: ${p.archived ? "Yes" : "No"}\n- English: ${p.description.en}\n- Chinese: ${p.description.zh}`,
		];
		if (p.media?.screenshots?.length)
			sections.push(
				`## Product screenshots\n\n${p.media.screenshots.map((s) => `- ${s.alt.en} / ${s.alt.zh} (${s.width} × ${s.height}) — [Original](${link(s.src)})`).join("\n")}`,
			);
		if (p.overview)
			sections.push(
				`## Project goal\n\n${p.overview.goal.en}\n\n${p.overview.goal.zh}\n\n${p.overview.verified.revision ? `- [中文 README](${p.repository}/blob/main/${projectReadmePath(p, "zh")}) · [English README](${p.repository}/blob/main/${projectReadmePath(p, "en")}) · Verified ${p.overview.verified.date}\n\n` : ""}| Technology | Role | 用途 |\n| --- | --- | --- |\n${p.overview.techStack.map((t) => `| ${t.name} | ${t.role.en} | ${t.role.zh} |`).join("\n")}`,
			);
		sections.push(
			`## Current logo\n\n![${p.title}](${link(p.logo.thumbnail)})\n\n- Kind: ${p.logo.kind} · Subject: ${p.subject}\n- [Source](${link(p.logo.sourceUrl)}): \`${p.logo.sourcePath}\` · [Preserved asset](${link(cdnImage(p.logo.original, p.logo.display))})\n- ${p.logo.width} × ${p.logo.height} · ${p.logo.bytes} bytes · SHA-256: \`${p.logo.sha256}\`\n\n| Role | Value | Evidence |\n| --- | --- | --- |\n${p.colors.palette.map((c) => `| ${c.role} | \`${c.color}\` | ${c.source} |`).join("\n")}`,
		);
		if (p.presentationIcon)
			sections.push(
				`## Current textured icons\n\n![${p.title} icon](${link(`${p.presentationIcon.root}/rounded-160.webp`)})\n\n- [Square WebP](${link(`${p.presentationIcon.root}/icon-1024.webp`)}) · [Rounded WebP](${link(`${p.presentationIcon.root}/rounded-1024.webp`)}) · [Manifest](${link(`${p.presentationIcon.root}/manifest.json`)})`,
			);
		const tex = projectTexture(p);
		if (tex?.model)
			sections.push(
				`## Current campaign texture\n\n- ${tex.name.en} / ${tex.name.zh} (\`${tex.model}\`)\n- [Paper](${link(`${tex.root}/texture-light.webp`)}) · [Night](${link(`${tex.root}/texture-dark.webp`)}) · [Manifest](${link(`${tex.root}/manifest.json`)}) · [Review](${link(`${tex.root}/review.html`)})`,
			);
		if (p.brandKit)
			sections.push(
				`## Brand archive (v${p.brandKit.version})\n\n- [Light lockup](${link(brandAsset(p.brandKit, "lockup", "light"))}) · [Dark lockup](${link(brandAsset(p.brandKit, "lockup", "dark"))}) · [Manifest](${link(`${p.brandKit.root}/manifest.json`)}) · [Review](${link(`${p.brandKit.root}/review.html`)})\n\n${p.brandKit.description.en}`,
			);
		if (p.family) {
			const f = p.family;
			const supplied = !!f.method;
			sections.push(
				`## Refined identity\n\n![${p.title} refined](${link(`${f.root}/icon-160.webp`)})\n\n- Status: ${f.status} · Study \`${f.id}\` · Finishing \`${f.finishing}\` · Updated ${f.updated}\n- [Review HTML](../../artwork/logo-family/${relative("/logos/family", dirname(f.root))}/review.html) · [Transparent](${link(cdnImage(f.foreground.original, f.foreground.display))}) · [${supplied ? "Brief" : "Prompt"}](${link(`${f.root}/${supplied ? "brief" : "prompt"}.txt`)})`,
			);
		}
		await writeFile(`docs/profiles/${name}`, `${sections.join("\n\n")}\n`);
	}
	await writeFile("docs/profiles/README.md", `${index.join("\n")}\n`);
	console.info(`Updated ${projects.length} project profiles.`);
}

async function buildTexturesDoc() {
	const projects = readProjects();
	const profileFiles = new Map(
		(await readdir("docs/profiles"))
			.map((n) => [n.match(/^\d+-(.+)\.md$/)?.[1], n] as const)
			.filter((pair): pair is [string, string] => !!pair[0]),
	);
	const rows = [];
	for (const p of projects) {
		const tex = p.brandTexture ?? projectTexture(p);
		const version = p.brandTexture?.version ?? p.brandKit?.version;
		if (!tex || !version) continue;
		const provPath = `public/textures/${p.id}/v${version}/provenance.json`;
		const prov = existsSync(provPath)
			? JSON.parse(await readFile(provPath, "utf8"))
			: {};
		const history = existsSync(`public/textures/${p.id}`)
			? (await readdir(`public/textures/${p.id}`)).filter((n) =>
					n.startsWith("v"),
				).length
			: 1;
		rows.push({
			id: p.id,
			title: p.title,
			version,
			name: prov.design?.name ?? tex.name,
			opacity: p.brandTexture?.surfaceOpacity ?? 0,
			identityType: prov.design?.identityType ?? "unrecorded",
			language: prov.design?.language ?? "unrecorded",
			light: prov.contrast?.lightMinimum as number | undefined,
			dark: prov.contrast?.darkMinimum as number | undefined,
			history,
		});
	}
	const types = new Map<string, number>();
	for (const r of rows)
		types.set(r.identityType, (types.get(r.identityType) ?? 0) + 1);
	const ratio = (v?: number) =>
		v === undefined ? "—" : `${Number(v.toFixed(2))}:1`;
	const lines = [
		"# Project texture packs",
		"",
		`Current decorative surface for ${rows.length} catalogue entries. Generated by \`bun run docs:textures\`; never edit by hand.`,
		"",
		"| Identity | Packs |",
		"| --- | ---: |",
		...[...types]
			.sort((a, b) => b[1] - a[1])
			.map(([t, c]) => `| ${t} | ${c} |`),
		"",
		"| Project | Pack | Motif | 底纹 | Identity | Opacity | Contrast light/dark | Kept versions |",
		"| --- | --- | --- | --- | --- | ---: | --- | ---: |",
		...rows
			.sort((a, b) => a.id.localeCompare(b.id))
			.map((r) => {
				const ref = profileFiles.has(r.id)
					? `[${r.title}](profiles/${profileFiles.get(r.id)})`
					: r.title;
				return `| ${ref} | \`${r.version}\` | ${r.name?.en ?? "—"} | ${r.name?.zh ?? "—"} | ${r.identityType} / ${r.language} | ${r.opacity} | ${ratio(r.light)} · ${ratio(r.dark)} | ${r.history} |`;
			}),
		"",
	];
	await writeFile("docs/40-texture-packs.md", lines.join("\n"));
	console.info(`Wrote docs/40-texture-packs.md for ${rows.length} packs.`);
}

if (import.meta.main) {
	const { positionals, values } = parseArgs({
		args: process.argv.slice(2).filter((s) => s !== "--"),
		allowPositionals: true,
		options: { project: { type: "string", multiple: true } },
	});
	const target = positionals[0] ?? "all";
	if (target === "profiles" || target === "all")
		await buildProfiles(values.project);
	if (target === "textures" || target === "all") await buildTexturesDoc();
}
