// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { plainText } from "./text";
import { releaseLabel } from "./version";

/** The fields one feed item reads from a release. */
export interface FeedRelease {
	version: string;
	title: string;
	date: string;
	summary: string;
	permalink: string;
}

/** Escapes the five XML special characters. */
export function escapeXml(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;");
}

/**
 * RSS 2.0 for the official releases, newest first as given. Written by hand rather than with the
 * `feed` package News uses: one channel of a few items does not need a dependency.
 */
export function releasesRss(releases: readonly FeedRelease[], site: string): string {
	const origin = site.replace(/\/$/, "");
	const items = releases.map((r) => {
		const url = `${origin}${r.permalink}`;
		return [
			"    <item>",
			`      <title>${escapeXml(`${releaseLabel(r.version).full}: ${r.title}`)}</title>`,
			`      <link>${escapeXml(url)}</link>`,
			`      <guid isPermaLink="true">${escapeXml(url)}</guid>`,
			`      <pubDate>${new Date(r.date).toUTCString()}</pubDate>`,
			`      <description>${escapeXml(plainText(r.summary))}</description>`,
			"    </item>",
		].join("\n");
	});
	const newest = releases[0];
	return [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
		"  <channel>",
		"    <title>Alethia releases</title>",
		`    <link>${escapeXml(`${origin}/releases`)}</link>`,
		`    <atom:link href="${escapeXml(`${origin}/releases/feed.xml`)}" rel="self" type="application/rss+xml"/>`,
		"    <description>Every official Alethia release: what changed, and the CLI and runner versions it contains.</description>",
		"    <language>en</language>",
		...(newest ? [`    <lastBuildDate>${new Date(newest.date).toUTCString()}</lastBuildDate>`] : []),
		...items,
		"  </channel>",
		"</rss>",
		"",
	].join("\n");
}
