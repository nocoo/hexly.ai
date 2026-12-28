import mediaStorage from "../data/media-storage.json" with { type: "json" };
import projectOrder from "../data/project-order.json" with { type: "json" };
import {
	type Category,
	LIVE_PATHS,
	type Locale,
	type Project,
	type ProjectCategory,
} from "./project";
import { slugRe } from "./routes";

const curatedOrder = new Map(
	projectOrder.curated.map((id, index) => [id, index]),
);
const featuredTools = new Set(projectOrder.featuredTools);
const semverRe = /^\d+\.\d+\.\d+$/;
const sha256Re = /^[a-f0-9]{64}$/;
const gitShaRe = /^[a-f0-9]{40}$/;
const sourceDocRe = /^docs\/sources\/[a-z0-9-]+\.json$/;
const textureModels = new Set([
	"gpt-image-2.5-flare",
	"gpt-image-2.5-sunburst",
	"gemini-nano-banana-2.1",
]);

export const projectCategories: ProjectCategory[] = [
	"ai",
	"tools",
	"libs",
	"everyday",
	"design",
	"games",
	"extensions",
];
export const categories: Category[] = ["all", ...projectCategories, "archive"];

export function projectReadmePath(project: Project, locale: Locale): string {
	return (
		project.overview?.verified.readmes?.[locale] ??
		(project.overview?.verified.sources.includes("README.zh-CN.md")
			? { en: "README.md", zh: "README.zh-CN.md" }
			: { en: "docs/README.en.md", zh: "README.md" })[locale]
	);
}

export function filterProjects(
	projects: Project[],
	query: string,
	category: Category = "all",
	sort: "curated" | "az" = "curated",
): Project[] {
	const terms = query
		.normalize("NFKC")
		.trim()
		.toLowerCase()
		.split(/\s+/)
		.filter(Boolean);
	return projects
		.filter((p) => {
			if (category === "archive") {
				if (!p.archived) return false;
			} else if (
				(category === "all" && p.archived) ||
				(category !== "all" && p.category !== category)
			)
				return false;
			if (!terms.length) return true;
			const content = [
				p.title,
				p.repo,
				p.emoji,
				p.description.en,
				p.description.zh,
				p.subject,
			]
				.join(" ")
				.normalize("NFKC")
				.toLowerCase();
			return terms.every((term) => content.includes(term));
		})
		.toSorted((a, b) =>
			sort === "az"
				? a.title.localeCompare(b.title, "en")
				: (category === "tools"
						? Number(featuredTools.has(b.id)) - Number(featuredTools.has(a.id))
						: 0) ||
					(curatedOrder.get(a.id) ?? curatedOrder.size) -
						(curatedOrder.get(b.id) ?? curatedOrder.size),
		);
}

export function categoryCounts(projects: Project[]): Record<Category, number> {
	const counts = Object.fromEntries(categories.map((c) => [c, 0])) as Record<
		Category,
		number
	>;
	for (const p of projects) {
		if (p.archived) counts.archive += 1;
		else counts.all += 1;
		counts[p.category] += 1;
	}
	return counts;
}

export const selectedProject = (projects: Project[], id: string) =>
	projects.find((p) => p.id === id) ?? projects[0] ?? null;

export const destination = (project: Project) =>
	project.website ?? project.repository;

export const isChromeWebStoreProject = (project: Pick<Project, "website">) =>
	project.website?.startsWith("https://chromewebstore.google.com/detail/") ??
	false;

export function parseCatalogue(value: unknown): Project[] {
	if (!Array.isArray(value)) throw new Error("Catalogue must be a JSON array.");
	const projects = value as Project[];
	const problems = catalogueProblems(projects);
	if (problems.length > 0) throw new Error(problems.join("\n"));
	return projects;
}

export async function loadProjects(
	fetchImpl: (input: string) => Promise<Response>,
): Promise<Project[]> {
	const response = await fetchImpl("/data/projects.json");
	if (!response.ok) throw new Error(`Catalogue HTTP ${response.status}`);
	return parseCatalogue(await response.json());
}

const hasText = (v: unknown): v is string =>
	typeof v === "string" && v.trim().length > 0;
const hasTextPair = (v?: Record<Locale, string>) =>
	hasText(v?.en) && hasText(v?.zh);
const posInt = (v: unknown) => Number.isInteger(v) && Number(v) > 0;
const posSize = (v?: { width: number; height: number } | null) =>
	!!v && posInt(v.width) && posInt(v.height);
const unique = <T>(items: T[], key: (item: T) => string) =>
	new Set(items.map(key)).size === items.length;

function mediaUrl(value: unknown): boolean {
	if (typeof value !== "string" || /[\s\\]/.test(value)) return false;
	try {
		const url = new URL(value, "https://hexly.ai");
		return (
			(value.startsWith("/")
				? !value.startsWith("//") && url.origin === "https://hexly.ai"
				: value.startsWith("https://") && url.origin === mediaStorage.origin) &&
			!url.username &&
			!url.password &&
			!url.hash
		);
	} catch {
		return false;
	}
}

