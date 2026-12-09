import { assetUrl } from "./model/assets";

async function downloadAsset(url: string, filename?: string) {
	const resource = new URL(url);
	// Keep explicit downloads separate from Chromium's reserved favicon request.
	resource.searchParams.set("download", "1");
	const res = await fetch(resource, { signal: AbortSignal.timeout(120_000) });
	if (!res.ok) throw new Error(`HTTP ${res.status}`);
	const objectUrl = URL.createObjectURL(await res.blob());
	const a = document.createElement("a");
	a.href = objectUrl;
	a.download = filename || resource.pathname.split("/").pop() || "asset";
	a.hidden = true;
	document.body.append(a);
	a.click();
	a.remove();
	window.setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
}

// Browser-only enhancement for cross-origin CDN downloads; archived HTML/bytes stay untouched.
document.addEventListener("click", async (event) => {
	const link =
		event.target instanceof Element
			? event.target.closest("a[download]")
			: null;
	if (
		!(link instanceof HTMLAnchorElement) ||
		event.defaultPrevented ||
		event.button !== 0 ||
		event.metaKey ||
		event.ctrlKey ||
		event.shiftKey ||
		event.altKey
	)
		return;
	const original = new URL(link.href);
	const url = assetUrl(
		original.origin === location.origin
			? `${original.pathname}${original.search}`
			: original.href,
	);
	if (!url.startsWith("https://") || new URL(url).origin === location.origin)
		return;
	event.preventDefault();
	if (link.getAttribute("aria-busy") === "true") return;
	link.setAttribute("aria-busy", "true");
	if (link.nextElementSibling?.hasAttribute("data-download-error"))
		link.nextElementSibling.remove();
	try {
		await downloadAsset(url, link.download || undefined);
	} catch (error) {
		console.error("Asset download failed", error);
		const span = document.createElement("span");
		span.setAttribute("role", "status");
		span.setAttribute("data-download-error", "");
		span.textContent = document.documentElement.lang.startsWith("zh")
			? "下载失败，可打开原文件重试。 "
			: "Download failed. Open the file to retry. ";
		const fallback = document.createElement("a");
		fallback.href = url;
		fallback.target = "_blank";
		fallback.rel = "noreferrer";
		fallback.textContent = "↗";
		span.append(fallback);
		link.after(span);
	} finally {
		link.removeAttribute("aria-busy");
	}
});
