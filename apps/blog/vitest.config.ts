// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// News's unit suite: the pure index and changelog logic in lib/, with plain fixtures, so it needs
// neither a velite build nor a DOM. No coverage block yet, like @repo/legal and @repo/brand —
// joining the ratchet is its own recorded step (scripts/ts-coverage-sweep.json, a ci.yml step and
// floors), not a side effect of adding tests.

import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const here = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
	// The app's own `@/` imports, as tsconfig.json maps them.
	resolve: { alias: { "@": here } },
	// Opt out of PostCSS config discovery: postcss.config.mjs names `@tailwindcss/postcss`, which
	// vitest cannot load as a classic plugin (apps/marketing/vitest.config.ts records the error).
	css: { postcss: {} },
	test: {
		environment: "node",
		include: ["./tests/**/*.test.ts"],
		css: false,
		// The published @alethialabs/* packages are ESM whose dist imports its siblings WITHOUT a file
		// extension (`from "./minor-units"`). Next's bundler resolves that; Node's ESM loader does not,
		// and vitest hands node_modules to Node unless told otherwise. Inlining them sends them
		// through vite's resolver, as the monorepo's workspace sources were.
		server: { deps: { inline: [/@alethialabs\//] } },
	},
});
