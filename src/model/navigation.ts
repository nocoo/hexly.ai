import { brandCopy } from "../data/brand-copy";
import { copy } from "../data/copy";
import { categories, filterProjects, selectedProject } from "./catalogue";
import type { Category, Project, View } from "./project";
import { agentGuidePath, legacyRoute, siteOrigin } from "./routes";

export interface DirectoryState {
	view: View;
	category: Category;
	query: string;
	sort: "curated" | "az";
	project: string;
	anchor?: string;
}

const staticViews: Record<string, View> = {
	"/brand": "brand",
	"/status": "status",
	"/logos": "logos",
};

export function parseNavigation(
	pathname: string,
	search: string,
	projects: Project[],
	hash = "",
): DirectoryState {
	const params = new URLSearchParams(search);
	const legacy = legacyRoute(pathname);
	const path = (legacy?.path ?? pathname).replace(/\/+$/, "") || "/";
	const route = /^\/projects\/([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(path);
	const view: View = staticViews[path] ?? (route ? "project" : "directory");
	const project = route?.[1] ?? "frogie";
	const anchor = /^#[a-z][a-z0-9-]*$/.test(hash)
		? hash.slice(1)
		: legacy?.anchor;
	let category =
		categories.find((item) => item === params.get("category")) ?? "all";
	if (
		route &&
		category === "all" &&
		projects.some((item) => item.id === project && item.archived)
	)
		category = "archive";
	return resolveNavigation(
		{
			view,
			category: view === "brand" ? "all" : category,
			query: view === "brand" ? "" : (params.get("q") ?? ""),
			sort: view !== "brand" && params.get("sort") === "az" ? "az" : "curated",
			project,
			...(anchor ? { anchor } : {}),
		},
		projects,
	);
}

export function resolveNavigation(
	state: DirectoryState,
	projects: Project[],
): DirectoryState {
	if (state.view !== "project" || !projects.some((p) => p.id === state.project))
		return state;
	const selected = selectedProject(
		filterProjects(projects, state.query, state.category, state.sort),
		state.project,
	);
	return { ...state, project: selected?.id ?? state.project };
}

export function navigationPath(state: DirectoryState): string {
	const hash = state.anchor ? `#${state.anchor}` : "";
	if (state.view === "brand") return `/brand${hash}`;
	const params = new URLSearchParams();
	if (state.category !== "all") params.set("category", state.category);
	if (state.query) params.set("q", state.query);
	if (state.sort !== "curated") params.set("sort", state.sort);
	const search = params.toString();
	const pathname =
		state.view === "project"
			? `/projects/${state.project}`
			: {
					status: "/status",
					logos: "/logos",
					directory: "/",
				}[state.view];
	return `${pathname}${search ? `?${search}` : ""}${hash}`;
}

export function openProject(
	state: DirectoryState,
	project: Pick<Project, "id" | "archived">,
	anchor?: string,
): DirectoryState {
	return {
		...state,
		view: "project",
		project: project.id,
		category: project.archived ? "archive" : "all",
		query: "",
		anchor,
	};
}

/** Lightweight client head metadata — avoids bundling discovery.ts and social-cards.json. */
export function pageMeta(pathname: string, projects: Project[]) {
	const path =
		(legacyRoute(pathname)?.path ?? pathname).replace(/\/+$/, "") || "/";
	const canonical = path === "/" ? `${siteOrigin}/` : `${siteOrigin}${path}`;
	const guide = agentGuidePath(path);
	if (path === "/brand")
		return {
			title: "Brand — hexly.ai",
			description: brandCopy.en.description,
			canonical,
			guide,
		};
	if (path === "/status")
		return {
			title: "Service status — hexly.ai",
			description:
				"Live health checks for the Hexly universe. Active websites are checked every five minutes, with seven days of availability history.",
			canonical,
			guide,
		};
	if (path === "/logos")
		return {
			title: "Logo gallery — hexly.ai",
			description: copy.en.galleryDescription,
			canonical,
			guide,
		};
	const match = /^\/projects\/([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(path);
	if (match) {
		const project = projects.find((p) => p.id === match[1]);
		return project
			? {
					title: `${project.title} — hexly.ai`,
					description: project.description.en,
					canonical,
					guide,
				}
			: {
					title: "Project not found — hexly.ai",
					description: "This project is not in the Hexly catalogue.",
					canonical,
					guide,
				};
	}
	return {
		title: "hexly.ai — A little universe of projects",
		description:
			"A personal collection of useful tools, playful experiments, and colorful identities. Built by Zheng Li.",
		canonical: `${siteOrigin}/`,
		guide: "/agents/index.md",
	};
}
