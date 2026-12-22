// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { SiteShell } from "@/components/site/site-shell";
import { getLatestPostsIn } from "@/lib/news/latest-posts";
import { getReleases } from "@/lib/releases";
import { getNextRelease } from "@/lib/releases/live-goals";
import { localizeNextRelease } from "@/content/releases/next";
import { getLocale } from "next-intl/server";
import { Film, FromNews, Releases, Statement, WhatItIs } from "./home-sections";

/**
 * The home page, in the editorial order the maintainer chose (modelled on anthropic.com's
 * structure, not its content): a statement, what the product is and what it costs (added for
 * readers who must tell a product company from a services one at a glance), the film, the official releases with the goals of the
 * next one, four posts from News. The releases are this app's own content. The News feed and the
 * next release's goal states are fetched (each cached for an hour; News in the visitor's language,
 * lib/news/latest-posts.ts); News failing removes its own
 * section, and the goals failing falls back to their committed snapshot.
 */
export async function MarketingHome({ homeHref = "/" }: { homeHref?: "/" | "/home" }) {
	const locale = await getLocale();
	const [posts, live] = await Promise.all([getLatestPostsIn(locale, 4), getNextRelease()]);
	const next = localizeNextRelease(live, locale);
	return (
		<SiteShell homeHref={homeHref}>
			<Statement />
			<WhatItIs />
			<Film src="/mkt-assets/home/film.mp4" />
			<Releases releases={getReleases(locale)} next={next} />
			<FromNews posts={posts} />
		</SiteShell>
	);
}
