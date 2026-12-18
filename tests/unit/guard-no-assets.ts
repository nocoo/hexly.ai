import { afterAll, beforeAll } from "bun:test";

import { stubGlobal, unstubAllGlobals } from "../runtime-stubs";

beforeAll(() => {
	const realFetch = globalThis.fetch.bind(globalThis);
	stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
		const url = String(
			typeof input === "string"
				? input
				: input instanceof URL
					? input.href
					: input.url,
		);
		if (url.includes("h.no.mt")) {
			throw new Error(
				"L1 unit tests must not fetch CDN assets (h.no.mt). Use mocks or move the test to tests/assets.",
			);
		}
		return realFetch(input, init);
	});
});

afterAll(() => {
	unstubAllGlobals();
});
