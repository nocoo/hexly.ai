import { useEffect, useState } from "react";

import { copy } from "../data/copy";
import { assetUrl, cdnImage } from "../model/assets";
import {
	brandAsset,
	brandFormat,
	brandSourceLabel,
	brandTextureAsset,
	projectTexture,
	rasterBrand,
} from "../model/brand";
import type { Locale, LogoFamily, Project } from "../model/project";
import { CopyButton } from "./CopyButton";
import { Icon, type IconName } from "./Icon";
import { bi, DownloadLinks } from "./ui";
import "../styles/brand-kits.css";

type Kit = NonNullable<Project["brandKit"]>;

export function BrandHero({ kit, locale }: { kit: Kit; locale: Locale }) {
	if (!kit.hero) return null;
	const themes = kit.hero.themed
		? (["light", "dark"] as const)
		: (["light"] as const);
	return (
		<figure className="brand-hero">
			{themes.map((theme) => {
				const suffix = theme === "dark" ? "-dark" : "";
				return (
					<picture
						key={theme}
						className={kit.hero?.themed ? `logo-theme-${theme}` : undefined}
					>
						<source
							media="(max-width: 640px)"
							srcSet={assetUrl(`${kit.root}/hero-square${suffix}.webp`)}
							width={1024}
							height={1024}
						/>
						<img
							src={assetUrl(`${kit.root}/hero${suffix}.webp`)}
							width={kit.hero?.width}
							height={kit.hero?.height}
							alt={kit.hero?.alt[locale]}
							fetchPriority="high"
							decoding="async"
						/>
					</picture>
				);
			})}
			<figcaption>
				<span>{kit.hero.caption[locale]}</span>
				{themes.map((theme) => (
					<a
						key={theme}
						className={kit.hero?.themed ? `logo-theme-${theme}` : undefined}
						href={assetUrl(
							`${kit.root}/hero${theme === "dark" ? "-dark" : ""}.webp`,
						)}
						download
					>
						{bi(locale, "Download artwork", "下载图像")} ↗
					</a>
				))}
			</figcaption>
		</figure>
	);
}

export function BrandTexture({
	project,
	locale,
}: {
	project: Project;
	locale: Locale;
}) {
	const texture = projectTexture(project);
	if (!texture) return null;
	return (
		<section
			className="brand-texture-study"
			data-texture-display={texture.display}
			id="texture"
			aria-label={bi(locale, "Texture design", "底纹设计")}
		>
			<div className="review-section-heading">
				<h3>{texture.name[locale]}</h3>
				<p>{texture.description[locale]}</p>
			</div>
			<div className="brand-texture-specimens">
				{(["light", "dark"] as const).map((theme) => {
					const path = brandTextureAsset(texture, theme);
					return (
						<figure key={theme} className={`brand-kit-${theme}`}>
							<div style={{ backgroundImage: `url("${assetUrl(path)}")` }} />
							<figcaption>
								<span>
									{theme === "light"
										? bi(locale, "Paper", "浅纸")
										: bi(locale, "Night", "夜纸")}
								</span>
								<a href={assetUrl(path)} download>
									{(texture.format ?? "svg").toUpperCase()} ↓
								</a>
							</figcaption>
						</figure>
					);
				})}
			</div>
			{texture.model && (
				<p className="brand-kit-provenance">
					<span>
						GPT Image · {texture.model.endsWith("flare") ? "Flare" : "Sunburst"}
					</span>
					{(["light", "dark"] as const).map((theme) => (
						<a
							key={theme}
							href={assetUrl(`${texture.root}/texture-${theme}-prompt.txt`)}
						>
							{theme === "light"
								? bi(locale, "Paper generation prompt", "浅色原始 Prompt")
								: bi(locale, "Night generation prompt", "深色原始 Prompt")}{" "}
							↗
						</a>
					))}
					{project.brandTexture &&
						(
							[
								[
									"manifest.json",
									bi(locale, "Texture files & hashes", "底纹文件与哈希"),
								],
								["guide.md", bi(locale, "Usage guide", "使用说明")],
								["review.html", bi(locale, "Open specimens", "独立预览")],
							] as const
						).map(([file, label]) => (
							<a key={file} href={assetUrl(`${texture.root}/${file}`)}>
								{label} ↗
							</a>
						))}
				</p>
			)}
		</section>
	);
}

