/// <reference types="vite/client" />
import routes from "../data/asset-routes.json" with { type: "json" };
import storage from "../data/media-storage.json" with { type: "json" };

const aliases: Record<string, string> = routes;
const sharedBrandFiles: Record<string, string> = {
	"geist-mono-ofl.txt": "brands/arena/v1.0.0/geist-mono-ofl.txt",
	"geist-mono.woff2": "shared/site/v1.0.0/geist-mono-684ad5b531f8.woff2",
	"hexly-mark.svg": "brands/arena/v1.0.0/hexly-mark.svg",
	"space-grotesk-ofl.txt": "brands/arena/v1.0.0/space-grotesk-ofl.txt",
	"space-grotesk.woff2": "shared/site/v1.0.0/space-grotesk-0640890476fc.woff2",
};

export const localMaterials = () =>
	import.meta.env?.DEV &&
	import.meta.env.MODE === "development" &&
	import.meta.env.VITE_LOCAL_MATERIALS === "1";

export function defaultAssetKey(path: string): string | null {
	const pack = path.match(
		/^\/(textures|icons)\/([a-z0-9-]+)\/v(\d+\.\d+\.\d+)\/([a-zA-Z0-9][a-zA-Z0-9._-]*)$/,
	);
	if (pack) return `projects/${pack[2]}/${pack[1]}/v${pack[3]}/${pack[4]}`;
	const brand = path.match(/^\/brands\/[^/]+\/v\d+\.\d+\.\d+\/(.+)$/);
	if (brand) return sharedBrandFiles[brand[1] ?? ""] ?? path.slice(1);
	return /^\/(?:logos\/family\/|video-kit\/\d+\.\d+\.\d+\/)/.test(path)
		? path.slice(1)
		: null;
}

/** Catalogue/manifests retain canonical identity paths; delivery has its own origin. */
export function assetKeyForPath(path: string): string | null {
	if (
		!/^\/[a-zA-Z0-9/_.-]+$/.test(path) ||
		path.split("/").includes("..") ||
		!/\.[a-zA-Z0-9]+$/.test(path) ||
		/\.(html|js|css)$/.test(path)
	)
		return null;
	return aliases[path] ?? defaultAssetKey(path);
}

export const cdnImage = (original: string, display: string) =>
	original.endsWith(".svg") ? original : display;

export function assetUrl(value: string, local = localMaterials()): string {
	if (local && value.startsWith(`${storage.origin}/`)) {
		const remote = value.slice(storage.origin.length + 1);
		const key = remote.split(/[?#]/)[0] ?? "";
		const path =
			Object.keys(aliases).find((p) => aliases[p] === key) ??
			`/${key.replace(/^projects\/([^/]+)\/(textures|icons)\//, "$2/$1/")}`;
		if (assetKeyForPath(path) === key)
			return `${path}${remote.slice(key.length)}`;
	}
	const relative = value.startsWith("https://hexly.ai/")
		? value.slice("https://hexly.ai".length)
		: value;
	const path = relative.split(/[?#]/)[0] ?? "";
	const key = assetKeyForPath(path);
	if (key && local) return relative;
	return key ? `${storage.origin}/${key}${relative.slice(path.length)}` : value;
}
