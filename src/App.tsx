import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BrandPage } from "./components/BrandPage";
import { Directory } from "./components/Directory";
import { Footer } from "./components/Footer";
import { Header } from "./components/Header";
import { Icon } from "./components/Icon";
import { ProjectDetail } from "./components/ProjectDetail";
import { StatusPage } from "./components/StatusPage";
import { EmptyState } from "./components/ui";
import { copy } from "./data/copy";
import { filterProjects, loadProjects } from "./model/catalogue";
import {
	type DirectoryState,
	navigationPath,
	openProject,
	pageMeta,
	parseNavigation,
	resolveNavigation,
} from "./model/navigation";
import {
	type preferenceKeys,
	readPreferences,
	savePreference,
} from "./model/preferences";
import type { Project, View } from "./model/project";
import "./styles/base.css";
import "./styles/directory.css";
import "./styles/gallery.css";
import "./styles/status.css";
import "./styles/projects.css";
import "./styles/agents.css";

type CatalogueState =
	| { status: "loading" }
	| { status: "error" }
	| { status: "ready"; projects: Project[] };

const browserStorage = () => {
	try {
		return window.localStorage;
	} catch {
		return null;
	}
};
const isStatusDomain = () => window.location.hostname === "status.hexly.ai";
const locationPath = () =>
	isStatusDomain() && window.location.pathname === "/"
		? "/status"
		: window.location.pathname;
const readRoute = (projects: Project[]) =>
	parseNavigation(
		locationPath(),
		window.location.search,
		projects,
		window.location.hash,
	);
const viewPath = (next: DirectoryState) =>
	isStatusDomain() && next.view === "status"
		? navigationPath(next).replace(/^\/status/, "/")
		: navigationPath(next);

