import { copy } from "../data/copy";
import { surfaceHref } from "../data/surfaces";
import type { Locale } from "../model/project";
import { bi } from "./ui";

export function Footer({ locale }: { locale: Locale }) {
	const t = copy[locale];
	const year = String(new Date().getFullYear());
	return (
		<footer className="site-footer">
			<div className="site-footer-inner shell">
				<div className="site-footer-body">
					<div className="site-footer-identity">
						<a
							className="brand-wordmark"
							href={surfaceHref("play", locale)}
							lang="en"
							aria-label="zheng li."
						>
							<span className="brand-grid" aria-hidden="true">
								<i />
								<i />
								<i />
								<i />
							</span>
							zheng li<span className="brand-dot">.</span>
						</a>
						<p lang="en">
							<span className="footer-copyright-full">
								{t.copyright.replace("{year}", year)}
							</span>
							<span className="footer-copyright-short">
								{t.copyrightShort.replace("{year}", year)}
							</span>
						</p>
					</div>
					<nav
						className="public-formats"
						aria-label={bi(locale, "Reading formats", "阅读格式")}
					>
						<a href="/llms.txt" lang="en">
							{t.llms}
						</a>
					</nav>
				</div>
			</div>
			<div className="site-footer-bottom">
				<div className="site-footer-inner shell">
					<span className="location-signature" lang="en">
						<span className="location-dot" aria-hidden="true" />
						{t.location}
					</span>
					<span className="footer-curiosity" lang="en">
						{t.curiosity}
					</span>
					<a href="#main-content">
						{t.top}
						<span aria-hidden="true">↑</span>
					</a>
				</div>
			</div>
		</footer>
	);
}
