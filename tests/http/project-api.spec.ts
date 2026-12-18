import { expect, test } from "@playwright/test";

import { readProjects } from "../../src/data/read-projects";
import { projectApi, projectApiPath } from "../../src/model/project-api";

test("serves single-project JSON with CORS, caching, HEAD, OPTIONS, and error codes", async ({
	request,
}) => {
	for (const p of readProjects().filter((item) =>
		["life-ai", "uptime-kuma-skill"].includes(item.id),
	)) {
		const res = await request.get(projectApiPath(p));
		expect(res.status(), p.repo).toBe(200);
		expect(res.headers()["content-type"]).toContain("application/json");
		expect(res.headers()["access-control-allow-origin"]).toBe("*");
		expect(res.headers()["cache-control"]).toBe("public, max-age=3600");
		expect(await res.json()).toEqual(projectApi(p));
	}
	expect(
		await (await request.get("/api/projects/NOCOO/LIFE.AI")).json(),
	).toMatchObject({
		repo: "life.ai",
		id: "life-ai",
	});
	const head = await request.head("/api/projects/nocoo/life.ai");
	expect(head.status()).toBe(200);
	expect(await head.body()).toHaveLength(0);
	const opt = await request.fetch("/api/projects/nocoo/life.ai", {
		method: "OPTIONS",
	});
	expect(opt.status()).toBe(204);
	expect(opt.headers()["access-control-allow-methods"]).toBe(
		"GET, HEAD, OPTIONS",
	);
	const post = await request.post("/api/projects/nocoo/life.ai");
	expect(post.status()).toBe(405);
	expect(post.headers().allow).toBe("GET, HEAD, OPTIONS");

	for (const [path, status] of [
		["/api/projects", 400],
		["/api/projects/nocoo/pew?repo=rio", 400],
		["/api/projects/nocoo/%ZZ", 400],
		["/api/projects/other-owner/pew", 404],
		["/api/projects/nocoo/no-such-repository", 404],
	] as const) {
		const res = await request.get(path);
		expect(res.status(), path).toBe(status);
		expect(res.headers()["cache-control"]).toBe("no-store");
		expect(await res.json()).toEqual({ error: expect.any(String) });
	}
});
