// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { afterEach, describe, expect, it, vi } from "vitest";

const { english } = vi.hoisted(() => ({
	english: [
		{ title: "English post", date: "2026-11-01T00:00:00.000Z", description: "", url: "https://alethialabs.io/news/a", slug: "a", kind: "engineering" },
	],
}));

vi.mock("@repo/brand/news-feeds", () => ({ getLatestPosts: vi.fn(async () => english) }));

const { BULGARIAN_FEED_URL, getLatestPostsIn, parseJsonFeed } = await import("@/lib/news/latest-posts");

/** A JSON Feed 1.1 document shaped as apps/blog/lib/json-feed.ts writes it. */
const FEED = {
	version: "https://jsonfeed.org/version/1.1",
	title: "Alethia News",
	language: "bg",
	items: [
		{
			id: "https://alethialabs.io/news/design-plan-apply",
			url: "https://alethialabs.io/news/design-plan-apply",
			title: "Проектирай, прочети plan-а, после apply",
			summary: "Нищо не стига до облачния ти акаунт, докато не прочетеш plan.",
			date_published: "2026-10-02T00:00:00.000Z",
			tags: ["product"],
		},
		{
			url: "https://alethialabs.io/news/changelog-2026-11/",
			title: "Changelog за ноември",
			date_published: "2026-11-30T00:00:00.000Z",
		},
		{ url: "https://alethialabs.io/news/no-title", date_published: "2026-12-01T00:00:00.000Z" },
		{ url: "https://alethialabs.io/news/bad-date", title: "Bad date", date_published: "soon" },
		"not an item",
	],
};

afterEach(() => vi.unstubAllGlobals());

describe("parseJsonFeed", () => {
	it("reads the posts newest first, as the RSS parser shapes them, skipping broken items", () => {
		expect(parseJsonFeed(FEED, 4)).toEqual([
			{
				title: "Changelog за ноември",
				url: "https://alethialabs.io/news/changelog-2026-11/",
				slug: "changelog-2026-11",
				kind: "engineering",
				date: "2026-11-30T00:00:00.000Z",
				description: "",
			},
			{
				title: "Проектирай, прочети plan-а, после apply",
				url: "https://alethialabs.io/news/design-plan-apply",
				slug: "design-plan-apply",
				kind: "product",
				date: "2026-10-02T00:00:00.000Z",
				description: "Нищо не стига до облачния ти акаунт, докато не прочетеш plan.",
			},
		]);
		expect(parseJsonFeed(FEED, 1)).toHaveLength(1);
	});

	it("reads anything that is not a feed as no posts", () => {
		expect(parseJsonFeed(null, 4)).toEqual([]);
		expect(parseJsonFeed([], 4)).toEqual([]);
		expect(parseJsonFeed({ items: "x" }, 4)).toEqual([]);
	});
});

describe("getLatestPostsIn", () => {
	it("reads English from the RSS feed without fetching the Bulgarian one", async () => {
		const fetchMock = vi.fn();
		vi.stubGlobal("fetch", fetchMock);
		expect(await getLatestPostsIn("en")).toBe(english);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it("reads Bulgarian from News's Bulgarian feed", async () => {
		const fetchMock = vi.fn(async (_url: string) => Response.json(FEED));
		vi.stubGlobal("fetch", fetchMock);
		const posts = await getLatestPostsIn("bg", 4);
		expect(fetchMock.mock.calls[0]?.[0]).toBe(BULGARIAN_FEED_URL);
		expect(posts.map((p) => p.slug)).toEqual(["changelog-2026-11", "design-plan-apply"]);
	});

	it("falls back to English when the Bulgarian feed fails, is empty or cannot be reached", async () => {
		vi.stubGlobal("fetch", vi.fn(async () => new Response("nope", { status: 404 })));
		expect(await getLatestPostsIn("bg")).toBe(english);
		vi.stubGlobal("fetch", vi.fn(async () => Response.json({ items: [] })));
		expect(await getLatestPostsIn("bg")).toBe(english);
		vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("offline"))));
		expect(await getLatestPostsIn("bg")).toBe(english);
	});
});
