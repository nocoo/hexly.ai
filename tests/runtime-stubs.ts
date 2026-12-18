import { vi } from "bun:test";

// @types/bun@1.4.5 omits stub/mock helpers that Bun 1.5.0 exposes on vi at runtime.
interface ViRuntime {
	stubGlobal: (name: string, value: unknown) => void;
	unstubAllGlobals: () => void;
	stubEnv: (name: string, value: string | boolean | undefined) => void;
	unstubAllEnvs: () => void;
}

const runtime = vi as unknown as ViRuntime;

export const stubGlobal = runtime.stubGlobal;
export const unstubAllGlobals = runtime.unstubAllGlobals;
export const stubEnv = runtime.stubEnv;
export const unstubAllEnvs = runtime.unstubAllEnvs;
