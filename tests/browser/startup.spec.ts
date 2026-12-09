import { expect, test } from "./fixtures";

const clientScript = /\/assets\/[^/]+\.js$/;
const stylesheet = /\/assets\/[^/]+\.css$/;

function gate() {
	let release = () => {};
	const wait = new Promise<void>((resolve) => {
		release = resolve;
	});
	return { wait, release };
}

test("hides snapshot until CSS, script, and catalogue are ready", async ({
	page,
}) => {
	const [css, script, data] = [gate(), gate(), gate()];
	let requests = 0;
	page.on("request", (req) => {
		if (req.url().endsWith("/data/projects.json")) requests++;
	});
	for (const [pattern, g] of [
		[stylesheet, css],
		[clientScript, script],
		["**/data/projects.json", data],
	] as const)
		await page.route(pattern, async (route) => {
			await g.wait;
			await route.continue();
		});
	try {
		const preload = page.waitForRequest("**/data/projects.json");
		await page.goto("/", { waitUntil: "commit" });
		await expect(page.locator("#root > main > h1")).toBeAttached();
		await expect(page.locator("#root")).toHaveCSS("visibility", "hidden");
		await preload;
		css.release();
		await page.waitForFunction(() =>
			[...document.styleSheets].some((s) => s.href?.includes("/assets/")),
		);
		script.release();
		await expect(page.locator(".site-header")).toBeAttached();
		data.release();
		await expect(page.locator(".directory-main")).toBeVisible();
		await expect(page.locator("#root .empty-state")).toHaveCount(0);
		await expect(page.locator("#startup-error")).not.toBeVisible();
		expect(requests).toBe(1);
	} finally {
		css.release();
		script.release();
		data.release();
		await page.unrouteAll({ behavior: "wait" });
	}
});

test("recovers from script or catalogue load failures", async ({ page }) => {
	await page.route(clientScript, (r) => r.abort());
	await page.goto("/projects/pew?sort=az", { waitUntil: "domcontentloaded" });
	await expect(page.locator("#startup-error")).toBeVisible();
	await page.unroute(clientScript);
	await page.getByRole("button", { name: "Reload the page" }).click();
	await expect(page.locator("#identity-title")).toContainText("Pew");
	await expect(page).toHaveURL(/\/projects\/pew\?sort=az$/);

	await page.route("**/data/projects.json", (r) =>
		r.fulfill({ status: 503, contentType: "application/json", body: "{}" }),
	);
	await page.goto("/");
	await expect(
		page.getByRole("heading", { name: "The collection could not be loaded." }),
	).toBeVisible();
	await page.unroute("**/data/projects.json");
	await page.getByRole("button", { name: "Reload the page" }).click();
	await expect(page.locator(".directory-main")).toBeVisible();
});

test.describe("without JavaScript", () => {
	test.use({ javaScriptEnabled: false });
	test("keeps the static project list readable", async ({ page }) => {
		await page.goto("/");
		await expect(
			page.getByRole("heading", { name: "Small ideas A little universe." }),
		).toBeVisible();
		await expect(
			page.locator("#root").getByRole("link", { name: "Pew", exact: true }),
		).toBeVisible();
		await expect(page.locator("#startup-error")).not.toBeVisible();
	});
});
