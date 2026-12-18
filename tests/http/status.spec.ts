import { expect, test } from "@playwright/test";

import { readProjects } from "../../src/data/read-projects";
import { parseStatusSnapshot, statusTargets } from "../../src/model/status";

test("reads local KV through the status API and enforces read-only methods", async ({
	request,
}) => {
	const response = await request.get("/api/status");
	expect(response.status()).toBe(200);
	expect(response.headers()["content-type"]).toContain("application/json");
	expect(response.headers()["cache-control"]).toBe("no-store");
	const snapshot = parseStatusSnapshot(await response.json());
	expect(snapshot.mode).toBe("demo");
	expect(
		snapshot.services.map(({ id, endpoint }) => ({ id, endpoint })),
	).toEqual(statusTargets(readProjects()));
	const head = await request.head("/api/status");
	expect(head.status()).toBe(200);
	expect(await head.body()).toHaveLength(0);
	const write = await request.post("/api/status", { data: {} });
	expect(write.status()).toBe(405);
	expect(write.headers().allow).toBe("GET, HEAD");
});

test("routes status.hexly.ai to status page and redirects catalogue pages to apex", async ({
	request,
}) => {
	for (const [path, headers] of [
		["/status", {}],
		["/", { Host: "status.hexly.ai" }],
	] as const) {
		const res = await request.get(path, { headers, maxRedirects: 0 });
		expect(res.status()).toBe(200);
		expect(await res.text()).toContain(
			"<title>Service status — hexly.ai</title>",
		);
	}
	const pika = readProjects().find((p) => p.id === "pika");
	const logo = await request.get(`${pika?.family?.root}/icon-160.webp`, {
		headers: { Host: "status.hexly.ai" },
		maxRedirects: 0,
	});
	expect(logo.status()).toBe(200);
	expect(logo.headers()["content-type"]).toContain("image/webp");
	for (const path of ["/projects/pika", "/brand"]) {
		const redirect = await request.get(path, {
			headers: { Host: "status.hexly.ai" },
			maxRedirects: 0,
		});
		expect(redirect.status(), path).toBe(301);
		expect(redirect.headers().location).toBe(`https://hexly.ai${path}`);
	}
});
