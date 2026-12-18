import { afterEach, describe, expect, it, vi } from "bun:test";

import { assetUrl } from "../../src/model/assets";
import worker from "../../worker/gateway";
import { stubGlobal, unstubAllGlobals } from "../runtime-stubs";

const assets = {
	fetch: async () => new Response("asset", { status: 200 }),
	connect: () => {
		throw new Error("No network connections in gateway tests");
	},
};
const env: Env = {
	ASSETS: assets,
	STATUS_MODE: "test",
	get STATUS_KV(): KVNamespace {
		throw new Error("Static routes must not access KV");
	},
};
const makeEnv = (patch: Partial<Env>): Env =>
	Object.assign(Object.create(env), patch);

afterEach(() => unstubAllGlobals());

describe("single-project API gateway", () => {
	it("caches GET bodies for HEAD reuse without forwarding client headers", async () => {
		const stored = new Map<string, Response>();
		const match = vi.fn(async (key: Request) => stored.get(key.url)?.clone());
		const put = vi.fn(async (key: Request, value: Response) => {
			stored.set(key.url, value);
		});
		stubGlobal("caches", { default: { match, put } });
		const fetchAsset = vi.fn(async (_request: Request) =>
			Response.json({ repo: "life.ai" }),
		);
		const live = makeEnv({
			STATUS_MODE: "live",
			ASSETS: { ...assets, fetch: fetchAsset },
		});
		const pending: Promise<unknown>[] = [];
		const ctx = {
			waitUntil: (p: Promise<unknown>) => void pending.push(p),
		} as ExecutionContext;
		const res = await worker.fetch(
			new Request("https://hexly.ai/api/projects/NOCOO/LIFE.AI", {
				headers: { Cookie: "ignored=1", "If-None-Match": "x" },
			}),
			live,
			ctx,
		);
		expect(await res.json()).toEqual({ repo: "life.ai" });
		expect(res.headers.get("Cache-Control")).toBe("public, max-age=3600");
		expect(res.headers.get("X-Robots-Tag")).toBe("noindex");
		await Promise.all(pending);
		expect(put).toHaveBeenCalledOnce();
		const forwarded = fetchAsset.mock.calls[0]?.[0] as Request | undefined;
		expect(forwarded?.url).toBe(
			"https://hexly.ai/data/project-api/nocoo/life.ai.json",
		);
		expect(forwarded?.headers.get("Cookie")).toBeNull();
		expect(forwarded?.headers.get("If-None-Match")).toBeNull();
		const head = await worker.fetch(
			new Request("https://hexly.ai/api/projects/nocoo/life.ai", {
				method: "HEAD",
			}),
			live,
			ctx,
		);
		expect(await head.text()).toBe("");
		expect(fetchAsset).toHaveBeenCalledOnce();
		expect(
			await (
				await worker.fetch(
					new Request("https://hexly.ai/api/projects/nocoo/life.ai"),
					live,
					ctx,
				)
			).json(),
		).toEqual({ repo: "life.ai" });
		await worker.fetch(
			new Request("https://hexly.ai/api/projects/other/life.ai"),
			live,
			ctx,
		);
		await Promise.all(pending);
		expect([...stored.keys()]).toEqual([
			"https://hexly.ai/api/projects/nocoo/life.ai",
			"https://hexly.ai/api/projects/other/life.ai",
		]);
	});

	it("handles OPTIONS, 405, invalid paths, missing assets, and storage failures", async () => {
		const opt = await worker.fetch(
			new Request("https://hexly.ai/api/projects/nocoo/rio", {
				method: "OPTIONS",
			}),
			env,
		);
		expect(opt.status).toBe(204);
		expect(opt.headers.get("Access-Control-Allow-Origin")).toBe("*");
		expect(
			(
				await worker.fetch(
					new Request("https://hexly.ai/api/projects/nocoo/rio", {
						method: "POST",
					}),
					env,
				)
			).status,
		).toBe(405);
		for (const bad of [
			"/api/projects",
			"/api/projects/nocoo",
			"/api/projects/nocoo/rio/extra",
			"/api/projects/nocoo/rio?q=1",
			"/api/projects/%E0%A4%A/rio",
			"/api/projects/-bad/rio",
			"/api/projects/nocoo/bad!name",
		]) {
			const res = await worker.fetch(
				new Request(`https://hexly.ai${bad}`),
				env,
			);
			expect(res.status, bad).toBe(400);
		}
		for (const [asset, status] of [
			[new Response("html", { headers: { "Content-Type": "text/html" } }), 404],
			[new Response(null, { status: 404 }), 404],
			[new Response(null, { status: 500 }), 503],
		] as const) {
			const res = await worker.fetch(
				new Request("https://hexly.ai/api/projects/nocoo/unknown"),
				makeEnv({ ASSETS: { ...assets, fetch: async () => asset } }),
			);
			expect(res.status).toBe(status);
			expect(res.headers.get("Cache-Control")).toBe("no-store");
			expect(await res.json()).toHaveProperty("error");
		}
		const offline = makeEnv({
			ASSETS: {
				...assets,
				fetch: async () => {
					throw new Error("offline");
				},
			},
		});
		expect(
			(
				await worker.fetch(
					new Request("https://hexly.ai/api/projects/nocoo/rio"),
					offline,
				)
			).status,
		).toBe(503);
	});
});

