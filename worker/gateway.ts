import { assetKeyForPath, assetUrl } from "../src/model/assets";
import { legacyRoute, projectSlugs } from "../src/model/routes";
import { projectApiResponse } from "./project-api";
import { runStatusChecks, statusResponse } from "./status";

const isKnownHtmlPath = (path: string) =>
	["/", "/logos", "/brand", "/status"].includes(path) ||
	projectSlugs.has(
		/^\/projects\/([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(path)?.[1] ?? "",
	) ||
	/^\/(brands|textures|artwork\/logo-family|logos\/family)\//.test(path);

function withHeaders(
	response: Response,
	set: Record<string, string>,
	opts?: {
		status?: number;
		stripBody?: boolean;
		delete?: string[];
		vary?: string;
	},
): Response {
	const headers = new Headers(response.headers);
	for (const [k, v] of Object.entries(set)) headers.set(k, v);
	for (const k of opts?.delete ?? []) headers.delete(k);
	if (opts?.vary) headers.append("Vary", opts.vary);
	return new Response(opts?.stripBody ? null : response.body, {
		status: opts?.status ?? response.status,
		headers,
	});
}

const sameOriginDoc = (res: Response) =>
	res.headers.get("Content-Type")?.includes("text/html")
		? withHeaders(res, { "Cross-Origin-Resource-Policy": "same-origin" })
		: res;

export async function cachedGet(
	request: Request,
	key: Request,
	env: Env,
	ctx: ExecutionContext | undefined,
	produce: () => Promise<Response>,
	onCacheError?: () => void,
): Promise<Response> {
	const live = env.STATUS_MODE === "live";
	const cached = live ? await caches.default.match(key) : undefined;
	const res = cached ?? (await produce());
	if (!cached && res.ok && live && ctx)
		ctx.waitUntil(
			onCacheError
				? caches.default.put(key, res.clone()).catch(onCacheError)
				: caches.default.put(key, res.clone()),
		);
	return request.method === "HEAD"
		? new Response(null, { status: res.status, headers: res.headers })
		: res;
}

export default {
	async scheduled(controller: ScheduledController, env: Env): Promise<void> {
		await runStatusChecks(env, controller.scheduledTime);
	},
	async fetch(
		request: Request,
		env: Env,
		ctx?: ExecutionContext,
	): Promise<Response> {
		const url = new URL(request.url);
		const host = (request.headers.get("Host") ?? url.host)
			.split(":")[0]
			?.toLowerCase();
		const redirectToMain = () => {
			url.hostname = "hexly.ai";
			url.protocol = "https:";
			url.port = "";
		};
		let changed = false;
		if (host === "www.hexly.ai") {
			redirectToMain();
			changed = true;
		}
		const originalPath = url.pathname.replace(/\/+$/, "") || "/";
		if (env.STATUS_MODE === "live" && assetKeyForPath(url.pathname)) {
			if (!["GET", "HEAD"].includes(request.method))
				return new Response(null, {
					status: 405,
					headers: { Allow: "GET, HEAD" },
				});
			return new Response(null, {
				status: 302,
				headers: {
					Location: assetUrl(`${url.pathname}${url.search}`),
					"Cache-Control": "public, max-age=300",
				},
			});
		}
		if (host === "status.hexly.ai" && originalPath === "/") {
			url.pathname = "/status";
			return sameOriginDoc(await env.ASSETS.fetch(new Request(url, request)));
		}
		const legacy = legacyRoute(originalPath);
		if (legacy) {
			url.pathname = legacy.path;
			if (legacy.anchor && !url.hash) url.hash = legacy.anchor;
			changed = true;
		}
		const path = url.pathname.replace(/\/+$/, "") || "/";
		if (
			host === "status.hexly.ai" &&
			(legacy ||
				path === "/logos" ||
				path === "/brand" ||
				/^\/projects\/[a-z0-9-]+$/.test(path))
		) {
			redirectToMain();
			return Response.redirect(url.toString(), 301);
		}
		if (changed)
			return new Response(null, {
				status: 301,
				headers: { Location: url.toString() },
			});
		if (path === "/api/projects" || path.startsWith("/api/projects/"))
			return withHeaders(await projectApiResponse(request, env, ctx), {
				"X-Robots-Tag": "noindex",
			});
		if (path === "/api/status") {
			if (!["GET", "HEAD"].includes(request.method))
				return Response.json(
					{ error: "Method not allowed" },
					{
						status: 405,
						headers: {
							Allow: "GET, HEAD",
							"Cross-Origin-Resource-Policy": "same-origin",
							"X-Content-Type-Options": "nosniff",
							"X-Robots-Tag": "noindex",
						},
					},
				);
			const res = await cachedGet(
				request,
				new Request("https://hexly.ai/api/status"),
				env,
				ctx,
				() => statusResponse(env),
			);
			return withHeaders(res, { "X-Robots-Tag": "noindex" });
		}
		if (path === "/api/share.json" || path.startsWith("/api/share/")) {
			const id = /^\/api\/share\/([a-z0-9]+(?:-[a-z0-9]+)*)\.json$/.exec(
				path,
			)?.[1];
			if (
				path !== "/api/share.json" &&
				(!id || (id !== "site" && !projectSlugs.has(id)))
			)
				return Response.json(
					{ error: "Not found" },
					{
						status: 404,
						headers: {
							"Access-Control-Allow-Origin": "*",
							"Cross-Origin-Resource-Policy": "cross-origin",
							"X-Content-Type-Options": "nosniff",
							"X-Robots-Tag": "noindex",
						},
					},
				);
			return withHeaders(await env.ASSETS.fetch(request), {
				"Access-Control-Allow-Origin": "*",
				"X-Robots-Tag": "noindex",
			});
		}
		const response = await env.ASSETS.fetch(request);
		const isHtml =
			response.status === 200 &&
			!!response.headers.get("Content-Type")?.includes("text/html");
		if (isHtml && !isKnownHtmlPath(path))
			return withHeaders(
				response,
				{
					"Cache-Control": "no-store",
					"Cross-Origin-Resource-Policy": "same-origin",
					"X-Robots-Tag": "noindex",
				},
				{ status: 404, stripBody: request.method === "HEAD", delete: ["ETag"] },
			);
		if (
			isHtml &&
			/^\/(brands|textures|artwork\/logo-family)\//.test(path) &&
			/\/review(?:\.html)?$/.test(path)
		) {
			if (
				request.method === "GET" &&
				(request.headers.get("Sec-Fetch-Dest") === "document" ||
					request.headers.get("Accept")?.includes("text/html"))
			) {
				// Enhance browser view while keeping raw fetch/download responses byte-exact.
				const enhanced = new HTMLRewriter()
					.on("body", {
						element(el) {
							el.append(
								'<script type="module" src="/material-downloads.js"></script>',
								{ html: true },
							);
						},
					})
					.transform(response);
				enhanced.headers.append("Vary", "Accept, Sec-Fetch-Dest");
				enhanced.headers.set("Cross-Origin-Resource-Policy", "same-origin");
				enhanced.headers.set("Cache-Control", "no-store");
				enhanced.headers.delete("ETag");
				return enhanced;
			}
			return withHeaders(
				response,
				{ "Cross-Origin-Resource-Policy": "same-origin" },
				{ vary: "Accept, Sec-Fetch-Dest" },
			);
		}
		return sameOriginDoc(response);
	},
} satisfies ExportedHandler<Env>;
