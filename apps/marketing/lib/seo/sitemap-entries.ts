// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { LEGAL_DOCUMENTS } from "@repo/legal/documents";
import { MARKETING_SITEMAP_PATHS } from "@/lib/site";

/** A release as the sitemap needs it. */
interface DatedPage {
	permalink: string;
	date: string;
}

/**
 * Every indexable page with the best date known for it: a release's own date (and the newest one for
 * the list), a legal document's effective date, and `builtAt` for the pages that change with a deploy.
 */
export function sitemapEntries(releases: readonly DatedPage[], builtAt: Date): { path: string; lastModified: Date }[] {
	const dates = new Map<string, string>(LEGAL_DOCUMENTS.map((doc) => [doc.path, doc.effectiveDate]));
	const newest = releases.map((r) => r.date).sort().at(-1);
	if (newest) dates.set("/releases", newest);
	const pages = MARKETING_SITEMAP_PATHS.map((path) => {
		const date = dates.get(path);
		return { path, lastModified: date ? new Date(date) : builtAt };
	});
	return [...pages, ...releases.map((r) => ({ path: r.permalink, lastModified: new Date(r.date) }))];
}
