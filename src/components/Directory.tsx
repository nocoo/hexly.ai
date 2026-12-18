import type { RefObject } from "react";

import { categoryLabels, copy } from "../data/copy";
import {
	categories,
	categoryCounts,
	isChromeWebStoreProject,
} from "../model/catalogue";
import { type DirectoryState, navigationPath } from "../model/navigation";
import type { Locale, Project, Theme } from "../model/project";
import { Icon } from "./Icon";
import { Logo } from "./Logo";
import { PageHero } from "./PageHero";
import { Palette } from "./Palette";
import { SearchField } from "./SearchField";
import { EmptyState, plainClick, projectSurface } from "./ui";

export function Directory({
	projects,
	visible,
	state,
	locale,
	theme,
	searchRef,
	onChange,
	onProject,
}: {
	projects: Project[];
	visible: Project[];
	state: DirectoryState;
	locale: Locale;
	theme: Theme;
	searchRef: RefObject<HTMLInputElement | null>;
	onChange: (patch: Partial<DirectoryState>) => void;
	onProject: (id: string, anchor?: string) => void;
}) {
	const t = copy[locale];
	const counts = categoryCounts(projects);
	const logos = state.view === "logos";
	return (
		<main id="main-content" className="shell directory-main">
			<PageHero
				page="projects"
				theme={theme}
				locale={locale}
				headingId="hero-title"
				eyebrow={t.eyebrow}
				first={t.heroFirst}
				second={t.heroSecond}
				description={t.heroDescription}
			/>
			<section
				className="collection"
				id="collection"
				aria-labelledby="collection-title"
			>
				<div className="collection-heading">
					<div>
						<div className="collection-title-row">
							<h2 id="collection-title">{t.collection}</h2>
							<span className="count-badge" role="status" aria-live="polite">
								{visible.length}/{projects.length}
							</span>
						</div>
					</div>
					<SearchField
						value={state.query}
						onChange={(query) => onChange({ query })}
						locale={locale}
						inputRef={searchRef}
					/>
				</div>
				<div className="collection-toolbar">
					<fieldset className="category-tabs" aria-label={t.categories}>
						{categories.map((category) => (
							<button
								type="button"
								key={category}
								aria-pressed={state.category === category}
								onClick={() => onChange({ category })}
							>
								{categoryLabels[locale][category]}
								<span>{counts[category]}</span>
							</button>
						))}
					</fieldset>
					<div className="collection-actions">
						<nav
							className="collection-views view-switch"
							aria-label={t.browseAs}
						>
							{(["directory", "logos"] as const).map((view) => (
								<a
									key={view}
									href={navigationPath({
										...state,
										view,
										anchor: "collection",
									})}
									aria-current={state.view === view ? "page" : undefined}
									onClick={plainClick(() =>
										onChange({ view, anchor: undefined }),
									)}
								>
									<Icon name={view === "logos" ? "image" : "grid"} />
									{view === "logos" ? t.gallery : t.directory}
								</a>
							))}
						</nav>
						<button
							type="button"
							className="sort-toggle"
							aria-label={`${t.sort}: ${t.alphabetical}`}
							aria-pressed={state.sort === "az"}
							title={`${state.sort === "az" ? t.alphabetical : t.curated} · ${state.sort === "az" ? t.curated : t.alphabetical}`}
							onClick={() =>
								onChange({ sort: state.sort === "az" ? "curated" : "az" })
							}
						>
							<Icon name="sort-az" />
						</button>
					</div>
				</div>
				{visible.length ? (
					<div className={logos ? "logo-wall" : "project-grid"}>
						{visible.map((p, index) => {
							const chromeStore = isChromeWebStoreProject(p);
							const extLabel = `${chromeStore ? t.addToChrome : t.source}: ${p.title}`;
							return (
								<article
									key={p.id}
									className="project-card"
									{...projectSurface(p)}
								>
									<a
										className="card-main"
										href={`/projects/${p.id}${logos ? "#brand" : ""}`}
										onClick={plainClick(() =>
											onProject(p.id, logos ? "brand" : undefined),
										)}
									>
										<div className="card-logo">
											<Logo
												project={p}
												size={logos ? 256 : 96}
												eager={index < 3}
											/>
											<span className="inspect-hint">
												<Icon name="expand" />
											</span>
										</div>
										<div className="card-body">
											<h3 title={p.title}>{p.title}</h3>
											{!logos && (
												<p
													className="project-description"
													title={p.description[locale]}
												>
													{p.description[locale]}
												</p>
											)}
										</div>
										<div className="card-meta">
											<span className="card-category">
												{categoryLabels[locale][p.category]}
												{p.archived && ` · ${categoryLabels[locale].archive}`}
											</span>
											<Palette
												project={p}
												locale={locale}
												colors={p.family?.palette}
												compact
											/>
										</div>
									</a>
									{!logos && (
										<a
											className="card-external"
											href={
												chromeStore ? (p.website ?? p.repository) : p.repository
											}
											target="_blank"
											rel="noreferrer"
											title={extLabel}
											aria-label={extLabel}
										>
											<Icon name={chromeStore ? "download" : "github"} />
											{chromeStore ? "Chrome" : "GitHub"}
										</a>
									)}
								</article>
							);
						})}
					</div>
				) : (
					<EmptyState
						icon
						title={t.noResults}
						description={t.noResultsDescription}
						actionLabel={t.reset}
						onAction={() => onChange({ category: "all", query: "" })}
					/>
				)}
			</section>
		</main>
	);
}
