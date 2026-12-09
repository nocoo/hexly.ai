import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import manifest from "../../package.json" with { type: "json" };
import { readProjects } from "../../src/data/read-projects";
import socialCards from "../../src/data/social-cards.json" with {
	type: "json",
};
import { assetUrl } from "../../src/model/assets";

const projects = readProjects();

test("serves built HTML, security headers, immutable assets, fonts, and runtime APIs", async ({
	request,
}) => {
	const home = await request.get("/");
	expect(home.status()).toBe(200);
	const h = home.headers();
	expect(h["content-type"]).toContain("text/html");
	expect(h["x-content-type-options"]).toBe("nosniff");
	expect(h["content-security-policy"]).toContain("script-src 'self'");
	expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
	expect(h["strict-transport-security"]).toContain("max-age=31536000");
	expect(h["cross-origin-opener-policy"]).toBe("same-origin-allow-popups");
	expect(h["cross-origin-resource-policy"]).toBe("same-origin");
	const html = await home.text();
	for (const token of [
		'href="https://hexly.ai/"',
		'id="root"',
		"<h1>",
		"Frogie",
		"https://lizheng.me/en/",
		'property="og:image"',
		"application/ld+json",
		`href="${assetUrl("/logos/family/hexly-ai/2026-11-13-02/02/transparent-32.png")}"`,
		`href="${assetUrl("/icons/hexly-ai/v1.0.4/apple-touch-icon.png")}"`,
	])
		expect(html).toContain(token);
	expect(html).not.toContain("/src/main.tsx");

	for (const [ext, type] of [
		["js", "javascript"],
		["css", "text/css"],
	] as const) {
		const path = html.match(new RegExp(`/assets/[^" ]+\\.${ext}`))?.[0];
		expect(path).toBeTruthy();
		const res = await request.get(path ?? "/missing");
		expect(res.status()).toBe(200);
		expect(res.headers()["content-type"]).toContain(type);
		expect(res.headers()["cache-control"]).toContain("immutable");
		if (ext === "css") {
			const fonts = [
				...new Set(
					(await res.text()).match(/https:\/\/h\.no\.mt\/[^)" ]+\.woff2/g),
				),
			];
			expect(fonts).toHaveLength(3);
			for (const font of fonts) {
				const f = await request.get(new URL(font).pathname);
				expect(f.status()).toBe(200);
				expect(f.headers()["content-type"]).toContain("font/woff2");
			}
		}
	}

	for (const path of [
		"/logos",
		"/brand",
		"/projects/frogie",
		"/projects/uptime-kuma-skill",
	]) {
		const res = await request.get(path);
		expect(res.status(), path).toBe(200);
		expect(res.headers()["content-type"]).toContain("text/html");
	}
	const prefs = await request.get("/preferences.js");
	expect(prefs.status()).toBe(200);
	expect(await prefs.text()).toContain("hexly:theme");

	const cat = await request.get("/data/projects.json");
	expect(cat.status()).toBe(200);
	expect(cat.headers()["x-robots-tag"]).toBe("noindex");
	expect(await cat.json()).toHaveLength(projects.length);

	const live = await request.get("/api/live");
	expect(live.status()).toBe(200);
	expect(live.headers()["cache-control"]).toBe("no-store");
	expect(live.headers()["x-robots-tag"]).toBe("noindex");
	expect(await live.json()).toMatchObject({
		status: "ok",
		name: "hexly.ai",
		version: manifest.version,
		revision: expect.stringMatching(/^[a-f0-9]{40}$/),
	});
});

test("serves crawler docs, share CORS, agent guides, schemas, redirects, and review HTMLRewriter", async ({
	request,
}) => {
	expect(await (await request.get("/robots.txt")).text()).toContain(
		"Sitemap: https://hexly.ai/sitemap.xml",
	);
	const map = await (await request.get("/sitemap.xml")).text();
	for (const p of ["/", "/logos", "/brand", "/status", "/projects/frogie"])
		expect(map).toContain(`<loc>https://hexly.ai${p}</loc>`);
	expect(map).not.toContain("https://hexly.ai/logos/");
	expect(await (await request.get("/llms.txt")).text()).toContain(
		"https://lizheng.me/en/",
	);

	const frogieHtml = await (await request.get("/projects/frogie")).text();
	expect(frogieHtml).toContain("<title>Frogie — hexly.ai</title>");
	expect(frogieHtml).toContain(
		'<link rel="canonical" href="https://hexly.ai/projects/frogie" />',
	);
	expect(frogieHtml).toContain(assetUrl(socialCards.projects.frogie.path));
	expect(frogieHtml).toContain(
		'href="/agents/projects/frogie.md" title="Agent guide"',
	);

	for (const p of ["/agents/index.md", "/agents/projects/frogie.md"]) {
		const res = await request.get(p);
		expect(res.status(), p).toBe(200);
		expect(res.headers()["content-type"]).toContain("text/markdown");
		expect(res.headers()["x-robots-tag"]).toBe("noindex");
		const head = await request.head(p);
		expect(head.status()).toBe(200);
		expect(await head.body()).toHaveLength(0);
	}

	const share = await request.get("/api/share/pew.json");
	expect(share.status()).toBe(200);
	expect(share.headers()["access-control-allow-origin"]).toBe("*");
	expect(share.headers()["cross-origin-resource-policy"]).toBe("cross-origin");
	expect(await share.json()).toMatchObject({
		id: "pew",
		canonical: "https://hexly.ai/projects/pew",
	});
	expect((await (await request.get("/api/share.json")).json()).site).toBe(
		"https://hexly.ai/api/share/site.json",
	);

	for (const missing of [
		"/templates?project=pew-game",
		"/projects/not-a-project",
	]) {
		const res = await request.get(missing, { maxRedirects: 0 });
		expect(res.status(), missing).toBe(404);
		expect(res.headers()["x-robots-tag"]).toBe("noindex");
	}

	for (const [before, after] of [
		["/projects", "/"],
		["/frogie", "/projects/frogie"],
		["/logos/pew?q=pew", "/projects/pew?q=pew#brand"],
		["/logos/hermes-gateway-herdr", "/projects/hermes-on-herdr#brand"],
		["/projects/snail", "/projects/zhe"],
		["/logos/snail", "/brands/snail/v2.0.0/review.html"],
	] as const) {
		const res = await request.get(before, { maxRedirects: 0 });
		expect(res.status(), before).toBe(301);
		const loc = new URL(res.headers().location ?? "", res.url());
		expect(`${loc.pathname}${loc.search}${loc.hash}`, before).toBe(after);
	}

	for (const [path, type] of [
		["/favicon.svg", "image/svg+xml"],
		["/favicon.ico", "image/png"],
		["/apple-touch-icon.png", "image/png"],
		["/og.jpg", "image/jpeg"],
		["/logos/display/pew-64.webp", "image/webp"],
		["/brands/schema-v2.json", "application/json"],
		["/textures/schema-v1.json", "application/json"],
		["/brands/frogie/v1.0.0/manifest.json", "application/json"],
	] as const) {
		const res = await request.get(path, { maxRedirects: 0 });
		expect(res.status(), path).toBe(200);
		expect(res.headers()["content-type"], path).toContain(type);
	}

	const root = "/textures/frogie/v1.0.0";
	const enhanced = await request.get(`${root}/review.html`, {
		headers: { Accept: "text/html", "Sec-Fetch-Dest": "document" },
	});
	expect(enhanced.headers()["cache-control"]).toBe("no-store");
	expect(enhanced.headers().vary).toContain("Sec-Fetch-Dest");
	expect(await enhanced.text()).toContain("/material-downloads.js");
	const raw = await request.get(`${root}/review.html`, {
		headers: { Accept: "*/*" },
	});
	expect(await raw.body()).toEqual(await readFile(`public${root}/review.html`));
});
