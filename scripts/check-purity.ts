import { existsSync, readdirSync } from "node:fs";
import { basename } from "node:path";
import process from "node:process";

const FORBIDDEN_NAME =
	/^(?:package\.json(?:\.txt)?|wrangler\..*|vite\.config\..*|tsconfig.*\.json|Package\.swift|requirements\.txt|herdr-plugin\.toml|AGENTS\.md(?:\.txt)?|Info\.plist)$/i;
const FORBIDDEN_INPUT =
	/\/input\/(?:adopted|verified|catalogue|src|Sources|worker|docs|scripts|examples)\/|\.(?:ts|tsx|js|jsx|mjs|py|swift|sh|css|html|md|txt|toml|ya?ml)$/i;

export function findPurityViolations(paths: readonly string[]): string[] {
	const problems: string[] = [];
	for (const path of paths) {
		if (path.startsWith("docs/sources/")) {
			const rest = path.slice(13);
			if (rest.includes("/") || !rest.endsWith(".json"))
				problems.push(
					`${path}: only top-level JSON provenance receipts belong in docs/sources/`,
				);
		} else if (path.startsWith("artwork/")) {
			const name = basename(path);
			if (FORBIDDEN_NAME.test(name))
				problems.push(
					`${path}: external project configuration/doc file is not allowed in artwork/`,
				);
			else if (
				path.startsWith("artwork/logo-family/") &&
				path.includes("/input/") &&
				(FORBIDDEN_INPUT.test(path) || /^README\.md(\.txt)?$/i.test(name))
			)
				problems.push(
					`${path}: external source/doc snapshot is not allowed under artwork/logo-family/*/input/`,
				);
		}
	}
	return problems;
}

const walk = (dir: string) =>
	existsSync(dir)
		? readdirSync(dir, { recursive: true, withFileTypes: true })
				.filter((e) => e.isFile())
				.map((e) => `${e.parentPath}/${e.name}`)
		: [];

if (import.meta.main) {
	const problems = findPurityViolations([
		...walk("docs/sources"),
		...walk("artwork"),
	]);
	if (problems.length) {
		for (const p of problems) console.error(p);
		console.error(
			`Purity guard failed: ${problems.length} external project artifact(s) found.`,
		);
		process.exit(1);
	}
	console.info(
		"Purity guard passed: no external project source or snapshot artifacts.",
	);
}
