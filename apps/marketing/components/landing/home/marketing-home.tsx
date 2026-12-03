// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { SiteShell } from "@repo/brand/site-shell";
import { getLatestPosts } from "@repo/brand/news-feeds";
import { NEXT_RELEASE } from "@/content/releases/next";
import { getReleases } from "@/lib/releases";
import { Film, FromNews, Releases, Statement } from "./home-sections";

/**
 * The home page, in the editorial order the maintainer chose (modelled on anthropic.com's
 * structure, not its content): a statement, the film, the official releases with the goals of the
 * next one, four posts from News. The releases are this app's own content; only the News feed is
 * fetched (cached for an hour), and it failing only removes its own section.
 */
export async function MarketingHome({ homeHref = "/" }: { homeHref?: "/" | "/home" }) {
	const posts = await getLatestPosts(4);
	return (
		<SiteShell homeHref={homeHref}>
			<Statement />
			<Film src="/mkt-assets/home/film.mp4" />
			<Releases releases={getReleases()} next={NEXT_RELEASE} />
			<FromNews posts={posts} />
		</SiteShell>
	);
}
