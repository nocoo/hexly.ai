import type { ReactNode } from "react";

import { brandCopy, brandSizes } from "../data/brand-copy";
import { agentGuide } from "../model/agent-guide";
import type { Locale, Project, Theme } from "../model/project";
import { BrandMark, BrandWordmark } from "./BrandIdentity";
import { CopyButton } from "./CopyButton";
import { PageHero } from "./PageHero";
import "../styles/brand-page.css";

function BrandSection({
	id,
	title,
	hint,
	children,
}: {
	id: string;
	title: string;
	hint: string;
	children: ReactNode;
}) {
	return (
		<section
			className="brand-section"
			id={id}
			aria-labelledby={`brand-${id}-title`}
		>
			<div className="brand-section-heading">
				<h2 id={`brand-${id}-title`}>{title}</h2>
				<p>{hint}</p>
			</div>
			{children}
		</section>
	);
}

export function BrandPage({
	locale,
	theme,
	projects,
}: {
	locale: Locale;
	theme: Theme;
	projects: Project[];
}) {
	const t = brandCopy[locale];
	const guide = agentGuide("/brand", projects, locale);
	const lockups: [string, ReactNode][] = [
		[
			t.horizontal,
			<div className="brand-lockup" key="h">
				<BrandMark size={64} />
				<span className="brand-wordmark">
					<BrandWordmark />
				</span>
			</div>,
		],
		[
			t.stacked,
			<div className="brand-lockup brand-lockup-stacked" key="s">
				<BrandMark size={128} />
				<span className="brand-wordmark">
					<BrandWordmark />
				</span>
			</div>,
		],
		[
			t.wordmark,
			<span className="brand-wordmark brand-wordmark-alone" key="w">
				<BrandWordmark />
			</span>,
		],
	];
	return (
		<main className="shell brand-page" id="main-content">
			<PageHero
				page="brand"
				theme={theme}
				locale={locale}
				className="brand-intro"
				headingId="brand-title"
				eyebrow={t.eyebrow}
				first={t.heroFirst}
				second={t.heroSecond}
				description={t.description}
			>
				<nav className="brand-section-links" aria-label={t.title}>
					{(
						[
							["sizes", t.sizes],
							["lockups", t.lockups],
							["app-icons", t.appIcons],
							["surfaces", t.surfaces],
						] as const
					).map(([id, label]) => (
						<a key={id} href={`#${id}`}>
							{label}
						</a>
					))}
				</nav>
			</PageHero>

			<BrandSection id="sizes" title={t.sizes} hint={t.sizesHint}>
				<div className="brand-size-grid">
					{brandSizes.map((size) => (
						<figure
							className="brand-specimen brand-size"
							data-size={size}
							key={size}
						>
							<div className="brand-size-stage">
								<BrandMark size={size} />
							</div>
							<figcaption className="mono">
								{size} × {size} px
							</figcaption>
						</figure>
					))}
				</div>
			</BrandSection>

			<BrandSection id="lockups" title={t.lockups} hint={t.lockupsHint}>
				<div className="brand-lockup-grid">
					{lockups.map(([caption, content]) => (
						<figure className="brand-specimen" key={caption}>
							<div className="brand-lockup-stage">{content}</div>
							<figcaption>{caption}</figcaption>
						</figure>
					))}
				</div>
			</BrandSection>

			<BrandSection id="app-icons" title={t.appIcons} hint={t.appIconsHint}>
				<div className="brand-app-grid">
					{(["light", "dark"] as const).flatMap((mode) =>
						(["square", "rounded"] as const).map((shape) => (
							<figure className="brand-specimen" key={`${mode}-${shape}`}>
								<div className="brand-app-stage">
									<div
										className="brand-app-icon"
										data-theme={mode}
										data-shape={shape}
									>
										<BrandMark size={160} />
									</div>
								</div>
								<figcaption>
									{t[mode]} · {t[shape]}
								</figcaption>
							</figure>
						)),
					)}
				</div>
			</BrandSection>

			<BrandSection id="surfaces" title={t.surfaces} hint={t.surfacesHint}>
				<div className="brand-surface-grid">
					{(["paper", "ivory", "night", "transparent"] as const).map((s) => (
						<figure className="brand-specimen" key={s}>
							<div
								className={`brand-surface brand-surface-${s}`}
								data-theme={
									s === "night"
										? "dark"
										: s === "transparent"
											? undefined
											: "light"
								}
							>
								<div className="brand-lockup brand-lockup-stacked">
									<BrandMark size={128} />
									<span className="brand-wordmark">
										<BrandWordmark />
									</span>
								</div>
							</div>
							<figcaption>{t[s]}</figcaption>
						</figure>
					))}
				</div>
			</BrandSection>

			<section
				className="brand-section brand-usage"
				id="agent-guide"
				aria-labelledby="brand-usage-title"
			>
				<h2 id="brand-usage-title">{t.usage}</h2>
				<ul>
					{t.rules.map((rule) => (
						<li key={rule}>{rule}</li>
					))}
				</ul>
				<details className="brand-agent-guide">
					<summary>{t.instructions}</summary>
					<pre>{guide.body}</pre>
				</details>
				<div className="brand-guide-links">
					<CopyButton text={guide.body} locale={locale} label={t.guide} />
					<a href={guide.path}>{t.markdown} ↗</a>
					<a href="/projects/hexly-ai#brand">{t.archive} ↗</a>
				</div>
			</section>
		</main>
	);
}
