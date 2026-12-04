// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// Copies the shared static asset tree from @repo/assets (npm: @alethialabs/assets), and the files
// @repo/legal (npm: @alethialabs/legal) ships to be served verbatim, into the current app's public/
// directory. The provider and brand icons live once in that package and are
// synced into each consuming app at dev and build time; the synced paths are gitignored.
//
// Ported from the monorepo's scripts/sync-public-assets.mjs, with two differences:
// - the package is found through node_modules, not require.resolve: its `exports` map names only
//   `./static`, so `@repo/assets/package.json` does not resolve, and outside the monorepo there is
//   no packages/assets to fall back to;
// - `mkt-assets/` is skipped. It belongs to apps/marketing and is committed in its public/, so the
//   copy the package still ships must not overwrite it.
//
// Run from an app directory (cwd = apps/<app>); writes into ./public.

import { cpSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";

const OWNED_BY_THE_APP = ["mkt-assets"];

/** Walks up from `start` to the first node_modules/@repo/<name>/static, or returns null. */
function resolvePackageStatic(start, name) {
	let dir = start;
	for (;;) {
		const candidate = join(dir, "node_modules", "@repo", name, "static");
		if (existsSync(candidate)) return candidate;
		const parent = dirname(dir);
		if (parent === dir) return null;
		dir = parent;
	}
}

const src = resolvePackageStatic(process.cwd(), "assets");
if (!src) {
	console.error("[sync-public-assets] @repo/assets/static not found under any node_modules above " + process.cwd());
	process.exit(1);
}

const dest = join(process.cwd(), "public");
mkdirSync(dest, { recursive: true });
cpSync(src, dest, {
	recursive: true,
	dereference: true,
	filter: (from) => {
		const top = relative(src, from).split(sep)[0];
		return !OWNED_BY_THE_APP.includes(top);
	},
});
console.log(`[sync-public-assets] synced @repo/assets/static -> ${dest} (kept the app's own: ${OWNED_BY_THE_APP.join(", ")})`);

// The legal package ships files a site serves verbatim, such as `.well-known/security.txt` (RFC 9116).
// They are copied the same way, so the site serves the published bytes and keeps no second copy.
// Only an app that depends on @repo/legal has it; for any other app this is a no-op.
const legalStatic = resolvePackageStatic(process.cwd(), "legal");
if (legalStatic) {
	cpSync(legalStatic, dest, { recursive: true, dereference: true });
	console.log(`[sync-public-assets] synced @repo/legal/static -> ${dest}`);
}
