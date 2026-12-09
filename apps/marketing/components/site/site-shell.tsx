// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { SiteShell as BrandSiteShell } from "@repo/brand/site-shell";
import { getLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { LanguageSwitch } from "@/components/i18n/language-switch";
import { isLocale } from "@/i18n/locales";

/**
 * The site's chrome in the visitor's language: `@repo/brand`'s `SiteShell` with the request's locale
 * (the `NEXT_LOCALE` cookie, else `Accept-Language`) and the language switch in the header.
 *
 * Every page renders this rather than the brand shell directly, so the header and footer cannot be
 * Bulgarian on one page and English on the next, and the switch sits in one place on every page
 * instead of beside whatever each page happened to put first.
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
			languageSwitch={<LanguageSwitch />}
		>
			{children}
		</BrandSiteShell>
	);
}
