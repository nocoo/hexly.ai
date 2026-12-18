import { describe, expect, it } from "bun:test";

import {
	preferenceKeys,
	readPreferences,
	resolveLocale,
	resolveTheme,
	resolveTimeZone,
	savePreference,
} from "../../src/model/preferences";
import { formatStatusTime } from "../../src/model/status";

describe("preferences", () => {
	it("resolves locale, theme, and storage with safe fallbacks", () => {
		expect([
			resolveLocale("en", "zh-CN"),
			resolveLocale("zh", "en-US"),
			resolveLocale(null, "ZH-TW"),
			resolveLocale("unknown", "fr-FR"),
		]).toEqual(["en", "zh", "zh", "en"]);
		expect([
			resolveTheme("light", true),
			resolveTheme("dark", false),
			resolveTheme(null, true),
			resolveTheme("unknown", false),
		]).toEqual(["light", "dark", "dark", "light"]);
		const saved: Record<string, string> = {
			[preferenceKeys.locale]: "zh",
			[preferenceKeys.theme]: "dark",
			[preferenceKeys.timeZone]: "Asia/Shanghai",
		};
		expect(
			readPreferences({ getItem: (k) => saved[k] ?? null }, "en", false),
		).toEqual({
			locale: "zh",
			theme: "dark",
			timeZone: "Asia/Shanghai",
		});
		expect(readPreferences(null, "en", true)).toEqual({
			locale: "en",
			theme: "dark",
			timeZone: "local",
		});
		expect(readPreferences({ getItem: () => null }, "zh", false)).toEqual({
			locale: "zh",
			theme: "light",
			timeZone: "local",
		});
		expect(
			readPreferences(
				{
					getItem: () => {
						throw new Error("Blocked");
					},
				},
				"en",
				false,
			),
		).toEqual({ locale: "en", theme: "light", timeZone: "local" });
		const values = new Map<string, string>();
		expect(
			savePreference(
				{ setItem: (k, v) => void values.set(k, v) },
				"locale",
				"zh",
			),
		).toBe(true);
		expect(values.get(preferenceKeys.locale)).toBe("zh");
		expect(savePreference(null, "theme", "dark")).toBe(false);
		expect(
			savePreference(
				{
					setItem: () => {
						throw new Error("Full");
					},
				},
				"theme",
				"dark",
			),
		).toBe(false);
		expect([
			resolveTimeZone(null),
			resolveTimeZone("local"),
			resolveTimeZone("UTC"),
			resolveTimeZone("America/New_York"),
			resolveTimeZone("not-a-time-zone"),
		]).toEqual(["local", "local", "UTC", "America/New_York", "local"]);
		const time = Date.parse("2026-09-11T20:50:00Z");
		expect(formatStatusTime(time, "en", "UTC", true)).toMatch(/^11 Sep.*20:50/);
		expect(formatStatusTime(time, "en", "Asia/Shanghai", true)).toMatch(
			/^12 Sep.*04:50.*GMT\+8/,
		);
		expect(formatStatusTime(time, "en", "Asia/Kathmandu", true)).toContain(
			"02:35 GMT+5:45",
		);
		expect(formatStatusTime(time, "zh", "Asia/Shanghai")).toBe("9月12日");
		for (const [iso, label] of [
			["2026-03-08T06:30:00Z", "01:30 GMT-5"],
			["2026-03-08T07:30:00Z", "03:30 GMT-4"],
			["2026-11-01T05:30:00Z", "01:30 GMT-4"],
			["2026-11-01T06:30:00Z", "01:30 GMT-5"],
		] as const)
			expect(
				formatStatusTime(Date.parse(iso), "en", "America/New_York", true),
			).toContain(label);
	});
});
