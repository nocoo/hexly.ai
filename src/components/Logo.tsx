import type { CSSProperties } from "react";

import { assetUrl } from "../model/assets";
import type { Project } from "../model/project";

const sizeSteps = [
	[16, 32],
	[32, 64],
	[80, 160],
	[128, 256],
	[256, 512],
] as const;

export function Logo({
	project,
	size = 80,
	framed = true,
	foreground = false,
	className = "",
	eager = false,
}: {
	project: Project;
	size?: number;
	framed?: boolean;
	foreground?: boolean;
	className?: string;
	eager?: boolean;
}) {
	const pixels = sizeSteps.find(([max]) => size <= max)?.[1] ?? 1024;
	const composed = foreground ? undefined : project.presentationIcon;
	const kit =
		project.family || project.presentationIcon ? undefined : project.brandKit;
	const kitAsset = framed && !foreground ? "icon" : "mark";
	const src =
		foreground && project.family
			? project.family.foreground.display
			: composed
				? `${composed.root}/rounded-${pixels}.webp`
				: project.family
					? framed
						? `${project.family.root}/icon-${pixels}.webp`
						: project.family.foreground.display
					: project.logo.display.replace(/1024\.webp$/, `${pixels}.webp`);
	const cover =
		!foreground &&
		!project.family &&
		!kit &&
		!composed &&
		project.logo.fit === "cover";
	const style = {
		"--logo-size": `${size}px`,
		"--project-color": project.colors.primary,
		"--project-background": project.colors.background,
		...(cover ? { "--logo-zoom": `${project.logo.zoom ?? 1}` } : {}),
	} as CSSProperties;
	const frameClass = cover
		? "logo-plain logo-cover"
		: composed
			? "logo-plain logo-composed"
			: `${framed ? "logo-tile" : "logo-plain"} ${(project.family || kit) && framed ? "logo-family" : ""}`;
	const images: [string, string | undefined][] = kit
		? [
				[`${kit.root}/${kitAsset}-light.svg`, "logo-theme-light"],
				[`${kit.root}/${kitAsset}-dark.svg`, "logo-theme-dark"],
			]
		: [[src, undefined]];
	return (
		<span className={`${frameClass} ${className}`} style={style}>
			{images.map(([path, cls]) => (
				<img
					key={cls ?? "img"}
					className={cls}
					src={assetUrl(path)}
					width={size}
					height={size}
					alt=""
					loading={eager ? "eager" : "lazy"}
					decoding="async"
					draggable={false}
				/>
			))}
		</span>
	);
}
