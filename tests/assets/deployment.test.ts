import { afterEach, describe, expect, it, vi } from "bun:test";
import { readFileSync } from "node:fs";

import manifest from "../../package.json";
import { verifyDeployment } from "../../scripts/verify-deployment";
import identity from "../../src/data/projects/hexly-ai.json";
import { readProjects } from "../../src/data/read-projects";
import { statusTargets } from "../../src/model/status";
import { stubGlobal, unstubAllGlobals } from "../runtime-stubs";

const origin = new URL("https://deployment.example.test");
const rev = "a".repeat(40);
const retry = { attempts: 3, delayMs: 0 };
const logoPath = identity.logo.display;
const logo = readFileSync(`public${logoPath}`);
const status = {
	mode: "live",
	generatedAt: 1,
	windowStart: 0,
	intervalSeconds: 600,
	retentionDays: 7,
	services: statusTargets(readProjects()).map((t) => ({
		...t,
		latest: null,
		history: [],
	})),
};

function serve(
	override: (path: string) => Response | undefined = () => undefined,
) {
	const requests: string[] = [];
	vi.spyOn(console, "info").mockImplementation(() => {});
	stubGlobal(
		"fetch",
		vi.fn(async (input: URL) => {
			const p = input.pathname;
			requests.push(p);
			const hit = override(p);
			if (hit) return hit;
			if (p === "/api/status") return Response.json(status);
			if (p === "/status")
				return new Response("<title>Service status — hexly.ai</title>");
			if (p === "/api/live")
				return Response.json(
					{
						status: "ok",
						name: manifest.name,
						version: manifest.version,
						revision: rev,
					},
					{ headers: { "cache-control": "no-store" } },
				);
			if (p === "/")
				return new Response(
					'<link href="https://hexly.ai/"><script src="/assets/main.js"></script><link href="/assets/main.css"><div id="root"><h1>Small ideas</h1></div>',
					{ headers: { "content-type": "text/html" } },
				);
			if (p === "/assets/main.js")
				return new Response("export {};", {
					headers: { "content-type": "application/javascript" },
				});
			if (p === "/assets/main.css")
				return new Response(":root { color: black; }", {
					headers: { "content-type": "text/css" },
				});
			return p === logoPath
				? new Response(logo)
				: new Response("404", { status: 404 });
		}),
	);
	return requests;
}

afterEach(() => {
	vi.restoreAllMocks();
	unstubAllGlobals();
});

describe("production deployment verification", () => {
	it("retries transient CSS/metadata lag and verifies assets", async () => {
		let cssCount = 0;
		const reqs = serve((p) =>
			p === "/assets/main.css" && cssCount++ === 0
				? new Response("<html>wait</html>", {
						headers: { "content-type": "text/html" },
					})
				: undefined,
		);
		await verifyDeployment(origin, rev, retry);
		for (const p of [
			"/api/live",
			"/api/status",
			"/status",
			"/",
			"/assets/main.css",
			"/assets/main.js",
		])
			expect(reqs.filter((r) => r === p)).toHaveLength(2);
		expect(reqs).toContain(logoPath);

		let liveCount = 0;
		serve((p) =>
			p === "/api/live" && liveCount++ === 0
				? Response.json({
						status: "ok",
						name: manifest.name,
						version: manifest.version,
						revision: "b".repeat(40),
					})
				: undefined,
		);
		await verifyDeployment(origin, rev, retry);
		expect(liveCount).toBe(2);
	});

	it("rejects malformed revision, demo mode, missing targets, bad CSS, and tampered logos", async () => {
		const reqs = serve();
		await expect(verifyDeployment(origin, "abc", retry)).rejects.toThrow(
			"full Git revision",
		);
		expect(reqs).toEqual([]);

		for (const [override, message] of [
			[
				(p: string) =>
					p === "/api/status"
						? Response.json({
								...status,
								services: status.services.filter((s) => s.id !== "wooly"),
							})
						: undefined,
				"Production status target is missing: wooly",
			],
			[
				(p: string) =>
					p === "/assets/main.css"
						? new Response("<html>Fallback</html>", {
								headers: { "content-type": "text/html" },
							})
						: undefined,
				"Invalid production asset: /assets/main.css (text/html)",
			],
			[
				(p: string) =>
					p === logoPath ? new Response("Incorrect logo") : undefined,
				"The production logo does not match the inventoried CDN asset.",
			],
			[
				(p: string) =>
					p === "/api/status"
						? Response.json({ ...status, mode: "demo" })
						: undefined,
				"Production must not serve demo status data.",
			],
			[
				(p: string) =>
					p === "/api/status"
						? Response.json({ ...status, intervalSeconds: 300 })
						: undefined,
				"Waiting for status interval 600s (received 300s).",
			],
			[
				(p: string) =>
					p === "/status"
						? new Response("<title>Directory</title>")
						: undefined,
				"The production status page is missing.",
			],
		] as const) {
			serve(override);
			await expect(verifyDeployment(origin, rev, retry)).rejects.toMatchObject({
				cause: { message },
			});
		}
	});
});
