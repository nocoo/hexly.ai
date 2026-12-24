import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { constants, existsSync, readdirSync, readFileSync } from "node:fs";
import {
	appendFile,
	copyFile,
	mkdir,
	open,
	readFile,
	rm,
	writeFile,
} from "node:fs/promises";
import { basename, dirname, extname } from "node:path";
import { setTimeout } from "node:timers/promises";
import { parseArgs } from "node:util";

import storage from "../src/data/media-storage.json" with { type: "json" };
import identity from "../src/data/projects/hexly-ai.json" with { type: "json" };
import { readProjects } from "../src/data/read-projects";
import socialCardsJson from "../src/data/social-cards.json" with { type: "json" };
import { defaultAssetKey } from "../src/model/assets";
import { cacheControl, mediaTypes } from "./media-r2";

const socialCards = socialCardsJson as {
	projects: Record<string, { path: string }>;
};
const inventoryPath = "docs/assets/inventory.json";
const receiptPath = "docs/assets/publication.jsonl";
export const binaryRe =
	/\.(?:png|jpe?g|webp|avif|gif|ico|woff2?|ttf|otf|zip|pdf|pptx|mp[34]|wav|webm|mov|m4v|mkv)$/i;
export const appFiles = new Set([
	"_headers",
	"_redirects",
	"robots.txt",
	"preferences.js",
]);
const packRe =
	/^\/(textures|icons)\/([a-z0-9-]+)\/v(\d+\.\d+\.\d+)\/([a-zA-Z0-9][a-zA-Z0-9._-]*)$/;
const shotRe = /^\/screenshots\/([a-z0-9-]+)\/([a-z0-9-]+)\/v(\d+\.\d+\.\d+)\//;
const directRe = /^\/(?:brands\/[^/]+\/v\d+\.\d+\.\d+\/|logos\/family\/)/;

export interface StoredAsset {
	source: string;
	path?: string;
	aliases?: string[];
	version: string;
	key: string;
	bytes: number;
	sha256: string;
	contentType: string;
	project: string;
	role:
		| "official-project-identity"
		| "hexly-campaign"
		| "project-media"
		| "third-party-badge"
		| "licensed-font"
		| "source-archive";
	provenance: string;
}
export interface AssetInventory {
	schemaVersion: 1;
	sourceRevision: string;
	bucket: string;
	origin: string;
	files: StoredAsset[];
}
export const digest = (bytes: Uint8Array) =>
	createHash("sha256").update(bytes).digest("hex");
export const publicUrl = (asset: Pick<StoredAsset, "key">) =>
	`${storage.origin}/${asset.key}`;

const retiredAssets = (): StoredAsset[] =>
	existsSync("docs/assets/retired.json")
		? JSON.parse(readFileSync("docs/assets/retired.json", "utf8")).files
		: [];

export function checkTrackedAssets() {
	const tracked = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
		.split("\0")
		.filter((p) => binaryRe.test(p));
	if (tracked.length)
		throw new Error(
			`Tracked material binaries (${tracked.length}):\n${tracked.slice(0, 12).join("\n")}\nPublish materials to R2; see docs/21-asset-storage.md.`,
		);
	console.info("No material binaries are tracked in Git.");
}

