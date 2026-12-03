// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { MetadataRoute } from "next";
import { brandSitemap } from "@repo/brand/sitemap";
import { getReleases } from "@/lib/releases";
import { SITE_URL, MARKETING_SITEMAP_PATHS } from "@/lib/site";

/** Sitemap for the public marketing pages, plus one entry per published release post. */
export default function sitemap(): MetadataRoute.Sitemap {
	const releasePaths = getReleases().map((r) => r.permalink);
	return brandSitemap(SITE_URL, [...MARKETING_SITEMAP_PATHS, ...releasePaths], new Date());
}
