import { describe, expect, it } from "bun:test";

import { readProjects } from "../../src/data/read-projects";
import socialCards from "../../src/data/social-cards.json" with { type: "json" };
import { assetUrl, cdnImage } from "../../src/model/assets";
import { filterProjects } from "../../src/model/catalogue";
import {
	absoluteUrl,
	applyPageToHtml,
	discoveryPages,
	escapeHtml,
	homeHeading,
	homeTitle,
	llmsDocument,
	pageForPath,
	projectShareCard,
	shareFiles,
	shareIndex,
	sitemapXml,
	siteShareCard,
	siteSocialImage,
	socialImage,
} from "../../src/model/discovery";
import { screenshotFixture, videoFixture } from "../fixtures/project-media";

const projects = readProjects();
const frogie = projects.find((p) => p.id === "frogie");
if (!frogie) throw new Error("Frogie is required.");
const visible = filterProjects(projects, "", "all");

const shell = `<!doctype html><html><head><title>old</title><meta name="description" content="old" /><link rel="canonical" href="https://hexly.ai/" /><meta property="og:title" content="old" /><meta property="og:description" content="old" /><meta property="og:url" content="https://hexly.ai/" /><meta property="og:image" content="https://hexly.ai/og.jpg" /><meta property="og:image:type" content="image/jpeg" /><meta property="og:image:alt" content="old" /><meta name="twitter:title" content="old" /><meta name="twitter:description" content="old" /><meta name="twitter:image" content="https://hexly.ai/og.jpg" /><meta name="twitter:image:alt" content="old" /><script type="application/ld+json">{}</script></head><body><noscript>old</noscript><div id="root"></div></body></html>`;

