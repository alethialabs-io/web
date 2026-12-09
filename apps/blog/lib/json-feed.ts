// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { postSummary } from "@/lib/news";
import type { Post } from "@/lib/posts";

const SITE = "https://alethialabs.io";

/** One post in a JSON Feed 1.1 document. */
export interface JsonFeedItem {
	id: string;
	url: string;
	title: string;
	summary: string;
	date_published: string;
	authors: { name: string }[];
	/** Exactly one tag: the post's kind ("engineering"), which the marketing home page draws its cover from. */
	tags: string[];
}

/** A JSON Feed 1.1 document (https://www.jsonfeed.org/version/1.1/). */
export interface JsonFeed {
	version: "https://jsonfeed.org/version/1.1";
	title: string;
	home_page_url: string;
	feed_url: string;
	description: string;
	language: string;
	items: JsonFeedItem[];
}

/**
 * The Bulgarian News feed: every post the index shows, newest first, with its Bulgarian title and
 * summary and the English post's facts. It carries the same fields the English RSS feed does
 * (title, link, summary, date, author, kind), as JSON Feed 1.1, so the marketing home page can list
 * News in Bulgarian without parsing a second RSS dialect. Each item's tag is the kind's KEY, not a
 * label, because a label would be a translation the reader has to map back.
 *
 * The RSS feeds (/news/feed.xml, /news/changelog.xml) stay English.
 */
export function bulgarianJsonFeed(posts: Post[]): JsonFeed {
	return {
		version: "https://jsonfeed.org/version/1.1",
		title: "Alethia News",
		home_page_url: `${SITE}/news`,
		feed_url: `${SITE}/news/feed.bg.json`,
		description: "Новини, changelog и технически разбори от Alethia Labs.",
		language: "bg",
		items: posts.map((post) => ({
			id: `${SITE}${post.permalink}`,
			url: `${SITE}${post.permalink}`,
			title: post.title,
			summary: postSummary(post),
			date_published: new Date(post.date).toISOString(),
			authors: [{ name: post.author }],
			tags: [post.kind],
		})),
	};
}
