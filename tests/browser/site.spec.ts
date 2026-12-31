import { readProjects } from "../../src/data/read-projects";
import { expect, test, touch } from "./fixtures";

const catalogue = readProjects();
const active = catalogue.filter((p) => !p.archived);
const archived = catalogue.filter((p) => p.archived);

test("keeps recent Profile order in directory and logo wall", async ({
	page,
}) => {
	const recent = [
		"veil",
		"loft",
		"myna",
		"quill",
		"kiwy",
		"larky",
		"speedo",
		"roso",
	];
	for (const [path, grid] of [
		["/", ".project-grid"],
		["/logos", ".logo-wall"],
	] as const) {
		await page.goto(path);
		const cards = page.locator(`${grid} .project-card`);
		await expect(cards).toHaveCount(active.length);
		const ids = () =>
			cards.evaluateAll((items) =>
				items.map((item) => item.getAttribute("data-project")),
			);
		const initial = await ids();
		expect(initial.slice(25, 37)).toEqual([
			"giraffe",
			"piply",
			"cinemist",
			"picky",
			...recent,
		]);
		expect(initial.filter((id) => id === "quill")).toHaveLength(1);
		await page.getByRole("button", { name: /^AI & agents/ }).click();
		await expect(cards).toHaveCount(
			catalogue.filter((p) => p.category === "ai").length,
		);
		expect(
			(await ids()).filter(
				(id) => id === "cinemist" || recent.includes(id ?? ""),
			),
		).toEqual([
			"cinemist",
			"veil",
			"myna",
			"quill",
			"kiwy",
			"larky",
			"speedo",
			"roso",
		]);
		await page.getByRole("button", { name: /^Developer tools/ }).click();
		await expect(cards.first()).toHaveAttribute("data-project", "showtime");
		await page.getByRole("button", { name: /^All projects/ }).click();
		await page
			.getByRole("button", { name: "Sort projects: Name, A–Z" })
			.click();
		await expect(cards).toHaveCount(active.length);
		const alphabetical = await ids();
		expect(alphabetical).toEqual(
			active
				.toSorted((a, b) => a.title.localeCompare(b.title, "en"))
				.map((p) => p.id),
		);
	}
});

test("renders directory, surfaces, search, categories, sort, and archive picker", async ({
	page,
}) => {
	const errors: string[] = [];
	page.on("pageerror", (e) => errors.push(e.message));
	page.on("console", (m) => {
		if (m.type() === "error") errors.push(m.text());
	});
	await page.goto("/");
	await expect(page).toHaveTitle(/hexly.ai/);
	await expect(page.locator(".site-footer .surface-links")).toHaveCount(0);
	await expect(page.locator(".site-footer .public-formats a")).toHaveAttribute(
		"href",
		"/llms.txt",
	);
	await expect(page.locator(".footer-curiosity")).toHaveText(
		"BUILT WITH CURIOSITY.",
	);
	const surfaces = page.getByRole("navigation", {
		name: "Surfaces",
		exact: true,
	});
	await expect(
		surfaces.getByRole("link", { name: "Portfolio", exact: true }),
	).toHaveAttribute("aria-current", "true");
	await expect(
		surfaces.getByRole("link", { name: "Play", exact: true }),
	).toHaveAttribute("href", "https://lizheng.me/en/");
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(
		"Small ideasA little universe.",
	);
	await expect(page.locator(".project-card")).toHaveCount(active.length);
	await expect(page.locator('[data-project="pew"] .card-external')).toHaveText(
		"GitHub",
	);
	await expect(
		page.locator('[data-project="hooky"] .card-external'),
	).toHaveText("Chrome");
	await expect(page.locator(".project-card img").first()).toHaveAttribute(
		"loading",
		"eager",
	);
	await expect(page.locator(".project-card img").nth(3)).toHaveAttribute(
		"loading",
		"lazy",
	);
	await page
		.locator(".project-card img")
		.first()
		.evaluate((img: HTMLImageElement) => img.decode());
	expect(
		await page.evaluate(
			() => document.documentElement.scrollWidth <= innerWidth,
		),
	).toBe(true);

	const search = page.getByRole("searchbox", { name: "Search projects" });
	await page.keyboard.press("/");
	await expect(search).toBeFocused();
	await search.fill("pew");
	await expect(page.locator(".project-card")).toHaveCount(2);
	await page.getByRole("button", { name: /^AI & agents/ }).click();
	await expect(page.locator(".project-card")).toHaveCount(1);
	await search.fill("no-such-project");
	await expect(
		page.getByRole("heading", { name: "Nothing here just yet." }),
	).toBeVisible();
	await page.getByRole("button", { name: "Reset filters" }).click();
	await expect(page.locator(".project-card")).toHaveCount(active.length);
	await search.fill("backup");
	await search.press("Escape");
	await expect(search).toHaveValue("");

	const sort = page.getByRole("button", { name: "Sort projects: Name, A–Z" });
	await sort.click();
	await expect(sort).toHaveAttribute("aria-pressed", "true");
	await expect(page).toHaveURL(/sort=az/);
	await page.reload();
	await expect(sort).toHaveAttribute("aria-pressed", "true");

	await page.getByRole("button", { name: /^Archived/ }).click();
	await expect(page.locator(".project-card")).toHaveCount(archived.length);
	await page.locator('[data-project="uptime-kuma-skill"] .card-main').click();
	await expect(page.locator("#identity-title")).toContainText(
		"Uptime Kuma Skill",
	);
	await expect(page.locator(".project-overview")).toHaveCount(0);
	await expect(page.locator(".picker-item")).toHaveCount(archived.length);
	await page
		.getByRole("combobox", { name: "Project categories" })
		.selectOption("all");
	await expect(page.locator(".picker-item")).toHaveCount(active.length);
	await page.goBack();
	await expect(page.locator("#identity-title")).toContainText(
		"Uptime Kuma Skill",
	);
	expect(errors).toEqual([]);
});

