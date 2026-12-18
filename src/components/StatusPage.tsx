import {
	type CSSProperties,
	type ReactNode,
	type RefObject,
	useEffect,
	useId,
	useMemo,
	useRef,
	useState,
} from "react";

import { statusCopy } from "../data/status-copy";
import type { Locale, Project, Theme } from "../model/project";
import {
	currentStatus,
	type DisplayStatus,
	formatStatusTime,
	healthEndpoint,
	historySlots,
	hourStatus,
	parseStatusSnapshot,
	sampleTotals,
	type StatusService,
	type StatusSite,
	statusSites,
	type StatusSnapshot,
} from "../model/status";
import { Icon } from "./Icon";
import { Logo } from "./Logo";
import { PageHero } from "./PageHero";
import { SearchField } from "./SearchField";
import { plainClick } from "./ui";

const percentage = (v: number | null) =>
	v === null ? "—" : `${v.toFixed(v === 100 ? 0 : 2)}%`;

function StatusHistory({
	service,
	title,
	now,
	hours,
	locale,
	timeZone,
}: {
	service: StatusService;
	title: string;
	now: number;
	hours: number;
	locale: Locale;
	timeZone: string;
}) {
	const t = statusCopy[locale];
	const slots = historySlots(service.history, now, hours);
	const [selected, setSelected] = useState<number | null>(null);
	const focused = useRef(false);
	const tooltipId = useId();
	const index = Math.min(selected ?? slots.length - 1, slots.length - 1);
	const slot = slots[index];
	if (!slot) return null;
	const date = formatStatusTime(slot.time, locale, timeZone, true);
	const summary = slot.data
		? `${slot.data.passed}/${slot.data.total} ${t.passed}`
		: t.noData;
	return (
		<div
			className="status-history"
			onPointerMove={(e) => {
				const rect = e.currentTarget.getBoundingClientRect();
				setSelected(
					Math.max(
						0,
						Math.min(
							slots.length - 1,
							Math.floor(((e.clientX - rect.left) / rect.width) * slots.length),
						),
					),
				);
			}}
			onPointerLeave={() => {
				if (!focused.current) setSelected(null);
			}}
		>
			<div className="status-bars" aria-hidden="true">
				{slots.map(({ time, data }, pos) => (
					<span
						key={time}
						className={`status-bar status-${hourStatus(data)}`}
						data-selected={
							selected !== null && index === pos ? "true" : undefined
						}
					/>
				))}
			</div>
			<input
				className="status-history-input"
				type="range"
				min={0}
				max={slots.length - 1}
				value={index}
				aria-label={`${t.inspect} ${title}`}
				aria-valuetext={`${date} · ${summary}`}
				aria-describedby={selected !== null ? tooltipId : undefined}
				onChange={(e) => setSelected(Number(e.target.value))}
				onFocus={() => {
					focused.current = true;
					setSelected(slots.length - 1);
				}}
				onBlur={() => {
					focused.current = false;
					setSelected(null);
				}}
			/>
			{selected !== null && (
				<div
					id={tooltipId}
					className="status-history-tooltip"
					role="tooltip"
					style={
						{
							"--position": `${((index + 0.5) / slots.length) * 100}%`,
						} as CSSProperties
					}
				>
					<span>
						<time dateTime={new Date(slot.time).toISOString()}>{date}</time>
					</span>
					<strong>{summary}</strong>
				</div>
			)}
		</div>
	);
}

