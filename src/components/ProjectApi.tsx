import { useEffect, useState } from "react";
import { assetUrl } from "../model/assets";
import type { Locale, Project } from "../model/project";
import {
	type ProjectApi as ApiResult,
	projectApiPath,
	projectApiPrompt,
} from "../model/project-api";
import { siteOrigin } from "../model/routes";
import { CopyButton } from "./CopyButton";
import { bi } from "./ui";
import "../styles/project-api.css";

const bgLabels = {
	transparent: ["Transparent", "透明"],
	opaque: ["Opaque", "带背景"],
	original: ["Original background", "保留原底"],
} as const;

export function ProjectApi({
	project,
	locale,
}: {
	project: Project;
	locale: Locale;
}) {
	const [result, setResult] = useState<ApiResult>();
	const [failed, setFailed] = useState(false);
	const [attempt, setAttempt] = useState(0);
	const path = projectApiPath(project);
	const endpoint = `${siteOrigin}${path}`;
	const prompt = projectApiPrompt(project, locale);

	useEffect(() => {
		const controller = new AbortController();
		setFailed(false);
		setResult(undefined);
		void fetch(path, {
			signal: controller.signal,
			cache: attempt > 0 ? "reload" : "default",
		})
			.then(async (res) => {
				if (!res.ok) throw new Error(`HTTP ${res.status}`);
				const data: ApiResult = await res.json();
				if (
					data.schemaVersion !== 1 ||
					data.repo.toLowerCase() !== project.repo.toLowerCase() ||
					data.github.toLowerCase() !== project.repository.toLowerCase()
				)
					throw new Error("Unexpected project response");
				if (!controller.signal.aborted) setResult(data);
			})
			.catch(() => {
				if (!controller.signal.aborted) setFailed(true);
			});
		return () => controller.abort();
	}, [path, project.repo, project.repository, attempt]);

	return (
		<section
			id="api"
			className="project-api"
			aria-labelledby="project-api-title"
		>
			<div className="detail-section-heading">
				<div>
					<h2 id="project-api-title">
						{bi(locale, "API integration", "API 集成")}
					</h2>
					<p>
						{bi(
							locale,
							"Connect project details and logos by GitHub owner/repository. One project per request, no key, cached for one hour.",
							"用 GitHub 用户名与仓库名连接项目资料及 Logo。单项目查询，无需密钥，缓存一小时。",
						)}
					</p>
				</div>
				<CopyButton
					text={prompt}
					locale={locale}
					label={bi(locale, "Copy integration prompt", "复制集成 Prompt")}
				/>
			</div>
			<div className="api-request">
				<code>
					GET{" "}
					<a href={path} target="_blank" rel="noreferrer">
						{endpoint}
					</a>
				</code>
				<CopyButton
					text={`curl --fail '${endpoint}'`}
					locale={locale}
					label={bi(locale, "Copy request", "复制请求")}
				/>
			</div>
			{!result && (
				<p role="status">
					{failed
						? bi(
								locale,
								"The API is temporarily unavailable. Please retry.",
								"API 暂时不可用，请重试。",
							)
						: bi(locale, "Requesting the project API…", "正在请求项目 API…")}
				</p>
			)}
			{failed && (
				<button
					type="button"
					className="button button-secondary"
					onClick={() => setAttempt(attempt + 1)}
				>
					{bi(locale, "Retry", "重试")}
				</button>
			)}
			{result && (
				<>
					<section
						className="api-preview"
						aria-label={bi(locale, "API response preview", "API 返回预览")}
					>
						<img
							src={assetUrl(result.icons.small)}
							width={48}
							height={48}
							alt=""
						/>
						<div>
							<strong>{result.title}</strong>
							<p>{result.description[locale]}</p>
							<a href={result.github} target="_blank" rel="noreferrer">
								{result.github}
							</a>
						</div>
					</section>
					<details className="api-logos">
						<summary>
							{bi(locale, "Logo sizes and usage", "Logo 尺寸与用途")} ·{" "}
							{result.logos.length}
						</summary>
						<p>
							{bi(
								locale,
								"Transparent project marks suit navigation, sidebars and favicons. Background artwork suits READMEs, cards and promotional displays. Campaign artwork does not automatically replace the product identity. Original backgrounds are not guaranteed transparent.",
								"透明原标用于导航、侧栏和 favicon；带背景素材用于 README、卡片和宣传展示。Hexly 宣发图不自动替代产品原标。“保留原底”不保证透明。",
							)}
						</p>
						<div className="api-logo-grid">
							{result.logos.map((logo) => (
								<a
									key={logo.id}
									href={assetUrl(logo.url)}
									target="_blank"
									rel="noreferrer"
									className="api-logo-variant"
								>
									<img
										src={assetUrl(logo.url)}
										width={64}
										height={64}
										alt={`${result.title} ${logo.id}`}
										loading="lazy"
									/>
									<span>
										<strong>
											{logo.width} × {logo.height} · {logo.format.toUpperCase()}
										</strong>
										<span>
											{bgLabels[logo.background][locale === "zh" ? 1 : 0]} ·{" "}
											{logo.theme}
										</span>
										<span>
											{logo.role === "project-identity"
												? bi(locale, "Project identity", "产品原标")
												: bi(locale, "Hexly campaign", "Hexly 宣发")}
										</span>
									</span>
								</a>
							))}
						</div>
					</details>
					<details>
						<summary>
							{bi(locale, "View JSON response", "查看 JSON 返回")}
						</summary>
						<textarea
							className="agent-instructions"
							readOnly
							rows={14}
							aria-label={bi(locale, "JSON response content", "JSON 返回内容")}
							value={JSON.stringify(result, null, 2)}
						/>
					</details>
				</>
			)}
			<details>
				<summary>
					{bi(locale, "Read integration prompt", "阅读集成 Prompt")}
				</summary>
				<textarea
					className="agent-instructions"
					lang="en"
					readOnly
					rows={14}
					aria-label={bi(
						locale,
						"Integration prompt content",
						"集成 Prompt 内容",
					)}
					value={prompt}
				/>
			</details>
		</section>
	);
}