export function readInventory(): AssetInventory {
	const data = JSON.parse(
		readFileSync(inventoryPath, "utf8"),
	) as AssetInventory;
	if (
		data.schemaVersion !== 1 ||
		data.bucket !== storage.bucket ||
		data.origin !== storage.origin
	)
		throw new Error("Asset inventory disagrees with the storage contract.");
	const keys = new Map<string, string>();
	const paths = new Set<string>();
	const sources = new Set<string>();
	const retired = retiredAssets();
	const retiredKeys = new Set(retired.map((f) => f.key));
	const retiredSources = new Set(retired.map((f) => f.source));
	for (const f of data.files) {
		if (retiredKeys.has(f.key) || retiredSources.has(f.source))
			throw new Error(`Retired asset remains in inventory: ${f.source}`);
		if (
			!/^[a-f0-9]{64}$/.test(f.sha256) ||
			!Number.isSafeInteger(f.bytes) ||
			f.bytes < 1 ||
			sources.has(f.source) ||
			!f.source ||
			f.source.startsWith("/") ||
			f.source.split("/").includes("..") ||
			!/^[a-zA-Z0-9/_.-]+$/.test(f.key) ||
			f.key.startsWith("/") ||
			f.key.split("/").includes("..") ||
			!/^(?:historical|\d+\.\d+\.\d+)$/.test(f.version) ||
			(keys.has(f.key) && keys.get(f.key) !== f.sha256)
		)
			throw new Error(`Invalid or conflicting asset: ${f.source}`);
		keys.set(f.key, f.sha256);
		sources.add(f.source);
		for (const p of [f.path, ...(f.aliases ?? [])].filter(Boolean)) {
			if (
				!p ||
				!/^\/[a-zA-Z0-9/_.-]+$/.test(p) ||
				p.split("/").includes("..") ||
				paths.has(p)
			)
				throw new Error(`Invalid or conflicting public path: ${p}`);
			paths.add(p);
		}
	}
	return data;
}

export function filesIn(dir: string): string[] {
	if (!existsSync(dir)) return [];
	return readdirSync(dir, { withFileTypes: true })
		.flatMap((e) => {
			const p = `${dir}/${e.name}`;
			return e.name.startsWith(".") || e.isSymbolicLink()
				? []
				: e.isDirectory()
					? filesIn(p)
					: [p];
		})
		.sort();
}

export function assetKey(path: string, sha256: string, project: string) {
	const ext = extname(path).toLowerCase();
	const stem = basename(path, extname(path))
		.toLowerCase()
		.replace(/[^a-z0-9-]+/g, "-");
	const pack = path.match(packRe);
	if (pack) {
		if (pack[2] !== project)
			throw new Error(
				`Texture/icon path and catalogue project disagree: ${path}`,
			);
		return pack[1] === "icons" && ext === ".webp"
			? `projects/${project}/icons/v${pack[3]}/${stem}-${sha256.slice(0, 12)}.webp`
			: `projects/${project}/${pack[1]}/v${pack[3]}/${pack[4]}`;
	}
	if (directRe.test(path)) return path.slice(1);
	const shot = path.match(shotRe);
	if (shot) {
		if (shot[1] !== project)
			throw new Error(
				`Screenshot path and catalogue project disagree: ${path}`,
			);
		return `projects/${project}/screenshots/${shot[2]}/v${shot[3]}/${stem}-${sha256.slice(0, 12)}${ext}`;
	}
	const prefix =
		project === "hexly-ai" ? "shared/site" : `projects/${project}/identity`;
	return `${prefix}/v1.0.0/${stem}-${sha256.slice(0, 12)}${ext}`;
}

