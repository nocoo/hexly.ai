import { readProjects } from "../../src/data/read-projects";
import { scanAccessibility } from "./accessibility";
import { expect, test, touch } from "./fixtures";

const projects = readProjects();

test("unpublished projects render overview without unavailable README links", async ({
	page,
}) => {
	const frogie = projects.find((p) => p.id === "frogie");
	if (!frogie?.overview) throw new Error("Missing overview: frogie");
	const pending = {
		...frogie,
		overview: {
			...frogie.overview,
			verified: {
				...frogie.overview.verified,
				revision: null,
				snapshot: { path: "docs/sources/pending.json", sha256: "a".repeat(64) },
			},
		},
	};
	await page.route("**/data/projects.json", (r) =>
		r.fulfill({ json: [pending] }),
	);
	await page.goto("/projects/frogie");
	await expect(page.locator(".project-overview .project-goal > p")).toHaveText(
		pending.overview.goal.en,
	);
	await expect(page.locator(".project-readme")).toHaveCount(0);
});

for (const [id, locale, readme, theme, isTouch] of [
	["snaky", "en", "docs/README.en.md", "light", false],
	["diorama-journey", "zh", "README.zh-CN.md", "dark", true],
] as const) {
	test.describe(`${id} ${theme} ${locale} overview`, () => {
		test.use({ ...(isTouch ? touch : {}), colorScheme: theme });
		test(`renders accessible ${locale} overview and README link`, async ({
			page,
		}) => {
			const project = projects.find((item) => item.id === id);
			if (!project?.overview) throw new Error(`Missing overview: ${id}`);
			if (isTouch) await page.setViewportSize({ width: 320, height: 740 });
			await page.goto(`/projects/${id}`);
			await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
			if (locale === "zh")
				await page.getByRole("button", { name: "Switch to Chinese" }).click();
			const section = page.getByRole("region", {
				name: locale === "en" ? "Project goal" : "项目目标",
			});
			await expect(section.locator(".project-goal > p")).toHaveText(
				project.overview.goal[locale],
			);
			await expect(section.locator(".tech-name")).toHaveText(
				project.overview.techStack.map((t) => t.name),
			);
			await expect(section.locator(".tech-role")).toHaveText(
				project.overview.techStack.map((t) => t.role[locale]),
			);
			await expect(
				section.getByRole("link", {
					name: locale === "en" ? "Read README" : "阅读 README",
				}),
			).toHaveAttribute("href", `${project.repository}/blob/main/${readme}`);
			await page.evaluate(() => document.fonts.ready);
			expect(
				await page.evaluate(
					() => document.documentElement.scrollWidth <= innerWidth,
				),
			).toBe(true);
			expect(
				(await scanAccessibility(page, ".project-overview")).violations,
			).toEqual([]);
		});
	});
}