export function App() {
	const statusDomain = isStatusDomain();
	const [catalogue, setCatalogue] = useState<CatalogueState>({
		status: "loading",
	});
	const [state, setState] = useState(() => readRoute([]));
	const [preferences, setPreferences] = useState(() =>
		readPreferences(
			browserStorage(),
			navigator.language,
			window.matchMedia("(prefers-color-scheme: dark)").matches,
		),
	);
	const [toast, setToast] = useState("");
	const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
	const searchRef = useRef<HTMLInputElement>(null);
	const { locale, theme, timeZone } = preferences;
	const t = copy[locale];
	const projects = catalogue.status === "ready" ? catalogue.projects : [];
	const visible = useMemo(
		() => filterProjects(projects, state.query, state.category, state.sort),
		[projects, state.query, state.category, state.sort],
	);

	useLayoutEffect(() => {
		document.documentElement.lang = locale === "zh" ? "zh-CN" : "en";
		document.documentElement.dataset.theme = theme;
		document
			.querySelector('meta[name="theme-color"]')
			?.setAttribute("content", theme === "dark" ? "#1e2824" : "#f0f0e9");
	}, [locale, theme]);

	useLayoutEffect(() => {
		if (catalogue.status === "loading") return;
		// Commit the full view (or its error state) before the stylesheet reveals it.
		document.documentElement.dataset.appReady = "true";
		window.dispatchEvent(new Event("hexly:app-ready"));
		return () => {
			delete document.documentElement.dataset.appReady;
		};
	}, [catalogue.status]);

	useEffect(() => {
		if (catalogue.status !== "ready") return;
		const path = navigationPath(state).split(/[?#]/)[0] ?? "/";
		const meta = pageMeta(path, projects);
		document.title = meta.title;
		document
			.querySelector('link[rel="canonical"]')
			?.setAttribute("href", meta.canonical);
		document
			.querySelector('link[rel="alternate"][type="text/markdown"]')
			?.setAttribute("href", meta.guide);
		for (const [key, value] of [
			["description", meta.description],
			["og:title", meta.title],
			["og:description", meta.description],
			["og:url", meta.canonical],
			["twitter:title", meta.title],
			["twitter:description", meta.description],
		] as const)
			document
				.querySelector(`meta[name="${key}"],meta[property="${key}"]`)
				?.setAttribute("content", value);
	}, [catalogue.status, projects, state]);

	useEffect(() => {
		let cancelled = false;
		loadProjects(fetch)
			.then((loaded) => {
				if (cancelled) return;
				setCatalogue({ status: "ready", projects: loaded });
				setState(readRoute(loaded));
			})
			.catch(() => {
				if (!cancelled) setCatalogue({ status: "error" });
			});
		return () => {
			cancelled = true;
		};
	}, []);

	useEffect(() => {
		if (catalogue.status !== "ready") return;
		const path = viewPath(state);
		if (
			`${window.location.pathname}${window.location.search}${window.location.hash}` !==
			path
		)
			window.history.replaceState(null, "", path);
	}, [catalogue.status, state]);

	const prevScroll = useRef<DirectoryState | undefined>(undefined);
	useEffect(() => {
		if (catalogue.status !== "ready") return;
		const prev = prevScroll.current;
		prevScroll.current = state;
		const projectChanged =
			state.view === "project" &&
			prev?.view === "project" &&
			prev.project !== state.project;
		const tabChanged =
			state.view === "project" &&
			prev?.view === "project" &&
			prev.project === state.project &&
			["detail", "downloads", "integration"].includes(state.anchor ?? "");
		if (projectChanged) {
			const frame = requestAnimationFrame(() =>
				window.scrollTo({ top: 0, behavior: "auto" }),
			);
			return () => cancelAnimationFrame(frame);
		}
		if (tabChanged || !state.anchor) return;
		const anchor = state.anchor;
		const frame = requestAnimationFrame(() =>
			document
				.getElementById(anchor)
				?.scrollIntoView({ behavior: "auto", block: "start" }),
		);
		return () => cancelAnimationFrame(frame);
	}, [catalogue.status, state]);

	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			const target = e.target;
			if (
				e.key === "/" &&
				!e.isComposing &&
				!e.altKey &&
				!e.metaKey &&
				!e.ctrlKey &&
				!(
					target instanceof HTMLElement &&
					(target.isContentEditable ||
						["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
				)
			) {
				e.preventDefault();
				searchRef.current?.focus();
			}
		};
		window.addEventListener("keydown", onKey);
		return () => {
			window.removeEventListener("keydown", onKey);
			if (toastTimer.current) clearTimeout(toastTimer.current);
		};
	}, []);

	useEffect(() => {
		if (catalogue.status !== "ready") return;
		const onPop = () => setState(readRoute(projects));
		window.addEventListener("popstate", onPop);
		window.addEventListener("hashchange", onPop);
		return () => {
			window.removeEventListener("popstate", onPop);
			window.removeEventListener("hashchange", onPop);
		};
	}, [catalogue, projects]);

	const navigate = (next: DirectoryState, replace = false) => {
		const resolved = resolveNavigation(next, projects);
		if (statusDomain && resolved.view !== "status") {
			window.location.assign(`https://hexly.ai${navigationPath(resolved)}`);
			return;
		}
		setState(resolved);
		window.history[replace ? "replaceState" : "pushState"](
			null,
			"",
			viewPath(resolved),
		);
		if (
			!resolved.anchor &&
			(resolved.view !== state.view ||
				(resolved.view === "project" &&
					(resolved.project !== state.project ||
						resolved.anchor !== state.anchor)))
		)
			window.scrollTo({ top: 0, behavior: "instant" });
	};
	const change = (patch: Partial<DirectoryState>) => {
		const merged = {
			...state,
			...(patch.view ? { anchor: undefined } : {}),
			...patch,
		};
		const resolved = resolveNavigation(merged, projects);
		navigate(
			state.view === "project" && resolved.project !== state.project
				? { ...resolved, anchor: "detail" }
				: resolved,
			"query" in patch,
		);
	};
	const view = (next: View) =>
		navigate({
			...state,
			view: next,
			category: "all",
			query: "",
			anchor: undefined,
		});
	const setPref = <K extends keyof typeof preferenceKeys>(
		key: K,
		value: (typeof preferences)[K],
	) => {
		savePreference(browserStorage(), key, value);
		setPreferences((cur) => ({ ...cur, [key]: value }));
	};
	const selectProject = (id: string, anchor?: string) => {
		const project = projects.find((item) => item.id === id);
		if (project) navigate(openProject(state, project, anchor));
	};
	const copyValue = async (value: string) => {
		try {
			await navigator.clipboard.writeText(value);
			setToast(`${t.copied} ${value}`);
		} catch {
			setToast(`${t.copyFailed} ${value}`);
		}
		if (toastTimer.current) clearTimeout(toastTimer.current);
		toastTimer.current = setTimeout(() => setToast(""), 2600);
	};

	return (
		<>
			<a className="skip-link" href="#main-content">
				{t.skip}
			</a>
			<Header
				homeHref={statusDomain ? "https://hexly.ai/" : "/"}
				view={state.view}
				locale={locale}
				theme={theme}
				onView={view}
				onLocale={() => setPref("locale", locale === "en" ? "zh" : "en")}
				onTheme={() => setPref("theme", theme === "light" ? "dark" : "light")}
			/>
			{catalogue.status !== "ready" ? (
				<main id="main-content" className="shell">
					<EmptyState
						heading="h2"
						primary
						title={catalogue.status === "error" ? t.loadFailed : t.loading}
						description={
							catalogue.status === "error" ? t.loadFailedDescription : undefined
						}
						actionLabel={catalogue.status === "error" ? t.reload : undefined}
						onAction={() => window.location.reload()}
					/>
				</main>
			) : state.view === "brand" ? (
				<BrandPage locale={locale} theme={theme} projects={projects} />
			) : state.view === "status" ? (
				<StatusPage
					projects={projects}
					locale={locale}
					theme={theme}
					timeZonePreference={timeZone}
					onTimeZone={(z) => setPref("timeZone", z)}
					query={state.query}
					searchRef={searchRef}
					onQuery={(query) => change({ query })}
					onProject={selectProject}
				/>
			) : state.view === "directory" || state.view === "logos" ? (
				<Directory
					projects={projects}
					visible={visible}
					state={state}
					locale={locale}
					theme={theme}
					searchRef={searchRef}
					onChange={change}
					onProject={selectProject}
				/>
			) : (
				<ProjectDetail
					projects={projects}
					visible={visible}
					state={state}
					locale={locale}
					searchRef={searchRef}
					onChange={change}
					onCopy={(v) => void copyValue(v)}
				/>
			)}
			<Footer locale={locale} />
			<div
				className={`toast ${toast ? "toast-visible" : ""}`}
				role="status"
				aria-live="polite"
			>
				{toast && (
					<>
						<Icon name="check" />
						<span>{toast}</span>
					</>
				)}
			</div>
		</>
	);
}
