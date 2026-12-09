// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { defineCollection, defineConfig, s } from "velite";
import { isReleaseVersion } from "./lib/releases/version";

/** A component version as a release names it: "0.15.0", with or without a leading "v". */
const componentVersion = s.string().regex(/^v?\d+\.\d+\.\d+$/, { message: 'a component version is "X.Y.Z"' });

/**
 * The official releases: one MDX post per release ("Alethia 1.0 Early Access 3"), served at
 * /releases/<version>. Frontmatter is validated here, at build time, the way apps/blog validates
 * News; the body is compiled to a function-body string (`code`) and rendered by
 * components/releases/release-mdx.tsx.
 *
 * A release is cut when its goals are met, not on a date, so `date` is the day it was declared,
 * and `components` names the CLI and runner versions that were the latest released on or before
 * it. The CLI and the runner keep their own version numbers; a release only lists them.
 */
const releases = defineCollection({
	name: "Release",
	pattern: "releases/*.mdx",
	schema: s
		.object({
			// SemVer, "1.0.0-alpha.3": the URL segment. It is never shown as written; every surface
			// formats it through releaseLabel() (lib/releases/version.ts). Strict SemVer, and only the
			// shapes a release may take: X.Y.Z or X.Y.Z-alpha|beta|rc.N.
			version: s.string().refine(isReleaseVersion, {
				message: 'version is SemVer, X.Y.Z or X.Y.Z-alpha|beta|rc.N, e.g. "1.0.0-beta.1"',
			}),
			// The release's name, without the version: "Deletes that cannot catch you out".
			title: s.string().max(90),
			date: s.isodate(),
			// One or two sentences: the release card and the feed show this.
			summary: s.string().max(280),
			// Exactly three short lines for the home page's release card.
			highlights: s.array(s.string().max(110)).length(3),
			components: s.object({
				cli: componentVersion.optional(),
				runner: componentVersion.optional(),
			}),
			// The News changelog posts this release rolls up, by slug ("changelog-2026-11").
			covers: s.array(s.string().regex(/^changelog-\d{4}-\d{2}$/)).min(1),
			// What a user has to do to move to this release. Inline `code` is allowed.
			upgrade: s.string().max(400).optional(),
			// The goals this release was declared against, all met by definition. Only a release that
			// was planned against goals carries them; the backfilled Early Access 1–3 were not, so they have none.
			goals: s.array(s.string().max(80)).optional(),
			draft: s.boolean().default(false),
			path: s.path(),
			code: s.mdx(),
		})
		.transform((data) => ({ ...data, permalink: `/releases/${data.version}` })),
});

/**
 * The Bulgarian text of the release posts: one MDX file per release under content/releases/bg/,
 * named by the release's `version`, carrying the words a reader sees (title, summary, highlights,
 * upgrade line, goals and the body) and nothing else. The facts — date, components, covers — are
 * the English post's, so a translation cannot drift from them. `lib/releases` overlays these on
 * the English posts for a Bulgarian reader (`localizedRelease`), and tests/releases.test.ts fails
 * when a release has no Bulgarian post or a different number of highlights.
 *
 * The RSS feed and the release emails stay English.
 */
const releasesBg = defineCollection({
	name: "ReleaseBg",
	pattern: "releases/bg/*.mdx",
	schema: s.object({
		version: s.string().refine(isReleaseVersion, { message: "version is the English post's version" }),
		title: s.string().max(110),
		summary: s.string().max(340),
		highlights: s.array(s.string().max(140)).length(3),
		upgrade: s.string().max(480).optional(),
		goals: s.array(s.string().max(100)).optional(),
		code: s.mdx(),
	}),
});

export default defineConfig({
	root: "content",
	collections: { releases, releasesBg },
	mdx: {
		// Keep the output portable, as apps/blog does: no remark or rehype extras.
	},
});
