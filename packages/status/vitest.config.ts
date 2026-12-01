// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// @repo/status owns its own tests (the placement standard — see /TESTING.md). They run under Node:
// D1 is SQLite, so tests/helpers/fake-bindings.ts runs the Worker's real SQL on node:sqlite.

import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		environment: "node",
		include: ["./tests/**/*.test.ts"],
		// alethialabs-io/web: @repo/brand comes from npm (@alethialabs/brand), whose dist is ESM with
		// extensionless relative imports ("./ramp-srgb"). Node's own ESM loader cannot resolve those, so
		// an externalised import fails; inlining it lets Vite resolve them. In the monorepo the package
		// was workspace source and Vite always transformed it. Matched by the REAL name, because Vitest
		// tests the resolved path (node_modules/.pnpm/@alethialabs+brand.../@alethialabs/brand/), not
		// the @repo alias the import is written with.
		server: { deps: { inline: [/@alethialabs[\\/]brand/] } },
	},
});
