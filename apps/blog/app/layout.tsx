// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import "./global.css";
import type { Metadata } from "next";
import { brandFontVariables } from "@repo/brand/fonts";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { ThemeProvider } from "next-themes";
import type { ReactNode } from "react";
import { Chrome } from "@repo/brand/site-chrome";
import { ConsentProvider } from "@repo/brand/site-consent";
import { SiteFooter } from "@repo/brand/site-footer";
import { Header as SiteHeader } from "@repo/brand/site-header";
import { LanguageSwitch } from "@/components/i18n/language-switch";

/** News's title and description in the reader's language (`i18n/request.ts` resolves it). */
export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("news.meta");
	return {
		metadataBase: new URL("https://alethialabs.io"),
		title: {
			default: t("siteTitle"),
			template: t("titleTemplate"),
		},
		description: t("description"),
	};
}

export default async function RootLayout({ children }: { children: ReactNode }) {
	const locale = await getLocale();
	return (
		<html
			lang={locale}
			className={brandFontVariables}
			suppressHydrationWarning
		>
			<body className="min-h-screen flex flex-col bg-background text-foreground">
				{/* Matches apps/marketing and the console: light by default (maintainer
				    ruling 2026-11-30), no switcher here. Keep the zones on one default, or
				    the theme flips as soon as a visitor crosses from the site into the blog. */}
				{/* The shared footer carries the consent control (PrivacySettingsButton →
				    useConsent), which THROWS without a provider — so promoting the chrome to
				    @repo/brand moved the footer into this app without the contract it depends on,
				    and `/` stopped prerendering. Same reasoning as the theme comment above: one
				    chrome across two zones means both zones owe it the same providers.

				    Consent genuinely CROSSES here rather than being answered twice: the record is
				    a host-only cookie at `Path=/` (packages/privacy/src/consent.ts), and the blog
				    is the same host under `basePath: "/news"` — so a choice made on the marketing
				    site is already in effect on arrival. Imported from @repo/brand, which already
				    depends on @repo/privacy. This app also names @repo/privacy directly, so that
				    app/global.css can scan its source at a stable node_modules path, and names
				    @repo/legal and @repo/cloud-catalog because the published brand dist imports
				    them by those alias names, which only a direct dependency provides. */}
				<ThemeProvider attribute="class" defaultTheme="light" enableSystem>
					<ConsentProvider>
						{/* The header, footer and every page read the same language: the NEXT_LOCALE
						    cookie the marketing site and the console share, else Accept-Language. The
						    switch writes that cookie, so a choice made here follows the reader back. */}
						<NextIntlClientProvider>
							<Chrome />
							<SiteHeader locale={locale} languageSwitch={<LanguageSwitch />} />
							<main className="flex-1">{children}</main>
							<SiteFooter locale={locale} />
						</NextIntlClientProvider>
					</ConsentProvider>
				</ThemeProvider>
			</body>
		</html>
	);
}