export function catalogueProblems(projects: Project[]): string[] {
	const problems: string[] = [];
	const ids = new Set<string>();
	const check = (ok: boolean, message: string) => {
		if (!ok) problems.push(message);
	};
	for (const p of projects) {
		check(
			slugRe.test(p.id) && !ids.has(p.id),
			`Invalid or duplicate id: ${p.id}`,
		);
		ids.add(p.id);
		const kit = p.brandKit;
		if (kit !== undefined)
			check(
				!!kit &&
					semverRe.test(kit.version) &&
					kit.root === `/brands/${p.id}/v${kit.version}` &&
					(kit.method === undefined ||
						kit.method === "gpt-image-2" ||
						kit.method === "archived-artwork") &&
					(kit.scope === undefined || kit.scope === "hexly-campaign") &&
					(kit.previousVersion === undefined ||
						(semverRe.test(kit.previousVersion) &&
							kit.previousVersion !== kit.version)) &&
					(kit.method !== "gpt-image-2" ||
						!!(p.family && kit.hero && kit.previousVersion)) &&
					(kit.method !== "archived-artwork" ||
						!!(
							p.family &&
							kit.hero?.themed &&
							kit.lockup &&
							kit.texture &&
							kit.scope === "hexly-campaign"
						)) &&
					(kit.lockup === undefined || posSize(kit.lockup)) &&
					(kit.texture === undefined ||
						(!!kit.texture &&
							hasTextPair(kit.texture.name) &&
							hasTextPair(kit.texture.description) &&
							(kit.texture.format === undefined ||
								["svg", "webp"].includes(kit.texture.format)) &&
							(kit.texture.display === undefined ||
								["repeat", "single"].includes(kit.texture.display)) &&
							(kit.texture.model === undefined ||
								(textureModels.has(kit.texture.model) &&
									kit.texture.format === "webp")))) &&
					(kit.hero === undefined ||
						(posSize(kit.hero) &&
							(kit.hero.themed === undefined ||
								typeof kit.hero.themed === "boolean") &&
							hasTextPair(kit.hero.alt) &&
							hasTextPair(kit.hero.caption))) &&
					(kit.sourceAdoptionRevision === null ||
						gitShaRe.test(kit.sourceAdoptionRevision)) &&
					hasTextPair(kit.description) &&
					Array.isArray(kit.guidelines) &&
					kit.guidelines.length > 0 &&
					kit.guidelines.every(
						(g) => hasTextPair(g?.title) && hasTextPair(g?.description),
					),
				`Invalid brand kit: ${p.id}`,
			);
		const icon = p.presentationIcon;
		if (icon !== undefined)
			check(
				!!icon &&
					!!p.family &&
					semverRe.test(icon.version) &&
					icon.root === `/icons/${p.id}/v${icon.version}` &&
					icon.width === p.family.foreground.width &&
					icon.height === p.family.foreground.height,
				`Invalid presentation icon: ${p.id}`,
			);
		const tex = p.brandTexture;
		if (tex !== undefined)
			check(
				!!tex &&
					semverRe.test(tex.version) &&
					tex.root === `/textures/${p.id}/v${tex.version}` &&
					tex.scope === "hexly-campaign" &&
					tex.format === "webp" &&
					tex.display === "single" &&
					textureModels.has(tex.model) &&
					hasTextPair(tex.name) &&
					hasTextPair(tex.description) &&
					Number.isFinite(tex.surfaceOpacity) &&
					tex.surfaceOpacity > 0 &&
					tex.surfaceOpacity <= 1,
				`Invalid project texture: ${p.id}`,
			);
		const media = p.media;
		if (media !== undefined) {
			if (!media || typeof media !== "object" || Array.isArray(media))
				problems.push(`Invalid project media: ${p.id}`);
			else {
				if (media.videos !== undefined)
					check(
						Array.isArray(media.videos) &&
							media.videos.every(
								(v) =>
									!!v &&
									hasText(v.id) &&
									slugRe.test(v.id) &&
									hasTextPair(v.title) &&
									mediaUrl(v.src) &&
									mediaUrl(v.poster) &&
									Number.isFinite(v.durationSeconds) &&
									v.durationSeconds > 0 &&
									hasText(v.language) &&
									hasText(v.version) &&
									hasText(v.source) &&
									(v.captionsBurnedIn === undefined ||
										typeof v.captionsBurnedIn === "boolean") &&
									sha256Re.test(v.sha256) &&
									(v.captions === undefined ||
										(Array.isArray(v.captions) &&
											v.captions.every(
												(t) =>
													!!t &&
													mediaUrl(t.src) &&
													hasText(t.language) &&
													hasText(t.label),
											))),
							) &&
							unique(media.videos, (v) => v.id),
						`Invalid project videos: ${p.id}`,
					);
				if (media.screenshots !== undefined)
					check(
						Array.isArray(media.screenshots) &&
							media.screenshots.every(
								(s) =>
									!!s &&
									hasText(s.id) &&
									slugRe.test(s.id) &&
									mediaUrl(s.src) &&
									(s.preview === undefined || mediaUrl(s.preview)) &&
									(s.thumbnail === undefined || mediaUrl(s.thumbnail)) &&
									(s.source === undefined ||
										/^docs\/assets\/[a-z0-9/-]+\/v\d+\.\d+\.\d+\.json$/.test(
											s.source,
										)) &&
									hasTextPair(s.alt) &&
									posSize(s),
							) &&
							unique(media.screenshots, (s) => s.id),
						`Invalid project screenshots: ${p.id}`,
					);
			}
		}
		check(
			!!(p.title && p.emoji && p.description.en && p.description.zh),
			`Incomplete identity: ${p.id}`,
		);
		const ov = p.overview;
		if (ov !== undefined) {
			check(
				hasTextPair(ov?.goal) &&
					Array.isArray(ov?.techStack) &&
					ov.techStack.length > 0 &&
					ov.techStack.every((t) => hasText(t?.name) && hasTextPair(t?.role)) &&
					unique(ov.techStack, (t) => t.name),
				`Incomplete project overview: ${p.id}`,
			);
			const ver = ov?.verified;
			if (ver?.readmes !== undefined)
				check(
					hasTextPair(ver.readmes) &&
						Array.isArray(ver.sources) &&
						[ver.readmes.en, ver.readmes.zh].every((s) =>
							ver.sources.includes(s),
						),
					`Invalid README evidence: ${p.id}`,
				);
			const revOk =
				ver?.revision === null
					? sourceDocRe.test(ver.snapshot?.path ?? "") &&
						sha256Re.test(ver.snapshot?.sha256 ?? "")
					: gitShaRe.test(ver?.revision ?? "");
			check(
				/^\d{4}-\d{2}-\d{2}$/.test(ver?.date ?? "") &&
					revOk &&
					Array.isArray(ver?.sources) &&
					ver.sources.length > 0 &&
					ver.sources.every(
						(s) =>
							hasText(s) && !s.startsWith("/") && !s.split("/").includes(".."),
					),
				`Invalid overview evidence: ${p.id}`,
			);
		}
		check(projectCategories.includes(p.category), `Invalid category: ${p.id}`);
		const se = p.source.statusEvidence;
		if (se !== undefined)
			check(
				!!se && sourceDocRe.test(se.path) && sha256Re.test(se.sha256),
				`Invalid repository status evidence: ${p.id}`,
			);
		for (const url of [p.repository, p.website].filter((v) => v !== null))
			check(
				/^https:\/\/[^\s/]+(?:\/[^\s]*)?$/.test(url),
				`Invalid external link: ${p.id}`,
			);
		if (p.livePath !== undefined)
			check(
				(LIVE_PATHS as readonly string[]).includes(p.livePath),
				`Invalid livePath: ${p.id}`,
			);
		if (p.family?.archive)
			check(
				/^(https:\/\/[^\s/]+(?:\/[^\s]*)?|\/[^\s]*)$/.test(p.family.archive),
				`Invalid family archive link: ${p.id}`,
			);
		for (const a of [p.logo.original, p.logo.thumbnail, p.logo.display])
			check(
				/^\/logos\/(originals|emoji|display)\/[a-z0-9-]+\.(png|svg|jpg|webp)$/.test(
					a,
				),
				`Invalid local asset: ${p.id}`,
			);
		check(
			sha256Re.test(p.logo.sha256) && p.logo.width >= 1 && p.logo.height >= 1,
			`Invalid source metadata: ${p.id}`,
		);
		if (p.logo.kind === "candidate")
			check(
				p.family?.status === "review" &&
					p.family.previous === null &&
					p.family.foreground.sha256 === p.logo.sha256,
				`Invalid first-identity candidate: ${p.id}`,
			);
		check(
			(p.logo.fit === undefined || ["contain", "cover"].includes(p.logo.fit)) &&
				(p.logo.fit !== "cover" ||
					(Number.isFinite(p.logo.zoom) &&
						(p.logo.zoom ?? 0) >= 1 &&
						(p.logo.zoom ?? 0) <= 3)) &&
				(p.logo.fit === "cover" || p.logo.zoom === undefined),
			`Invalid logo crop: ${p.id}`,
		);
		for (const c of [
			p.colors.primary,
			p.colors.background,
			...p.colors.palette.map((s) => s.color),
		])
			check(
				/^(#[a-f0-9]{6}|transparent)$/i.test(c),
				`Invalid palette: ${p.id}`,
			);
	}
	return problems;
}
