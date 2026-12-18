import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, dirname, relative } from "node:path";
import { parseArgs } from "node:util";

import sharp from "sharp";

import { projectsDirectory, readProjects } from "../src/data/read-projects";
import { digest } from "./asset-storage";

async function writeImmutable(dest: string, data: Buffer) {
	try {
		await writeFile(dest, data, { flag: "wx" });
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
		if (!(await readFile(dest)).equals(data))
			throw new Error(`Refusing to overwrite archived artwork: ${dest}`, {
				cause: error,
			});
	}
}

const projects = readProjects();
const { values } = parseArgs({
	options: { project: { type: "string", multiple: true } },
});
for (const id of values.project ?? [])
	if (!projects.some((p) => p.id === id))
		throw new Error(`Unknown project: ${id}`);
const selected = projects.filter(
	(p) => !values.project || values.project.includes(p.id),
);
await mkdir("public/logos/display", { recursive: true });

for (const p of selected) {
	const preview = (size: number) =>
		p.logo.display.replace(/1024\.webp$/, `${size}.webp`);
	const source = await readFile(`public${p.logo.original}`);
	const meta = await sharp(source).metadata();
	for (const size of [32, 64, 160, 256, 512, 1024])
		await sharp(source)
			.resize(size, size, {
				fit: "contain",
				background: { r: 0, g: 0, b: 0, alpha: 0 },
			})
			.webp({ quality: 88, effort: 5 })
			.toFile(`public${preview(size)}`);
	Object.assign(p.logo, {
		width: meta.width,
		height: meta.height,
		bytes: source.length,
		sha256: digest(source),
		thumbnail: preview(160),
		display: preview(1024),
	});
	if (p.family) {
		const f = p.family;
		const root = `public${f.root}`;
		const studyPath = relative("/logos/family", dirname(f.root));
		const artworkId = basename(dirname(studyPath));
		const study = `artwork/logo-family/${studyPath}`;
		const finishing = `${study}/finishing/${f.finishing}`;
		const retained = f.method === "retained-original";
		const adapted = f.method === "reference-adaptation";
		const supplied = retained || adapted;
		const pres = JSON.parse(
			await readFile(`${study}/presentation.json`, "utf8"),
		) as { sourceRecord?: string };
		const rec = JSON.parse(
			await readFile(
				`${study}/${supplied ? "source.json" : (pres.sourceRecord ?? "response.json")}`,
				"utf8",
			),
		) as {
			output?: { path: string };
			artwork?: { path: string };
			reference?: { path: string };
		};
		const srcPath = adapted
			? rec.reference?.path
			: retained
				? rec.artwork?.path
				: rec.output?.path;
		if (!srcPath) throw new Error(`Missing study source: ${p.id}`);
		const n = f.foreground.width;
		await mkdir(root, { recursive: true });
		const files = [];
		for (const [name, src] of [
			[
				"transparent.png",
				`${finishing}/exports/${artworkId}-transparent-${n}.png`,
			],
			["icon.png", `${finishing}/exports/${artworkId}-icon-${n}.png`],
			["rounded.png", `${finishing}/exports/${artworkId}-rounded-${n}.png`],
			["white.png", `${finishing}/exports/${artworkId}-white-${n}.png`],
			["background.png", `${finishing}/background.png`],
			[
				adapted
					? "source.jpg"
					: retained
						? "source.png"
						: (f.rawFile ?? "raw.png"),
				`${study}/${srcPath}`,
			],
			[
				supplied ? "brief.txt" : "prompt.txt",
				`${study}/${supplied ? "brief.txt" : "prompt.txt"}`,
			],
		] as const) {
			const data = await readFile(src);
			await writeImmutable(`${root}/${name}`, data);
			files.push({
				path: `${f.root}/${name}`,
				bytes: data.length,
				sha256: digest(data),
			});
		}
		const manifestText = `${JSON.stringify({ study: studyPath, finishing: f.finishing, status: f.status, files }, null, "\t")}\n`;
		try {
			await writeFile(`${root}/manifest.json`, manifestText, { flag: "wx" });
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
			const m = JSON.parse(await readFile(`${root}/manifest.json`, "utf8")) as {
				study: string;
				finishing: string;
				files: { path: string; bytes: number; sha256: string }[];
			};
			if (
				m.study !== studyPath ||
				m.finishing !== f.finishing ||
				!files.every((x) =>
					m.files.some(
						(e) =>
							e.path === x.path && e.bytes === x.bytes && e.sha256 === x.sha256,
					),
				)
			)
				throw new Error(`Archived manifest disagrees with sources: ${root}`, {
					cause: error,
				});
		}
		for (const size of [32, 64, 160, 256, 512, 1024])
			await sharp(`${root}/icon.png`)
				.resize(size, size)
				.webp({ quality: 88, effort: 5 })
				.toFile(`${root}/icon-${size}.webp`);
		for (const [name, path] of [
			["background", `${root}/background.png`],
			["transparent", `${root}/transparent.png`],
			...(f.previous
				? ([["previous", `public${f.previous.original}`]] as const)
				: []),
		])
			await sharp(path)
				.resize(1024, 1024, {
					fit: "contain",
					background: { r: 0, g: 0, b: 0, alpha: 0 },
				})
				.webp({ quality: 88, effort: 5 })
				.toFile(`${root}/${name}-1024.webp`);
	}
	await writeFile(
		`${projectsDirectory}/${p.id}.json`,
		`${JSON.stringify(p, null, "\t")}\n`,
	);
}
console.info(`Built six preview sizes for ${selected.length} identities.`);
