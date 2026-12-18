import { devices, expect, test as base } from "@playwright/test";

import { readInventory } from "../../scripts/asset-storage";
import storage from "../../src/data/media-storage.json" with { type: "json" };
import { readProjects } from "../../src/data/read-projects";

const assets = new Map(readInventory().files.map((file) => [file.key, file]));
const posters = new Set(
	readProjects().flatMap(
		(project) => project.media?.videos?.map((video) => video.poster) ?? [],
	),
);

export const test = base.extend<{ assetFixtures: undefined }>({
	assetFixtures: [
		async ({ page }, use) => {
			const context = page.context();
			await context.route(`${storage.origin}/**`, async (route) => {
				const file = assets.get(
					new URL(route.request().url()).pathname.slice(1),
				);
				if (!file)
					return posters.has(route.request().url())
						? route.fulfill({
								contentType: "image/svg+xml",
								headers: { "Access-Control-Allow-Origin": "*" },
								body: '<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080"><rect width="1920" height="1080" fill="#f0f0e9"/></svg>',
							})
						: route.fulfill({
								status: 404,
								body: "Unregistered local CDN fixture.",
							});
				await route.fulfill({
					path: file.source,
					contentType: file.contentType,
					headers: {
						"Access-Control-Allow-Origin": "*",
						"Cache-Control": "public, max-age=31536000, immutable",
					},
				});
			});
			try {
				await use(undefined);
			} finally {
				await context.unrouteAll({ behavior: "wait" });
			}
		},
		{ auto: true },
	],
});
export { expect };

export const touch = {
	userAgent: devices["iPhone 13"].userAgent,
	viewport: devices["iPhone 13"].viewport,
	deviceScaleFactor: 3,
	isMobile: true,
	hasTouch: true,
};
