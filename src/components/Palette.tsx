import { copy } from "../data/copy";
import type { Locale, PaletteColor, Project } from "../model/project";

export function Palette({
	project,
	locale,
	compact = false,
	colors = project.colors.palette,
	onCopy,
}: {
	project: Project;
	locale: Locale;
	compact?: boolean;
	colors?: PaletteColor[];
	onCopy?: (value: string) => void;
}) {
	const t = copy[locale];
	const swatches = Array.from(
		new Map(colors.map((s) => [JSON.stringify(s), s])),
	);
	if (compact)
		return (
			<span
				className="palette-mini"
				role="img"
				aria-label={`${t.palette}: ${swatches.map(([, s]) => s.color).join(", ")}`}
			>
				{swatches.map(([key, s]) => (
					<span
						key={key}
						className={s.color === "transparent" ? "checkerboard" : ""}
						style={{ backgroundColor: s.color }}
						title={s.color}
					/>
				))}
			</span>
		);
	return (
		<div className="palette-swatches">
			{swatches.map(([key, s]) => (
				<button
					type="button"
					key={key}
					className="palette-swatch"
					onClick={() => onCopy?.(s.color)}
					title={s.source}
				>
					<span
						className={`swatch-color ${s.color === "transparent" ? "checkerboard" : ""}`}
						style={{ backgroundColor: s.color }}
						aria-hidden="true"
					/>
					<span className="sr-only">{`${t.copyColor} `}</span>
					<span className="swatch-value">
						{s.color === "transparent" ? t.transparent : s.color}
					</span>
					<span className="swatch-role">{s.label?.[locale] ?? t[s.role]}</span>
				</button>
			))}
		</div>
	);
}
