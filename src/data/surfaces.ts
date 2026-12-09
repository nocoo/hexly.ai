import type { Locale } from "../model/project";

export const surfaceIds = ["play", "journal", "resume", "portfolio"] as const;
export type SurfaceId = (typeof surfaceIds)[number];

export const surfaceHref = (id: SurfaceId, locale: Locale): string =>
	({
		play: `https://lizheng.me/${locale}/`,
		journal: "https://lizheng.blog/",
		resume: `https://lizheng.dev/${locale}/`,
		portfolio: "/",
	})[id];
