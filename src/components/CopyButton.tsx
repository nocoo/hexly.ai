import { useEffect, useRef, useState } from "react";

import { copy } from "../data/copy";
import type { Locale } from "../model/project";
import { Icon } from "./Icon";

export function CopyButton({
	text,
	locale,
	label,
}: {
	text: string;
	locale: Locale;
	label: string;
}) {
	const [result, setResult] = useState<{ text: string; ok: boolean }>();
	const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
	const current = result?.text === text ? result : undefined;
	const t = copy[locale];
	const clear = () => {
		for (const id of timers.current) clearTimeout(id);
		timers.current = [];
	};
	useEffect(
		() => () => {
			for (const id of timers.current) clearTimeout(id);
		},
		[],
	);
	const updateResult = (ok: boolean) => {
		clear();
		const apply = () => {
			setResult({ text, ok });
			timers.current.push(setTimeout(() => setResult(undefined), 2500));
		};
		if (!current) return apply();
		setResult(undefined);
		timers.current.push(setTimeout(apply, 20));
	};
	return (
		<span className="copy-control">
			<button
				className="copy-button"
				type="button"
				disabled={!text}
				onClick={async () => {
					try {
						await navigator.clipboard.writeText(text);
						updateResult(true);
					} catch {
						updateResult(false);
					}
				}}
			>
				<Icon name={current?.ok ? "check" : "copy"} />
				{current?.ok ? t.copied : label}
			</button>
			<span
				className={current && !current.ok ? "copy-failure" : "sr-only"}
				role="status"
			>
				{current ? (current.ok ? t.copied : t.copyActionFailed) : ""}
			</span>
		</span>
	);
}
