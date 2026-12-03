// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { getReleases } from "@/lib/releases";
import { releasesRss } from "@/lib/releases/feed";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

/** RSS 2.0 for the official releases, newest first, at /releases/feed.xml. */
export function GET() {
	return new Response(releasesRss(getReleases(), SITE_URL), {
		headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
	});
}
