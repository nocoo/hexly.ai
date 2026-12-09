import type { Locale, Theme } from "./project";

export const preferenceKeys = {
	locale: "hexly:locale",
	theme: "hexly:theme",
	timeZone: "hexly:time-zone",
};

export const resolveLocale = (
	saved: string | null,
	language: string,
): Locale =>
	saved === "en" || saved === "zh"
		? saved
		: language.toLowerCase().startsWith("zh")
			? "zh"
			: "en";

export const resolveTheme = (
	saved: string | null,
	systemDark: boolean,
): Theme =>
	saved === "light" || saved === "dark" ? saved : systemDark ? "dark" : "light";

export function resolveTimeZone(saved: string | null): string {
	if (!saved || saved === "local") return "local";
	try {
		return new Intl.DateTimeFormat("en", {
			timeZone: saved,
		}).resolvedOptions().timeZone;
	} catch {
		return "local";
	}
}

export function readPreferences(
	storage: Pick<Storage, "getItem"> | null,
	language: string,
	systemDark: boolean,
): { locale: Locale; theme: Theme; timeZone: string } {
	const get = (key: string) => {
		try {
			return storage?.getItem(key) ?? null;
		} catch {
			return null;
		}
	};
	return {
		locale: resolveLocale(get(preferenceKeys.locale), language),
		theme: resolveTheme(get(preferenceKeys.theme), systemDark),
		timeZone: resolveTimeZone(get(preferenceKeys.timeZone)),
	};
}

export function savePreference(
	storage: Pick<Storage, "setItem"> | null,
	key: keyof typeof preferenceKeys,
	value: string,
): boolean {
	try {
		if (!storage) return false;
		storage.setItem(preferenceKeys[key], value);
		return true;
	} catch {
		return false;
	}
}