export async function inventory(options: { prune?: boolean } = {}) {
	const projects = readProjects();
	const previous = existsSync(inventoryPath) ? readInventory() : undefined;
	const prevMap = new Map(previous?.files.map((f) => [f.source, f]));
	const retired = retiredAssets();
	const retiredSources = new Set(retired.map((f) => f.source));
	const retiredKeys = new Set(retired.map((f) => f.key));
	const sources = new Map<string, string>();
	for (const s of filesIn("public"))
		if (!appFiles.has(s.slice(7)) && !/\.(html|css|js)$/.test(s))
			sources.set(s, `/${s.slice(7)}`);
	if (!options.prune) {
		for (const [s, prev] of prevMap)
			if (!sources.has(s) && prev.path) sources.set(s, prev.path);
	}
	for (const [s, p] of [
		["src/fonts/journey-cjk.woff2", "/fonts/journey-cjk.woff2"],
		[
			"node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2",
			"/fonts/space-grotesk.woff2",
		],
		[
			"node_modules/@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2",
			"/fonts/geist-mono.woff2",
		],
	] as const)
		sources.set(s, p);

	const files: StoredAsset[] = [];
	for (const [source, path] of [...sources].sort(([a], [b]) =>
		a.localeCompare(b),
	)) {
		if (retiredSources.has(source))
			throw new Error(`Retired asset reintroduced: ${source}`);
		const old = prevMap.get(source);
		if (!existsSync(source)) {
			if (!old) throw new Error(`Missing source: ${source}`);
			files.push(old);
			continue;
		}
		const bytes = await readFile(source);
		const sha256 = digest(bytes);
		if (old && old.sha256 === sha256 && !retiredKeys.has(old.key)) {
			files.push(old.path ? old : { ...old, path });
			continue;
		}
		if (
			old &&
			old.sha256 !== sha256 &&
			!options.prune &&
			!/\.(html|css|js)$/.test(source)
		)
			throw new Error(
				`Published source changed: ${source}. Add a version instead.`,
			);
		const project =
			projects.find(
				(p) =>
					path === p.logo.original ||
					path.startsWith(`/logos/display/${p.id}-`) ||
					path === socialCards.projects[p.id]?.path ||
					path.startsWith(`/brands/${p.id}/`) ||
					path.startsWith(`/textures/${p.id}/`) ||
					path.startsWith(`/icons/${p.id}/`) ||
					(p.family && path.startsWith(`${p.family.root}/`)),
			) ??
			projects.find((p) => source.includes(`/${p.id}/`)) ??
			identity;
		const official =
			(path === project.logo.original && project.logo.kind !== "candidate") ||
			/\/official-logo\./.test(source);
		const shot = path.match(shotRe);
		const badge = path.match(/^\/badges\/([a-z0-9-]+)\/v(\d+\.\d+\.\d+)\//);
		files.push({
			source,
			path,
			version: path.startsWith("/logos/family/")
				? "historical"
				: (path.match(/\/v(\d+\.\d+\.\d+)\//)?.[1] ?? "1.0.0"),
			bytes: bytes.length,
			sha256,
			key: assetKey(path, sha256, project.id),
			contentType:
				mediaTypes[extname(source).toLowerCase()] ?? "application/octet-stream",
			project: project.id,
			role: official
				? "official-project-identity"
				: badge
					? "third-party-badge"
					: shot
						? "project-media"
						: /\.(woff2?|ttf|otf)$/.test(source)
							? "licensed-font"
							: "hexly-campaign",
			provenance: official
				? project.logo.sourceUrl
				: badge
					? `docs/assets/hexly-ai/badges/${badge[1]}/v${badge[2]}.json`
					: shot
						? `docs/assets/${project.id}/screenshots/${shot[2]}/v${shot[3]}.json`
						: /^\/(?:brands|textures|icons)\/[^/]+\/v\d+\.\d+\.\d+\//.test(path)
							? `${dirname(path)}/provenance.json`
							: path.startsWith("/textures/")
								? "docs/27-project-textures.md"
								: "docs/02-identity-rules.md",
		});
	}
	const canonical = new Map<string, string>();
	for (const f of files) {
		if (/\.(html|css|js)$/.test(f.source)) continue;
		const existing = canonical.get(f.sha256);
		if (existing) f.key = existing;
		else canonical.set(f.sha256, f.key);
		if (retiredKeys.has(f.key))
			throw new Error(`Retired object reintroduced: ${f.key}`);
	}
	const doc: AssetInventory = {
		schemaVersion: 1,
		sourceRevision:
			previous?.sourceRevision ??
			execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
		...storage,
		files,
	};
	await mkdir(dirname(inventoryPath), { recursive: true });
	await writeFile(inventoryPath, `${JSON.stringify(doc, null, "\t")}\n`);
	const routes = Object.fromEntries(
		files.flatMap((f) =>
			[f.path, ...(f.aliases ?? [])]
				.filter(
					(p): p is string =>
						!!p && !/\.(html|css|js)$/.test(p) && f.key !== defaultAssetKey(p),
				)
				.map((p) => [p, f.key]),
		),
	);
	await writeFile(
		"src/data/asset-routes.json",
		`${JSON.stringify(routes, null, "\t")}\n`,
	);
	console.info(
		`Inventoried ${files.length} source paths, ${new Set(files.map((f) => f.key)).size} objects.`,
	);
}

let apiRetryAt = 0;

export async function retry<T>(op: () => Promise<T>): Promise<T> {
	for (let i = 0; ; i++) {
		try {
			return await op();
		} catch (err) {
			if (
				i >= 2 ||
				(err instanceof Error &&
					/mismatch|changed|conflict|HTTP 40[0134]/i.test(err.message))
			)
				throw err;
			const delay = Math.max(
				750 * 2 ** i,
				err instanceof Error && "retryAfterMs" in err
					? Number(err.retryAfterMs)
					: 0,
			);
			await setTimeout(delay);
		}
	}
}

async function request(url: string, init: RequestInit = {}) {
	if (url.startsWith("https://api.cloudflare.com/") && Date.now() < apiRetryAt)
		await setTimeout(apiRetryAt - Date.now());
	const res = await fetch(url, {
		...init,
		redirect: "error",
		signal: AbortSignal.timeout(120_000),
		headers: { "User-Agent": "hexly-assets/1.0", ...init.headers },
	});
	if (res.status >= 500 || res.status === 429) {
		const retryAfterMs =
			res.status === 429
				? Math.min(
						300_000,
						Math.max(
							60_000,
							Number(res.headers.get("retry-after") ?? "60") * 1000 || 60_000,
						),
					)
				: 0;
		if (res.status === 429) apiRetryAt = Date.now() + retryAfterMs;
		await res.arrayBuffer();
		throw Object.assign(new Error(`HTTP ${res.status}: ${url}`), {
			retryAfterMs,
		});
	}
	return res;
}

export async function verifiedBytes(file: StoredAsset, url = publicUrl(file)) {
	try {
		return await retry(async () => {
			const res = await request(url);
			if (res.status !== 200) throw new Error(`HTTP ${res.status}: ${url}`);
			const bytes = new Uint8Array(await res.arrayBuffer());
			if (bytes.length !== file.bytes || digest(bytes) !== file.sha256)
				throw new Error(`Asset checksum/size mismatch: ${file.source}`);
			if (
				res.headers.get("content-type")?.split(";")[0] !==
				file.contentType.split(";")[0]
			)
				throw new Error(`Asset MIME mismatch: ${file.source}`);
			return bytes;
		});
	} catch (cause) {
		throw new Error(
			`${cause instanceof Error ? cause.message : String(cause)} [${file.key}]`,
			{ cause },
		);
	}
}

export async function verifiedPublication(file: StoredAsset, delayMs = 60_000) {
	const check = async () => {
		try {
			return await verifiedBytes(file);
		} catch (e) {
			if (e instanceof Error && e.message.startsWith("HTTP 404:")) return null;
			throw e;
		}
	};
	const direct = await check();
	if (direct) return direct;
	await verifiedBytes(file, `${publicUrl(file)}?inspect=${randomUUID()}`);
	for (let i = 0; i < 3; i++) {
		await setTimeout(delayMs);
		const hit = await check();
		if (hit) return hit;
	}
	throw new Error(
		`Canonical URL still returns HTTP 404 after bounded cache wait: ${file.key}`,
	);
}

export async function pool<T>(
	items: T[],
	op: (item: T) => Promise<void>,
	concurrency: number,
) {
	let idx = 0;
	let stopped = false;
	const settled = await Promise.allSettled(
		Array.from({ length: Math.min(concurrency, items.length) }, async () => {
			while (!stopped && idx < items.length) {
				const item = items[idx++];
				if (item === undefined) break;
				try {
					await op(item);
				} catch (err) {
					stopped = true;
					throw err;
				}
			}
		}),
	);
	for (const r of settled) if (r.status === "rejected") throw r.reason;
}

function credentials() {
	const token = process.env.CLOUDFLARE_API_TOKEN ?? "";
	let account = process.env.CLOUDFLARE_ACCOUNT_ID;
	let authenticated = false;
	if (!account || !token) {
		const whoami = JSON.parse(
			execFileSync("cf", ["auth", "whoami", "--json"], {
				encoding: "utf8",
				stdio: ["ignore", "pipe", "pipe"],
			}),
		) as {
			authenticated?: boolean;
			tokenValid?: boolean;
			account?: { id?: string };
			accounts?: { id: string }[];
		};
		authenticated = whoami.authenticated === true && whoami.tokenValid === true;
		account ??=
			whoami.account?.id ??
			(whoami.accounts?.length === 1 ? whoami.accounts[0]?.id : undefined);
	}
	if (!account || (!token && !authenticated))
		throw new Error(
			"Set CLOUDFLARE_API_TOKEN or authenticate via `cf auth login` (and select an account).",
		);
	return { token, account };
}

export async function authenticatedRequest(
	auth: { token: string; account: string },
	operation: (token: string) => Promise<Response>,
	refresh = credentials,
) {
	const used = auth.token;
	const res = await operation(used);
	if (res.status !== 401) return res;
	await res.arrayBuffer();
	const renewed = refresh();
	if (renewed.account !== auth.account)
		throw new Error("Authenticated account changed; stopped.");
	if (renewed.token === used)
		throw new Error(
			"R2 authorization failed without a credential refresh; stopped.",
		);
	auth.token = renewed.token;
	return operation(renewed.token);
}

function makeR2Client() {
	const auth = credentials();
	let refreshedAt = Date.now();
	return (
		method: "PUT" | "DELETE",
		key: string,
		init: RequestInit & { sourcePath?: string } = {},
	) => {
		if (!auth.token) {
			if (method !== "PUT" || !init.sourcePath)
				throw new Error(
					"The authenticated cf CLI fallback supports uploads only.",
				);
			const contentType = new Headers(init.headers).get("Content-Type");
			if (!contentType) throw new Error(`Missing upload MIME type: ${key}`);
			execFileSync(
				"cf",
				[
					"r2",
					"objects",
					"put",
					key,
					"--bucket-name",
					storage.bucket,
					"--file",
					init.sourcePath,
					"--content-type",
					contentType,
				],
				{ encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
			);
			return Promise.resolve({
				ok: true,
				status: undefined,
				arrayBuffer: async () => new ArrayBuffer(0),
			});
		}
		if (Date.now() - refreshedAt > 30 * 60_000) {
			const next = credentials();
			if (next.account !== auth.account)
				throw new Error("Authenticated account changed; stopped.");
			auth.token = next.token;
			refreshedAt = Date.now();
		}
		const url = `https://api.cloudflare.com/client/v4/accounts/${auth.account}/r2/buckets/${storage.bucket}/objects/${key}`;
		return authenticatedRequest(auth, (token) =>
			retry(() =>
				request(url, {
					...init,
					method,
					headers: { Authorization: `Bearer ${token}`, ...init.headers },
				}),
			),
		);
	};
}

export async function publish(files: StoredAsset[], concurrency: number) {
	await mkdir(".cloudflare", { recursive: true });
	const lockPath = ".cloudflare/assets-publish.lock";
	const lock = await open(lockPath, "wx");
	await lock.writeFile(String(process.pid));
	try {
		const r2 = makeR2Client();
		const completed = new Set(
			existsSync(receiptPath)
				? readFileSync(receiptPath, "utf8")
						.trim()
						.split("\n")
						.filter(Boolean)
						.map((l) => {
							const r = JSON.parse(l);
							return `${r.key}:${r.sha256}`;
						})
				: [],
		);
		let count = 0;
		let nextPut = Date.now();
		await pool(
			files,
			async (file) => {
				if (completed.has(`${file.key}:${file.sha256}`)) {
					count++;
					return;
				}
				const head = await retry(() =>
					request(`${publicUrl(file)}?inspect=${randomUUID()}`, {
						method: "HEAD",
					}),
				);
				if (![200, 404].includes(head.status))
					throw new Error(`HTTP ${head.status}: ${file.key}`);
				if (head.status === 404) {
					const bytes = await readFile(file.source);
					if (bytes.length !== file.bytes || digest(bytes) !== file.sha256)
						throw new Error(`Source changed: ${file.source}`);
					const delay = Math.max(0, nextPut - Date.now());
					nextPut = Math.max(Date.now(), nextPut) + 700;
					await setTimeout(delay);
					const res = await r2("PUT", file.key, {
						body: bytes,
						sourcePath: file.source,
						headers: {
							"Content-Type": file.contentType,
							"Content-Length": String(file.bytes),
							"Cache-Control": cacheControl,
							"cf-r2-data-catalog-check": "true",
						},
					});
					if (!res.ok)
						throw new Error(`R2 upload HTTP ${res.status}: ${file.key}`);
					await res.arrayBuffer();
				}
				await verifiedPublication(file);
				await appendFile(
					receiptPath,
					`${JSON.stringify({ key: file.key, url: publicUrl(file), sha256: file.sha256, bytes: file.bytes, contentType: file.contentType, verifiedAt: new Date().toISOString(), action: head.status === 200 ? "reused" : "uploaded" })}\n`,
				);
				if (++count % 25 === 0 || count === files.length)
					console.info(`Verified ${count}/${files.length}: ${file.key}`);
			},
			concurrency,
		);
	} finally {
		await lock.close();
		await rm(lockPath);
	}
}

export async function hydrate(files: StoredAsset[], concurrency: number) {
	const cache = ".cloudflare/asset-cache";
	await mkdir(cache, { recursive: true });
	const byHash = new Map<string, StoredAsset[]>();
	for (const f of files)
		byHash.set(f.sha256, [...(byHash.get(f.sha256) ?? []), f]);
	let fetched = 0;
	await pool(
		[...byHash.values()],
		async (copies) => {
			const file = copies[0];
			const missing = copies.filter((f) => !existsSync(f.source));
			if (!file || !missing.length) return;
			const cached = `${cache}/${file.sha256}`;
			if (!existsSync(cached)) {
				const local = copies.find((f) => existsSync(f.source));
				const bytes = local
					? new Uint8Array(await readFile(local.source))
					: await verifiedBytes(file);
				if (digest(bytes) !== file.sha256)
					throw new Error(`Hydration checksum mismatch: ${file.source}`);
				await writeFile(cached, bytes);
				fetched++;
			}
			if (digest(await readFile(cached)) !== file.sha256)
				throw new Error(`Cached checksum mismatch: ${file.source}`);
			for (const c of missing) {
				await mkdir(dirname(c.source), { recursive: true });
				await copyFile(cached, c.source, constants.COPYFILE_EXCL);
			}
		},
		concurrency,
	);
	console.info(`Hydrated ${files.length} paths; ${fetched} cache additions.`);
}

export async function pruneAssetCache(validHashes: Set<string>) {
	const cache = ".cloudflare/asset-cache";
	if (!existsSync(cache)) return 0;
	const stale = readdirSync(cache).filter((n) => !validHashes.has(n));
	await pool(stale, (n) => rm(`${cache}/${n}`, { force: true }), 32);
	if (stale.length)
		console.info(`Pruned ${stale.length} obsolete asset cache object(s).`);
	return stale.length;
}

export async function retireObjects(
	keys: string[],
	execute: boolean,
	concurrency: number,
) {
	const protectedKeys = new Set(readInventory().files.map((f) => f.key));
	if (existsSync("docs/assets/external-consumers.json"))
		for (const o of JSON.parse(
			readFileSync("docs/assets/external-consumers.json", "utf8"),
		).objects)
			protectedKeys.add(o.key);
	for (const f of filesIn("docs/media").filter((p) => p.endsWith(".json"))) {
		const txt = readFileSync(f, "utf8");
		for (const m of txt.matchAll(
			/"key"\s*:\s*"([^"]+)"|https:\/\/h\.no\.mt\/([^"'\s]+)/g,
		))
			if (m[1] || m[2]) protectedKeys.add(m[1] ?? m[2] ?? "");
	}
	const uniqueKeys = [...new Set(keys)].sort();
	for (const k of uniqueKeys)
		if (protectedKeys.has(k))
			throw new Error(`Refusing to retire protected key: ${k}`);
	if (!execute) {
		console.info(
			JSON.stringify(
				{
					mode: "dry-run",
					bucket: storage.bucket,
					retireCount: uniqueKeys.length,
					sample: uniqueKeys.slice(0, 10),
				},
				null,
				2,
			),
		);
		return;
	}
	const r2 = makeR2Client();
	let deleted = 0;
	let absent = 0;
	await pool(
		uniqueKeys,
		async (key) => {
			const res = await r2("DELETE", key);
			await res.arrayBuffer();
			if (res.status === 404) absent++;
			else if (res.ok) deleted++;
			else throw new Error(`R2 delete HTTP ${res.status}: ${key}`);
			await appendFile(
				"docs/assets/r2-retirements.jsonl",
				`${JSON.stringify({ key, status: res.status === 404 ? "already-absent" : "deleted", retiredAt: new Date().toISOString() })}\n`,
			);
		},
		concurrency,
	);
	console.info(
		`R2 retirement complete: ${uniqueKeys.length} keys (deleted=${deleted}, already-absent=${absent}).`,
	);
}

if (import.meta.main) {
	const { positionals, values } = parseArgs({
		args: process.argv.slice(2).filter((s) => s !== "--"),
		allowPositionals: true,
		options: {
			project: { type: "string" },
			scope: { type: "string", default: "public" },
			limit: { type: "string" },
			concurrency: { type: "string", default: "8" },
			upload: { type: "boolean", default: false },
			prune: { type: "boolean", default: false },
			plan: { type: "string" },
			execute: { type: "boolean", default: false },
		},
	});
	const cmd = positionals[0];
	const concurrency = Number(values.concurrency);
	if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 16)
		throw new Error("Concurrency must be 1–16.");
	const limit = values.limit === undefined ? undefined : Number(values.limit);
	if (limit !== undefined && (!Number.isSafeInteger(limit) || limit < 1))
		throw new Error("Limit must be a positive integer.");
	if (cmd === "check-tracked") checkTrackedAssets();
	else if (cmd === "inventory") await inventory({ prune: values.prune });
	else if (cmd === "retire") {
		if (!values.plan)
			throw new Error("Required: --plan <retire-plan.json> [--execute]");
		const plan = JSON.parse(readFileSync(values.plan, "utf8")) as {
			keys?: string[];
		};
		if (!Array.isArray(plan.keys))
			throw new Error("Retirement plan JSON must contain a keys[] array.");
		await retireObjects(plan.keys, values.execute, concurrency);
	} else {
		const data = readInventory();
		if (
			values.project &&
			![...readProjects().map((p) => p.id), "hexly-ai"].includes(
				values.project,
			) &&
			!(
				["plan", "url", "verify", "hydrate"].includes(cmd ?? "") &&
				data.files.some((f) => f.project === values.project)
			)
		)
			throw new Error(`Unknown catalogue project: ${values.project}`);
		const selected = data.files.filter(
			(f) => f.path && (!values.project || f.project === values.project),
		);
		const objects = [...new Map(selected.map((f) => [f.key, f])).values()];
		const files = limit ? objects.slice(0, limit) : objects;
		if (cmd === "plan")
			console.info(
				JSON.stringify(
					{
						...storage,
						sourcePaths: selected.length,
						objects: files.length,
						bytes: files.reduce((n, f) => n + f.bytes, 0),
						sample: files
							.slice(0, 5)
							.map((f) => ({ source: f.source, url: publicUrl(f) })),
					},
					null,
					2,
				),
			);
		else if (cmd === "url") {
			const file = data.files.find((f) =>
				[f.source, f.path, f.key, ...(f.aliases ?? [])].includes(
					positionals[1],
				),
			);
			if (!file) throw new Error("Asset not in inventory.");
			console.info(JSON.stringify({ ...file, url: publicUrl(file) }, null, 2));
		} else if (cmd === "publish") {
			if (!values.upload)
				throw new Error(
					"Run plan first; --upload is required for publication.",
				);
			await publish(files, concurrency);
		} else if (cmd === "verify") {
			await pool(
				files,
				async (f) => void (await verifiedBytes(f)),
				concurrency,
			);
			console.info(`Verified ${files.length} objects.`);
		} else if (cmd === "hydrate") {
			const keys = new Set(files.map((f) => f.key));
			await hydrate(
				selected.filter((f) => keys.has(f.key)),
				concurrency,
			);
		} else {
			throw new Error(
				"Expected check-tracked, inventory, plan, url, publish --upload, verify, hydrate, or retire.",
			);
		}
	}
}
