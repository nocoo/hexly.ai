import projectIds from "../data/projects/index.json" with { type: "json" };

export const siteOrigin = "https://hexly.ai";
export const slugRe = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const projectSlugs = new Set(projectIds);

export const agentGuidePath = (pagePath: string) => {
	const path = new URL(pagePath, siteOrigin).pathname.replace(/\/+$/, "");
	return `/agents/${path ? path.slice(1) : "index"}.md`;
};

/** Page aliases only. Logo files and their archived paths are never rewritten. */
export function legacyRoute(
	pathname: string,
): { path: string; anchor?: string } | undefined {
	const path = pathname.replace(/\/+$/, "") || "/";
	if (path === "/projects") return { path: "/" };
	const logo = /^\/logos\/([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(path);
	const slug = logo?.[1] ?? path.slice(1);
	if (slug === "hermes-gateway-herdr")
		return { path: "/projects/hermes-on-herdr", anchor: "brand" };
	return projectSlugs.has(slug)
		? { path: `/projects/${slug}`, ...(logo ? { anchor: "brand" } : {}) }
		: undefined;
}
