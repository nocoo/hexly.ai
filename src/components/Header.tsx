import { useEffect, useRef, useState } from "react";

import { copy } from "../data/copy";
import { surfaceHref, surfaceIds } from "../data/surfaces";
import type { Locale, Theme, View } from "../model/project";
import { BrandMark, BrandWordmark } from "./BrandIdentity";
import { Icon, type IconName } from "./Icon";
import { plainClick } from "./ui";

export function Header({
	view,
	locale,
	theme,
	onView,
	onLocale,
	onTheme,
	homeHref = "/",
}: {
	view: View;
	locale: Locale;
	theme: Theme;
	onView: (view: View) => void;
	onLocale: () => void;
	onTheme: () => void;
	homeHref?: string;
}) {
	const t = copy[locale];
	const [menuOpen, setMenuOpen] = useState(false);
	const headerRef = useRef<HTMLElement>(null);
	const menuButtonRef = useRef<HTMLButtonElement>(null);

	const selectView = (next: View) => {
		setMenuOpen(false);
		onView(next);
	};
	const home = () => selectView("directory");

	useEffect(() => {
		if (view) setMenuOpen(false);
	}, [view]);

	useEffect(() => {
		if (!menuOpen) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.key !== "Escape") return;
			setMenuOpen(false);
			menuButtonRef.current?.focus();
		};
		const onPointer = (e: PointerEvent) => {
			if (e.target instanceof Node && headerRef.current?.contains(e.target))
				return;
			setMenuOpen(false);
		};
		document.addEventListener("keydown", onKey);
		document.addEventListener("pointerdown", onPointer);
		return () => {
			document.removeEventListener("keydown", onKey);
			document.removeEventListener("pointerdown", onPointer);
		};
	}, [menuOpen]);

	const navItems: [View, string, IconName, string, boolean][] = [
		[
			"directory",
			homeHref,
			"grid",
			t.directory,
			["directory", "logos", "project"].includes(view),
		],
		[
			"brand",
			homeHref === "/" ? "/brand" : "https://hexly.ai/brand",
			"folder",
			t.brandPage,
			view === "brand",
		],
		[
			"status",
			homeHref === "/" ? "/status" : "/",
			"activity",
			t.status,
			view === "status",
		],
	];

	return (
		<header className="site-header" ref={headerRef}>
			<div className="site-header-bar">
				<div className="site-header-inner shell">
					<a href={homeHref} className="brand" onClick={plainClick(home)}>
						<BrandMark />
						<BrandWordmark />
					</a>
					<div
						className="site-header-nav-backdrop"
						data-open={menuOpen ? "true" : "false"}
						aria-hidden="true"
						onClick={() => setMenuOpen(false)}
					/>
					<div
						id="mobile-nav-drawer"
						className="site-header-nav-drawer"
						data-open={menuOpen ? "true" : "false"}
					>
						<nav className="view-links" aria-label={t.views}>
							{navItems.map(([v, href, icon, label, active]) => (
								<a
									key={v}
									href={href}
									aria-current={active ? "page" : undefined}
									title={label}
									onClick={plainClick(() => selectView(v))}
								>
									<Icon name={icon} />
									<span className="view-link-label">{label}</span>
								</a>
							))}
						</nav>
						<nav className="surface-links" aria-label={t.surfaces}>
							{surfaceIds.map((id) => {
								const current = id === "portfolio";
								return (
									<a
										key={id}
										href={current ? homeHref : surfaceHref(id, locale)}
										data-surface-link={id}
										aria-current={current ? "true" : undefined}
										lang={locale === "zh" ? "zh-CN" : "en"}
										onClick={current ? plainClick(home) : undefined}
									>
										{t[id]}
									</a>
								);
							})}
						</nav>
					</div>
					<div className="preferences">
						<button
							className="icon-toggle"
							type="button"
							onClick={onLocale}
							aria-label={t.language}
							title={t.language}
						>
							<Icon name="languages" />
						</button>
						<button
							type="button"
							className="icon-toggle theme-toggle"
							onClick={onTheme}
							aria-label={theme === "light" ? t.light : t.dark}
							title={theme === "light" ? t.light : t.dark}
						>
							<Icon name="sun" className="theme-sun" />
							<Icon name="moon" className="theme-moon" />
						</button>
						<button
							ref={menuButtonRef}
							type="button"
							className="icon-toggle menu-toggle"
							aria-expanded={menuOpen}
							aria-controls="mobile-nav-drawer"
							aria-label={t.menu}
							title={t.menu}
							onClick={() => setMenuOpen((open) => !open)}
						>
							<Icon name="menu" className="menu-icon-bars" />
							<Icon name="close" className="menu-icon-close" />
						</button>
					</div>
				</div>
			</div>
		</header>
	);
}
