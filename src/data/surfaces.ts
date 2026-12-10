import type { Locale } from "../model/project";

export const surfaceIds = ["play", "journal", "resume", "portfolio"] as const;
export type SurfaceId = (typeof surfaceIds)[number];

const isLocalPreview = () =>
	typeof window !== "undefined" &&
	window.location.hostname === "index.dev.hexly.ai";

export const surfaceHref = (id: SurfaceId, locale: Locale): string => {
	const local = isLocalPreview();
	return {
		play: `${local ? "https://lizheng-me.dev.hexly.ai" : "https://lizheng.me"}/${locale}/`,
		journal: local ? "https://firefly.dev.hexly.ai/" : "https://lizheng.blog/",
		resume: `${local ? "https://lizheng-dev.dev.hexly.ai" : "https://lizheng.dev"}/${locale}/`,
		portfolio: "/",
	}[id];
};
