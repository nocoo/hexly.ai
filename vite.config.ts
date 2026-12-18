import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { ServerResponse } from "node:http";
import { dirname, resolve } from "node:path";

import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

import manifest from "./package.json" with { type: "json" };
import { readInventory } from "./scripts/asset-storage";
import { siteAssets } from "./scripts/site-assets";
import { readProjects } from "./src/data/read-projects";
import {
	agentFiles,
	applyPageToHtml,
	discoveryPages,
	llmsDocument,
	pageForPath,
	shareFiles,
	sitemapXml,
} from "./src/model/discovery";
import type { Project } from "./src/model/project";
import { projectApi, projectOwner } from "./src/model/project-api";
import { legacyRoute } from "./src/model/routes";
import { statusTargets } from "./src/model/status";

function hexlySitePlugin(): Plugin {
	let cached: Project[] | null = null;
	const projects = () => {
		if (!cached) cached = readProjects();
		return cached;
	};
	const liveMetadata = JSON.stringify({
		status: "ok",
		name: "hexly.ai",
		version: manifest.version,
		revision:
			process.env.RELEASE_REVISION ??
			process.env.GITHUB_SHA ??
			execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
	});
	const send = (
		res: ServerResponse,
		method: string | undefined,
		type: string,
		body: string,
		headers: Record<string, string> = {},
		status = 200,
	) => {
		res.statusCode = status;
		res.setHeader("Content-Type", type);
		for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
		res.end(method === "HEAD" ? undefined : body);
	};
	return {
		name: "hexly-site",
		buildStart() {
			cached = null;
		},
		transformIndexHtml: {
			order: "post",
			handler(html, ctx) {
				const pathname = new URL(
					ctx.originalUrl ?? ctx.path,
					"http://localhost",
				).pathname;
				return applyPageToHtml(html, pageForPath(pathname, projects()));
			},
		},
		configureServer(server) {
			const dir = resolve("src/data/projects");
			server.watcher.add(dir);
			server.watcher.on("change", (file) => {
				if (file.startsWith(dir)) {
					cached = null;
					server.ws.send({ type: "full-reload" });
				}
			});
			server.middlewares.use((req, res, next) => {
				const url = new URL(req.url ?? "/", "http://localhost");
				const redirect = legacyRoute(url.pathname);
				if (redirect) {
					url.pathname = redirect.path;
					if (redirect.anchor) url.hash = redirect.anchor;
					res.writeHead(301, {
						Location: `${url.pathname}${url.search}${url.hash}`,
					});
					return res.end();
				}
				const method = req.method;
				const getOrHead = method === "GET" || method === "HEAD";
				if (url.pathname === "/llms.txt")
					return send(
						res,
						method,
						"text/plain; charset=utf-8",
						llmsDocument(projects()),
					);
				if (url.pathname === "/sitemap.xml")
					return send(
						res,
						method,
						"application/xml; charset=utf-8",
						sitemapXml(discoveryPages(projects())),
					);
				if (url.pathname === "/data/projects.json" && getOrHead)
					return send(
						res,
						method,
						"application/json; charset=utf-8",
						`${JSON.stringify(projects())}\n`,
					);
				if (url.pathname === "/api/live" && getOrHead)
					return send(
						res,
						method,
						"application/json; charset=utf-8",
						liveMetadata,
						{
							"Cache-Control": "no-store",
						},
					);
				if (url.pathname.startsWith("/agents/") && getOrHead) {
					const file = agentFiles(projects()).find(
						(item) => `/${item.fileName}` === url.pathname,
					);
					return send(
						res,
						method,
						"text/markdown; charset=utf-8",
						file?.source ?? "Agent guide not found.\n",
						{},
						file ? 200 : 404,
					);
				}
				const share = getOrHead
					? shareFiles(projects()).find(
							(f) => `/${f.fileName}` === url.pathname,
						)
					: undefined;
				if (share)
					return send(
						res,
						method,
						"application/json; charset=utf-8",
						share.source,
						{
							"Access-Control-Allow-Origin": "*",
						},
					);
				next();
			});
		},
		generateBundle() {
			if (this.environment && this.environment.name !== "client") return;
			const list = projects();
			const pages = discoveryPages(list);
			const emit = (fileName: string, source: string) =>
				this.emitFile({ type: "asset", fileName, source });
			emit("data/projects.json", `${JSON.stringify(list)}\n`);
			emit("data/status-targets.json", JSON.stringify(statusTargets(list)));
			emit("api/live", `${liveMetadata}\n`);
			emit("llms.txt", llmsDocument(list));
			emit("sitemap.xml", sitemapXml(pages));
			for (const f of [...shareFiles(list), ...agentFiles(list)])
				emit(f.fileName, f.source);
			const inventory = readInventory();
			const urls = new Set(
				inventory.files.map((f) => `${inventory.origin}/${f.key}`),
			);
			const repos = new Set<string>();
			for (const p of list) {
				const owner = projectOwner(p).toLowerCase();
				const repo = p.repo.toLowerCase();
				const key = `${owner}/${repo}`;
				if (
					!/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/.test(owner) ||
					!/^[a-z0-9_-][a-z0-9._-]{0,99}$/.test(repo) ||
					repos.has(key)
				)
					throw new Error(`Invalid or duplicate API repository: ${key}`);
				repos.add(key);
				const response = projectApi(p);
				for (const logo of response.logos)
					if (!urls.has(logo.url))
						throw new Error(`Unregistered API logo: ${logo.url}`);
				emit(`data/project-api/${key}.json`, JSON.stringify(response));
			}
		},
		writeBundle(options) {
			if (this.environment && this.environment.name !== "client") return;
			const outDir = options.dir ?? resolve("dist");
			const indexFile = resolve(outDir, "index.html");
			const html = readFileSync(indexFile, "utf8");
			for (const page of discoveryPages(projects())) {
				const rendered = applyPageToHtml(html, page);
				const target =
					page.path === "/"
						? indexFile
						: resolve(outDir, `${page.path.slice(1)}.html`);
				mkdirSync(dirname(target), { recursive: true });
				writeFileSync(target, rendered);
			}
		},
	};
}

export default defineConfig({
	publicDir: false,
	plugins: [siteAssets(), react(), hexlySitePlugin(), cloudflare()],
	server: {
		host: "127.0.0.1",
		port: 7048,
		strictPort: true,
		allowedHosts: ["index.dev.hexly.ai"],
		proxy: {
			"/api/status": "http://127.0.0.1:37048",
			"/api/projects": "http://127.0.0.1:37048",
		},
	},
	build: {
		target: "es2022",
	},
	environments: {
		client: {
			build: {
				rolldownOptions: {
					input: {
						index: resolve("index.html"),
						"material-downloads": resolve("src/material-downloads.ts"),
					},
					output: {
						entryFileNames: (chunk) =>
							chunk.name === "material-downloads"
								? "material-downloads.js"
								: "assets/[name]-[hash].js",
						manualChunks: (id) =>
							id.includes("asset-routes.json") ? "asset-routes" : undefined,
					},
				},
			},
		},
	},
});
