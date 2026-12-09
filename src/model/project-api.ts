import { assetUrl, cdnImage } from "./assets";
import type { Locale, Project } from "./project";
import { siteOrigin } from "./routes";

const sizes = [32, 64, 160, 256, 512, 1024] as const;

interface LogoVariant {
	id: string;
	url: string;
	width: number;
	height: number;
	format: string;
	background: "transparent" | "opaque" | "original";
	role: "project-identity" | "hexly-campaign";
	usage: "original" | "navigation" | "presentation" | "apple-touch-icon";
	theme: "any" | "light" | "dark";
}

export const projectOwner = (project: Pick<Project, "repository">) =>
	new URL(project.repository).pathname.split("/")[1] ?? "";

export const projectApiPath = (project: Pick<Project, "repository" | "repo">) =>
	`/api/projects/${encodeURIComponent(projectOwner(project).toLowerCase())}/${encodeURIComponent(project.repo.toLowerCase())}`;

export function projectApi(project: Project) {
	const logos: LogoVariant[] = [];
	const add = (
		id: string,
		path: string,
		width: number,
		height: number,
		background: LogoVariant["background"],
		role: LogoVariant["role"],
		usage: LogoVariant["usage"],
		theme: LogoVariant["theme"] = "any",
	) =>
		logos.push({
			id,
			url: assetUrl(path),
			width,
			height,
			format: path.split(".").at(-1) ?? "",
			background,
			role,
			usage,
			theme,
		});
	const addSizes = (
		prefix: string,
		pathFor: (size: number) => string,
		background: LogoVariant["background"],
		role: LogoVariant["role"],
		usage: LogoVariant["usage"],
	) => {
		for (const size of sizes)
			add(
				`${prefix}-${size}`,
				pathFor(size),
				size,
				size,
				background,
				role,
				usage,
			);
	};
	const candidate = project.logo.kind === "candidate";
	const origPath = cdnImage(project.logo.original, project.logo.display);
	const origSvg = origPath.endsWith(".svg");
	add(
		"original",
		origPath,
		origSvg ? project.logo.width : 1024,
		origSvg ? project.logo.height : 1024,
		candidate ? "transparent" : "original",
		candidate ? "hexly-campaign" : "project-identity",
		"original",
	);
	addSizes(
		"identity",
		(s) => project.logo.display.replace(/1024\.webp$/, `${s}.webp`),
		project.logo.kind === "original" ? "original" : "transparent",
		candidate ? "hexly-campaign" : "project-identity",
		"navigation",
	);
	const { family, presentationIcon: pres } = project;
	if (family) {
		add(
			"foreground-1024",
			family.foreground.display,
			1024,
			1024,
			"transparent",
			!candidate && family.foreground.sha256 === project.logo.sha256
				? "project-identity"
				: "hexly-campaign",
			"navigation",
		);
		addSizes(
			"background",
			(s) => `${pres?.root ?? family.root}/icon-${s}.webp`,
			"opaque",
			"hexly-campaign",
			"presentation",
		);
		if (project.brandKit?.method === "archived-artwork" || pres)
			add(
				"apple-touch-icon",
				`${pres?.root ?? project.brandKit?.root}/apple-touch-icon.png`,
				180,
				180,
				"opaque",
				"hexly-campaign",
				"apple-touch-icon",
				"light",
			);
	}
	if (pres)
		addSizes(
			"rounded",
			(s) => `${pres.root}/rounded-${s}.webp`,
			"transparent",
			"hexly-campaign",
			"presentation",
		);
	const icon = (size: number) =>
		pres
			? assetUrl(`${pres.root}/rounded-${size}.webp`)
			: (logos.find(
					(l) =>
						l.width === size &&
						l.background === "transparent" &&
						l.role === "project-identity",
				)?.url ?? assetUrl(`/logos/display/${project.id}-${size}.webp`));
	return {
		schemaVersion: 1,
		id: project.id,
		owner: projectOwner(project),
		repo: project.repo,
		title: project.title,
		description: project.description,
		emoji: project.emoji,
		category: project.category,
		archived: project.archived,
		github: project.repository,
		website: project.website,
		url: `${siteOrigin}/projects/${project.id}`,
		icons: { small: icon(64), large: icon(512) },
		logos,
		brand: {
			iconManifest: pres ? assetUrl(`${pres.root}/manifest.json`) : null,
			manifest: project.brandKit
				? assetUrl(`${project.brandKit.root}/manifest.json`)
				: null,
			source: candidate ? null : project.logo.sourceUrl,
			originalSha256: candidate ? null : project.logo.sha256,
		},
	};
}

