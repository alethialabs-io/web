// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { bulgarianJsonFeed } from "@/lib/json-feed";
import { getPublishedPosts } from "@/lib/posts";

export const dynamic = "force-static";

/**
 * /news/feed.bg.json: News in Bulgarian as JSON Feed 1.1 (lib/json-feed.ts). The marketing home page
 * reads it for a Bulgarian visitor; /news/feed.xml stays the English RSS feed.
 */
export function GET() {
	return Response.json(bulgarianJsonFeed(getPublishedPosts("bg")), {
		headers: { "Content-Type": "application/feed+json; charset=utf-8" },
	});
}
