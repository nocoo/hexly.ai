import { type CSSProperties, useEffect, useRef, useState } from "react";

import { copy } from "../data/copy";
import { assetUrl } from "../model/assets";
import type {
	Locale,
	Project,
	ProjectScreenshot,
	ProjectVideo,
} from "../model/project";
import { Icon } from "./Icon";
import { plainClick } from "./ui";
import "../styles/project-screenshots.css";

const duration = (seconds: number) =>
	`${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

function VideoPlayer({
	video,
	locale,
}: {
	video: ProjectVideo;
	locale: Locale;
}) {
	const [started, setStarted] = useState(false);
	const [failed, setFailed] = useState(false);
	const t = copy[locale];
	const defaultCaption = video.captionsBurnedIn
		? undefined
		: (video.captions?.find((c) => c.language.split("-")[0] === locale) ??
			video.captions?.[0]);
	return (
		<figure className="project-film" id={`video-${video.id}`}>
			<div className="project-video-stage">
				{started ? (
					// biome-ignore lint/a11y/useMediaCaption: Actual caption tracks are rendered from the project manifest below.
					<video
						controls
						autoPlay
						playsInline
						preload="metadata"
						crossOrigin="anonymous"
						poster={assetUrl(video.poster)}
						src={assetUrl(video.src)}
						aria-label={video.title[locale]}
						onError={() => setFailed(true)}
					>
						{video.captions?.map((track) => (
							<track
								key={track.src}
								kind="captions"
								src={assetUrl(track.src)}
								srcLang={track.language}
								label={track.label}
								default={track === defaultCaption}
							/>
						))}
					</video>
				) : (
					<button
						className="project-video-poster"
						type="button"
						onClick={() => setStarted(true)}
					>
						<span className="sr-only">
							{`${t.playVideo}: ${video.title[locale]}`}
						</span>
						<img
							crossOrigin="anonymous"
							src={assetUrl(video.poster)}
							alt=""
							width={1920}
							height={1080}
							loading="lazy"
							decoding="async"
							aria-hidden="true"
						/>
						<span className="project-video-play" aria-hidden="true">
							<Icon name="play" />
							<span>{t.playVideo}</span>
						</span>
						<span className="project-video-duration" aria-hidden="true">
							{duration(video.durationSeconds)}
						</span>
					</button>
				)}
			</div>
			<figcaption>
				<strong>{video.title[locale]}</strong>
				<span className="mono">
					{video.language.toUpperCase()} · {duration(video.durationSeconds)}
				</span>
			</figcaption>
			{failed && (
				<p className="project-video-error" role="alert">
					{t.videoFailed}{" "}
					<a href={assetUrl(video.src)} target="_blank" rel="noreferrer">
						{t.openVideo} ↗
					</a>
				</p>
			)}
		</figure>
	);
}

function ScreenshotLightbox({
	screenshots,
	projectTitle,
	locale,
	initialIndex,
	onDismiss,
}: {
	screenshots: ProjectScreenshot[];
	projectTitle: string;
	locale: Locale;
	initialIndex: number;
	onDismiss: () => void;
}) {
	const [index, setIndex] = useState(initialIndex);
	const [failedSrc, setFailedSrc] = useState<string>();
	const dialogRef = useRef<HTMLDialogElement>(null);
	const closeRef = useRef<HTMLButtonElement>(null);
	const thumbnailsRef = useRef<HTMLElement>(null);
	const t = copy[locale];
	const shot = screenshots[index];
	const multiple = screenshots.length > 1;
	const move = (offset: number) =>
		setIndex((cur) => (cur + offset + screenshots.length) % screenshots.length);

	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;
		const trigger = document.activeElement;
		dialog.showModal();
		closeRef.current?.focus({ preventScroll: true });
		return () => {
			dialog.close();
			if (trigger instanceof HTMLElement && trigger.isConnected)
				trigger.focus({ preventScroll: true });
		};
	}, []);

	useEffect(() => {
		const rail = thumbnailsRef.current;
		const current = rail?.querySelectorAll<HTMLButtonElement>("button")[index];
		if (!rail || !current) return;
		rail.scrollTo({
			left: current.offsetLeft - rail.clientWidth / 2 + current.clientWidth / 2,
			behavior: "auto",
		});
	}, [index]);

	if (!shot) return null;
	return (
		<dialog
			ref={dialogRef}
			className="screenshot-lightbox"
			aria-labelledby="screenshot-preview-title"
			aria-describedby="screenshot-preview-caption"
			onCancel={(e) => {
				e.preventDefault();
				onDismiss();
			}}
			onClick={(e) => {
				if (e.target === e.currentTarget) onDismiss();
			}}
			onKeyDown={(e) => {
				e.stopPropagation();
				if (e.key === "Tab") {
					const controls = e.currentTarget.querySelectorAll<HTMLElement>(
						"a[href], button:not([disabled])",
					);
					const [first, last] = [controls[0], controls[controls.length - 1]];
					if (e.shiftKey && document.activeElement === first) {
						e.preventDefault();
						last?.focus();
					} else if (!e.shiftKey && document.activeElement === last) {
						e.preventDefault();
						first?.focus();
					}
					return;
				}
				if (
					e.altKey ||
					e.ctrlKey ||
					e.metaKey ||
					e.shiftKey ||
					!multiple ||
					!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)
				)
					return;
				e.preventDefault();
				if (e.key === "Home") setIndex(0);
				else if (e.key === "End") setIndex(screenshots.length - 1);
				else move(e.key === "ArrowLeft" ? -1 : 1);
			}}
		>
			<header className="screenshot-lightbox-heading">
				<div>
					<p className="eyebrow">{t.screenshots}</p>
					<h2 id="screenshot-preview-title">{projectTitle}</h2>
				</div>
				<div className="screenshot-lightbox-actions">
					<a href={assetUrl(shot.src)} target="_blank" rel="noreferrer">
						<span>{t.openOriginal}</span>
						<Icon name="arrow" />
					</a>
					<button
						ref={closeRef}
						type="button"
						className="icon-button"
						aria-label={t.closePreview}
						onClick={onDismiss}
					>
						<Icon name="close" />
					</button>
				</div>
			</header>
			<div className="screenshot-lightbox-stage" data-multiple={multiple}>
				{multiple && (
					<button
						type="button"
						className="icon-button screenshot-step"
						aria-label={t.previousImage}
						aria-keyshortcuts="ArrowLeft"
						onClick={() => move(-1)}
					>
						<Icon name="left" />
					</button>
				)}
				<div className="screenshot-focus">
					{failedSrc === shot.src ? (
						<p role="alert">{t.imageFailed}</p>
					) : (
						<img
							key={shot.id}
							crossOrigin="anonymous"
							src={assetUrl(shot.src)}
							alt={shot.alt[locale]}
							width={shot.width}
							height={shot.height}
							decoding="async"
							onError={() => setFailedSrc(shot.src)}
						/>
					)}
				</div>
				{multiple && (
					<button
						type="button"
						className="icon-button screenshot-step"
						aria-label={t.nextImage}
						aria-keyshortcuts="ArrowRight"
						onClick={() => move(1)}
					>
						<Icon name="right" />
					</button>
				)}
			</div>
			<footer className="screenshot-lightbox-footer">
				<div
					className="screenshot-lightbox-caption"
					id="screenshot-preview-caption"
					aria-live="polite"
					aria-atomic="true"
				>
					<span className="mono">
						{String(index + 1).padStart(2, "0")} /{" "}
						{String(screenshots.length).padStart(2, "0")}
					</span>
					<p>{shot.alt[locale]}</p>
				</div>
				{multiple && (
					<>
						<nav
							ref={thumbnailsRef}
							className="screenshot-thumbnails"
							aria-label={t.previewNavigation}
						>
							{screenshots.map((item, pos) => (
								<button
									key={item.id}
									type="button"
									aria-label={`${pos + 1}. ${item.alt[locale]}`}
									aria-current={index === pos ? "true" : undefined}
									onClick={() => setIndex(pos)}
								>
									<img
										crossOrigin="anonymous"
										src={assetUrl(item.thumbnail ?? item.preview ?? item.src)}
										alt=""
										width={item.width}
										height={item.height}
										decoding="async"
									/>
								</button>
							))}
						</nav>
						<p className="screenshot-keyboard-hint mono">{t.previewKeyboard}</p>
					</>
				)}
			</footer>
		</dialog>
	);
}

export function ProjectMedia({
	project,
	locale,
	anchor,
	visible,
}: {
	project: Project;
	locale: Locale;
	anchor?: string;
	visible: boolean;
}) {
	const mediaRef = useRef<HTMLElement>(null);
	const videos = project.media?.videos ?? [];
	const screenshots = project.media?.screenshots ?? [];
	const requested = videos.find((v) => `video-${v.id}` === anchor);
	const [selection, setSelection] = useState(videos[0]?.id);
	const [opened, setOpened] = useState<number | null>(null);
	useEffect(() => {
		if (requested) setSelection(requested.id);
	}, [requested]);
	useEffect(() => {
		if (!visible)
			for (const video of mediaRef.current?.querySelectorAll("video") ?? [])
				video.pause();
	}, [visible]);
	if (!videos.length && !screenshots.length) return null;
	const active =
		requested ?? videos.find((v) => v.id === selection) ?? videos[0];
	const t = copy[locale];
	return (
		<section
			ref={mediaRef}
			className="project-media"
			id="media"
			aria-labelledby="project-media-title"
		>
			<div className="detail-section-heading">
				<div>
					<h2 id="project-media-title">{t.projectMedia}</h2>
					<p>{t.projectMediaDescription}</p>
				</div>
			</div>
			{active && <VideoPlayer key={active.id} video={active} locale={locale} />}
			{videos.length > 1 && (
				<nav className="project-video-list" aria-label={t.videoList}>
					{videos.map((v) => (
						<a
							key={v.id}
							href={`#video-${v.id}`}
							aria-current={active?.id === v.id ? "true" : undefined}
						>
							<img
								crossOrigin="anonymous"
								src={assetUrl(v.poster)}
								alt=""
								width={320}
								height={180}
								loading="lazy"
								decoding="async"
							/>
							<span>
								<strong>{v.title[locale]}</strong>
								<span className="mono">{duration(v.durationSeconds)}</span>
							</span>
						</a>
					))}
				</nav>
			)}
			{screenshots.length > 0 && (
				<section className="project-screenshots" aria-label={t.screenshots}>
					<div className="screenshot-gallery-heading">
						<h3>
							{t.screenshots}
							<span className="mono">
								{String(screenshots.length).padStart(2, "0")}
							</span>
						</h3>
						<p>{t.previewHint}</p>
					</div>
					<div
						className="screenshot-gallery"
						style={
							{
								"--screenshot-columns": Math.min(screenshots.length, 3),
							} as CSSProperties
						}
					>
						{screenshots.map((shot, i) => (
							<figure key={shot.id}>
								<a
									className="screenshot-card"
									href={assetUrl(shot.src)}
									target="_blank"
									rel="noreferrer"
									aria-haspopup="dialog"
									onClick={plainClick(() => setOpened(i))}
								>
									<img
										crossOrigin="anonymous"
										src={assetUrl(shot.preview ?? shot.src)}
										alt={shot.alt[locale]}
										width={shot.width}
										height={shot.height}
										loading="lazy"
										decoding="async"
									/>
									<span className="screenshot-expand" aria-hidden="true">
										<Icon name="expand" />
									</span>
								</a>
								<figcaption>
									<span className="mono">{String(i + 1).padStart(2, "0")}</span>
									<span>{shot.alt[locale]}</span>
								</figcaption>
							</figure>
						))}
					</div>
					{opened !== null && (
						<ScreenshotLightbox
							screenshots={screenshots}
							projectTitle={project.title}
							locale={locale}
							initialIndex={opened}
							onDismiss={() => setOpened(null)}
						/>
					)}
				</section>
			)}
		</section>
	);
}
