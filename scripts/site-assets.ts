import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { extname } from "node:path";

import type { Plugin } from "vite";

import storage from "../src/data/media-storage.json" with { type: "json" };
import { assetKeyForPath, assetUrl } from "../src/model/assets";
import { appFiles, binaryRe, filesIn, readInventory } from "./asset-storage";
import { mediaTypes } from "./media-r2";

export const applicationPublicFiles = () =>
	filesIn("public").filter(
		(p) => appFiles.has(p.slice(7)) || /\.(html|js|css)$/.test(p),
	);

export function siteAssets(): Plugin {
	let localMaterials = false;
	return {
		name: "r2-site-materials",
		enforce: "pre",
		configResolved(config) {
			localMaterials =
				config.command === "serve" &&
				config.mode === "development" &&
				config.env.VITE_LOCAL_MATERIALS === "1";
		},
		transform(code, id) {
			if (!id.endsWith(".css")) return;
			return code.replace(
				/url\((["']?)(\/[^\s)'"?]+)\1\)/g,
				(m, q: string, p: string) => {
					const url = localMaterials ? p : assetUrl(p);
					return url === p ? m : `url(${q}${url}${q})`;
				},
			);
		},
		transformIndexHtml: {
			order: "pre",
			handler: (html) => ({
				html: html.replace(
					/\b(href|src)="(\/[^" ]+)"/g,
					(_m, attr: string, p: string) =>
						`${attr}="${localMaterials ? p : assetUrl(p)}"`,
				),
				tags: [
					{
						tag: "link",
						attrs: {
							rel: "preconnect",
							href: storage.origin,
							crossorigin: "anonymous",
						},
						injectTo: "head",
					},
				],
			}),
		},
		configureServer(server) {
			const documents = new Map(
				applicationPublicFiles().map((f) => [f.slice(6), f]),
			);
			const materials = new Map(
				readInventory().files.flatMap((f) =>
					[f.path, ...(f.aliases ?? [])]
						.filter(Boolean)
						.map((p) => [p as string, f.source]),
				),
			);
			server.middlewares.use((req, res, next) => {
				const url = new URL(req.url ?? "/", "http://localhost");
				if (!["GET", "HEAD"].includes(req.method ?? "")) return next();
				const key = assetKeyForPath(url.pathname);
				if (key) {
					const file = materials.get(url.pathname) ?? `public${url.pathname}`;
					if (localMaterials && existsSync(file) && statSync(file).isFile()) {
						res.writeHead(200, {
							"Content-Type":
								mediaTypes[extname(file)] ?? "application/octet-stream",
							"Content-Length": statSync(file).size,
							"Cache-Control": "no-store",
						});
						if (req.method === "HEAD") res.end();
						else createReadStream(file).pipe(res);
						return;
					}
					res.writeHead(302, {
						Location: `${storage.origin}/${key}${url.search}`,
						"Cache-Control": "public, max-age=300",
					});
					res.end();
					return;
				}
				const file = documents.get(url.pathname);
				if (!file || file.endsWith("_headers") || file.endsWith("_redirects"))
					return next();
				if (file.endsWith("/review.html"))
					res.setHeader("Vary", "Accept, Sec-Fetch-Dest");
				res.setHeader(
					"Content-Type",
					mediaTypes[extname(file)] ?? "text/plain; charset=utf-8",
				);
				if (req.method === "HEAD") return res.end();
				const isReviewDoc =
					file.endsWith("/review.html") &&
					(req.headers["sec-fetch-dest"] === "document" ||
						req.headers.accept?.includes("text/html"));
				if (!isReviewDoc) return res.end(readFileSync(file));
				const doc = readFileSync(file, "utf8");
				const preview = localMaterials
					? doc.replace(/https:\/\/[^\s"'<>]+/g, (u) => assetUrl(u, true))
					: doc;
				res.end(
					preview.replace(
						"</body>",
						'<script type="module" src="/src/material-downloads.ts"></script></body>',
					),
				);
			});
		},
		generateBundle() {
			if (this.environment && this.environment.name !== "client") return;
			for (const file of applicationPublicFiles())
				this.emitFile({
					type: "asset",
					fileName: file.slice(7),
					source: readFileSync(file),
				});
		},
		writeBundle: {
			order: "post",
			sequential: true,
			handler(options) {
				if (this.environment && this.environment.name !== "client") return;
				const outDir = options.dir ?? "dist";
				let bytes = 0;
				for (const path of filesIn(outDir)) {
					if (binaryRe.test(path) || path.endsWith(".svg"))
						throw new Error(`Material leaked into Worker deploy: ${path}`);
					bytes += readFileSync(path).byteLength;
				}
				if (bytes > 20 * 1024 * 1024)
					throw new Error(`Worker assets exceed 20 MiB: ${bytes}`);
				console.info(
					`Worker deploy boundary: ${bytes.toLocaleString()} bytes; materials served by R2.`,
				);
			},
		},
	};
}
