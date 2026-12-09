// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { posts as allPosts, postsBg as allPostsBg, type Post } from "#velite";
import type { Locale } from "@/i18n/locales";

export type { Post };

const isProd = process.env.NODE_ENV === "production";

/**
 * A post in `locale`: for Bulgarian, the Bulgarian file's words (title, description, summary,
 * excerpt, body and its reading time) over the English post's facts (date, author, kind, tags,
 * versions, cover, draft). A post with no Bulgarian file stays English rather than disappearing;
 * tests/posts-bg.test.ts keeps that from happening on main.
 */
export function localizedPost(post: Post, locale: Locale): Post {
	if (locale === "en") return post;
	const bg = allPostsBg.find((p) => p.slug === post.slug);
	if (!bg) return post;
	return {
		...post,
		title: bg.title,
		description: bg.description,
		summary: bg.summary,
		excerpt: bg.excerpt,
		code: bg.code,
		metadata: bg.metadata,
	};
}

/** Published posts (drafts hidden in prod), newest first, in `locale` (English by default). */
export function getPublishedPosts(locale: Locale = "en"): Post[] {
	return allPosts
		.filter((p) => !p.draft || !isProd)
		.sort((a, b) => (a.date < b.date ? 1 : -1))
		.map((p) => localizedPost(p, locale));
}

/** A single post by slug in `locale`, or undefined (drafts excluded in prod). */
export function getPost(slug: string, locale: Locale = "en"): Post | undefined {
	const post = allPosts.find((p) => p.slug === slug);
	if (!post) return undefined;
	if (post.draft && isProd) return undefined;
	return localizedPost(post, locale);
}
