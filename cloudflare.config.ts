import { bindings, defineConfig, triggers } from "cf/config";

export default defineConfig((ctx) => {
	switch (ctx.mode) {
		case "dev": {
			return {
				worker: {
					name: "hexly-ai-dev",
					compatibilityDate: "2026-09-06",
					compatibilityFlags: ["global_fetch_strictly_public"],
					entrypoint: "worker/gateway.ts",
					workersDev: false,
					previewUrls: false,
					observability: {
						enabled: true,
					},
					assets: {
						notFoundHandling: "single-page-application",
						runWorkerFirst: true,
					},
					env: {
						STATUS_MODE: bindings.text("demo"),
						STATUS_KV: bindings.kv({
							id: "00000000000000000000000000000004",
						}),
						ASSETS: bindings.assets(),
					},
				},
			};
		}
		case "test": {
			return {
				worker: {
					name: "hexly-ai-test",
					compatibilityDate: "2026-09-06",
					compatibilityFlags: ["global_fetch_strictly_public"],
					entrypoint: "worker/gateway.ts",
					workersDev: false,
					previewUrls: false,
					observability: {
						enabled: true,
					},
					assets: {
						notFoundHandling: "single-page-application",
						runWorkerFirst: true,
					},
					env: {
						STATUS_MODE: bindings.text("test"),
						STATUS_KV: bindings.kv({
							id: "00000000000000000000000000000005",
						}),
						ASSETS: bindings.assets(),
					},
				},
			};
		}
		default: {
			return {
				worker: {
					name: "hexly-ai",
					compatibilityDate: "2026-09-06",
					compatibilityFlags: ["global_fetch_strictly_public"],
					entrypoint: "worker/gateway.ts",
					workersDev: false,
					previewUrls: false,
					observability: {
						enabled: true,
					},
					assets: {
						notFoundHandling: "single-page-application",
						runWorkerFirst: true,
					},
					domains: ["hexly.ai", "www.hexly.ai", "status.hexly.ai"],
					triggers: [
						triggers.scheduled({
							schedule: "*/10 * * * *",
						}),
					],
					env: {
						STATUS_MODE: bindings.text("live"),
						STATUS_KV: bindings.kv({
							id: "56e7ad47677447dfb4744ee72a13c579",
						}),
						ASSETS: bindings.assets(),
					},
				},
			};
		}
	}
});
