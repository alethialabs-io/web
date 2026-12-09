// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { SiteShell as BrandSiteShell } from "@repo/brand/site-shell";
import { getLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { isLocale } from "@/i18n/locales";

/**
 * The site's chrome in the page's language: `@repo/brand`'s `SiteShell` with the request's locale
 * (`i18n/request.ts` — English, except a fully translated route for a browser that prefers
 * Bulgarian). There is no language switch: the brand shell's `languageSwitch` is never passed.
 *
 * Every page renders this rather than the brand shell directly, so the header and footer are always
 * in the same language as the page they frame.
 */
export async function SiteShell({
	children,
	homeHref,
}: {
	children: ReactNode;
	homeHref?: "/" | "/home";
}) {
	const locale = await getLocale();
	return (
		<BrandSiteShell
			homeHref={homeHref}
			locale={isLocale(locale) ? locale : "en"}
		>
			{children}
		</BrandSiteShell>
	);
}
