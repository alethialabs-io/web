// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { defineCollection, defineConfig, s } from "velite";

/** A component version as a release names it: "0.15.0", with or without a leading "v". */
const componentVersion = s.string().regex(/^v?\d+\.\d+\.\d+$/, { message: 'a component version is "X.Y.Z"' });

/**
 * The official releases: one MDX post per numbered release ("Alethia 0.3"), served at
 * /releases/<number>. Frontmatter is validated here, at build time, the way apps/blog validates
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
			// "0.3": major.minor. It is the URL segment as well as the display number.
			number: s.string().regex(/^\d+\.\d+$/, { message: 'number is "major.minor", e.g. "0.3"' }),
			// The release's name, without the number: "Deletes that cannot catch you out".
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
			// was planned against goals carries them; the backfilled 0.1–0.3 were not, so they have none.
			goals: s.array(s.string().max(80)).optional(),
			draft: s.boolean().default(false),
			path: s.path(),
			code: s.mdx(),
		})
		.transform((data) => ({ ...data, permalink: `/releases/${data.number}` })),
});

export default defineConfig({
	root: "content",
	collections: { releases },
	mdx: {
		// Keep the output portable, as apps/blog does: no remark or rehype extras.
	},
});
