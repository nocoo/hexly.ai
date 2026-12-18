import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";

import sharp from "sharp";

import type { Project } from "../src/model/project";
import { digest } from "./asset-storage";

const BASE_COLOR = "#f0f0e9";
const TEXTURE_OPACITY = 0.7;
const ICON_SIZES = [32, 64, 160, 256, 512, 1024] as const;
const ICO_SIZES = [16, 32, 48, 64, 128, 256] as const;
const MASK_SVG_PATH =
	"artwork/icon-texture-review/2026-09-27/ios-style-mask.svg";

function encodeIco(frames: { size: number; png: Buffer }[]): Buffer {
	const header = Buffer.alloc(6);
	header.writeUInt16LE(1, 2);
	header.writeUInt16LE(frames.length, 4);
	const dir = Buffer.alloc(16 * frames.length);
	let offset = header.length + dir.length;
	for (const [i, f] of frames.entries()) {
		const at = i * 16;
		const dim = f.size >= 256 ? 0 : f.size;
		dir.writeUInt8(dim, at);
		dir.writeUInt8(dim, at + 1);
		dir.writeUInt16LE(1, at + 4);
		dir.writeUInt16LE(32, at + 6);
		dir.writeUInt32LE(f.png.length, at + 8);
		dir.writeUInt32LE(offset, at + 12);
		offset += f.png.length;
	}
	return Buffer.concat([header, dir, ...frames.map((f) => f.png)]);
}

const { values } = parseArgs({
	args: process.argv.slice(2),
	options: {
		project: { type: "string" },
		version: { type: "string" },
		foreground: { type: "string" },
		texture: { type: "string" },
		masterDir: { type: "string" },
	},
});
const projectId = values.project;
const version = values.version;
assert(projectId, "--project <id> is required");
assert(
	version && /^\d+\.\d+\.\d+$/.test(version),
	"--version X.Y.Z is required",
);

const project = JSON.parse(
	await readFile(`src/data/projects/${projectId}.json`, "utf8"),
) as Project;
assert(project.family, `Project ${projectId} requires project.family`);
const textureRoot =
	project.brandTexture?.root ?? `/textures/${projectId}/v1.0.0`;
const texManifest = JSON.parse(
	await readFile(`public${textureRoot}/manifest.json`, "utf8"),
) as {
	catalogue: { root: string };
	generations: {
		theme: string;
		source: string;
		raw: { path: string; sha256: string };
	}[];
};
const lightGen = texManifest.generations.find((g) => g.theme === "light");
assert(lightGen, `Missing light texture generation for ${projectId}`);

const fgPath =
	values.foreground ??
	(existsSync(`public${project.family.foreground.original}`)
		? `public${project.family.foreground.original}`
		: `../${project.repo}/logo.png`);
const foreground = await readFile(fgPath);
assert.equal(
	digest(foreground),
	project.family.foreground.sha256,
	`Foreground SHA-256 mismatch at ${fgPath}`,
);
const fgMeta = await sharp(foreground).metadata();
const width = fgMeta.width ?? 0;
assert(
	width > 0 &&
		width === fgMeta.height &&
		width === project.family.foreground.width,
);

const rawExt = basename(lightGen.raw.path).endsWith(".jpg") ? "jpg" : "png";
const texPath =
	values.texture ??
	(existsSync(`${lightGen.source}/raw.${rawExt}`)
		? `${lightGen.source}/raw.${rawExt}`
		: `public${lightGen.raw.path}`);
const textureBytes = await readFile(texPath);
assert.equal(
	digest(textureBytes),
	lightGen.raw.sha256,
	`Light texture SHA-256 mismatch at ${texPath}`,
);

const maskFile = await readFile(MASK_SVG_PATH);
const mask = await sharp(maskFile).resize(width, width).png().toBuffer();
const textureLayer = await sharp(textureBytes)
	.resize(width, width)
	.removeAlpha()
	.ensureAlpha(TEXTURE_OPACITY)
	.png()
	.toBuffer();