test.describe("touch locale, theme, and back-history navigation", () => {
	test.use(touch);
	test("persists zh + dark, searches Chinese, and preserves logo wall history", async ({
		page,
	}) => {
		await page.goto("/");
		await page.getByRole("button", { name: "Switch to Chinese" }).click();
		await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
		await page.getByRole("button", { name: "主题：浅色；切换为深色" }).click();
		await page.reload();
		await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
		await page.getByRole("searchbox", { name: "搜索项目" }).fill("贡献图");
		await expect(page.locator(".project-card")).toHaveCount(1);
		await page.getByRole("button", { name: "清空搜索" }).click();
		await page.getByRole("button", { name: "主题：深色；切换为浅色" }).click();
		await page.getByRole("button", { name: "切换为英文" }).click();

		await page.getByRole("searchbox", { name: "Search projects" }).fill("pew");
		await page
			.locator('[data-project="pew"] .card-main')
			.click({ position: { x: 8, y: 8 } });
		await expect(page).toHaveURL(/\/projects\/pew$/);
		await page.goBack();
		await expect(page.locator(".project-card")).toHaveCount(2);
		await page
			.getByRole("navigation", { name: "Browse projects" })
			.getByRole("link", { name: "Logo wall" })
			.click();
		await expect(page).toHaveURL(/\/logos\?q=pew$/);
		await expect(page.locator(".logo-wall .project-card")).toHaveCount(2);
		await page.locator('[data-project="pew"] .card-main').click();
		await expect(page).toHaveURL(/\/projects\/pew#brand$/);
		await expect(page.locator("#brand")).toBeInViewport();
	});
});

test("keeps external repository clicks separate and supports middle-click native tabs", async ({
	page,
	context,
}) => {
	await context.route("https://github.com/nocoo/pew", (route) =>
		route.fulfill({
			contentType: "text/html",
			body: "<title>Pew repository</title>",
		}),
	);
	await page.goto("/");
	const card = page.locator('[data-project="pew"]');
	await card.scrollIntoViewIfNeeded();
	const repoPopup = page.waitForEvent("popup");
	await card
		.getByRole("link", { name: "View on GitHub: Pew" })
		.click({ noWaitAfter: true });
	const repo = await repoPopup;
	await expect(repo).toHaveURL("https://github.com/nocoo/pew");
	await repo.close();
	await page.bringToFront();

	const detailTab = context.waitForEvent("page");
	await card
		.locator(".card-main")
		.click({ button: "middle", modifiers: ["Shift"], noWaitAfter: true });
	const detail = await detailTab;
	await detail.bringToFront();
	await detail.waitForURL(/\/projects\/pew\/?$/, {
		waitUntil: "domcontentloaded",
		timeout: 15_000,
	});
	await expect(detail.locator("#identity-title")).toContainText("Pew");
	await detail.close();
});
