// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { MetadataRoute } from "next";
import { getPublishedPosts } from "@/lib/posts";

const NEWS_URL = "https://alethialabs.io/news";

/** News's sitemap, at /news/sitemap.xml: the index, the changelog and every published post. */
export default function sitemap(): MetadataRoute.Sitemap {
	const posts = getPublishedPosts();
	const newest = posts[0]?.date;
	return [
		{ url: NEWS_URL, lastModified: newest },
		{ url: `${NEWS_URL}/changelog`, lastModified: posts.find((p) => p.kind === "changelog")?.date },
		...posts.map((p) => ({ url: `${NEWS_URL}/${p.slug}`, lastModified: p.date })),
	];
}
