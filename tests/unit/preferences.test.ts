import { describe, expect, it } from "vitest";
import {
	preferenceKeys,
	readPreferences,
	resolveLocale,
	resolveTheme,
	savePreference,
} from "../../src/model/preferences";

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
	});
});