function ServiceRow({
	site,
	service,
	now,
	hours,
	locale,
	timeZone,
}: {
	site: StatusSite;
	service: StatusService;
	now: number;
	hours: number;
	locale: Locale;
	timeZone: string;
}) {
	const t = statusCopy[locale];
	const [expanded, setExpanded] = useState(false);
	const detailId = useId();
	const status = currentStatus(service.latest, now);
	const totals = sampleTotals(service.history);
	const latest = service.latest;
	const reason = latest?.error
		? t.reasons[latest.error as keyof typeof t.reasons]
		: null;
	const detailRows: [string, ReactNode][] = [
		[
			t.endpoint,
			<a key="ep" href={service.endpoint} target="_blank" rel="noreferrer">
				{service.endpoint}
				<Icon name="arrow" />
			</a>,
		],
		[
			t.checkedAt,
			latest ? (
				<time key="at" dateTime={new Date(latest.checkedAt).toISOString()}>
					{formatStatusTime(latest.checkedAt, locale, timeZone, true)}
				</time>
			) : (
				t.awaiting
			),
		],
		[
			t.result,
			latest?.httpStatus ? `HTTP ${latest.httpStatus}` : t.notAvailable,
		],
		[t.version, latest?.version ?? t.notAvailable],
	];
	return (
		<article className="status-service" data-service={site.id}>
			<div className="status-service-main">
				<a
					className="status-service-identity"
					href={site.website}
					target="_blank"
					rel="noreferrer"
				>
					<Logo project={site.project} size={44} />
					<span>
						<h3>
							{site.title}
							<Icon name="arrow" />
						</h3>
						<span className="status-host">
							{new URL(service.endpoint).hostname}
						</span>
					</span>
				</a>
				<div className="status-service-history">
					<StatusHistory
						service={service}
						title={site.title}
						now={now}
						hours={hours}
						locale={locale}
						timeZone={timeZone}
					/>
					<div className="status-history-meta">
						<span>
							<strong>{percentage(totals.percentage)}</strong>{" "}
							{t.checksPassed.replace(/ · (?:7 days|最近 7 天)/, "")}
						</span>
						<span>
							{latest?.latencyMs == null
								? "—"
								: `${Math.round(latest.latencyMs)} ms`}
						</span>
					</div>
				</div>
				<button
					type="button"
					className={`status-service-state status-${status}`}
					aria-expanded={expanded}
					aria-controls={detailId}
					aria-label={`${site.title}: ${t[status]}. ${t.latest}`}
					onClick={() => setExpanded(!expanded)}
				>
					<span className="status-dot" aria-hidden="true" />
					<span>{t[status]}</span>
					<Icon name="chevron" />
				</button>
			</div>
			{expanded && (
				<div id={detailId} className="status-service-detail">
					{reason && (
						<p
							className={`status-detail-reason status-${latest?.status ?? "unknown"}`}
						>
							<Icon name="info" />
							{reason}
						</p>
					)}
					<dl>
						{detailRows.map(([term, value]) => (
							<div key={term}>
								<dt>{term}</dt>
								<dd>{value}</dd>
							</div>
						))}
					</dl>
				</div>
			)}
		</article>
	);
}