export function BrandKit({
	project,
	kit,
	locale,
}: {
	project: Project;
	kit: Kit;
	locale: Locale;
}) {
	const raster = rasterBrand(kit);
	const collected = kit.method === "archived-artwork";
	const origUrl = assetUrl(
		cdnImage(project.logo.original, project.logo.display),
	);
	return (
		<section
			className="brand-kit"
			aria-label={bi(locale, "Brand specimens & guidelines", "品牌样张与规范")}
		>
			<div className="brand-kit-intro">
				<p className="eyebrow">
					HEXLY FAMILY / {project.title} / v{kit.version}
				</p>
				<p>{kit.description[locale]}</p>
				{collected && (
					<p className="brand-scope-note">
						{bi(
							locale,
							"Hexly campaign archive · Page and campaign colors belong to Hexly. Project marks retain their original colors; product-site palettes and themes remain independent.",
							"Hexly 宣发档案 · 页面与宣发色系属于 Hexly，项目标志保留原色；不改变产品站点的色板或主题。",
						)}
					</p>
				)}
			</div>
			{collected && (
				<p className="brand-official-source">
					<img src={origUrl} alt="" width={32} height={32} loading="lazy" />
					<span>
						{bi(
							locale,
							"Project identity · Original bytes",
							"项目身份 · 原始文件",
						)}
					</span>
					<a href={origUrl} download>
						{bi(locale, "Download original Logo", "下载原始 Logo")} ↓
					</a>
				</p>
			)}
			<div className="brand-kit-specimens">
				{(["light", "dark"] as const).map((theme) => {
					const src = assetUrl(brandAsset(kit, "lockup", theme));
					return (
						<figure key={theme} className={`brand-kit-${theme}`}>
							<span className="eyebrow">
								{theme === "light"
									? bi(locale, "01 / Paper", "01 / 纸上")
									: bi(locale, "02 / After hours", "02 / 夜间")}
							</span>
							<a href={src} download>
								<img
									src={src}
									width={kit.lockup?.width ?? 454}
									height={kit.lockup?.height ?? 192}
									alt={`${project.title} — ${
										theme === "light"
											? bi(locale, "light logo and wordmark", "浅色字标组合")
											: bi(locale, "dark logo and wordmark", "深色字标组合")
									}`}
								/>
							</a>
							<figcaption>
								Space Grotesk 600 · {theme === "light" ? "#30372e" : "#e6e9dc"}
								{!raster && ` / ${theme === "light" ? "#bf5c3c" : "#e79670"}`}
							</figcaption>
						</figure>
					);
				})}
			</div>
			<BrandTexture project={project} locale={locale} />
			<div className="direction-grid">
				{kit.guidelines.map((item, i) => (
					<article key={item.title.en}>
						<p className="eyebrow">
							0{i + 1} / {bi(locale, "Usage", "使用规范")}
						</p>
						<h3>{item.title[locale]}</h3>
						<p>{item.description[locale]}</p>
					</article>
				))}
			</div>
		</section>
	);
}

