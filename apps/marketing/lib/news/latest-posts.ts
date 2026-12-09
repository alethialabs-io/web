// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { getLatestPosts, type PostItem } from "@repo/brand/news-feeds";
import type { Locale } from "@/i18n/locales";

/** How long a fetched feed is reused, as `@repo/brand/news-feeds` caches the English one. */
const REVALIDATE_SECONDS = 3600;

/** Where News is served; the same origin `@repo/brand/news-feeds` reads the English feed from. */
const NEWS_ORIGIN = process.env.NEXT_PUBLIC_SITE_URL ?? "https://alethialabs.io";

/** News's Bulgarian JSON Feed (apps/blog/app/feed.bg.json). */
export const BULGARIAN_FEED_URL = `${NEWS_ORIGIN}/news/feed.bg.json`;

/** Narrows an unknown value to a plain object. */
function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A string field of a record, or "" when it is missing or not a string. */
function str(record: Record<string, unknown>, key: string): string {
	const value = record[key];
	return typeof value === "string" ? value : "";
}

/**
 * Parses News's JSON Feed 1.1 into the same `PostItem`s `@repo/brand`'s RSS parser returns, newest
 * first: `url`, `title`, `summary`, `date_published` and the first tag (the post's kind; a post
 * without one reads as engineering, the schema's default). An item missing a title, a URL or a
 * valid date is skipped, and anything that is not a feed is no posts.
 */
export function parseJsonFeed(json: unknown, limit: number): PostItem[] {
	if (!isRecord(json) || !Array.isArray(json.items)) return [];
	const posts: PostItem[] = [];
	for (const item of json.items) {
		if (!isRecord(item)) continue;
		const title = str(item, "title");
		const url = str(item, "url");
		const published = Date.parse(str(item, "date_published"));
		if (!title || !url || Number.isNaN(published)) continue;
		const tags = Array.isArray(item.tags) ? item.tags : [];
		const kind = typeof tags[0] === "string" && tags[0] ? tags[0].toLowerCase() : "engineering";
		const slug = url.replace(/[?#].*$/, "").replace(/\/+$/, "").split("/").pop() ?? "";
		posts.push({ title, url, slug, kind, date: new Date(published).toISOString(), description: str(item, "summary") });
	}
	return posts.sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit);
}

/**
 * The latest `limit` News posts in `locale`, for the home page's News block.
 *
 * English is `@repo/brand`'s `getLatestPosts`, which reads the RSS feed. That function takes no URL
 * and no language, so rather than change the published package for one caller, Bulgarian is read
 * here from News's own Bulgarian feed. If that feed cannot be read or is empty (News not yet
 * deployed with it, or unreachable), the block falls back to the English posts rather than
 * disappearing.
 */
export async function getLatestPostsIn(locale: Locale, limit = 4): Promise<PostItem[]> {
	if (locale === "en") return getLatestPosts(limit);
	try {
		const res = await fetch(BULGARIAN_FEED_URL, { next: { revalidate: REVALIDATE_SECONDS } });
		if (res.ok) {
			const posts = parseJsonFeed(await res.json(), limit);
			if (posts.length > 0) return posts;
		}
	} catch {
		// Fall through to English below.
	}
	return getLatestPosts(limit);
}