export function StatusPage({
	projects,
	locale,
	theme,
	timeZonePreference,
	onTimeZone,
	query,
	searchRef,
	onQuery,
	onProject,
}: {
	projects: Project[];
	locale: Locale;
	theme: Theme;
	timeZonePreference: string;
	onTimeZone: (timeZone: string) => void;
	query: string;
	searchRef: RefObject<HTMLInputElement | null>;
	onQuery: (query: string) => void;
	onProject: (id: string) => void;
}) {
	const t = statusCopy[locale];
	const [snapshot, setSnapshot] = useState<StatusSnapshot | null>(null);
	const [error, setError] = useState(false);
	const [refreshing, setRefreshing] = useState(false);
	const refresh = useRef<(() => Promise<void>) | null>(null);
	const [now, setNow] = useState(Date.now);
	const [filter, setFilter] = useState<"all" | "attention">("all");
	const [hours, setHours] = useState(168);
	const browserTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
	const timeZone =
		timeZonePreference === "local" ? browserTimeZone : timeZonePreference;
	const timeZones = useMemo(
		() =>
			[
				...new Set([
					browserTimeZone,
					timeZone,
					...Intl.supportedValuesOf("timeZone"),
				]),
			]
				.filter((z) => z !== "UTC")
				.sort(),
		[browserTimeZone, timeZone],
	);

	useEffect(() => {
		const controller = new AbortController();
		let pending = false;
		async function update() {
			if (pending) return;
			pending = true;
			setRefreshing(true);
			try {
				const res = await fetch("/api/status", {
					signal: AbortSignal.any([
						controller.signal,
						AbortSignal.timeout(15_000),
					]),
					cache: "no-cache",
				});
				if (!res.ok) throw new Error("Status feed unavailable");
				const next = parseStatusSnapshot(await res.json());
				if (!controller.signal.aborted) {
					setSnapshot(next);
					setError(false);
					setNow(Date.now());
				}
			} catch {
				if (!controller.signal.aborted) setError(true);
			} finally {
				pending = false;
				if (!controller.signal.aborted) setRefreshing(false);
			}
		}
		refresh.current = update;
		void update();
		const timer = setInterval(() => {
			setNow(Date.now());
			if (!document.hidden) void update();
		}, 60_000);
		const resume = () => {
			if (!document.hidden) void update();
		};
		document.addEventListener("visibilitychange", resume);
		return () => {
			refresh.current = null;
			controller.abort();
			clearInterval(timer);
			document.removeEventListener("visibilitychange", resume);
		};
	}, []);

	const unmonitored = projects.filter((p) => !p.archived && !healthEndpoint(p));
	const services = statusSites(projects).map((site) => {
		const service = snapshot?.services.find(
			(s) => s.id === site.id && s.endpoint === site.endpoint,
		) ?? { id: site.id, endpoint: site.endpoint, latest: null, history: [] };
		return { site, service, status: currentStatus(service.latest, now) };
	});
	const counts: Record<DisplayStatus, number> = {
		operational: 0,
		degraded: 0,
		down: 0,
		unconfigured: 0,
		unknown: 0,
	};
	for (const { status } of services) counts[status]++;
	const measured = sampleTotals(services.flatMap((s) => s.service.history));
	const latestTime = Math.max(
		0,
		...services.map((s) => s.service.latest?.checkedAt ?? 0),
	);
	const latencies = services
		.flatMap(({ service, status }) =>
			status !== "unknown" && service.latest?.latencyMs != null
				? [service.latest.latencyMs]
				: [],
		)
		.sort((a, b) => a - b);
	const median = latencies.length
		? ((latencies[Math.floor(latencies.length / 2)] ?? 0) +
				(latencies[Math.floor((latencies.length - 1) / 2)] ?? 0)) /
			2
		: null;
	const hasAttention = counts.down + counts.degraded + counts.unconfigured > 0;
	const hasUnknown = counts.unknown > 0 || services.length === 0;
	const summaryKey = error
		? "error"
		: !latestTime
			? "waiting"
			: hasAttention
				? "attention"
				: hasUnknown
					? "stale"
					: "ok";
	const summary = (
		{
			error: ["unknown", "clock", t.errorTitle, t.errorDescription],
			waiting: ["unknown", "clock", t.waitingTitle, t.waitingDescription],
			attention: [
				"degraded",
				"activity",
				t.attentionTitle,
				t.attentionDescription,
			],
			stale: ["unknown", "clock", t.staleTitle, t.staleDescription],
			ok: ["operational", "check", t.allGood, t.allGoodDescription],
		} as const
	)[summaryKey];
	const [summaryStatus, summaryIcon, heading, description] = summary;
	const q = query.trim().toLocaleLowerCase();
	const visible = services.filter(
		({ site, status }) =>
			(filter === "all" || status !== "operational") &&
			`${site.title} ${site.website} ${site.project.description[locale]}`
				.toLocaleLowerCase()
				.includes(q),
	);
	const metrics: [string, ReactNode, string][] = [
		[
			t.responding,
			<>
				{latestTime ? counts.operational : "—"}
				<span className="status-metric-denominator"> / {services.length}</span>
			</>,
			t.endpoints,
		],
		[
			t.checksPassed,
			percentage(measured.percentage),
			`${measured.total.toLocaleString(locale)} ${t.observations}`,
		],
		[
			t.response,
			<>
				{median === null ? "—" : Math.round(median)}
				<span className="status-metric-unit"> ms</span>
			</>,
			t.responseNote,
		],
	];

	return (
		<main id="main-content" className="shell status-page">
			<PageHero
				page="status"
				theme={theme}
				locale={locale}
				className="status-intro"
				headingId="status-title"
				eyebrow={t.eyebrow}
				first={t.heroFirst}
				second={t.heroSecond}
				description={t.description}
			>
				<div className="status-timezone">
					<label htmlFor="status-timezone">
						<Icon name="clock" />
						{t.timeZone}
					</label>
					<select
						className="control-select status-timezone-control"
						id="status-timezone"
						value={timeZonePreference}
						onChange={(e) => onTimeZone(e.target.value)}
					>
						<option value="local">
							{t.localTime} · {browserTimeZone.replaceAll("_", " ")}
						</option>
						<option value="UTC">UTC</option>
						<optgroup label={t.allTimeZones}>
							{timeZones.map((zone) => (
								<option key={zone} value={zone}>
									{zone.replaceAll("_", " ")}
								</option>
							))}
						</optgroup>
					</select>
				</div>
				{snapshot && (
					<p className="hero-observation-note">
						{snapshot.mode === "demo" ? t.demo : t.live} · {t.cadence} ·{" "}
						{t.retention}
					</p>
				)}
			</PageHero>

			{snapshot?.mode === "demo" && (
				<p className="status-demo">
					<Icon name="info" />
					<strong>{t.demo}</strong>
					<span>{t.demoDescription}</span>
				</p>
			)}

			<section
				className={`status-overview status-${summaryStatus}`}
				aria-label={heading}
			>
				<div className="status-summary">
					<div className="status-summary-icon">
						<Icon name={summaryIcon} />
					</div>
					<div>
						<h2>{heading}</h2>
						<p>{description}</p>
					</div>
					<span className="status-summary-stamp" aria-hidden="true">
						HEXLY / SYSTEMS
					</span>
				</div>
				<div className="status-metrics">
					{metrics.map(([label, value, note]) => (
						<div key={label}>
							<span className="status-metric-label">{label}</span>
							<strong>{value}</strong>
							<span>{note}</span>
						</div>
					))}
				</div>
			</section>

			<section className="status-collection" aria-labelledby="services-title">
				<div className="status-section-heading">
					<div>
						<div className="collection-title-row">
							<h2 id="services-title">{t.systems}</h2>
							<span className="count-badge">{services.length}</span>
						</div>
						<p>{t.systemsDescription}</p>
					</div>
					<div className="status-update">
						<span className={`status-update-dot status-${summaryStatus}`} />
						<span>
							{latestTime ? (
								<>
									{t.updated}{" "}
									<time dateTime={new Date(latestTime).toISOString()}>
										{formatStatusTime(latestTime, locale, timeZone, true)}
									</time>
								</>
							) : (
								t.awaiting
							)}
						</span>
						<button
							type="button"
							className={`icon-button ${refreshing ? "status-refreshing" : ""}`}
							disabled={refreshing}
							aria-label={refreshing ? t.refreshing : t.refresh}
							title={t.refresh}
							onClick={() => void refresh.current?.()}
						>
							<Icon name="refresh" />
						</button>
					</div>
				</div>
				<div className="status-toolbar">
					<fieldset className="status-filters" aria-label={t.systems}>
						{(
							[
								["all", t.all, services.length],
								[
									"attention",
									t.attention,
									services.length - counts.operational,
								],
							] as const
						).map(([key, label, count]) => (
							<button
								key={key}
								type="button"
								aria-pressed={filter === key}
								onClick={() => setFilter(key)}
							>
								{label}
								<span>{count}</span>
							</button>
						))}
					</fieldset>
					<SearchField
						value={query}
						onChange={onQuery}
						locale={locale}
						inputRef={searchRef}
					/>
				</div>
				<div className="status-history-heading">
					<div className="status-legend">
						{(["operational", "degraded", "down", "unknown"] as const).map(
							(state) => (
								<span key={state}>
									<i className={`status-legend-key status-${state}`} />
									{t[state]}
								</span>
							),
						)}
					</div>
					<fieldset className="status-period" aria-label={t.history}>
						{(
							[
								[24, t.day],
								[168, t.week],
							] as const
						).map(([h, label]) => (
							<button
								key={h}
								type="button"
								aria-pressed={hours === h}
								onClick={() => setHours(h)}
							>
								{label}
							</button>
						))}
					</fieldset>
				</div>
				<div className="status-service-list">
					{visible.map(({ site, service }) => (
						<ServiceRow
							key={site.id}
							site={site}
							service={service}
							now={now}
							hours={hours}
							locale={locale}
							timeZone={timeZone}
						/>
					))}
					{visible.length === 0 && (
						<div className="status-empty">
							<Icon name="search" />
							<p>{t.noResults}</p>
							<button
								type="button"
								className="text-button"
								onClick={() => {
									onQuery("");
									setFilter("all");
								}}
							>
								{t.clear}
								<Icon name="right" />
							</button>
						</div>
					)}
				</div>
				<div className="status-timeline-labels">
					<span>
						{formatStatusTime(now - hours * 3_600_000, locale, timeZone)}
					</span>
					<span>{t.hourLegend}</span>
					<span>{t.now}</span>
				</div>
			</section>

			{unmonitored.length > 0 && (
				<details className="status-coverage">
					<summary>
						<span className="status-coverage-icon">
							<Icon name="folder" />
						</span>
						<span>
							<strong>
								{t.coverage}
								<span className="count-badge">{unmonitored.length}</span>
							</strong>
							<span>{t.coverageDescription}</span>
						</span>
						<Icon name="chevron" />
					</summary>
					<div className="status-coverage-content">
						<p>{t.coverageNote}</p>
						<div>
							{unmonitored.map((p) => (
								<a
									key={p.id}
									href={`/projects/${p.id}`}
									onClick={plainClick(() => onProject(p.id))}
								>
									<Logo project={p} size={24} />
									<span>{p.title}</span>
									<Icon name="arrow" />
								</a>
							))}
						</div>
					</div>
				</details>
			)}
			<aside className="status-method">
				<div>
					<span className="eyebrow">
						<Icon name="info" />
						{t.methodTitle}
					</span>
					<p>{t.method}</p>
				</div>
				<div>
					<p>{t.methodDetail}</p>
					<p>{t.methodScope}</p>
				</div>
			</aside>
		</main>
	);
}
