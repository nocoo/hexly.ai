import { brandCopy, brandSizes } from "../data/brand-copy";
import { copy } from "../data/copy";
import identity from "../data/projects/hexly-ai.json" with { type: "json" };
import socialCardsJson from "../data/social-cards.json" with { type: "json" };
import { surfaceHref, surfaceIds } from "../data/surfaces";
import { agentGuide, agentGuidePath } from "./agent-guide";
import { assetUrl, cdnImage } from "./assets";
import { filterProjects, isChromeWebStoreProject } from "./catalogue";
import type { Project } from "./project";
import { legacyRoute, siteOrigin } from "./routes";
import { statusSites } from "./status";

export { siteOrigin } from "./routes";

const socialCards = socialCardsJson as {
	site: { path: string };
	projects: Record<string, { path: string }>;
};

export const homeTitle = "hexly.ai — A little universe of projects";
const homeDescription =
	"A personal collection of useful tools, playful experiments, and colorful identities. Built by Zheng Li.";
export const homeHeading = "Small ideas A little universe.";
export const galleryTitle = "Logo gallery — hexly.ai";
export const siteSocialImage = socialCards.site.path;

interface DiscoveryPage {
	path: string;
	title: string;
	description: string;
	canonical: string;
	image: string;
	imageAlt: string;
	heading: string;
	bodyHtml: string;
	jsonLd: unknown;
}

const surfaceNames = {
	play: "Play",
	journal: "Journal",
	resume: "Résumé",
	portfolio: "Portfolio",
} as const;

export const escapeHtml = (value: string) =>
	value
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;");

export const absoluteUrl = (path: string) =>
	path === "/" ? `${siteOrigin}/` : `${siteOrigin}${path}`;

export const socialImage = (project?: Project) =>
	assetUrl(
		`${siteOrigin}${(project && socialCards.projects[project.id]?.path) ?? siteSocialImage}`,
	);

function shareCard(
	p: Pick<
		Project,
		"id" | "title" | "emoji" | "website" | "repository" | "archived"
	>,
	title: string,
	description: Project["description"],
	canonical: string,
	imageUrl: string,
	alt: string,
) {
	return {
		id: p.id,
		name: p.title,
		emoji: p.emoji,
		title,
		description,
		canonical,
		image: {
			url: imageUrl,
			type: "image/jpeg" as const,
			width: 1200,
			height: 630,
			alt,
		},
		twitterCard: "summary_large_image" as const,
		siteName: "hexly.ai",
		website: p.website,
		repository: p.repository,
		archived: p.archived,
	};
}

export const siteShareCard = () =>
	shareCard(
		{ ...identity, archived: false },
		homeTitle,
		{ en: homeDescription, zh: copy.zh.heroDescription },
		`${siteOrigin}/`,
		socialImage(),
		"hexly.ai mark on warm paper",
	);

export const projectShareCard = (p: Project) =>
	shareCard(
		p,
		`${p.title} — hexly.ai`,
		p.description,
		absoluteUrl(`/projects/${p.id}`),
		socialImage(p),
		`${p.title} identity`,
	);

export const shareIndex = (projects: Project[]) => ({
	origin: siteOrigin,
	docs: "https://github.com/nocoo/hexly.ai/blob/main/docs/10-social-share.md",
	site: absoluteUrl("/api/share/site.json"),
	projects: projects.map((p) => ({
		id: p.id,
		name: p.title,
		href: absoluteUrl(`/api/share/${p.id}.json`),
	})),
});

export function shareFiles(projects: Project[]) {
	const json = (v: unknown) => `${JSON.stringify(v)}\n`;
	return [
		{ fileName: "api/share.json", source: json(shareIndex(projects)) },
		{ fileName: "api/share/site.json", source: json(siteShareCard()) },
		...projects.map((p) => ({
			fileName: `api/share/${p.id}.json`,
			source: json(projectShareCard(p)),
		})),
	];
}

