export type Locale = "en" | "zh";
export type Theme = "light" | "dark";
export type View = "directory" | "logos" | "project" | "brand" | "status";
export const LIVE_PATHS = ["/api/live", "/live.json"] as const;
export type LivePath = (typeof LIVE_PATHS)[number];
/** Stored product category. Archive state lives on the separate `archived` flag. */
export type ProjectCategory =
	"ai" | "tools" | "libs" | "everyday" | "design" | "games" | "extensions";
/** Directory filter state; `archive` is a view over the `archived` flag. */
export type Category = "all" | ProjectCategory | "archive";

type Text = Record<Locale, string>;
type Size = { width: number; height: number };
type FileHash = { path: string; sha256: string };
type TextureModel =
	"gpt-image-2.5-flare" | "gpt-image-2.5-sunburst" | "gemini-nano-banana-2.1";

export interface ProjectOverview {
	goal: Text;
	techStack: { name: string; role: Text }[];
	verified: {
		date: string;
		revision: string | null;
		snapshot?: FileHash;
		readmes?: Text;
		sources: string[];
	};
}

export interface ProjectVideo {
	id: string;
	title: Text;
	src: string;
	poster: string;
	durationSeconds: number;
	language: string;
	version: string;
	sha256: string;
	source: string;
	captionsBurnedIn?: boolean;
	captions?: { src: string; language: string; label: string }[];
}

export interface ProjectScreenshot extends Size {
	id: string;
	src: string;
	preview?: string;
	thumbnail?: string;
	source?: string;
	alt: Text;
}

export interface PaletteColor {
	color: string;
	role: "primary" | "background" | "accent";
	source: string;
	label?: Text;
}

export interface TextureDescription {
	name: Text;
	description: Text;
	format?: "svg" | "webp";
	display?: "repeat" | "single";
	model?: TextureModel;
}

export interface LogoFamily {
	id: string;
	status: "review" | "adopted";
	updated: string;
	finishing: string;
	root: string;
	archive: string;
	method?: "retained-original" | "reference-adaptation";
	series?: "material" | "character";
	model?: string;
	rawFile?: "raw.png" | "raw.jpg";
	foreground: Size & {
		subject?: Text;
		original: string;
		display: string;
		sha256: string;
	};
	previous:
		(Size & { original: string; sourceUrl: string; sha256: string }) | null;
	direction: {
		aspect: "composition" | "drawing" | "presentation";
		title: Text;
		description: Text;
	}[];
	palette: PaletteColor[];
	sizeNote: Text;
}

export interface Project {
	id: string;
	repo: string;
	title: string;
	emoji: string;
	description: Text;
	overview?: ProjectOverview;
	media?: { videos?: ProjectVideo[]; screenshots?: ProjectScreenshot[] };
	category: ProjectCategory;
	website: string | null;
	websiteSource: string | null;
	livePath?: LivePath;
	repository: string;
	subject: string;
	reference: boolean;
	archived: boolean;
	logo: Size & {
		kind: "original" | "emoji" | "candidate";
		original: string;
		thumbnail: string;
		display: string;
		sourcePath: string;
		sourceUrl: string;
		modified: boolean;
		fit?: "contain" | "cover";
		zoom?: number;
		bytes: number;
		sha256: string;
	};
	family?: LogoFamily;
	presentationIcon?: Size & { version: string; root: string };
	brandTexture?: TextureDescription & {
		version: string;
		root: string;
		scope: "hexly-campaign";
		format: "webp";
		display: "single";
		model: TextureModel;
		surfaceOpacity: number;
	};
	brandKit?: {
		version: string;
		root: string;
		method?: "gpt-image-2" | "archived-artwork";
		scope?: "hexly-campaign";
		previousVersion?: string;
		lockup?: Size;
		texture?: TextureDescription;
		hero?: Size & { themed?: boolean; alt: Text; caption: Text };
		sourceAdoptionRevision: string | null;
		description: Text;
		guidelines: { title: Text; description: Text }[];
	};
	theme: Partial<
		Record<"primary" | "background" | "ink", { value: string; source: string }>
	>;
	colors: {
		primary: string;
		background: string;
		ink: string;
		palette: PaletteColor[];
	};
	source: {
		profileRevision: string | null;
		profileSection: string;
		description: string;
		repositoryRevision: string | null;
		statusEvidence?: FileHash;
	};
}
