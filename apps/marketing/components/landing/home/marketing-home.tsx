// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { SiteShell } from "@/components/site/site-shell";
import { getLatestPosts } from "@repo/brand/news-feeds";
import { getReleases } from "@/lib/releases";
import { getNextRelease } from "@/lib/releases/live-goals";
import { localizeNextRelease } from "@/content/releases/next";
import { getLocale } from "next-intl/server";
import { Film, FromNews, Releases, Statement } from "./home-sections";

/**
 * The home page, in the editorial order the maintainer chose (modelled on anthropic.com's
 * structure, not its content): a statement, the film, the official releases with the goals of the
 * next one, four posts from News. The releases are this app's own content. The News feed and the
 * next release's goal states are fetched (each cached for an hour); News failing removes its own
 * section, and the goals failing falls back to their committed snapshot.
 */
export async function MarketingHome({ homeHref = "/" }: { homeHref?: "/" | "/home" }) {
	const [posts, live, locale] = await Promise.all([getLatestPosts(4), getNextRelease(), getLocale()]);
	const next = localizeNextRelease(live, locale);
	return (
		<SiteShell homeHref={homeHref}>
			<Statement />
			<Film src="/mkt-assets/home/film.mp4" />
			<Releases releases={getReleases(locale)} next={next} />
			<FromNews posts={posts} />
		</SiteShell>
	);
}