export function pageForPath(
	pathname: string,
	projects: Project[],
): DiscoveryPage {
	const path =
		(legacyRoute(pathname)?.path ?? pathname).replace(/\/$/, "") || "/";
	if (path === "/brand") return brandPage();
	if (path === "/status") return statusPage(projects);
	if (path === "/logos") return galleryPage(projects);
	const id = /^\/projects\/([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(path)?.[1];
	if (!id) return homePage(projects);
	const project = projects.find((entry) => entry.id === id);
	if (project) return projectPage(project);
	return makePage(
		path,
		"Project not found — hexly.ai",
		"This project is not in the Hexly catalogue.",
		"Project not found.",
		snapshotHtml(
			"Project not found.",
			"Browse the project catalogue.",
			path,
			[],
		),
		{
			"@context": "https://schema.org",
			"@type": "WebPage",
			url: absoluteUrl(path),
			name: "Project not found",
		},
	);
}

export const discoveryPages = (projects: Project[]): DiscoveryPage[] => [
	homePage(projects),
	galleryPage(projects),
	statusPage(projects),
	brandPage(),
	...projects.map(projectPage),
];

export const sitemapXml = (pages: DiscoveryPage[]) =>
	`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map((p) => `<url><loc>${escapeHtml(p.canonical)}</loc></url>`).join("")}</urlset>\n`;

export const agentFiles = (projects: Project[]) =>
	discoveryPages(projects).map((page) => {
		const guide = agentGuide(page.path, projects);
		return { fileName: guide.path.slice(1), source: guide.body };
	});

export function llmsDocument(projects: Project[]): string {
	const visible = filterProjects(projects, "", "all");
	const archived = filterProjects(projects, "", "archive");
	const link = (p: Project, locale: "en" | "zh") =>
		`- [${p.title}](${absoluteUrl(`/projects/${p.id}`)}): ${p.description[locale]} [Agent guide](${siteOrigin}/agents/projects/${p.id}.md)`;
	return `# ${homeTitle}

> ${homeDescription}
>
> ${copy.zh.heroDescription}

Public pages welcome search and AI crawlers. JavaScript is not required to read this file, the sitemap, or the HTML snapshots.

## Agent guides

Every catalogue, project, brand and status page includes a copyable integration guide and a matching Markdown document, discoverable through an HTML alternate link.

- [Catalogue guide](${siteOrigin}/agents/index.md)
- [Identity gallery guide](${siteOrigin}/agents/logos.md)
- [Brand usage guide](${siteOrigin}/agents/brand.md)
- [Status guide](${siteOrigin}/agents/status.md)

Each project's guide also lists its current light/dark decorative surfaces and exact generation prompts. Catalogue \`brandTexture\` selects an independent texture version; \`brandKit.texture\` is the legacy fallback. Textures are Hexly campaign decoration and never replace or recolor official product identities. Reuse published assets instead of regenerating them.

## English

- [hexly.ai](${siteOrigin}/): ${homeDescription}
- [Logo gallery](${siteOrigin}/logos): ${copy.en.galleryDescription}
- [Brand](${siteOrigin}/brand): The Hexly mark at actual sizes, wordmark combinations and light/dark surfaces.
- [Service status](${siteOrigin}/status): Live endpoint checks and seven days of history.

${visible.map((p) => link(p, "en")).join("\n")}

## 中文

- [hexly.ai](${siteOrigin}/): ${copy.zh.heroDescription}
- [Logo 图鉴](${siteOrigin}/logos): ${copy.zh.galleryDescription}
- [品牌](${siteOrigin}/brand): Hexly 标志的实际尺寸、字标组合及明暗背景用法。
- [服务状态](${siteOrigin}/status): 活跃网站的实时检查与最近七天记录。

${visible.map((p) => link(p, "zh")).join("\n")}

## Archived

${archived.map((p) => link(p, "en")).join("\n")}

## Related sites

- [Play](https://lizheng.me/en/): Personal website with interactive devices. [中文](https://lizheng.me/zh/)
- [Journal](https://lizheng.blog/): Essays and notes.
- [Résumé](https://lizheng.dev/en/): Professional identity and engineering leadership. [中文](https://lizheng.dev/zh/)

## Discovery

- [Sitemap](${siteOrigin}/sitemap.xml)
- [Crawler policy](${siteOrigin}/robots.txt)
- [Project catalogue JSON](${siteOrigin}/data/projects.json)
- [Share metadata API](${siteOrigin}/api/share.json)
- [Project texture manifest schema](${siteOrigin}/textures/schema-v1.json)
`;
}

export function applyPageToHtml(html: string, page: DiscoveryPage): string {
	const json = JSON.stringify(page.jsonLd).replaceAll("<", "\\u003c");
	const imgType = page.image.endsWith(".jpg")
		? "image/jpeg"
		: page.image.endsWith(".webp")
			? "image/webp"
			: "image/png";
	let next = html.replace(
		/<title>[^<]*<\/title>/,
		`<title>${escapeHtml(page.title)}</title>`,
	);
	for (const [kind, key, val] of [
		["name", "description", page.description],
		["property", "og:title", page.title],
		["property", "og:description", page.description],
		["property", "og:url", page.canonical],
		["property", "og:image", page.image],
		["property", "og:image:type", imgType],
		["property", "og:image:width", "1200"],
		["property", "og:image:height", "630"],
		["property", "og:image:alt", page.imageAlt],
		["name", "twitter:title", page.title],
		["name", "twitter:description", page.description],
		["name", "twitter:image", page.image],
		["name", "twitter:image:alt", page.imageAlt],
	] as const)
		next = next.replace(
			new RegExp(`<meta ${kind}="${key}" content="[^"]*"\\s*/?>`),
			`<meta ${kind}="${key}" content="${escapeHtml(val)}" />`,
		);
	next = next.replace(
		/<link rel="canonical" href="[^"]*"\s*\/?>/,
		`<link rel="canonical" href="${escapeHtml(page.canonical)}" />`,
	);
	const agentLink = `<link rel="alternate" type="text/markdown" href="${escapeHtml(agentGuidePath(page.path))}" title="Agent guide" />`;
	const agentRe =
		/<link rel="alternate" type="text\/markdown" href="[^"]*" title="Agent guide"\s*\/?>/;
	next = agentRe.test(next)
		? next.replace(agentRe, agentLink)
		: next.replace("</head>", `${agentLink}\n</head>`);
	const ldTag = `<script type="application/ld+json">${json}</script>`;
	next = next.includes('type="application/ld+json"')
		? next.replace(
				/<script type="application\/ld\+json">[\s\S]*?<\/script>/,
				ldTag,
			)
		: next.replace("</head>", `${ldTag}\n</head>`);
	return next
		.replace(
			/<noscript>[\s\S]*?<\/noscript>/,
			"<noscript><style>#root{visibility:visible}</style>hexly.ai is a collection of projects by Zheng Li. JavaScript is optional; this page already includes the heading and project list.</noscript>",
		)
		.replace(
			/<div id="root">[\s\S]*?<\/div>/,
			`<div id="root">${page.bodyHtml}</div>`,
		);
}

