import { brandCopy, brandSizes } from "../data/brand-copy";
import { assetUrl, cdnImage } from "./assets";
import { projectTexture } from "./brand";
import { isChromeWebStoreProject } from "./catalogue";
import type { Locale, Project } from "./project";
import { projectApiPath, projectApiPrompt } from "./project-api";
import { agentGuidePath, siteOrigin } from "./routes";
import { healthEndpoint } from "./status";

export { agentGuidePath } from "./routes";

export function agentGuide(
	pagePath: string,
	projects: Project[],
	locale: Locale = "en",
) {
	const url = new URL(pagePath, siteOrigin);
	const path = url.pathname.replace(/\/+$/, "") || "/";
	const p = projects.find((item) => path === `/projects/${item.id}`);
	const resources: { label: string; href: string }[] = [];
	const addRes = (...pairs: [string, string][]) => {
		for (const [label, href] of pairs) resources.push({ label, href });
	};
	const lines: string[] = [];
	let title = "Hexly project catalogue";
	if (p) {
		title = `${p.title} — project and identity`;
		addRes([
			"Single-project identity API",
			`${siteOrigin}${projectApiPath(p)}`,
		]);
		const logoUrl = assetUrl(cdnImage(p.logo.original, p.logo.display));
		lines.push(
			projectApiPrompt(p, locale),
			p.description.en,
			`Project ID: ${p.id}. Catalogue state: ${p.archived ? "archived" : "active"}. This is not a product release or health assertion.`,
			`Repository: ${p.repository}\n${isChromeWebStoreProject(p) ? "Install from Chrome Web Store" : "Website"}: ${p.website ?? "not listed"}`,
			p.logo.kind === "candidate"
				? `Hexly review candidate (not adopted by the source project): ${logoUrl}\nCandidate SHA-256: ${p.logo.sha256}\nStudy: ${p.logo.sourceUrl}`
				: `Original project identity: ${logoUrl}\nOriginal SHA-256: ${p.logo.sha256}\nSource: ${p.logo.sourceUrl}`,
			"Reuse the approved downloadable files. Preserve the original Logo geometry, proportions, colors and bytes. Hexly campaign styling belongs to this archive and Hexly promotional material; the product's own palette and UI remain independent.",
		);
		if (p.archived)
			lines.push(
				"Archived project: basic support only. Preserve existing pages, links, downloads, licenses and provenance, including already completed artwork. Exclude this project from bulk redesign, new brand/media generation and gap-filling unless the owner explicitly requests it by name.",
			);
		if (p.family) {
			const supplied = !!p.family.method;
			addRes([
				supplied ? "Presentation brief" : "Exact generation prompt",
				assetUrl(`${p.family.root}/${supplied ? "brief" : "prompt"}.txt`),
			]);
			lines.push(
				`Family artwork: ${assetUrl(cdnImage(p.family.foreground.original, p.family.foreground.display))}\nFamily SHA-256: ${p.family.foreground.sha256}\nRecorded adoption state: ${p.family.status}. Do not treat a review candidate as an adopted product identity.`,
				supplied
					? "The archived text is a presentation brief for retained/supplied artwork, not a generation prompt."
					: "The exact generation prompt is a historical source record. Read it for context; adopting the existing assets does not require running it again.",
			);
		}
		if (p.presentationIcon) {
			addRes([
				"Current textured icon manifest",
				assetUrl(`${p.presentationIcon.root}/manifest.json`),
			]);
			lines.push(
				"Use the current rounded presentation as delivered on Hexly pages. Original foreground geometry/colors are preserved. iOS and Apple touch files are opaque squares for platform masking. Native dimensions and resampling are recorded in the icon manifest; source-product adoption remains separate.",
			);
		}
		if (p.brandKit) {
			addRes([
				"Brand asset manifest",
				assetUrl(`${p.brandKit.root}/manifest.json`),
			]);
			lines.push(
				`Brand kit: v${p.brandKit.version}. Read its manifest roles and license records before choosing official identity versus Hexly campaign artwork. Verify the selected files against that manifest.`,
			);
		}
		const tex = projectTexture(p);
		if (tex?.model) {
			lines.push(
				`Current decorative surface: ${tex.name.en}, generated with ${tex.model}. Reuse its approved PNG/WebP; it is separate from the original Logo. Display one complete canvas without repetition or cropping. Exact light/dark prompts and generation receipts are in the texture archive.`,
			);
			for (const theme of ["light", "dark"])
				addRes(
					[
						`${theme} surface: full WebP`,
						assetUrl(`${tex.root}/texture-${theme}.webp`),
					],
					[
						`Exact ${theme} surface prompt`,
						assetUrl(`${tex.root}/texture-${theme}-prompt.txt`),
					],
				);
			if (p.brandTexture) {
				lines.push(
					`Texture pack v${p.brandTexture.version} has its own version, independent of the identity kit and application. Existing kit textures remain historical. Keep the active pack's manifest and use its measured surface opacity ${p.brandTexture.surfaceOpacity} on a separate background layer; Logo and text stay fully opaque.`,
				);
				addRes(
					[
						"Active texture manifest and hashes",
						assetUrl(`${tex.root}/manifest.json`),
					],
					["Texture usage and license", assetUrl(`${tex.root}/guide.md`)],
				);
			}
		}
		for (const v of p.media?.videos ?? [])
			lines.push(
				`Project recording: ${v.title.en}\nMP4: ${assetUrl(v.src)}\nSHA-256: ${v.sha256}\nVersion: ${v.version}`,
			);
		for (const s of p.media?.screenshots ?? []) {
			lines.push(
				`Project screenshot: ${s.alt.en}\nOriginal: ${assetUrl(s.src)}\nDimensions: ${s.width} × ${s.height}${s.preview ? `\nPage preview: ${assetUrl(s.preview)}` : ""}${s.thumbnail ? `\nThumbnail: ${assetUrl(s.thumbnail)}` : ""}\nPreserve the full image and its original product colors; these are product materials, not a new Logo or a product-release assertion.`,
			);
			if (s.source)
				addRes([
					`Screenshot ${s.id}: source, license and SHA-256 receipts`,
					`https://github.com/nocoo/hexly.ai/blob/main/${s.source}`,
				]);
		}
		const endpoint = healthEndpoint(p);
		if (endpoint)
			lines.push(
				`Public health endpoint: ${endpoint}. Read fresh observations; a login page or redirect is not healthy.`,
			);
		addRes(["Project catalogue JSON", `${siteOrigin}/data/projects.json`]);
	} else if (path === "/brand") {
		title = "Hexly brand usage";
		lines.push(
			...brandCopy[locale].rules,
			`The Brand page shows the transparent mark at ${brandSizes.join(", ")} CSS pixels, horizontal and stacked signatures, a wordmark-only treatment, and paper, ivory, dark and transparent surfaces.`,
			"The standard wordmark uses Space Grotesk: the name at weight 600, the domain suffix at weight 400, and the site's terracotta point. Keep the existing site colors and do not invent new palettes for these examples.",
			"App-icon specimens show light and dark square artwork plus an Apple-style continuous-corner approximation. Keep actual platform deliveries square and unmasked; the app platform owns its final mask. Do not apply this presentation mask to transparent header or favicon marks.",
			"Reuse published identity files from the catalogue and verify their recorded hashes. Local development may show a selected, unpublished candidate; a local preview does not authorize an upload or establish a public asset URL.",
		);
		addRes(
			["Hexly identity archive", `${siteOrigin}/projects/hexly-ai#brand`],
			[
				"Design tokens and layout contract",
				"https://github.com/nocoo/hexly.ai/blob/main/docs/42-site-design-system.md",
			],
			["Published project catalogue", `${siteOrigin}/data/projects.json`],
		);
	} else if (path === "/status") {
		title = "Hexly service status";
		lines.push(
			"Read GET /api/status for the latest stored observations. Targets are non-archived independent HTTPS catalogue websites plus lizheng.dev, lizheng.me and hexly.ai, using each exact origin plus /api/live (or /live.json for static-asset sites). Worker domains are excluded. Firefly monitors lizheng.blog; Ellie monitors bbs.tongji.net. The three additional sites appear last with the Hexly identity.",
			"Checks run every ten minutes. Keep only seven days of history. Timestamps, buckets, retention and availability calculations use UTC; the browser's time zone only changes display.",
			"Preserve the returned statuses and observation times. Missing or stale checks are unknown. Redirects, HTML and login pages are never healthy. Do not claim a fresh observation from this static guide. Local development uses labelled mock data, never production health evidence.",
		);
		addRes(
			["Status observations JSON", `${siteOrigin}/api/status`],
			["Monitored endpoints JSON", `${siteOrigin}/data/status-targets.json`],
			["Project catalogue JSON", `${siteOrigin}/data/projects.json`],
		);
	} else {
		if (path === "/logos") title = "Hexly identity gallery";
		lines.push(
			"Use the project catalogue JSON as the source of truth for IDs, bilingual descriptions, repositories, websites, identity records and optional media. Follow each /projects/<id> page and its agent guide for exact asset URLs and hashes.",
			"The default directory excludes archived projects. An entry being listed does not prove its product is released or its website is healthy. Read the status API for observed health.",
			"Reuse original brand assets and preserve their geometry, proportions, colors, license and provenance. Hexly campaign artwork is labelled separately from official project identity. Do not recolor a project's Logo or transfer the Hexly promotional palette into its product UI.",
			"Use existing project recordings when media.videos is present. Otherwise omit the video section.",
			"Optional media.screenshots contains ordered product previews. Use preview/thumbnail derivatives for browsing, src for the full-resolution original, and source for versioned provenance and hashes. Preserve aspect ratios and omit this section when the list is absent or empty.",
			"Optional brandTexture selects an independently versioned Hexly campaign surface; otherwise use brandKit.texture. Follow each project's Agent guide for the active light/dark PNGs, exact prompts and manifest. Reuse accepted textures as whole canvases and keep original identity colors, product UI and archived state unchanged.",
		);
		addRes(
			["Project catalogue JSON", `${siteOrigin}/data/projects.json`],
			["Share metadata", `${siteOrigin}/api/share.json`],
		);
	}
	return {
		path: agentGuidePath(path),
		resources,
		body: `# ${title}\n\nPage: ${siteOrigin}${path}${url.search}${url.hash}\n\n${lines.join("\n\n")}\n\n## Sources\n\n${resources.map((r) => `- [${r.label}](${r.href})`).join("\n")}\n- [Agent index](${siteOrigin}/llms.txt)\n- [Published site version and revision](${siteOrigin}/api/live)\n`,
	};
}
