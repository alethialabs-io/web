// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { MetadataRoute } from "next";
import { brandRobots } from "@repo/brand/robots";
import { SITE_URL } from "@/lib/site";

/** robots.txt: everything may be crawled. It points at this app's sitemap, at News's own (apps/blog) and at the docs sitemap the console serves. */
export default function robots(): MetadataRoute.Robots {
	return { ...brandRobots(SITE_URL), sitemap: [`${SITE_URL}/sitemap.xml`, `${SITE_URL}/news/sitemap.xml`, `${SITE_URL}/docs/sitemap.xml`] };
}