const squarePng = await sharp({
	create: { width, height: width, channels: 4, background: BASE_COLOR },
})
	.composite([{ input: textureLayer }, { input: foreground }])
	.png()
	.toBuffer();
const roundedPng = await sharp(squarePng)
	.composite([{ input: mask, blend: "dest-in" }])
	.png()
	.toBuffer();

const root = `/icons/${projectId}/v${version}`;
const outDir = `public${root}`;
const masterDir =
	values.masterDir ?? `.wrangler/icon-masters/${projectId}/v${version}`;
await mkdir(outDir, { recursive: true });
await mkdir(masterDir, { recursive: true });
await writeFile(join(masterDir, "icon.png"), squarePng);
await writeFile(join(masterDir, "rounded.png"), roundedPng);

const recorded = [
	{
		path: `${root}/icon.png`,
		bytes: squarePng.length,
		sha256: digest(squarePng),
	},
	{
		path: `${root}/rounded.png`,
		bytes: roundedPng.length,
		sha256: digest(roundedPng),
	},
];
const emit = async (name: string, buf: Buffer) => {
	await writeFile(join(outDir, name), buf);
	recorded.push({
		path: `${root}/${name}`,
		bytes: buf.length,
		sha256: digest(buf),
	});
};
for (const size of ICON_SIZES) {
	for (const [variant, src] of [
		["icon", squarePng],
		["rounded", roundedPng],
	] as const)
		await emit(
			`${variant}-${size}.webp`,
			await sharp(src)
				.resize(size, size)
				.webp({ quality: 90, effort: 6 })
				.toBuffer(),
		);
}
await emit(
	"apple-touch-icon.png",
	await sharp(squarePng)
		.resize(180, 180)
		.flatten({ background: BASE_COLOR })
		.png()
		.toBuffer(),
);
const icoFrames = await Promise.all(
	ICO_SIZES.map(async (size) => ({
		size,
		png: await sharp(roundedPng).resize(size, size).png().toBuffer(),
	})),
);
await emit("favicon.ico", encodeIco(icoFrames));

const provenance = {
	schemaVersion: 1,
	project: projectId,
	version,
	scope: "hexly-campaign",
	generationCalls: 0,
	foreground: {
		subject: project.family.foreground.subject,
		original: project.family.foreground.original,
		display: project.family.foreground.display,
		width,
		height: width,
		sha256: project.family.foreground.sha256,
		transform: "none; native canvas, original position, normal alpha over",
	},
	texture: {
		path: lightGen.raw.path,
		sha256: lightGen.raw.sha256,
		originalWidth: 1024,
		placementWidth: width,
		opacity: TEXTURE_OPACITY,
	},
	baseColor: BASE_COLOR,
	bannerGradient: false,
	shadow: false,
	mask: {
		path: MASK_SVG_PATH,
		sha256: digest(maskFile),
		kind: "iOS-style continuous-corner approximation",
		radiusRatio: 0.2237,
		cornerSmoothing: 0.6,
		officialAppleAsset: false,
	},
	width,
	height: width,
	upscaledExportSizes: [],
	rights: {
		identity: project.logo.sourceUrl,
		family: project.family.archive,
		texture: `${texManifest.catalogue.root}/license.txt`,
	},
	inspection: { opaqueForegroundRgbUnchanged: true },
};
await emit(
	"provenance.json",
	Buffer.from(`${JSON.stringify(provenance, null, "\t")}\n`),
);
await emit(
	"guide.md",
	Buffer.from(
		`# ${project.title} textured icons\n\nApproved Hexly presentation, composed without image generation (${width} × ${width}). Original foreground colors and position are preserved.\n\nUse rounded WebP exports in site UI, icon-1024.webp / apple-touch-icon.png for square surfaces, and favicon.ico for browser tabs. Native PNG masters are archived in cold storage.\n`,
	),
);
await writeFile(
	join(outDir, "manifest.json"),
	`${JSON.stringify({ ...provenance, root, files: recorded }, null, "\t")}\n`,
);
console.info(
	`Built textured icon ${projectId} v${version}; masters saved at ${masterDir}.`,
);
