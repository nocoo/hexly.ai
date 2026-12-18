import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";

import { categoryLabels, copy } from "../data/copy";
import { assetUrl, cdnImage } from "../model/assets";
import { brandSourceLabel } from "../model/brand";
import {
	categories,
	categoryCounts,
	isChromeWebStoreProject,
	projectReadmePath,
} from "../model/catalogue";
import type { DirectoryState } from "../model/navigation";
import type { Category, Locale, Project } from "../model/project";
import { BrandDownloads, BrandHero, LogoArchive } from "./BrandKit";
import { Icon } from "./Icon";
import { Logo } from "./Logo";
import { LogoReview } from "./LogoReview";
import { ProjectApi } from "./ProjectApi";
import { ProjectMedia } from "./ProjectMedia";
import { SearchField } from "./SearchField";
import { EmptyState, plainClick, projectSurface } from "./ui";

export function ProjectDetail({
	projects,
	visible,
	state,
	locale,
	searchRef,
	onChange,
	onCopy,
}: {
	projects: Project[];
	visible: Project[];
	state: DirectoryState;
	locale: Locale;
	searchRef: RefObject<HTMLInputElement | null>;
	onChange: (patch: Partial<DirectoryState>) => void;
	onCopy: (value: string) => void;
}) {
	const t = copy[locale];
	const project = projects.find((item) => item.id === state.project);
	const activeTab =
		state.anchor === "downloads"
			? "downloads"
			: ["api", "integration"].includes(state.anchor ?? "")
				? "api"
				: "brand";
	const tabs = [
		{ id: "brand", anchor: "detail", label: t.projectDetail, icon: "image" },
		{
			id: "downloads",
			anchor: "downloads",
			label: t.downloadsTab,
			icon: "download",
		},
		{
			id: "api",
			anchor: "integration",
			label: t.integrationTab,
			icon: "link",
		},
	] as const;
	const counts = categoryCounts(projects);
	const foreground = project?.family?.foreground ?? project?.logo;
	const chromeStore = project ? isChromeWebStoreProject(project) : false;
	const selectedIndex = visible.findIndex((item) => item.id === project?.id);
	const pickerRef = useRef<HTMLDivElement>(null);

	useLayoutEffect(() => {
		const picker = pickerRef.current;
		if (!picker) return;
		const root = document.documentElement;
		const items = picker.querySelectorAll<HTMLButtonElement>(".picker-item");
		const current = items[selectedIndex];
		const first = items[0];
		const last = items[visible.length - 1];
		if (!current || !first || !last) return;
		const alignCurrent = () => {
			// Both edge projects need enough space to sit at the carousel's center.
			picker.style.setProperty(
				"--picker-first-width",
				`${first.getBoundingClientRect().width}px`,
			);
			picker.style.setProperty(
				"--picker-last-width",
				`${last.getBoundingClientRect().width}px`,
			);
			root.style.setProperty(
				"--project-tabs-height",
				`${document.querySelector<HTMLElement>(".project-section-nav")?.offsetHeight ?? 0}px`,
			);
			root.style.setProperty(
				"--project-carousel-height",
				`${picker.parentElement?.offsetHeight ?? 0}px`,
			);
			picker.scrollTo({
				left:
					current.offsetLeft +
					current.getBoundingClientRect().width / 2 -
					picker.clientWidth / 2,
				behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
					? "instant"
					: "smooth",
			});
		};
		if (picker.contains(document.activeElement))
			current.focus({ preventScroll: true });
		alignCurrent();
		const observer = new ResizeObserver(alignCurrent);
		observer.observe(picker);
		const tablist = document.querySelector(".project-section-nav");
		if (tablist) observer.observe(tablist);
		for (const item of items) observer.observe(item);
		return () => {
			observer.disconnect();
			root.style.removeProperty("--project-carousel-height");
			root.style.removeProperty("--project-tabs-height");
		};
	}, [selectedIndex, visible]);

	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			if (
				visible.length < 2 ||
				event.defaultPrevented ||
				event.isComposing ||
				event.altKey ||
				event.ctrlKey ||
				event.metaKey ||
				event.shiftKey ||
				(event.key !== "ArrowLeft" && event.key !== "ArrowRight")
			)
				return;
			const target = event.target;
			if (
				target instanceof HTMLElement &&
				(target.isContentEditable ||
					target.closest(
						"input, textarea, select, video, [role=tablist], .project-media, .project-api, .agent-region, .identity-archive",
					))
			)
				return;
			event.preventDefault();
			const offset = event.key === "ArrowLeft" ? -1 : 1;
			const next =
				visible[(selectedIndex + offset + visible.length) % visible.length];
			if (next) onChange({ project: next.id, anchor: "detail" });
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [visible, selectedIndex, onChange]);

	const overview = project?.overview;
	return (
		<main id="main-content" className="shell gallery-main project-detail-main">
			<div className="picker-heading">
				<span>
					{t.selectProject}{" "}
					<span className="mono">
						{visible.length}/{projects.length}
					</span>
				</span>
				<div className="picker-controls">
					<select
						className="control-select picker-category"
						aria-label={t.categories}
						value={state.category}
						onChange={(e) =>
							onChange({
								category: e.target.value as Category,
								anchor: undefined,
							})
						}
					>
						{categories.map((c) => (
							<option key={c} value={c}>
								{categoryLabels[locale][c]} · {counts[c]}
							</option>
						))}
					</select>
					<SearchField
						value={state.query}
						onChange={(query) => onChange({ query, anchor: undefined })}
						locale={locale}
						inputRef={searchRef}
					/>
				</div>
			</div>
			{visible.length === 0 && (
				<EmptyState
					title={t.noResults}
					description={t.noResultsDescription}
					actionLabel={t.reset}
					onAction={() =>
						onChange({ category: "all", query: "", anchor: undefined })
					}
				/>
			)}
			<nav className="gallery-selector" aria-label={t.selectProject}>
				<div className="project-picker" ref={pickerRef}>
					{visible.map((item) => (
						<button
							type="button"
							key={item.id}
							className="picker-item"
							aria-pressed={project?.id === item.id}
							aria-keyshortcuts={
								project?.id === item.id && visible.length > 1
									? "ArrowLeft ArrowRight"
									: undefined
							}
							onClick={() => onChange({ project: item.id, anchor: "detail" })}
						>
							<Logo project={item} size={32} framed={false} />
							<span>{item.title}</span>
						</button>
					))}
				</div>
			</nav>

			{project ? (
				<section
					className="identity-detail"
					aria-labelledby="identity-title"
					{...projectSurface(project)}
				>
					<div className="identity-heading">
						<Logo project={project} size={72} framed={false} eager />
						<div className="identity-summary">
							<p className="identity-category">
								{categoryLabels[locale][project.category]}
								{project.archived && ` · ${categoryLabels[locale].archive}`}
							</p>
							<h1 id="identity-title" title={project.title}>
								<span className="identity-name">{project.title}</span>
								<span className="identity-emoji" aria-hidden="true">
									{project.emoji}
								</span>
							</h1>
							<p
								className="identity-description"
								title={project.description[locale]}
							>
								{project.description[locale]}
							</p>
						</div>
						<div className="identity-meta">
							<div className="identity-links">
								{project.website && (
									<a
										className={
											chromeStore
												? "identity-chrome-store"
												: "button button-secondary identity-website"
										}
										href={project.website}
										target="_blank"
										rel="noreferrer"
										aria-label={`${chromeStore ? t.addToChrome : t.visit}: ${project.title}`}
										title={chromeStore ? t.addToChrome : undefined}
									>
										{chromeStore ? (
											<img
												src={assetUrl(
													"/badges/chrome-web-store/v1.0.0/chrome-web-store.png",
												)}
												alt={t.chromeWebStore}
												width={340}
												height={96}
												crossOrigin="anonymous"
											/>
										) : (
											<>
												<Icon name="globe" />
												{t.visit}
												<Icon name="arrow" />
											</>
										)}
									</a>
								)}
								<a
									className="button button-secondary identity-github"
									href={project.repository}
									target="_blank"
									rel="noreferrer"
									aria-label={`${t.source}: ${project.title}`}
								>
									<Icon name="github" />
									GitHub
									<Icon name="arrow" />
								</a>
							</div>
						</div>
					</div>
					<div
						className="project-section-nav"
						role="tablist"
						aria-label={t.projectSections}
					>
						{tabs.map((tab, index) => (
							<a
								key={tab.id}
								href={`#${tab.anchor}`}
								role="tab"
								id={`tab-${tab.id}`}
								aria-selected={activeTab === tab.id}
								aria-controls={`panel-${tab.id}`}
								tabIndex={activeTab === tab.id ? 0 : -1}
								onClick={plainClick(() => onChange({ anchor: tab.anchor }))}
								onKeyDown={(event) => {
									if (event.key === " ") {
										event.preventDefault();
										onChange({ anchor: tab.anchor });
										return;
									}
									const offset =
										event.key === "ArrowRight"
											? 1
											: event.key === "ArrowLeft"
												? -1
												: 0;
									const next =
										event.key === "Home"
											? tabs[0]
											: event.key === "End"
												? tabs[tabs.length - 1]
												: offset
													? tabs[(index + offset + tabs.length) % tabs.length]
													: undefined;
									if (!next) return;
									event.preventDefault();
									event.stopPropagation();
									onChange({ anchor: next.anchor });
									document
										.getElementById(`tab-${next.id}`)
										?.focus({ preventScroll: true });
								}}
							>
								<Icon name={tab.icon} />
								{tab.label}
							</a>
						))}
					</div>
					<div
						id="panel-brand"
						className="project-tab-panel"
						role="tabpanel"
						aria-labelledby="tab-brand"
						hidden={activeTab !== "brand"}
					>
						<div id="detail">
							{project.brandKit?.hero && (
								<BrandHero kit={project.brandKit} locale={locale} />
							)}
							{(overview ||
								project.media?.videos?.length ||
								project.media?.screenshots?.length) && (
								<section
									id="overview"
									className="project-detail-overview"
									aria-labelledby="overview-title"
								>
									<div className="detail-section-heading">
										<h2 id="overview-title">{t.overview}</h2>
									</div>
									{overview && (
										<section
											className="project-overview"
											aria-labelledby="project-goal-title"
										>
											<div className="project-goal">
												<h2 id="project-goal-title">{t.projectGoal}</h2>
												<p>{overview.goal[locale]}</p>
												{overview.verified.revision && (
													<a
														className="project-readme"
														href={`${project.repository}/blob/main/${projectReadmePath(project, locale)}`}
														target="_blank"
														rel="noreferrer"
													>
														{t.readReadme}
														<Icon name="arrow" />
													</a>
												)}
											</div>
											<div className="project-stack">
												<h2 id="project-stack-title">{t.techStack}</h2>
												<ul
													className="tech-badges"
													aria-labelledby="project-stack-title"
												>
													{overview.techStack.map((tech) => (
														<li className="tech-badge" key={tech.name}>
															<span className="tech-name">{tech.name}</span>
															<span className="tech-role">
																{tech.role[locale]}
															</span>
														</li>
													))}
												</ul>
											</div>
										</section>
									)}
									<ProjectMedia
										key={`media-${project.id}`}
										project={project}
										locale={locale}
										anchor={state.anchor}
										visible={activeTab === "brand"}
									/>
								</section>
							)}
							<section
								id="brand"
								className="project-brand"
								aria-labelledby="brand-title"
							>
								<div className="detail-section-heading">
									<div>
										<h2 id="brand-title">{t.brandTab}</h2>
										<p>{t.brandDescription}</p>
									</div>
									<div className="brand-metadata">
										<span className="asset-label">
											{project.family
												? t.refined
												: project.reference
													? t.reference
													: project.logo.kind === "original"
														? t.original
														: t.emoji}
										</span>
										<span className="mono">
											{project.brandKit
												? `${brandSourceLabel(project, locale)} · v${project.brandKit.version}`
												: `${foreground?.width} × ${foreground?.height}`}
											{project.family && ` · ${project.family.updated}`}
										</span>
									</div>
								</div>
								<LogoReview
									key={project.id}
									project={project}
									locale={locale}
									onCopy={onCopy}
								/>
							</section>
						</div>
					</div>
					<div
						id="panel-downloads"
						className="project-tab-panel"
						role="tabpanel"
						aria-labelledby="tab-downloads"
						hidden={activeTab !== "downloads"}
					>
						<section
							id="downloads"
							className="project-downloads"
							aria-labelledby="downloads-title"
						>
							<div className="detail-section-heading">
								<div>
									<h2 id="downloads-title">{t.downloadsTab}</h2>
									<p>{t.downloadsDescription}</p>
								</div>
							</div>
							{project.brandKit && (
								<BrandDownloads
									project={project}
									kit={project.brandKit}
									locale={locale}
								/>
							)}
							{project.family && (
								<LogoArchive
									key={project.id}
									project={project}
									family={project.family}
									locale={locale}
								/>
							)}
							<div className="identity-footer">
								<p>
									{project.logo.kind === "original"
										? t.preserved
										: project.logo.kind === "candidate"
											? t.candidateNote
											: t.emojiNote}
									<a
										href={assetUrl(project.logo.sourceUrl)}
										target="_blank"
										rel="noreferrer"
									>
										{t.sourceAsset}
										<Icon name="arrow" />
									</a>
								</p>
								<div className="identity-actions">
									{!project.family && (
										<a
											className="button button-secondary"
											href={assetUrl(
												cdnImage(project.logo.original, project.logo.display),
											)}
											download
										>
											<Icon name="download" />
											{project.logo.kind === "original"
												? t.download
												: t.downloadEmoji}
										</a>
									)}
								</div>
							</div>
						</section>
					</div>
					<div
						id="panel-api"
						className="project-tab-panel"
						role="tabpanel"
						aria-labelledby="tab-api"
						hidden={activeTab !== "api"}
					>
						<div
							id="integration"
							className="integration-heading detail-section-heading"
						>
							<div>
								<h2>{t.integrationTab}</h2>
								<p>{t.integrationDescription}</p>
							</div>
						</div>
						{activeTab === "api" && (
							<ProjectApi
								key={`api-${project.id}`}
								project={project}
								locale={locale}
							/>
						)}
					</div>
				</section>
			) : (
				<EmptyState
					className="gallery-empty"
					icon
					heading="h1"
					title={t.projectNotFound}
					description={t.noResultsDescription}
					actionLabel={t.reset}
					onAction={() =>
						onChange({ view: "directory", query: "", category: "all" })
					}
				/>
			)}
		</main>
	);
}
