import { describe, expect, it } from "bun:test";

import { readProjects } from "../../src/data/read-projects";
import { agentGuide, agentGuidePath } from "../../src/model/agent-guide";
import { assetUrl, cdnImage } from "../../src/model/assets";
import {
	agentFiles,
	applyPageToHtml,
	discoveryPages,
	llmsDocument,
	pageForPath,
} from "../../src/model/discovery";

const projects = readProjects();

describe("page-specific agent handoffs", () => {
	it("generates brand, status, directory, gallery, and Chrome store guides", () => {
		for (const locale of ["en", "zh"] as const) {
			const brand = agentGuide("/brand", projects, locale);
			expect(brand.path).toBe("/agents/brand.md");
			for (const t of [
				"Hexly brand usage",
				"Space Grotesk",
				"16, 24, 32, 48, 64, 96, 128, 256",
				"unpublished candidate",
			])
				expect(brand.body).toContain(t);
		}
		for (const id of ["hooky", "r2shot"]) {
			const p = projects.find((item) => item.id === id);
			const guide = agentGuide(`/projects/${id}`, projects);
			const page = pageForPath(`/projects/${id}`, projects);
			expect(guide.body).toContain(
				`Install from Chrome Web Store: ${p?.website}`,
			);
			expect(guide.body).not.toContain(`Website: ${p?.website}`);
			expect(page.bodyHtml).toContain(`href="${p?.website}">Add to Chrome</a>`);
			for (const s of p?.media?.screenshots ?? []) {
				expect(guide.body).toContain(assetUrl(s.src));
				expect(guide.body).toContain(assetUrl(s.preview ?? s.src));
				expect(guide.body).toContain(`${s.width} × ${s.height}`);
				expect(page.bodyHtml).toContain(
					`<img crossorigin="anonymous" src="${assetUrl(s.preview ?? s.src)}"`,
				);
				expect(page.bodyHtml).toContain(`href="${assetUrl(s.src)}"`);
				expect(
					guide.resources.some((r) => r.href.endsWith(s.source ?? "missing")),
				).toBe(true);
			}
		}
		const status = agentGuide("/status", projects).body;
		for (const t of [
			"GET /api/status",
			"five minutes",
			"seven days",
			"UTC",
			"login pages are never healthy",
			"Local development uses labelled mock data",
		])
			expect(status).toContain(t);
		expect(agentGuidePath("/")).toBe("/agents/index.md");
		expect(agentGuidePath("/logos?sort=az#brand")).toBe("/agents/logos.md");
		expect(agentGuide("/logos", projects)).toMatchObject({
			path: "/agents/logos.md",
		});
		expect(agentGuide("/logos", projects).body).toContain(
			"# Hexly identity gallery",
		);
	});

	it("publishes one Markdown guide per page with exact provenance and candidate separation", () => {
		const pages = discoveryPages(projects);
		const files = agentFiles(projects);
		expect(files).toHaveLength(pages.length);
		expect(new Set(files.map((f) => f.fileName)).size).toBe(files.length);
		for (const page of pages) {
			const guide = agentGuide(page.path, projects);
			expect(files.find((f) => `/${f.fileName}` === guide.path)?.source).toBe(
				guide.body,
			);
			expect(guide.body).toContain(`Page: ${page.canonical}`);
		}
		const shell =
			'<html><head></head><body><div id="root"></div></body></html>';
		const detail = applyPageToHtml(
			applyPageToHtml(shell, pageForPath("/", projects)),
			pageForPath("/projects/pew", projects),
		);
		expect(detail.match(/title="Agent guide"/g)).toHaveLength(1);
		expect(detail).toContain(
			'href="/agents/projects/pew.md" title="Agent guide"',
		);
		expect(llmsDocument(projects)).toContain("/agents/index.md");

		for (const p of projects) {
			const g = agentGuide(`/projects/${p.id}`, projects);
			expect(g.body).toContain(
				assetUrl(cdnImage(p.logo.original, p.logo.display)),
			);
			expect(g.body).toContain(p.logo.sha256);
			expect(g.body).toContain(
				p.archived ? "state: archived" : "state: active",
			);
			if (p.family) {
				const supplied = !!p.family.method;
				expect(g.resources).toContainEqual({
					label: supplied ? "Presentation brief" : "Exact generation prompt",
					href: assetUrl(
						`${p.family.root}/${supplied ? "brief" : "prompt"}.txt`,
					),
				});
				expect(g.body).toContain(p.family.foreground.sha256);
			}
			if (p.brandKit)
				expect(g.body).toContain(assetUrl(`${p.brandKit.root}/manifest.json`));
		}

		const frogie = projects.find((p) => p.id === "frogie");
		if (!frogie?.family) throw new Error("Missing family");
		const cand = {
			...frogie,
			logo: { ...frogie.logo, kind: "candidate" as const },
			family: { ...frogie.family, status: "review" as const, previous: null },
		};
		const candBody = agentGuide(`/projects/${cand.id}`, [cand]).body;
		expect(candBody).toContain(
			"Hexly review candidate (not adopted by the source project)",
		);
		expect(candBody).toContain(`Candidate SHA-256: ${cand.logo.sha256}`);
		expect(candBody).not.toContain("Original project identity:");
	});
});
