// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { SiteShell } from "@/components/site/site-shell";
import { getLatestPostsIn } from "@/lib/news/latest-posts";
import { getReleases } from "@/lib/releases";
import { getNextRelease } from "@/lib/releases/live-goals";
import { localizeNextRelease } from "@/content/releases/next";
import { getLocale } from "next-intl/server";
import { paidAvailability } from "@/lib/billing/paid-availability";
import { softwareStructuredData } from "@/lib/seo/structured-data";
import { JsonLd } from "@/components/seo/json-ld";
import { Film, FromNews, Releases, Statement } from "./home-sections";
import { ProductShots } from "./product-shots";

/**
 * The home page, in the editorial order the maintainer chose (modelled on anthropic.com's
 * structure, not its content): a statement, the product's own screens, the film, the official releases with the goals of the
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
			<JsonLd data={softwareStructuredData({ proOnSale: paidAvailability().paid.status === "open" })} />
			<Statement />
			<ProductShots />
			<Film src="/mkt-assets/home/film.mp4" />
			<Releases releases={getReleases(locale)} next={next} />
			<FromNews posts={posts} />
		</SiteShell>
	);
}
