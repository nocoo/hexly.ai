import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
	existsSync,
	mkdirSync,
	readFileSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { basename, join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";

import coldStorage from "../src/data/cold-storage.json" with { type: "json" };
import { digest, filesIn } from "./asset-storage";

const expand = (target: string): string[] => {
	if (!existsSync(target)) throw new Error(`Missing backup path: ${target}`);
	return statSync(target).isFile() ? [target] : filesIn(target);
};

if (import.meta.main) {
	const { positionals, values } = parseArgs({
		args: process.argv.slice(2).filter((s) => s !== "--"),
		allowPositionals: true,
		options: {
			project: { type: "string" },
			folder: { type: "string", default: "futureColdBackups" },
			outDir: { type: "string", default: ".cloudflare/cold-backup" },
			upload: { type: "boolean", default: false },
		},
	});
	const project = values.project;
	if (!project || !/^[a-z0-9-]+$/.test(project) || !positionals.length)
		throw new Error(
			"Required: --project <slug> <path1> [path2 ...] [--folder futureColdBackups] [--upload]",
		);
	const folderMap = coldStorage.folders as Record<string, string>;
	const folderId = folderMap[values.folder];
	if (!folderId)
		throw new Error(
			`Unknown folder "${values.folder}". Valid: ${Object.keys(folderMap).join(", ")}`,
		);

	const root = process.cwd();
	const files = [
		...new Set(positionals.flatMap((p) => expand(resolve(root, p)))),
	]
		.map((abs) => ({
			abs,
			rel: relative(root, abs),
			bytes: statSync(abs).size,
		}))
		.sort((a, b) => a.rel.localeCompare(b.rel));
	if (!files.length) throw new Error("No files matched the supplied paths.");

	const date = new Date().toISOString().slice(0, 10);
	const outDir = resolve(root, values.outDir);
	mkdirSync(outDir, { recursive: true });
	const bundleName = `${project}-${date}.tar.zst`;
	const bundlePath = join(outDir, bundleName);
	const manifestPath = join(outDir, `${project}-${date}.manifest.json`);

	const entries = files.map((f) => ({
		path: f.rel,
		bytes: f.bytes,
		sha256: digest(readFileSync(f.abs)),
	}));
	const tar = Bun.spawn(["tar", "-chf", "-", "-C", root, "-T", "-"], {
		stdin: Buffer.from(`${files.map((f) => f.rel).join("\n")}\n`),
		stdout: "pipe",
		stderr: "inherit",
	});
	const zstd = Bun.spawn(["zstd", "-1", "-T0", "-f", "-o", bundlePath], {
		stdin: tar.stdout,
		stdout: "inherit",
		stderr: "inherit",
	});
	if ((await tar.exited) !== 0 || (await zstd.exited) !== 0)
		throw new Error("Failed to archive cold backup bundle.");

	const bundleData = readFileSync(bundlePath);
	const manifest = {
		schemaVersion: 1,
		createdAt: new Date().toISOString(),
		project,
		destination: {
			provider: coldStorage.provider,
			account: coldStorage.account,
			rootFolderName: coldStorage.rootFolderName,
			rootFolderId: coldStorage.rootFolderId,
			rootFolderUrl: coldStorage.rootFolderUrl,
			folderKey: values.folder,
			folderId,
		},
		bundle: {
			filename: bundleName,
			bytes: bundleData.length,
			sha256: digest(bundleData),
			md5: createHash("md5").update(bundleData).digest("hex"),
			fileCount: entries.length,
			rawBytes: entries.reduce((s, e) => s + e.bytes, 0),
		},
		entries,
	};
	writeFileSync(manifestPath, `${JSON.stringify(manifest, null, "\t")}\n`);

	if (!values.upload) {
		console.info(
			JSON.stringify(
				{
					mode: "dry-run",
					bundlePath,
					manifestPath,
					folderId,
					bundle: manifest.bundle,
				},
				null,
				2,
			),
		);
		process.exit(0);
	}
	const uploadOne = (filePath: string, mimeType: string) => {
		const out = execFileSync(
			"gdrive",
			[
				"mutate",
				"upload",
				filePath,
				"--parent",
				folderId,
				"--mime-type",
				mimeType,
			],
			{ encoding: "utf8", timeout: 30 * 60_000 },
		);
		const fileId = (out.match(/ID:\s*([A-Za-z0-9_-]+)/) ??
			out.match(/"id"\s*:\s*"([^"]+)"/))?.[1];
		if (!fileId)
			throw new Error(`Could not extract file ID from gdrive output: ${out}`);
		const info = JSON.parse(
			execFileSync("gdrive", ["readonly", "info", fileId, "--json"], {
				encoding: "utf8",
			}),
		) as { size?: string; webViewLink?: string };
		const expectedBytes = statSync(filePath).size;
		if (Number(info.size) !== expectedBytes)
			throw new Error(
				`Remote size mismatch for ${basename(filePath)}: expected ${expectedBytes}, got ${info.size}`,
			);
		return {
			filename: basename(filePath),
			fileId,
			bytes: expectedBytes,
			url: info.webViewLink ?? `https://drive.google.com/file/d/${fileId}/view`,
		};
	};
	console.info(
		JSON.stringify(
			{
				mode: "uploaded-verified",
				folderId,
				bundle: uploadOne(bundlePath, "application/zstd"),
				manifest: uploadOne(manifestPath, "application/json"),
			},
			null,
			2,
		),
	);
}
