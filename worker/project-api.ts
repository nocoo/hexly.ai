import { cachedGet } from "./gateway";

const headers = {
	"Content-Type": "application/json; charset=utf-8",
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
	"Cross-Origin-Resource-Policy": "cross-origin",
	"X-Content-Type-Options": "nosniff",
};

export async function projectApiResponse(
	request: Request,
	env: Env,
	ctx?: ExecutionContext,
): Promise<Response> {
	const url = new URL(request.url);
	const fail = (status: number, message: string) =>
		new Response(
			request.method === "HEAD" ? null : JSON.stringify({ error: message }),
			{
				status,
				headers: {
					...headers,
					"Cache-Control": "no-store",
					...(status === 405 ? { Allow: "GET, HEAD, OPTIONS" } : {}),
				},
			},
		);
	if (request.method === "OPTIONS")
		return new Response(null, { status: 204, headers });
	if (!["GET", "HEAD"].includes(request.method))
		return fail(405, "Method not allowed");
	if (url.search)
		return fail(
			400,
			"Query parameters are not supported; request one repository name",
		);
	let owner: string;
	let repo: string;
	try {
		const parts = url.pathname.slice("/api/projects/".length).split("/");
		if (parts.length !== 2)
			return fail(400, "A single owner/repository pair is required");
		owner = decodeURIComponent(parts[0] ?? "").toLowerCase();
		repo = decodeURIComponent(parts[1] ?? "").toLowerCase();
	} catch {
		return fail(400, "Invalid repository name");
	}
	if (
		!/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/.test(owner) ||
		!/^[a-z0-9_-][a-z0-9._-]{0,99}$/.test(repo)
	)
		return fail(400, "A valid owner and repository name are required");
	try {
		return await cachedGet(
			request,
			new Request(`${url.origin}/api/projects/${owner}/${repo}`),
			env,
			ctx,
			async () => {
				const asset = await env.ASSETS.fetch(
					new Request(`${url.origin}/data/project-api/${owner}/${repo}.json`),
				);
				if (asset.status >= 500)
					return fail(503, "Project API temporarily unavailable");
				if (
					!asset.ok ||
					!asset.headers.get("Content-Type")?.includes("application/json")
				)
					return fail(404, "Repository not found");
				return new Response(asset.body, {
					headers: {
						...headers,
						"Cache-Control": "public, max-age=3600",
						Date: new Date().toUTCString(),
					},
				});
			},
			() =>
				console.error(
					JSON.stringify({ event: "project_api_cache_write_failed" }),
				),
		);
	} catch {
		return fail(503, "Project API temporarily unavailable");
	}
}
