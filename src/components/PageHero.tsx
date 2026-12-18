import type { ReactNode } from "react";

import { assetUrl } from "../model/assets";
import type { Locale, Theme } from "../model/project";
import "../styles/hero.css";

type HeroPage = "projects" | "brand" | "status";

const dimensions: Record<HeroPage, Record<Theme, [number, number]>> = {
	projects: { light: [1536, 1080], dark: [1536, 1080] },
	brand: { light: [1514, 1297], dark: [1530, 1310] },
	status: { light: [1536, 1027], dark: [1536, 1032] },
};

export function PageHero({
	page,
	theme,
	locale,
	headingId,
	eyebrow,
	first,
	second,
	description,
	children,
	className = "",
}: {
	page: HeroPage;
	theme: Theme;
	locale: Locale;
	headingId: string;
	eyebrow: string;
	first: string;
	second: string;
	description: string;
	children?: ReactNode;
	className?: string;
}) {
	const [width, height] = dimensions[page][theme];
	const src = assetUrl(
		`/brands/hexly-ai/v1.0.2/headers/${page}${theme === "dark" ? "-dark" : ""}.webp`,
	);
	return (
		<section className={`hero ${className}`} aria-labelledby={headingId}>
			<div className="hero-copy">
				<p className="eyebrow">
					<span className="tiny-square" />
					{eyebrow}
				</p>
				<h1 id={headingId}>
					{first}
					<br />
					<span className="outline-word">{second}</span>
					<span className="headline-period">
						{locale === "zh" ? "。" : "."}
					</span>
				</h1>
				<p className="hero-description">{description}</p>
				{children ? <div className="hero-actions">{children}</div> : null}
			</div>
			<div className="hero-art hero-art-diorama" aria-hidden="true">
				<img
					className="hero-candidate-backdrop"
					src={src}
					alt=""
					width={width}
					height={height}
					fetchPriority="high"
					decoding="async"
					draggable={false}
				/>
			</div>
		</section>
	);
}
