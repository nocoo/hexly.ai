import { assetUrl } from "./assets";
import type { Locale, Project, TextureDescription, Theme } from "./project";

type Kit = NonNullable<Project["brandKit"]>;
type Asset = "mark" | "wordmark" | "lockup" | "icon";

export const rasterBrand = (kit: Kit) =>
	kit.method === "gpt-image-2" || kit.method === "archived-artwork";

export const brandFormat = (kit: Kit, asset: Asset) =>
	rasterBrand(kit) && asset !== "wordmark" ? "webp" : "svg";

export const brandAsset = (kit: Kit, asset: Asset, theme: Theme) =>
	!rasterBrand(kit) || asset === "wordmark"
		? `${kit.root}/${asset}-${theme}.svg`
		: asset === "mark"
			? `${kit.root}/mark-512.webp`
			: asset === "icon"
				? `${kit.root}/icon-${theme}-512.webp`
				: `${kit.root}/lockup-${theme}.webp`;

export const projectTexture = (
	project: Pick<Project, "brandKit" | "brandTexture">,
) =>
	project.brandTexture ??
	(project.brandKit?.texture
		? { root: project.brandKit.root, ...project.brandKit.texture }
		: undefined);

export const brandTextureAsset = (
	texture: Pick<TextureDescription, "format"> & { root: string },
	theme: Theme,
	preview = false,
) =>
	`${texture.root}/texture-${theme}${preview ? "-320" : ""}.${texture.format ?? "svg"}`;

export function brandTexture(
	project: Pick<Project, "brandKit" | "brandTexture">,
) {
	// Older raster kits shipped SVG surfaces before named texture metadata existed.
	const texture =
		projectTexture(project) ??
		(project.brandKit && rasterBrand(project.brandKit)
			? { root: project.brandKit.root }
			: undefined);
	return texture
		? {
				"--brand-texture-light": `url("${assetUrl(brandTextureAsset(texture, "light", !!project.brandTexture))}")`,
				"--brand-texture-dark": `url("${assetUrl(brandTextureAsset(texture, "dark", !!project.brandTexture))}")`,
				"--brand-texture-opacity": project.brandTexture?.surfaceOpacity ?? 0.45,
			}
		: undefined;
}

export function brandSourceLabel(project: Project, locale: Locale) {
	const zh = locale === "zh";
	if (project.brandKit?.method === undefined)
		return zh ? "原创矢量" : "Original vector";
	if (project.family?.method === "retained-original")
		return zh ? "保留原作" : "Retained original";
	if (project.family?.method === "reference-adaptation")
		return zh ? "提供插画适配" : "Supplied illustration";
	return project.family?.series === "material"
		? zh
			? "GPT Image · 实物"
			: "GPT Image · Object"
		: zh
			? "GPT Image · 动物"
			: "GPT Image · Animal";
}