export type ProjectApi = ReturnType<typeof projectApi>;

export function projectApiPrompt(
	project: Pick<Project, "repo" | "title" | "repository">,
	locale: Locale,
) {
	const endpoint = `${siteOrigin}${projectApiPath(project)}`;
	return `Integrate ${project.title} using the Hexly single-project identity API.

GET ${endpoint}
No authentication. Public CORS. Request exactly one GitHub owner/repository pair; include the owner in the path and preserve repository dots and hyphens. Owner and repository names are case-insensitive. Current projects belong to nocoo; never assume that owner for future integrations. No list, batch, search or query parameters. Do not fetch the full catalogue.

Example:
const response = await fetch(${JSON.stringify(endpoint)});
if (!response.ok) throw new Error(\`Hexly API HTTP \${response.status}\`);
const project = await response.json();
const title = project.title;
const description = project.description.${locale};
const github = project.github;
const icon = project.icons.small;

Expect a single JSON object: schemaVersion (1), id (Hexly slug), owner (GitHub user or organization), repo (GitHub repository name), title, description {en, zh}, emoji, category, archived, github, website (string or null), url (Hexly detail page), icons {small, large}, logos[], and brand {manifest, iconManifest, source, originalSha256}. Brand source and originalSha256 are null when no source-project identity has been adopted; review candidates have role hexly-campaign. Use owner/repo together as the integration key. Small/large icons are 64/512px. Each logo has id, url, width, height, format, background, role, usage and theme. URLs are absolute HTTPS CDN URLs; use the returned URLs unchanged and preserve aspect ratio with object-fit: contain. Use textContent or framework text bindings for text, not innerHTML.

Logo selection:
- Prefer icons.small for a 24–32px header/sidebar and icons.large for a larger project card. Active Hexly entries use the approved textured presentation: original family foreground colors and composition over a pale texture, with continuous corners already rendered. Do not add a CSS mask, tile or shadow. The manifest is brand.iconManifest when available; it records native dimensions, resampling and original source hashes.
- When an original transparent mark is explicitly required, select role="project-identity", background="transparent", usage="navigation". Prefer a PNG matching the required resolution (16/32px favicon; roughly 2x CSS size for high-DPI UI). Do not add a background tile, mask, shadow, crop or recolor the mark.
- Opaque presentation variants are intended for README artwork and platform icon masters. The ios-app-icon variant is an opaque 1024px square; iOS applies its own mask. Use usage="apple-touch-icon" for touch bookmarks. Rounded presentation variants have transparent corners with an opaque textured interior; they are not transparent foreground marks.
- role="hexly-campaign" is separately labelled artwork for Hexly-related presentation. It does not authorize replacing the product's own Logo, favicon, colors or UI. Check brand.manifest and its license/provenance before adopting campaign materials.
- background="original" preserves the source background; transparency is not guaranteed. Some projects only have original/emoji assets. Missing variants are unavailable: do not fabricate URLs or claim transparency. Use icons.small/large as supplied when no suitable transparent identity exists.
- Keep original geometry, colors, bytes, licenses and provenance. brand.originalSha256 verifies the original logo only, not its derivatives. Do not regenerate or upload new logos for this integration.

Cache successful metadata for at most one hour. Edge responses also cache for one hour; previously cached metadata may remain visible for up to one hour after deployment. Do not cache failures as project data. A 404 means unknown repository; 400 means invalid request; 405 means unsupported method; 503 means temporarily unavailable. Handle network failures, nullable website and archived projects explicitly. An entry is not proof of service health. No polling or credentials are needed.

Verify the integrated title, ${locale} description, GitHub destination, logo aspect ratio, light/dark contrast, mobile layout and failure state. Fetch current metadata rather than copying the preview as permanent configuration.
`;
}
