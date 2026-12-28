import { execFileSync } from "node:child_process";
import { setTimeout } from "node:timers/promises";

import manifest from "../package.json";
import identity from "../src/data/projects/hexly-ai.json";
import { readProjects } from "../src/data/read-projects";
import {
	CHECK_INTERVAL,
	parseStatusSnapshot,
	statusTargets,
} from "../src/model/status";
import { digest, readInventory } from "./asset-storage";

export async function verifyDeployment(
	origin: URL,
	revision: string,
	{ attempts = 18, delayMs = 10_000 } = {},
) {
	if (!/^[a-f0-9]{40}$/.test(revision))
		throw new Error("Expected a full Git revision.");
	const get = async (path: string) => {
		const res = await fetch(new URL(path, origin), {
			cache: "no-store",
			signal: AbortSignal.timeout(15_000),
		});
		if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
		return res;
	};
	const check = async () => {
		const liveRes = await get(`/api/live?revision=${revision}`);
		const data = await liveRes.json();
		if (
			data.status !== "ok" ||
			data.name !== manifest.name ||
			data.version !== manifest.version ||
			data.revision !== revision
		)
			throw new Error(
				`Waiting for v${manifest.version} at ${revision.slice(0, 7)}.`,
			);
		if (
			!liveRes.headers.get("content-type")?.includes("application/json") ||
			liveRes.headers.get("cache-control") !== "no-store"
		)
			throw new Error("Release metadata must be JSON and uncached.");
		const snapshot = parseStatusSnapshot(
			await (await get("/api/status")).json(),
		);
		if (snapshot.mode !== "live")
			throw new Error("Production must not serve demo status data.");
		if (snapshot.intervalSeconds !== CHECK_INTERVAL / 1000)
			throw new Error(
				`Waiting for status interval ${CHECK_INTERVAL / 1000}s (received ${snapshot.intervalSeconds}s).`,
			);
		for (const t of statusTargets(readProjects()))
			if (
				!snapshot.services.some(
					(s) => s.id === t.id && s.endpoint === t.endpoint,
				)
			)
				throw new Error(`Production status target is missing: ${t.id}`);
		if (
			!(await (await get("/status")).text()).includes(
				"<title>Service status — hexly.ai</title>",
			)
		)
			throw new Error("The production status page is missing.");
		const html = await (await get("/")).text();
		if (
			!html.includes('id="root"') ||
			!html.includes("<h1>") ||
			!html.includes('href="https://hexly.ai/"')
		)
			throw new Error("The production document does not match the directory.");
		const assets = [...new Set(html.match(/\/assets\/[^" ]+\.(?:js|css)/g))];
		if (assets.length < 2)
			throw new Error("The document is missing compiled JavaScript or CSS.");
		await Promise.all(
			assets.map(async (p) => {
				const res = await get(p);
				const expected = p.endsWith(".js") ? "javascript" : "text/css";
				const actual = res.headers.get("content-type") ?? "missing";
				await res.arrayBuffer();
				if (!actual.includes(expected))
					throw new Error(`Invalid production asset: ${p} (${actual})`);
			}),
		);
		const logoEntry = readInventory().files.find(
			(f) => f.path === identity.logo.display,
		);
		if (!logoEntry)
			throw new Error("The site display logo is missing from inventory.");
		const logo = new Uint8Array(
			await (await get(identity.logo.display)).arrayBuffer(),
		);
		if (digest(logo) !== logoEntry.sha256)
			throw new Error(
				"The production logo does not match the inventoried CDN asset.",
			);
	};

	for (let i = 1; i <= attempts; i++) {
		try {
			await check();
			console.info(
				`Verified ${origin.origin}: v${manifest.version} @ ${revision}.`,
			);
			return;
		} catch (error) {
			console.info(
				`Production check ${i}/${attempts}: ${error instanceof Error ? error.message : "Request failed"}`,
			);
			if (i === attempts)
				throw new Error("The expected release is not serving in production.", {
					cause: error,
				});
			await setTimeout(delayMs);
		}
	}
}

if (import.meta.main) {
	const rev =
		process.argv[2] ??
		process.env.GITHUB_SHA ??
		execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
	await verifyDeployment(
		new URL(process.env.DEPLOY_URL ?? "https://hexly.ai"),
		rev,
	);
}
