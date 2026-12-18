import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";

import { assetKeyForPath, assetUrl } from "../../src/model/assets";
import { stubEnv, unstubAllEnvs } from "../runtime-stubs";

describe("R2 material delivery", () => {
	it("maps versioned asset paths and rejects traversal or HTML/JS routes", () => {
		const tex = "/textures/frogie/v1.0.0/texture-light-320.webp";
		const icon = "/icons/frogie/v1.0.0/rounded-64.webp";
		expect(assetKeyForPath(icon)).toMatch(
			/^projects\/frogie\/icons\/v1\.0\.0\/rounded-64-[a-f0-9]{12}\.webp$/,
		);
		expect(assetUrl(assetUrl(icon), true)).toBe(icon);
		expect(assetKeyForPath(tex)).toBe(
			"projects/frogie/textures/v1.0.0/texture-light-320.webp",
		);
		expect(assetUrl(tex)).toBe(
			"https://h.no.mt/projects/frogie/textures/v1.0.0/texture-light-320.webp",
		);
		for (const p of [
			"/",
			"/projects/snail",
			"/logos/snail",
			"/api/live",
			"/brands/snail/v2.0.0/review",
			"/brands/snail/v2.0.0/",
			"/brands/snail/v2.0.0/review.html",
			"/brands/snail/v2.0.0/review.js",
			"/textures/frogie/v1.0.0/review.html",
			"/textures/frogie/v1.0.0/review.css",
			"/textures/frogie/v1.0.0/../outside.png",
			"//untrusted.test/a.png",
			"/brands/../bad.png",
			"/brands/%2e%2e/bad.png",
			"/missing.png",
		]) {
			expect(assetKeyForPath(p)).toBeNull();
			expect(assetUrl(p)).toBe(p);
		}
		const brand = "/brands/snail/v2.0.0/mark-light.png";
		expect(assetUrl(`${brand}?download=1#image`)).toBe(
			`https://h.no.mt${brand}?download=1#image`,
		);
		expect(assetUrl(`https://hexly.ai${brand}`)).toBe(
			`https://h.no.mt${brand}`,
		);
		expect(assetUrl(`https://other.test${brand}`)).toBe(
			`https://other.test${brand}`,
		);
		expect(assetUrl("data:image/svg+xml,test")).toBe("data:image/svg+xml,test");
		expect(assetUrl("/video-kit/1.0.0/hexly/journey-cjk.woff2")).toBe(
			"https://h.no.mt/video-kit/1.0.0/hexly/journey-cjk.woff2",
		);
	});

	it("rewrites CDN URLs to local files only in dev local-materials mode", () => {
		const url =
			"https://h.no.mt/projects/dove/textures/v1.0.1/texture-light.webp?v=1#s";
		expect(assetUrl(url, true)).toBe(
			"/textures/dove/v1.0.1/texture-light.webp?v=1#s",
		);
		expect(assetUrl(url, false)).toBe(url);
		expect(assetUrl("https://example.test/image.png", true)).toBe(
			"https://example.test/image.png",
		);
		expect(assetUrl("https://hexly.ai/projects/dove#texture", true)).toBe(
			"https://hexly.ai/projects/dove#texture",
		);
		const paths = [
			"/brands/frogie/v1.0.0/mark-64.png",
			"/logos/display/frogie-64.webp",
			"/textures/frogie/v1.0.0/texture-light.webp",
		] as const;
		const urls = paths.map((p) => assetUrl(p));
		const [firstUrl] = urls;
		if (!firstUrl) throw new Error("Missing first asset URL.");
		try {
			stubEnv("VITE_LOCAL_MATERIALS", "1");
			expect(assetUrl(paths[0])).toBe(firstUrl);
			stubEnv("DEV", true);
			stubEnv("MODE", "development");
			for (const [i, u] of urls.entries())
				expect(assetUrl(`${u}?v=1#s`)).toBe(`${paths[i]}?v=1#s`);
			expect(assetUrl("https://h.no.mt/unknown.png")).toBe(
				"https://h.no.mt/unknown.png",
			);
			stubEnv("MODE", "production");
			for (const u of urls) expect(assetUrl(u)).toBe(u);
		} finally {
			unstubAllEnvs();
		}
	});

	it("forbids L1 unit tests from reading hydrated asset files", () => {
		const forbidden =
			/readFile(?:Sync)?\([^)]*[`'"](?:public\/|\.\.\/.*public|src\/fonts\/|\.cloudflare\/asset-cache\/)|sharp\([^)]*[`'"]public|artwork\/logo-family\/[^'"`]+\/raw\//;
		const violations = readdirSync("tests/unit")
			.filter((f) => f.endsWith(".test.ts") && f !== "assets.test.ts")
			.filter((f) => forbidden.test(readFileSync(`tests/unit/${f}`, "utf8")));
		expect(violations).toEqual([]);
	});
});