describe("crawler discovery documents", () => {
	it("publishes Brand, sitemap, and bilingual llms.txt index", () => {
		const brand = pageForPath("/brand/", projects);
		expect(brand).toMatchObject({
			path: "/brand",
			title: "Brand — hexly.ai",
			canonical: "https://hexly.ai/brand",
			jsonLd: {
				"@type": "WebPage",
				mainEntity: { "@type": "Brand", name: "hexly.ai" },
			},
		});
		for (const token of [
			"sizes",
			"lockups",
			"app-icons",
			"surfaces",
			"agent-guide",
		])
			expect(brand.bodyHtml).toContain(`id="${token}"`);
		expect(brand.bodyHtml).toContain("256 × 256 px");
		expect(brand.bodyHtml).toContain("/agents/brand.md");
		const xml = sitemapXml(discoveryPages(projects));
		expect(xml.match(/<url>/g)?.length).toBe(projects.length + 4);
		for (const u of [
			"/",
			"/logos",
			"/status",
			"/brand",
			"/projects/frogie",
			"/projects/uptime-kuma-skill",
		])
			expect(xml).toContain(`<loc>https://hexly.ai${u}</loc>`);
		expect(xml).not.toContain("hexly.ai/videos");
		expect(xml).not.toContain("hexly.ai/logos/");
		const text = llmsDocument(projects);
		for (const token of [
			homeTitle,
			"https://lizheng.me/en/",
			"https://lizheng.blog/",
			"https://lizheng.dev/en/",
			"https://hexly.ai/brand",
			"/agents/brand.md",
			"/projects/frogie",
			"/sitemap.xml",
			"/data/projects.json",
			"/api/share.json",
			projects.find((p) => p.id === "firefly")?.description.zh ?? "",
		])
			expect(text).toContain(token);
		expect(text).not.toContain("[Portfolio](https://hexly.ai/)");
	});

	it("publishes share metadata and unique page HTML snapshots", () => {
		const pew = projects.find((p) => p.id === "pew");
		if (!pew) throw new Error("Pew is required.");
		expect(projectShareCard(pew)).toMatchObject({
			canonical: "https://hexly.ai/projects/pew",
			title: "Pew — hexly.ai",
			website: "https://pew.md",
			image: {
				url: assetUrl(socialCards.projects.pew.path),
				type: "image/jpeg",
				width: 1200,
				height: 630,
				alt: "Pew identity",
			},
		});
		expect(siteShareCard()).toMatchObject({
			id: "hexly-ai",
			image: { url: assetUrl(siteSocialImage) },
		});
		const index = shareIndex(projects);
		const files = shareFiles(projects);
		expect(index.site).toBe("https://hexly.ai/api/share/site.json");
		expect(index.projects).toHaveLength(projects.length);
		expect(new Set(files.map((f) => f.fileName)).size).toBe(files.length);
		expect(
			files.find((f) => f.fileName === "api/share/hexly-ai.json")?.source,
		).toContain("https://hexly.ai/projects/hexly-ai");
		expect(index.projects.find((e) => e.id === "pew")).toEqual({
			id: "pew",
			name: "Pew",
			href: "https://hexly.ai/api/share/pew.json",
		});
		const home = pageForPath("/", projects);
		const gallery = pageForPath("/logos/", projects);
		const page = pageForPath("/projects/frogie", projects);
		expect(home.canonical).toBe("https://hexly.ai/");
		expect(home.heading).toBe(homeHeading);
		expect(home.bodyHtml).toContain("<h1>");
		expect(home.bodyHtml).toContain('id="archived"');
		expect(home.bodyHtml).toContain('href="/projects/sleepy"');
		expect(pageForPath("/status", projects).bodyHtml).toContain(
			'rel="nofollow">/api/live</a>',
		);
		expect(pageForPath("/status", projects).bodyHtml).toContain(
			'rel="nofollow">/live.json</a>',
		);
		expect(home.jsonLd).toMatchObject({
			"@graph": [
				{ "@type": "WebSite" },
				{
					"@type": "CollectionPage",
					mainEntity: {
						name: "Active projects",
						numberOfItems: visible.length,
					},
					hasPart: {
						name: "Archived projects",
						numberOfItems: projects.length - visible.length,
					},
				},
			],
		});
		expect(gallery.canonical).toBe("https://hexly.ai/logos");
		for (const snapshot of [home, gallery]) {
			const recent = [
				"veil",
				"loft",
				"myna",
				"quill",
				"kiwy",
				"larky",
				"speedo",
				"roso",
			];
			const anchors = [
				...snapshot.bodyHtml.matchAll(/href="\/projects\/([^"]+)"/g),
			].map((match) => match[1]);
			expect(anchors.slice(25, 37)).toEqual([
				"giraffe",
				"piply",
				"cinemist",
				"picky",
				...recent,
			]);
			expect(anchors.filter((id) => id === "quill")).toHaveLength(1);
		}
		expect(page).toMatchObject({
			canonical: "https://hexly.ai/projects/frogie",
			title: "Frogie — hexly.ai",
			description: frogie.description.en,
		});
		expect(socialImage()).toBe(assetUrl(siteSocialImage));
		expect(socialImage(frogie)).toBe(
			assetUrl(socialCards.projects.frogie.path),
		);
		expect(socialImage({ ...frogie, id: "missing" })).toBe(
			assetUrl(siteSocialImage),
		);
		expect(absoluteUrl("/projects/pew")).toBe("https://hexly.ai/projects/pew");
	});

	it("rewrites HTML shells, escapes untrusted copy, and canonicalizes aliases", () => {
		const page = pageForPath("/projects/frogie", projects);
		const html = applyPageToHtml(shell, page);
		for (const token of [
			"<title>Frogie — hexly.ai</title>",
			`content="${frogie.description.en}"`,
			'href="https://hexly.ai/projects/frogie"',
			'"@type":"SoftwareApplication"',
			"<h1>Frogie 🐸</h1>",
			`content="${assetUrl(socialCards.projects.frogie.path)}"`,
			'content="image/jpeg"',
		])
			expect(html).toContain(token);
		expect(html.match(/<h1>/g)?.length).toBe(1);
		expect(html).not.toContain("<title>old</title>");
		expect(escapeHtml('A & B <C> "D"')).toBe(
			"A &amp; B &lt;C&gt; &quot;D&quot;",
		);
		expect(pageForPath("/missing", projects).path).toBe("/");
		expect(pageForPath("/projects/not-a-project", projects)).toMatchObject({
			path: "/projects/not-a-project",
			title: "Project not found — hexly.ai",
		});
		expect(pageForPath("/logos/frogie", projects)).toEqual(page);
		expect(pageForPath("/frogie", projects)).toEqual(page);
		expect(page.bodyHtml).toContain(
			`href="${assetUrl(cdnImage(frogie.logo.original, frogie.logo.display))}"`,
		);
		expect(page.bodyHtml).toContain(
			`href="${escapeHtml(frogie.logo.sourceUrl)}"`,
		);
	});

	it("renders escaped overviews, candidates, videos, and screenshots for crawlers", () => {
		const reviewed = {
			...frogie,
			overview: {
				goal: { en: "Inspect <routes> & proxies.", zh: "检查路由。" },
				techStack: [
					{ name: "Swift & SwiftUI", role: { en: "Native <app>", zh: "应用" } },
				],
				verified: {
					date: "2026-09-08",
					revision: "a".repeat(40),
					sources: ["Package.swift"],
				},
			},
		};
		const ovHtml = pageForPath("/projects/frogie", [reviewed]).bodyHtml;
		expect(ovHtml).toContain("Inspect &lt;routes&gt; &amp; proxies.");
		expect(ovHtml).toContain("Swift &amp; SwiftUI");
		expect(ovHtml).toContain("Native &lt;app&gt;");
		expect(ovHtml).not.toContain("<routes>");
		const candHtml = pageForPath("/projects/frogie", [
			{ ...frogie, logo: { ...frogie.logo, kind: "candidate" as const } },
		]).bodyHtml;
		expect(candHtml).toContain("Download review candidate");
		expect(candHtml).toContain("Source adoption pending");
		expect(candHtml).not.toContain("Download original");
		const video = {
			...videoFixture,
			title: { en: 'A <video> & "demo"', zh: "示例" },
		};
		const vidHtml = pageForPath("/projects/frogie", [
			{ ...frogie, media: { videos: [video] } },
		]).bodyHtml;
		expect(vidHtml).toContain('id="video-introduction"');
		expect(vidHtml).toContain("A &lt;video&gt; &amp; &quot;demo&quot;");
		expect(vidHtml).toContain(`href="${video.src}"`);
		expect(vidHtml).not.toContain("A <video>");
		const shotHtml = pageForPath("/projects/frogie", [
			{ ...frogie, media: { screenshots: [screenshotFixture] } },
		]).bodyHtml;
		expect(shotHtml).toContain('id="media"');
		expect(shotHtml).toContain(`alt="${screenshotFixture.alt.en}"`);
		expect(shotHtml).not.toContain('id="video-');
	});
});
