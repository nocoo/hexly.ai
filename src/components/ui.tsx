import type { CSSProperties, MouseEvent } from "react";

import { assetUrl } from "../model/assets";
import { brandTexture } from "../model/brand";
import type { Locale, Project } from "../model/project";
import { Icon } from "./Icon";

export const bi = (locale: Locale, en: string, zh: string) =>
	locale === "zh" ? zh : en;

export const plainClick =
	(action: () => void) => (event: MouseEvent<HTMLElement>) => {
		if (
			event.button !== 0 ||
			event.metaKey ||
			event.ctrlKey ||
			event.shiftKey ||
			event.altKey
		)
			return;
		event.preventDefault();
		action();
	};

export const projectSurface = (project: Project) => ({
	"data-project": project.id,
	"data-brand-artwork": project.brandKit?.method,
	"data-texture-display":
		project.brandTexture?.display ?? project.brandKit?.texture?.display,
	style: brandTexture(project) as CSSProperties,
});

export function EmptyState({
	title,
	description,
	actionLabel,
	onAction,
	className = "",
	icon = false,
	heading = "h3",
	primary = false,
}: {
	title: string;
	description?: string;
	actionLabel?: string;
	onAction?: () => void;
	className?: string;
	icon?: boolean;
	heading?: "h1" | "h2" | "h3";
	primary?: boolean;
}) {
	const Heading = heading;
	return (
		<div className={`empty-state ${className}`.trim()}>
			{icon && <Icon name="search" />}
			<Heading>{title}</Heading>
			{description && <p>{description}</p>}
			{actionLabel && onAction && (
				<button
					type="button"
					className={`button ${primary ? "button-primary" : "button-secondary"}`}
					onClick={onAction}
				>
					{actionLabel}
				</button>
			)}
		</div>
	);
}

export function DownloadLinks({
	items,
}: {
	items: [label: string, href: string, download?: string | true][];
}) {
	return (
		<div className="download-links">
			{items.map(([label, href, download = true]) => (
				<a key={href} href={assetUrl(href)} download={download}>
					<Icon
						name={
							href.endsWith("json") || href.endsWith("txt")
								? "file-text"
								: "image"
						}
					/>
					<span>
						{label}
						<small aria-hidden="true">
							{href.split(".").pop()?.toUpperCase()}
						</small>
					</span>
					<Icon name="download" />
				</a>
			))}
		</div>
	);
}