const makePage = (
	path: string,
	title: string,
	description: string,
	heading: string,
	bodyHtml: string,
	jsonLd: unknown,
	image = socialImage(),
	imageAlt = "hexly.ai mark on warm paper",
): DiscoveryPage => ({
	path,
	title,
	description,
	canonical: absoluteUrl(path),
	image,
	imageAlt,
	heading,
	bodyHtml,
	jsonLd,
});

function homePage(projects: Project[]): DiscoveryPage {
	const visible = filterProjects(projects, "", "all");
	const archived = filterProjects(projects, "", "archive");
	const archivedHtml = archived.length
		? `<section id="archived"><h2>Archived projects</h2><ul>${archived.map((e) => `<li><a href="/projects/${e.id}">${escapeHtml(e.title)}</a> — ${escapeHtml(e.description.en)}</li>`).join("")}</ul></section>`
		: "";
	return makePage(
		"/",
		homeTitle,
		homeDescription,
		homeHeading,
		snapshotHtml(homeHeading, homeDescription, "/", visible).replace(
			"</main>",
			`${archivedHtml}</main>`,
		),
		{
			"@context": "https://schema.org",
			"@graph": [
				{
					"@type": "WebSite",
					"@id": `${siteOrigin}/#website`,
					url: `${siteOrigin}/`,
					name: "hexly.ai",
					description: homeDescription,
					publisher: { "@id": "https://lizheng.me/#person" },
				},
				{
					"@type": "CollectionPage",
					"@id": `${siteOrigin}/#collection`,
					url: `${siteOrigin}/`,
					name: homeTitle,
					description: homeDescription,
					isPartOf: { "@id": `${siteOrigin}/#website` },
					mainEntity: itemList(visible, "Active projects"),
					hasPart: itemList(archived, "Archived projects"),
				},
			],
		},
	);
}

