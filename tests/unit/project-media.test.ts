import { describe, expect, it } from "bun:test";

import { readProjects } from "../../src/data/read-projects";
import { catalogueProblems, parseCatalogue } from "../../src/model/catalogue";
import type { Project } from "../../src/model/project";
import { screenshotFixture, videoFixture } from "../fixtures/project-media";

const base = readProjects().find((p) => p.id === "pew");
if (!base) throw new Error("Pew is required.");
const withMedia: Project = {
	...base,
	media: { videos: [videoFixture], screenshots: [screenshotFixture] },
};

describe("optional project media", () => {
	it("accepts valid media, safe origins, and portrait screenshots", () => {
		expect(
			parseCatalogue([
				base,
				{
					...withMedia,
					id: "media-fixture",
					brandKit: undefined,
					brandTexture: undefined,
					presentationIcon: undefined,
				},
			]),
		).toHaveLength(2);
		expect(catalogueProblems([{ ...base, media: {} }])).toEqual([]);
		expect(
			catalogueProblems([{ ...base, media: { videos: [], screenshots: [] } }]),
		).toEqual([]);
		for (const src of [
			"/recordings/clip.mp4",
			"https://h.no.mt/projects/clip.mp4?v=1",
		])
			expect(
				catalogueProblems([
					{
						...withMedia,
						media: { videos: [{ ...videoFixture, src, captions: undefined }] },
					},
				]),
			).toEqual([]);
		const shot = {
			...screenshotFixture,
			width: 900,
			height: 1800,
			preview: "/test-media/portrait.webp",
			thumbnail: "/test-media/portrait-thumb.webp",
			source: "docs/assets/pew/screenshots/portrait/v1.0.0.json",
		};
		expect(
			catalogueProblems([
				{ ...base, media: { screenshots: [shot] } } as Project,
			]),
		).toEqual([]);
	});

	it.each([
		{ id: undefined },
		{ id: 1 },
		{ id: "../bad" },
		{ title: { en: "", zh: "示例" } },
		{ title: { en: "Sample" } },
		{ durationSeconds: 0 },
		{ durationSeconds: Number.POSITIVE_INFINITY },
		{ language: "" },
		{ version: "" },
		{ source: "" },
		{ sha256: "bad" },
		{ captionsBurnedIn: "yes" },
		{ poster: "" },
		{ captions: {} },
		{ captions: [null] },
		{ captions: [{ src: "javascript:alert(1)", language: "en", label: "En" }] },
		{ captions: [{ src: "/c.vtt", language: "", label: "En" }] },
		{ captions: [{ src: "/c.vtt", language: "en", label: "" }] },
		...[
			"javascript:alert(1)",
			"http://h.no.mt/m.mp4",
			"https://unapproved.example/m.mp4",
			"https://media.hexly.ai/m.mp4",
			"https://h.no.mt.evil.example/m.mp4",
			"//h.no.mt/m.mp4",
			"https://h.no.mt@evil.example/m.mp4",
			"https://user:pass@h.no.mt/m.mp4",
			"https://h.no.mt/m.mp4#frag",
			"/\\evil.example/m.mp4",
			"/has space.mp4",
			"https://[invalid",
			undefined,
		].map((src) => ({ src })),
	])("rejects invalid video patch: %j", (patch) => {
		expect(
			catalogueProblems([
				{
					...withMedia,
					media: { videos: [{ ...videoFixture, ...patch }] },
				} as Project,
			]),
		).toContain("Invalid project videos: pew");
	});

	// Use a loop so bun:test does not unpack [] as 0 args and mistake (media) for a done callback.
	for (const media of [
		null,
		[],
		{ videos: {} },
		{ videos: [null] },
		{ videos: [videoFixture, videoFixture] },
		{ screenshots: {} },
		{ screenshots: [null] },
		{ screenshots: [screenshotFixture, screenshotFixture] },
		...[
			{ id: undefined },
			{ id: "BAD" },
			{ src: "https://other.example/a.png" },
			{ preview: "https://other.example/p.webp" },
			{ preview: "" },
			{ thumbnail: "javascript:alert(1)" },
			{ thumbnail: "//h.no.mt/t.webp" },
			{ source: "docs/assets/../secret.json" },
			{ source: "" },
			{ alt: {} },
			{ width: 0 },
			{ height: 0 },
			{ width: 1.5 },
			{ height: "540" },
		].map((patch) => ({ screenshots: [{ ...screenshotFixture, ...patch }] })),
	]) {
		it(`rejects malformed media: ${JSON.stringify(media)}`, () => {
			expect(() => parseCatalogue([{ ...base, media }])).toThrow(
				/Invalid project (media|videos|screenshots)/,
			);
		});
	}
});
