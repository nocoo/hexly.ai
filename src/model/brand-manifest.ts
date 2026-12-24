import { slugRe } from "./routes";

// Cross-field checks for public/{brands,textures}/schema-v*.json.
type Fields = Record<string, unknown>;
const obj = (v: unknown): Fields =>
	v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Fields) : {};
const text = (v: unknown): v is string =>
	typeof v === "string" && v.trim().length > 0;
const sha = (v: unknown) => typeof v === "string" && /^[a-f0-9]{64}$/.test(v);
const pos = (v: unknown) => Number.isInteger(v) && Number(v) > 0;
const within = (root: string, path: unknown) =>
	text(path) &&
	path.startsWith(`${root}/`) &&
	/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(path.slice(root.length + 1));
const validId = (id: Fields) =>
	text(id.path) &&
	/^\/(logos|brands)\//.test(id.path) &&
	sha(id.sha256) &&
	sha(id.rgbaSha256) &&
	pos(id.bytes) &&
	pos(id.width) &&
	pos(id.height);
const validFiles = (raw: unknown, root: string) => {
	const files = Array.isArray(raw) ? raw.map(obj) : [];
	const ok =
		files.length > 0 &&
		files.every(
			(f) =>
				within(root, f.path) && text(f.role) && pos(f.bytes) && sha(f.sha256),
		) &&
		new Set(files.map((f) => f.path)).size === files.length;
	return { files, ok };
};

export function brandManifestProblems(value: unknown): string[] {
	const m = obj(value);
	const problems: string[] = [];
	const root = `/brands/${m.project}/v${m.version}`;
	if (
		m.schemaVersion !== 2 ||
		m.method !== "archived-artwork" ||
		!text(m.project) ||
		!slugRe.test(m.project) ||
		!text(m.version) ||
		!/^\d+\.\d+\.\d+$/.test(m.version) ||
		m.root !== `https://hexly.ai${root}` ||
		m.canonical !== `https://hexly.ai/projects/${m.project}#brand`
	)
		problems.push("Invalid campaign manifest identity");
	const scope = obj(m.scope);
	if (
		scope.id !== "hexly-campaign" ||
		scope.productUIChanged !== false ||
		scope.officialIdentityRecolored !== false ||
		scope.campaignReplacesOfficialIdentity !== false ||
		!Array.isArray(scope.appliesTo) ||
		!scope.appliesTo.length ||
		!scope.appliesTo.every(text)
	)
		problems.push("Invalid Hexly-only color and identity scope");
	const { files, ok } = validFiles(m.files, root);
	if (!ok) problems.push("Invalid or duplicate versioned files");
	const official = obj(m.officialProjectIdentity);
	const campaign = obj(m.campaignInterpretation);
	for (const id of [official, campaign])
		if (
			!validId(id) ||
			!within(root, id.export) ||
			!files.some(
				(f) =>
					f.path === id.export &&
					f.sha256 === id.sha256 &&
					f.bytes === id.bytes,
			)
		)
			problems.push(
				"Identity must reference exact original bytes, pixel digest and an exported file",
			);
	if (
		official.role !== "official-project-identity" ||
		official.modified !== false ||
		campaign.role !== "hexly-campaign-interpretation" ||
		campaign.replacesOfficialIdentity !== false ||
		campaign.newGenerationCalls !== 0 ||
		!["gpt-image-2", "retained-original", "reference-adaptation"].includes(
			String(campaign.sourceMethod),
		) ||
		!["adopted", "review"].includes(String(campaign.sourceAdoptionStatus)) ||
		campaign.sameBytesAsOfficial !== (official.sha256 === campaign.sha256)
	)
		problems.push(
			"Official identity and campaign interpretation must remain separate and truthful",
		);
	const hero = obj(m.hero);
	const placement = obj(hero.placements);
	if (
		hero.method !== "authored-composition" ||
		hero.nativeGPTOutput !== false ||
		hero.crop !== false ||
		hero.recolor !== false ||
		!placement.wide ||
		!placement.square
	)
		problems.push("Hero must declare its actual authored composition method");
	return problems;
}

/** Texture-only versions reference the original identity; they never clone or replace it. */
export function textureManifestProblems(value: unknown): string[] {
	const m = obj(value);
	const problems: string[] = [];
	const root = `/textures/${m.project}/v${m.version}`;
	if (
		(m.schemaVersion !== 1 && m.schemaVersion !== 2) ||
		m.kind !== "hexly-project-texture" ||
		!text(m.project) ||
		!slugRe.test(m.project) ||
		!text(m.version) ||
		!/^\d+\.\d+\.\d+$/.test(m.version) ||
		m.root !== root ||
		m.canonical !== `https://hexly.ai/projects/${m.project}#texture`
	)
		problems.push("Invalid texture manifest identity");
	const scope = obj(m.scope);
	if (
		scope.id !== "hexly-campaign" ||
		scope.productUIChanged !== false ||
		scope.officialIdentityChanged !== false ||
		scope.officialIdentityRecolored !== false ||
		scope.campaignReplacesOfficialIdentity !== false
	)
		problems.push(
			"Texture must preserve the official identity and independent product UI",
		);
	const hasOriginal = m.officialProjectIdentity != null;
	const orig = obj(hasOriginal ? m.officialProjectIdentity : m.reviewCandidate);
	if (
		(hasOriginal
			? m.schemaVersion !== 1 ||
				m.reviewCandidate !== undefined ||
				orig.kind === "candidate"
			: m.officialProjectIdentity !== null ||
				m.schemaVersion !== 2 ||
				orig.kind !== "candidate") ||
		!validId(orig)
	)
		problems.push("Texture must retain original file and pixel hashes");
	const { files, ok } = validFiles(m.files, root);
	if (!ok) problems.push("Invalid or duplicate texture files");
	const gens = Array.isArray(m.generations) ? m.generations.map(obj) : [];
	if (
		gens.length !== 2 ||
		gens
			.map((g) => g.theme)
			.sort()
			.join(",") !== "dark,light" ||
		gens.some((g) => {
			const raw = obj(g.raw);
			const model = String(g.model);
			const gemini = model === "gemini-nano-banana-2.1";
			return (
				![
					"gpt-image-2.5-flare",
					"gpt-image-2.5-sunburst",
					"gemini-nano-banana-2.1",
				].includes(model) ||
				(gemini
					? g.provider !== "Google Gemini"
					: g.provider !== "Azure OpenAI" &&
						g.provider !==
							"local Magpie through installed system0-image-generation-gpt") ||
				!text(g.source) ||
				g.crop !== false ||
				g.recolor !== false ||
				!["delegated-agent", "owner"].includes(String(g.acceptance)) ||
				g.ownerReviewedExactBytes !== (g.acceptance === "owner") ||
				!(
					gemini
						? [
								`${root}/texture-${g.theme}.png`,
								`${root}/texture-${g.theme}.jpg`,
							]
						: [`${root}/texture-${g.theme}.png`]
				).includes(String(raw.path)) ||
				raw.width !== 1024 ||
				raw.height !== 1024 ||
				![
					raw.path,
					g.request,
					g.response,
					g.prompt,
					g.approval,
					`${root}/texture-${g.theme}.webp`,
					`${root}/texture-${g.theme}-320.webp`,
				].every((p) => files.some((f) => f.path === p)) ||
				!files.some(
					(f) =>
						f.path === raw.path &&
						f.sha256 === raw.sha256 &&
						f.bytes === raw.bytes,
				)
			);
		})
	)
		problems.push(
			"Two genuine, approved and uncropped theme generations are required",
		);
	return problems;
}
