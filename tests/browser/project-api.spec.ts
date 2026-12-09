import { scanAccessibility } from "./accessibility";
import { expect, test } from "./fixtures";

test("previews API, copies request and prompt, passes a11y, and recovers from 503", async ({
	page,
	context,
}) => {
	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	await page.goto("/projects/life-ai#api");
	const section = page.locator("#api");
	await expect(
		section.getByRole("heading", { name: "API integration" }),
	).toBeVisible();
	const preview = section.locator(".api-preview");
	await expect(preview).toContainText("https://github.com/nocoo/life.ai");
	await expect(preview.locator("img")).toHaveJSProperty("naturalWidth", 64);

	await section.getByRole("button", { name: "Copy request" }).click();
	expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
		"curl --fail 'https://hexly.ai/api/projects/nocoo/life.ai'",
	);
	await section
		.getByRole("button", { name: "Copy integration prompt" })
		.click();
	const prompt = await page.evaluate(() => navigator.clipboard.readText());
	expect(prompt).toContain("https://hexly.ai/api/projects/nocoo/life.ai");
	expect(prompt).toContain('role="project-identity"');

	await section.getByText("Logo sizes and usage", { exact: false }).click();
	await expect(
		section
			.locator(".api-logo-variant")
			.filter({ hasText: "1024 × 1024" })
			.filter({ hasText: "Transparent" })
			.first(),
	).toBeVisible();
	await section.getByText("View JSON response", { exact: true }).click();
	await expect(section.locator("textarea").first()).toHaveValue(
		/"repo": "life.ai"/,
	);
	await expect(section.locator("textarea").first()).toHaveCSS(
		"white-space",
		"pre-wrap",
	);
	expect((await scanAccessibility(page, "#api")).violations).toEqual([]);
	expect(
		await page.evaluate(
			() => document.documentElement.scrollWidth <= innerWidth,
		),
	).toBe(true);

	let fail = true;
	await page.route("**/api/projects/nocoo/rio", (r) =>
		fail
			? r.fulfill({
					status: 503,
					contentType: "application/json",
					body: '{"error":"Unavailable"}',
				})
			: r.continue(),
	);
	await page.goto("/projects/rio#api");
	await expect(section.locator("p[role=status]")).toContainText(
		"temporarily unavailable",
	);
	fail = false;
	await section.getByRole("button", { name: "Retry", exact: true }).click();
	await expect(section.locator(".api-preview")).toContainText("Rio");
	await page.locator(".picker-item").filter({ hasText: "Pew" }).first().click();
	await expect(section).toHaveCount(0);
	await page.getByRole("tab", { name: "Integration", exact: true }).click();
	await expect(section.locator(".api-request")).toContainText(
		"/api/projects/nocoo/pew",
	);
});