export function BrandDownloads({
	project,
	kit,
	locale,
}: {
	project: Project;
	kit: Kit;
	locale: Locale;
}) {
	const raster = rasterBrand(kit);
	const collected = kit.method === "archived-artwork";
	const texExt =
		project.brandTexture || kit.texture?.model
			? "webp"
			: (kit.texture?.format ?? "svg");
	const rootFor = (file: string) =>
		project.presentationIcon &&
		["favicon.ico", "apple-touch-icon.png"].includes(file)
			? project.presentationIcon.root
			: project.brandTexture && file.startsWith("texture-")
				? project.brandTexture.root
				: kit.root;
	const extraFiles: [string, string][] = [
		...(raster
			? ([
					["mark-512.webp", bi(locale, "Transparent master", "透明主文件")],
					["hero.webp", bi(locale, "Full-frame hero", "原幅 Hero")],
					[`texture-light.${texExt}`, bi(locale, "Paper texture", "浅色底纹")],
					[`texture-dark.${texExt}`, bi(locale, "Night texture", "深色底纹")],
				] as [string, string][])
			: ([["favicon.svg", "Favicon SVG"]] as [string, string][])),
		["favicon.ico", "Favicon ICO"],
		["apple-touch-icon.png", "Apple touch"],
		["manifest.json", bi(locale, "All files & SHA-256", "全部文件与 SHA-256")],
	];
	const provenanceLinks: [string, IconName, string][] = [
		[
			"guide.md",
			"file-text",
			bi(locale, "Usage & integration", "完整规范与集成方式"),
		],
		[
			"review.html",
			"image",
			bi(locale, "Standalone specimens", "独立品牌样张"),
		],
		[
			"license.txt",
			"shield-check",
			bi(locale, "License & source", "许可与来源"),
		],
		["space-grotesk-ofl.txt", "file-text", "Space Grotesk / SIL OFL 1.1"],
	];
	return (
		<div className="brand-kit-downloads">
			<div className="review-section-heading">
				<h3>
					<Icon name="files" />
					{bi(locale, "Brand files", "品牌文件")}
				</h3>
				<p>
					{raster
						? `${brandSourceLabel(project, locale)} · ${bi(locale, "Outlined type · Transparent PNG · Multi-size ICO", "转曲字标 · 透明 PNG · 多尺寸 ICO")}`
						: bi(
								locale,
								"Native SVG · Transparent PNG · Multi-size ICO",
								"原生 SVG · 透明 PNG · 真实多尺寸 ICO",
							)}
				</p>
			</div>
			<div className="brand-kit-assets">
				{(
					[
						["mark", bi(locale, "Mark", "标志")],
						["wordmark", bi(locale, "Wordmark", "字标")],
						["lockup", bi(locale, "Lockup", "组合")],
						["icon", bi(locale, "App icon", "图标")],
					] as const
				).map(([file, name]) => {
					const fmt = brandFormat(kit, file).toUpperCase();
					return (
						<div key={file}>
							<span>
								{name} <small>{fmt}</small>
							</span>
							{(["light", "dark"] as const).map((mode) => (
								<a
									key={mode}
									href={assetUrl(
										file === "icon" && project.presentationIcon
											? `${project.presentationIcon.root}/rounded-1024.webp`
											: brandAsset(kit, file, mode),
									)}
									download
									aria-label={`${name} ${fmt} — ${mode === "light" ? bi(locale, "light", "浅色") : bi(locale, "dark", "深色")}`}
								>
									{mode === "light"
										? bi(locale, "Light", "浅色")
										: bi(locale, "Dark", "深色")}
									<Icon name="download" />
								</a>
							))}
						</div>
					);
				})}
			</div>
			<DownloadLinks
				items={extraFiles.map(([file, name]) => [
					name,
					`${rootFor(file)}/${file}`,
				])}
			/>
			<div className="download-provenance">
				<h4>
					<Icon name="shield-check" />
					{bi(locale, "Guides, licenses & source", "规范、许可与来源")}
				</h4>
				<p className="brand-kit-provenance">
					{provenanceLinks.map(([file, icon, text]) => (
						<a key={file} href={assetUrl(`${kit.root}/${file}`)}>
							<Icon name={icon} />
							{text}
						</a>
					))}
				</p>
			</div>
			<p className="review-caption">
				{collected
					? bi(
							locale,
							"Existing artwork preserved in full. Heroes are authored compositions, with no new image generation. Hexly maintains this kit independently of product repositories and their prior adoption records.",
							"已有主视觉完整保留；Hero 为独立版式合成，未重新生成图像。品牌包由 Hexly 维护，产品仓库与原有采用记录保持独立。",
						)
					: kit.sourceAdoptionRevision
						? bi(
								locale,
								"Asset adoption is recorded in the source project.",
								"源项目已记录资产集成版本。",
							)
						: bi(
								locale,
								`${raster ? "Animal artwork generated with GPT Image 2" : "Original Hexly vector archive"}; source-project integration is a separate handoff.`,
								`${raster ? "GPT Image 2 生成动物主视觉" : "Hexly 原创矢量档案"}；源项目集成由 ${project.title} 团队独立完成。`,
							)}
			</p>
			{kit.previousVersion && (
				<p className="review-caption">
					{bi(
						locale,
						`Previous archive v${kit.previousVersion} is preserved in cold storage with its original checksums and provenance.`,
						`历史版本 v${kit.previousVersion} 已冷备归档，原始资产与来源哈希记录完整保留。`,
					)}
				</p>
			)}
		</div>
	);
}