function galleryPage(projects: Project[]): DiscoveryPage {
	const visible = filterProjects(projects, "", "all");
	const description = copy.en.galleryDescription;
	return makePage(
		"/logos",
		galleryTitle,
		description,
		copy.en.galleryTitle,
		snapshotHtml(copy.en.galleryTitle, description, "/logos", visible),
		{
			"@context": "https://schema.org",
			"@type": "CollectionPage",
			url: `${siteOrigin}/logos`,
			name: galleryTitle,
			description,
			isPartOf: { "@id": `${siteOrigin}/#website` },
			mainEntity: itemList(visible, "Active identities"),
		},
		socialImage(),
		"hexly.ai identity collection",
	);
}

function brandPage(): DiscoveryPage {
	const t = brandCopy.en;
	const logo = assetUrl(`${identity.family.root}/transparent-512.png`);
	return makePage(
		"/brand",
		"Brand — hexly.ai",
		t.description,
		t.title,
		snapshotHtml(t.title, t.description, "/brand", []).replace(
			"</main>",
			`<img src="${escapeHtml(logo)}" alt="hexly.ai mark" width="256" height="256" /><section id="sizes"><h2>${t.sizes}</h2><p>${t.sizesHint}</p><ul>${brandSizes.map((s) => `<li>${s} × ${s} px</li>`).join("")}</ul></section><section id="lockups"><h2>${t.lockups}</h2><p>${t.lockupsHint}</p><ul><li>${t.horizontal}</li><li>${t.stacked}</li><li>${t.wordmark}</li></ul></section><section id="app-icons"><h2>${t.appIcons}</h2><p>${t.appIconsHint}</p><ul><li>${t.light}: ${t.square}, ${t.rounded}</li><li>${t.dark}: ${t.square}, ${t.rounded}</li></ul></section><section id="surfaces"><h2>${t.surfaces}</h2><p>${t.surfacesHint}</p><ul><li>${t.paper}</li><li>${t.ivory}</li><li>${t.night}</li><li>${t.transparent}</li></ul></section><section id="agent-guide"><h2>${t.usage}</h2><ul>${t.rules.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}</ul><a href="/agents/brand.md">${t.markdown}</a></section></main>`,
		),
		{
			"@context": "https://schema.org",
			"@type": "WebPage",
			url: `${siteOrigin}/brand`,
			name: "Brand — hexly.ai",
			description: t.description,
			isPartOf: { "@id": `${siteOrigin}/#website` },
			mainEntity: { "@type": "Brand", name: "hexly.ai", logo },
		},
	);
}

function statusPage(projects: Project[]): DiscoveryPage {
	const description =
		"Live health checks for the Hexly universe. Active websites are checked every ten minutes, with seven days of availability history.";
	return makePage(
		"/status",
		"Service status — hexly.ai",
		description,
		"Service status.",
		snapshotHtml("Service status.", description, "/status", projects),
		{
			"@context": "https://schema.org",
			"@type": "WebPage",
			url: `${siteOrigin}/status`,
			name: "Service status — hexly.ai",
			description,
			isPartOf: { "@id": `${siteOrigin}/#website` },
		},
	);
}

function projectPage(p: Project): DiscoveryPage {
	const path = `/projects/${p.id}`;
	const image = socialImage(p);
	return makePage(
		path,
		`${p.title} — hexly.ai`,
		p.description.en,
		p.title,
		snapshotHtml(`${p.title} ${p.emoji}`, p.description.en, path, [], p),
		{
			"@context": "https://schema.org",
			"@type": "SoftwareApplication",
			name: p.title,
			description: p.description.en,
			url: absoluteUrl(path),
			image,
			applicationCategory: p.category,
			author: { "@id": "https://lizheng.me/#person" },
			isPartOf: { "@id": `${siteOrigin}/#collection` },
		},
		image,
		`${p.title} identity`,
	);
}

const itemList = (projects: Project[], name: string) => ({
	"@type": "ItemList",
	name,
	numberOfItems: projects.length,
	itemListElement: projects.map((p, i) => ({
		"@type": "ListItem",
		position: i + 1,
		url: absoluteUrl(`/projects/${p.id}`),
		name: p.title,
	})),
});

