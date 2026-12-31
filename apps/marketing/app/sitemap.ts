// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { MetadataRoute } from "next";
import { getReleases } from "@/lib/releases";
import { sitemapEntries } from "@/lib/seo/sitemap-entries";
import { SITE_URL } from "@/lib/site";

/** Sitemap for the public marketing pages, plus one entry per published release post. */
export default function sitemap(): MetadataRoute.Sitemap {
	return sitemapEntries(getReleases(), new Date()).map(({ path, lastModified }) => ({
		url: `${SITE_URL}${path === "/" ? "" : path}`,
		lastModified,
	}));
}
