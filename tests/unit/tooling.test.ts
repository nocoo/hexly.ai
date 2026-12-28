import { describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
	assertToolchain,
	capture,
	GateFailure,
	historyRange,
	parsePushRefs,
	runPhase,
} from "../../scripts/gates";
import {
	assertLocalIsolation,
	loadLocalConfigs,
} from "../../scripts/isolation";

const oid = (c: string) => c.repeat(40);
const config = () => structuredClone(loadLocalConfigs());

describe("local gates and test isolation", () => {
	it("runs phases, captures output, enforces timeouts, and reports spawn errors", async () => {
		await expect(
			runPhase({
				label: "probe",
				command: ["sh", "-c", "exit 0"],
				timeout: 30,
			}),
		).resolves.toBeUndefined();
		await expect(
			runPhase({
				label: "probe",
				command: ["sh", "-c", "exit 7"],
				timeout: 30,
			}),
		).rejects.toThrowError(/probe failed \(exit 7\)/);
		const started = performance.now();
		const failure = await runPhase({
			label: "probe",
			command: ["sh", "-c", "sleep 30 & sleep 30"],
			timeout: 1,
		}).catch((e: unknown) => e);
		expect(failure).toBeInstanceOf(GateFailure);
		expect((failure as Error).message).toMatch(/exceeded its 1s timeout/);
		expect(performance.now() - started).toBeLessThan(10_000);
		expect(capture(["sh", "-c", "printf ' value \\n'"])).toBe("value");
		expect(() => capture(["sh", "-c", "echo boom >&2; exit 3"])).toThrowError(
			/failed: boom$/,
		);
		await expect(
			runPhase({
				label: "probe",
				command: ["definitely-not-a-real-binary"],
				timeout: 5,
			}),
		).rejects.toThrowError(/could not start/);
	});

	it("parses pre-push refs and computes commit ranges", () => {
		expect(
			parsePushRefs(
				[
					`refs/heads/main ${oid("a")} refs/heads/main ${oid("b")}`,
					`refs/heads/feature ${oid("a")} refs/heads/feature ${oid("0")}`,
					`(delete) ${oid("0")} refs/heads/old ${oid("c")}`,
					"garbage",
					"refs/heads/x",
				].join("\n"),
			),
		).toEqual([{ localOid: oid("a"), remoteOid: oid("b") }]);
		expect(
			parsePushRefs(`refs/heads/new ${oid("d")} refs/heads/new ${oid("0")}`),
		).toEqual([{ localOid: oid("d"), remoteOid: null }]);
		expect(
			parsePushRefs(
				`refs/heads/main ${oid("a")} refs/heads/main ${oid("0")}\nrefs/tags/v1 ${oid("a")} refs/tags/v1 ${oid("b")}`,
			),
		).toEqual([{ localOid: oid("a"), remoteOid: oid("b") }]);
		expect(historyRange({ localOid: oid("a"), remoteOid: oid("b") })).toBe(
			`${oid("b")}..${oid("a")}`,
		);
		expect(historyRange({ localOid: oid("a"), remoteOid: null })).toBe(
			`${oid("a")} --not --remotes`,
		);
	});

	it("verifies declared bun and node toolchain constraints", () => {
		expect(() => assertToolchain(process.cwd())).not.toThrow();
		const dir = mkdtempSync(join(tmpdir(), "hexly-tc-"));
		try {
			for (const [pkg, msg] of [
				[{}, /packageManager/],
				[{ packageManager: "bun@99.0.0", engines: { node: ">=20" } }, /Bun /],
				[
					{ packageManager: "bun@1.5.0", engines: { node: ">=999" } },
					/engines\.node/,
				],
			] as const) {
				writeFileSync(join(dir, "package.json"), JSON.stringify(pkg));
				expect(() => assertToolchain(dir)).toThrowError(msg);
			}
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	it("validates isolated local KV environments and rejects unsafe bindings", () => {
		expect(() => assertLocalIsolation(config())).not.toThrow();
		for (const binding of ["r2", "d1", "service", "durableObject", "remote"]) {
			const value = config();
			(value.test.worker as Record<string, unknown>)[binding] = true;
			expect(() => assertLocalIsolation(value)).toThrow("must not bind");
		}
		{
			const value = config();
			(value.test.worker as Record<string, unknown>).entrypoint =
				"worker/other.ts";
			expect(() => assertLocalIsolation(value)).toThrow("reviewed gateway");
		}
		for (const patch of [
			{ name: "hexly-ai" },
			{ workersDev: true },
			{ domains: ["hexly.ai"] },
			{ routes: ["hexly.ai"] },
			{ triggers: [{ type: "scheduled", schedule: "*/10 * * * *" }] },
			{ env: undefined },
			{ env: { STATUS_MODE: { type: "text", value: "live" } } },
			{
				env: {
					STATUS_MODE: { type: "text", value: "test" },
				},
			},
			{
				env: {
					STATUS_MODE: { type: "text", value: "test" },
					OTHER: { type: "kv", id: "00000000000000000000000000000005" },
				},
			},
			{
				env: {
					STATUS_MODE: { type: "text", value: "test" },
					STATUS_KV: { type: "kv", id: "production-id" },
				},
			},
		]) {
			const value = config();
			Object.assign(value.test.worker as Record<string, unknown>, patch);
			expect(() => assertLocalIsolation(value)).toThrow();
		}
	});
});