function snapshotHtml(
	heading: string,
	description: string,
	current: string,
	projects: Project[],
	p?: Project,
): string {
	const nav = surfaceIds
		.map((id) => {
			const href =
				id === "portfolio" ? `${siteOrigin}/` : surfaceHref(id, "en");
			const cur =
				id === "portfolio" && current.startsWith("/")
					? ' aria-current="true"'
					: "";
			return `<a href="${href}"${cur}>${surfaceNames[id]}</a>`;
		})
		.join(" ");
	const items = p
		? `<p><a href="${escapeHtml(p.repository)}">GitHub</a>${p.website ? ` · <a href="${escapeHtml(p.website)}">${isChromeWebStoreProject(p) ? copy.en.addToChrome : escapeHtml(p.website)}</a>` : ""}</p>`
		: current === "/status"
			? `<ul>${statusSites(projects)
					.map(
						(s) =>
							`<li><a href="${escapeHtml(s.website)}">${escapeHtml(s.title)}</a> — <a href="${escapeHtml(s.endpoint)}" rel="nofollow">${escapeHtml(new URL(s.endpoint).pathname)}</a></li>`,
					)
					.join("")}</ul>`
			: `<ul>${projects.map((e) => `<li><a href="/projects/${e.id}">${escapeHtml(e.title)}</a> — ${escapeHtml(e.description.en)}</li>`).join("")}</ul>`;
	const ov = p?.overview;
	const ovHtml = ov
		? `<section id="overview"><h2>${copy.en.projectGoal}</h2><p>${escapeHtml(ov.goal.en)}</p><h2>${copy.en.techStack}</h2><ul>${ov.techStack.map((t) => `<li>${escapeHtml(t.name)} — ${escapeHtml(t.role.en)}</li>`).join("")}</ul></section>`
		: "";
	const vHtml =
		p?.media?.videos
			?.map(
				(v) =>
					`<figure id="video-${escapeHtml(v.id)}"><a href="${escapeHtml(assetUrl(v.src))}"><img crossorigin="anonymous" src="${escapeHtml(assetUrl(v.poster))}" alt="${escapeHtml(v.title.en)}" width="960" height="540" loading="lazy" />${escapeHtml(v.title.en)}</a></figure>`,
			)
			.join("") ?? "";
	const sHtml =
		p?.media?.screenshots
			?.map(
				(s) =>
					`<figure><a href="${escapeHtml(assetUrl(s.src))}"><img crossorigin="anonymous" src="${escapeHtml(assetUrl(s.preview ?? s.src))}" alt="${escapeHtml(s.alt.en)}" width="${s.width}" height="${s.height}" loading="lazy" /></a><figcaption>${escapeHtml(s.alt.en)}</figcaption></figure>`,
			)
			.join("") ?? "";
	const mediaHtml =
		vHtml || sHtml
			? `<section id="media"><h2>${copy.en.projectMedia}</h2>${vHtml}${sHtml}</section>`
			: "";
	const brandHtml = p
		? `<section id="brand"><h2>Brand &amp; assets</h2><img src="${escapeHtml(assetUrl(p.presentationIcon ? `${p.presentationIcon.root}/rounded-512.webp` : (p.family?.foreground.display ?? p.logo.display)))}" alt="${escapeHtml(p.title)} identity" width="512" height="512" loading="lazy" /><p><a href="${escapeHtml(assetUrl(cdnImage(p.logo.original, p.logo.display)))}">${p.logo.kind === "candidate" ? "Download review candidate" : "Download original"}</a> · <a href="${escapeHtml(p.logo.sourceUrl)}">Asset source</a>${p.logo.kind === "candidate" ? " · Source adoption pending" : ""}</p></section>`
		: "";
	return `<main><h1>${escapeHtml(heading)}</h1><p>${escapeHtml(description)}</p><nav aria-label="Main navigation"><a href="/">Projects</a> <a href="/brand">Brand</a> <a href="/status">Status</a></nav><nav aria-label="Surfaces">${nav}</nav>${items}${mediaHtml}${ovHtml}${brandHtml}</main>`;
}
