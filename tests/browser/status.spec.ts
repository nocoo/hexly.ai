import { readProjects } from "../../src/data/read-projects";
import { type StatusSnapshot, statusTargets } from "../../src/model/status";
import { expect, test } from "./fixtures";

const targets = statusTargets(readProjects());

test.beforeEach(async ({ page, request }) => {
	const snapshot: StatusSnapshot = await (
		await request.get("/api/status")
	).json();
	const sampledAt = Math.max(
		...snapshot.services.map((s) => s.latest?.checkedAt ?? 0),
	);
	expect(sampledAt).toBeGreaterThan(0);
	await page.clock.setFixedTime(sampledAt + 10_000);
});

test("navigates status unmonitored links via SPA and leaves status.hexly.ai for apex", async ({
	page,
	context,
	request,
	baseURL,
}) => {
	await page.goto("/status");
	const header = await page.locator(".site-header").evaluateHandle((n) => n);
	const docs: string[] = [];
	page.on("request", (req) => {
		if (req.resourceType() === "document" && req.frame() === page.mainFrame())
			docs.push(req.url());
	});
	await page.locator(".status-coverage summary").click();
	const link = page.locator(".status-coverage a").first();
	const href = await link.getAttribute("href");
	expect(href).toMatch(/^\/projects\//);
	await link.click();
	await expect(page).toHaveURL(`${baseURL}${href}`);
	await expect(page.locator("#identity-title")).toBeVisible();
	expect(docs).toEqual([]);
	expect(await header.evaluate((n) => n.isConnected)).toBe(true);
	await page.goBack();
	await expect(page.locator("#status-title")).toHaveText(
		"Service statusLive pulse.",
	);
	await header.dispose();

	await context.route("https://status.hexly.ai/**", async (route) => {
		const url = new URL(route.request().url());
		const res = await request.get(`${baseURL}${url.pathname}${url.search}`, {
			headers: { Host: "status.hexly.ai" },
			maxRedirects: 0,
		});
		await route.fulfill({ response: res });
	});
	await context.route("https://hexly.ai/**", (route) =>
		route.fulfill({ contentType: "text/html", body: "<p>Local catalogue</p>" }),
	);
	await page.goto("https://status.hexly.ai/");
	await page.locator(".status-coverage summary").click();
	const originLink = page.locator(".status-coverage a").first();
	const originHref = await originLink.getAttribute("href");
	await originLink.click();
	await expect(page).toHaveURL(`https://hexly.ai${originHref}`);
	await expect(page.getByText("Local catalogue")).toBeVisible();
});

test("filters services, inspects hourly history, and refreshes feed", async ({
	page,
}) => {
	await page.goto("/");
	await page.getByRole("link", { name: "Status", exact: true }).click();
	await expect(page).toHaveTitle("Service status — hexly.ai");
	await expect(page.locator(".status-demo")).toBeVisible();
	await expect(page.locator(".status-service")).toHaveCount(targets.length);
	await page.getByRole("button", { name: /Needs attention/ }).click();
	await expect(page.locator(".status-service")).toHaveCount(5);
	await page.getByRole("button", { name: /All services/ }).click();
	await page.keyboard.press("/");
	const search = page.getByRole("searchbox");
	await expect(search).toBeFocused();
	await search.fill("backy");
	await expect(page.locator(".status-service")).toHaveCount(1);
	const service = page.locator('[data-service="backy"]');
	await service.getByRole("button", { name: /Backy: Operational/ }).click();
	await expect(service.getByText("HTTP 200")).toBeVisible();
	await page.getByRole("button", { name: "24 hours", exact: true }).click();
	await expect(service.locator(".status-bar")).toHaveCount(24);
	const history = service.getByRole("slider");
	await history.focus();
	await history.press("ArrowLeft");
	await expect(service.getByRole("tooltip")).toContainText("checks passed");
	await search.fill("no-such-service");
	await expect(page.getByText("No services match this view.")).toBeVisible();
	await page.getByRole("button", { name: "Clear filters" }).click();
	await expect(page.locator(".status-service")).toHaveCount(targets.length);
	const refreshed = page.waitForResponse((r) =>
		r.url().endsWith("/api/status"),
	);
	await page
		.getByRole("button", { name: "Refresh status", exact: true })
		.click();
	expect((await refreshed).status()).toBe(200);
});

test.describe("status display time zones", () => {
	test.use({ timezoneId: "Asia/Shanghai" });
	test("switches time zone and persists across reload", async ({
		page,
		request,
	}) => {
		const checkedAt = Date.parse("2026-09-11T20:50:00Z");
		await page.clock.setFixedTime(checkedAt);
		const snapshot: StatusSnapshot = await (
			await request.get("/api/status")
		).json();
		await page.route("**/api/status", (route) =>
			route.fulfill({
				json: {
					...snapshot,
					services: snapshot.services.map((s) => ({
						...s,
						latest: s.latest ? { ...s.latest, checkedAt } : null,
					})),
				},
			}),
		);
		await page.goto("/status");
		const zone = page.getByRole("combobox", { name: "Time zone" });
		const updated = page.locator(".status-update time");
		await expect(zone).toHaveValue("local");
		await expect(updated).toContainText("04:50 GMT+8");
		await zone.selectOption("UTC");
		await expect(updated).toContainText("20:50 GMT");
		await page.reload();
		await expect(zone).toHaveValue("UTC");
		await expect(updated).toContainText("20:50 GMT");
	});
});

test("handles empty, stale, and 503 feeds with recovery", async ({
	page,
	request,
}) => {
	const snapshot = await (await request.get("/api/status")).json();
	await page.route("**/api/status", (r) =>
		r.fulfill({ json: { ...snapshot, services: [] } }),
	);
	await page.goto("/status");
	await expect(
		page.getByRole("heading", { name: "Waiting for the first signal" }),
	).toBeVisible();
	await expect(page.locator(".status-bar.status-operational")).toHaveCount(0);

	await page.unroute("**/api/status");
	const now = await page.evaluate(() => Date.now());
	await page.route("**/api/status", (r) =>
		r.fulfill({
			json: {
				...snapshot,
				services: snapshot.services.map((s: { latest: object | null }) => ({
					...s,
					latest: s.latest ? { ...s.latest, checkedAt: now - 1_500_000 } : null,
				})),
			},
		}),
	);
	await page
		.getByRole("button", { name: "Refresh status", exact: true })
		.click();
	await expect(
		page.getByRole("heading", { name: "Waiting for fresh status data" }),
	).toBeVisible();

	await page.unroute("**/api/status");
	await page.route("**/api/status", (r) =>
		r.fulfill({ status: 503, json: { error: "down" } }),
	);
	await page
		.getByRole("button", { name: "Refresh status", exact: true })
		.click();
	await expect(
		page.getByRole("heading", { name: "Status updates are unavailable" }),
	).toBeVisible();

	await page.unroute("**/api/status");
	await page
		.getByRole("button", { name: "Refresh status", exact: true })
		.click();
	await expect(page.locator(".status-demo")).toBeVisible();
});