describe("static asset gateway", () => {
	it("returns 404 with noindex for unknown routes and 200 for canonical ones", async () => {
		const spa = makeEnv({
			ASSETS: {
				...assets,
				fetch: async () =>
					new Response("<!doctype html><html></html>", {
						headers: { "Content-Type": "text/html; charset=utf-8" },
					}),
			},
		});
		for (const path of [
			"/templates?project=pew-game",
			"/projects/not-a-project",
			"/projects/artwork/logo-family/base-cli/2026-10-18-01",
			"/missing-page",
		]) {
			const res = await worker.fetch(
				new Request(`https://hexly.ai${path}`),
				spa,
			);
			expect(res.status, path).toBe(404);
			expect(res.headers.get("X-Robots-Tag")).toBe("noindex");
			expect(await res.text()).toContain("<!doctype html>");
		}
		const head = await worker.fetch(
			new Request("https://hexly.ai/templates?project=pew-game", {
				method: "HEAD",
			}),
			spa,
		);
		expect(head.status).toBe(404);
		expect(await head.text()).toBe("");
		for (const path of [
			"/",
			"/logos",
			"/brand",
			"/status",
			"/projects/frogie",
			"/brands/snail/v2.0.0/review.html",
		])
			expect(
				(await worker.fetch(new Request(`https://hexly.ai${path}`), spa))
					.status,
				path,
			).toBe(200);
	});

	it("redirects legacy materials to R2 in live mode while keeping HTML/code routes", async () => {
		const live = makeEnv({ STATUS_MODE: "live" });
		for (const host of ["hexly.ai", "www.hexly.ai", "status.hexly.ai"])
			for (const path of [
				"/logos/display/pew-1024.webp",
				"/brands/frogie/v1.0.0/manifest.json",
				"/textures/frogie/v1.0.0/texture-light.webp",
				"/video-kit/1.0.0/hexly/space-grotesk.woff2",
			])
				for (const method of ["GET", "HEAD"]) {
					const res = await worker.fetch(
						new Request(`https://${host}${path}?ref=old`, { method }),
						live,
					);
					expect(res.status).toBe(302);
					expect(res.headers.get("Location")).toBe(assetUrl(`${path}?ref=old`));
					expect(res.headers.get("Cache-Control")).toBe("public, max-age=300");
				}
		expect(
			(
				await worker.fetch(
					new Request("https://hexly.ai/brands/snail/v2.0.0/mark-light.png", {
						method: "POST",
					}),
					live,
				)
			).status,
		).toBe(405);
		for (const path of [
			"/projects/snail",
			"/brands/snail/v2.0.0/review",
			"/brands/snail/v2.0.0/",
			"/brands/snail/v2.0.0/review.html",
			"/textures/frogie/v1.0.0/review.html",
			"/logos/family/frogie/batch/review",
			"/brands/snail/v2.0.0/review.js",
			"/brands/snail/v2.0.0/review.css",
		])
			expect(
				(await worker.fetch(new Request(`https://hexly.ai${path}`), live))
					.status,
			).toBe(200);
	});

	it.each([
		["https://status.hexly.ai/brand", undefined, "https://hexly.ai/brand"],
		[
			"https://www.hexly.ai/projects/frogie?q=1",
			undefined,
			"https://hexly.ai/projects/frogie?q=1",
		],
		[
			"https://hexly.ai/projects/frogie?q=1",
			"www.hexly.ai",
			"https://hexly.ai/projects/frogie?q=1",
		],
		["https://hexly.ai/projects", undefined, "https://hexly.ai/"],
		["https://hexly.ai/frogie", undefined, "https://hexly.ai/projects/frogie"],
		[
			"https://www.hexly.ai/frogie?ref=1",
			undefined,
			"https://hexly.ai/projects/frogie?ref=1",
		],
		[
			"https://hexly.ai/logos/frogie?q=frog&sort=az",
			undefined,
			"https://hexly.ai/projects/frogie?q=frog&sort=az#brand",
		],
	])("redirects %s to %s", async (url, host, location) => {
		const res = await worker.fetch(
			new Request(url, host ? { headers: { Host: host } } : undefined),
			env,
		);
		expect(res.status).toBe(301);
		expect(res.headers.get("Location")).toBe(location);
	});

	it("serves CORS share metadata and leaves canonical logo asset paths intact", async () => {
		const pew = await worker.fetch(
			new Request("https://hexly.ai/api/share/pew.json"),
			env,
		);
		expect(pew.status).toBe(200);
		expect(pew.headers.get("Access-Control-Allow-Origin")).toBe("*");
		const missing = await worker.fetch(
			new Request("https://hexly.ai/api/share/not-a-project.json"),
			env,
		);
		expect(missing.status).toBe(404);
		expect(missing.headers.get("Access-Control-Allow-Origin")).toBe("*");
		expect(missing.headers.get("Cross-Origin-Resource-Policy")).toBe(
			"cross-origin",
		);
		expect(missing.headers.get("X-Content-Type-Options")).toBe("nosniff");
		for (const path of [
			"/brand",
			"/logos",
			"/logos/originals/pew.png",
			"/logos/family/pew/manifest.json",
			"/logos/display/pew-64.webp",
			"/logos/emoji/uptime-kuma-skill.png",
		]) {
			const res = await worker.fetch(
				new Request(`https://hexly.ai${path}`),
				env,
			);
			expect(res.status).toBe(200);
			expect(res.headers.get("Location")).toBeNull();
		}
	});
});