export function LogoArchive({
	family,
	project,
	locale,
}: {
	family: LogoFamily;
	project: Project;
	locale: Locale;
}) {
	const t = copy[locale];
	const supplied =
		family.method === "retained-original" ||
		family.method === "reference-adaptation";
	const textFile = supplied ? "brief.txt" : "prompt.txt";
	const [prompt, setPrompt] = useState("");
	const [failed, setFailed] = useState(false);
	useEffect(() => {
		const controller = new AbortController();
		setPrompt("");
		setFailed(false);
		fetch(assetUrl(`${family.root}/${textFile}`), { signal: controller.signal })
			.then((res) => {
				if (!res.ok) throw new Error(`HTTP ${res.status}`);
				return res.text();
			})
			.then(setPrompt)
			.catch(() => {
				if (!controller.signal.aborted) setFailed(true);
			});
		return () => controller.abort();
	}, [family.root, textFile]);

	const items: [string, string, string | true][] = (
		[
			[t.download, family.foreground.display],
			[
				t.squareDownload,
				`${project.presentationIcon?.root ?? family.root}/icon-1024.webp`,
			],
			...(project.presentationIcon
				? ([
						[
							t.roundedDownload,
							`${project.presentationIcon.root}/rounded-1024.webp`,
						],
						[
							bi(locale, "Icon files & SHA-256", "图标文件与 SHA-256"),
							`${project.presentationIcon.root}/manifest.json`,
						],
					] as [string, string][])
				: []),
			[
				bi(locale, "Background WebP", "背景图 WebP"),
				`${family.root}/background-1024.webp`,
			],
			[
				supplied ? t.briefDownload : t.promptDownload,
				`${family.root}/${textFile}`,
			],
		] as [string, string][]
	).map(([label, href]) => [
		label,
		href,
		href.startsWith(family.root)
			? `${project.id}-${href.split("/").pop()}`
			: true,
	]);

	return (
		<section
			className="review-section identity-archive"
			aria-labelledby="archive-title"
		>
			<div className="review-section-heading">
				<h3 id="archive-title">
					<Icon name="folder" />
					{t.archive}
				</h3>
				<p>
					{family.method === "reference-adaptation"
						? t.adaptedArtwork
						: family.method === "retained-original"
							? t.retainedArtwork
							: (family.model ??
								bi(
									locale,
									"Image tool · model unrecorded",
									"图像生成工具 · 模型未记录",
								))}{" "}
					· {family.foreground.width} × {family.foreground.height}
				</p>
			</div>
			<DownloadLinks items={items} />
			<div className="prompt-copy">
				<CopyButton
					text={failed ? "" : prompt}
					locale={locale}
					label={supplied ? t.copyBrief : t.copyPrompt}
				/>
			</div>
			<details>
				<summary>{supplied ? t.briefTitle : t.promptTitle}</summary>
				<pre className="generation-prompt">
					{failed
						? supplied
							? t.briefFailed
							: t.promptFailed
						: prompt || (supplied ? t.briefLoading : t.promptLoading)}
				</pre>
			</details>
			<a
				className="process-link"
				href={assetUrl(family.archive)}
				target="_blank"
				rel="noreferrer"
			>
				<Icon name="folder" />
				{t.archiveSource}
				<Icon name="arrow" />
			</a>
		</section>
	);
}
