// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The staff app's unit suite: pure lib/ and report logic, plus views rendered to static markup with
// react-dom/server, so it needs no DOM.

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
		include: ["./tests/**/*.test.ts", "./tests/**/*.test.tsx"],
		css: false,
		// The published @alethialabs/* packages are ESM whose dist imports its siblings WITHOUT a file
		// extension (`from "./minor-units"`). Next's bundler resolves that; Node's ESM loader does not,
		// and vitest hands node_modules to Node unless told otherwise. Inlining them sends them
		// through vite's resolver (as apps/blog/vitest.config.ts does).
		server: { deps: { inline: [/@alethialabs\//] } },
	},
});
