// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { Metadata } from "next";
import { PublicEnvScript } from "next-runtime-env";
import { brandFontVariables } from "@repo/brand/fonts";
import { INTRO_GATE_SCRIPT } from "@repo/brand/site-intro-gate";
import { IntroSplash } from "@repo/brand/site-intro-splash";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@repo/ui/sonner";
import { ConsentProvider } from "@repo/privacy/consent-provider";
import { RELEASE_STAGE } from "@repo/legal/launch";
import { headers } from "next/headers";
import { JsonLd } from "@/components/seo/json-ld";
import { PATH_HEADER } from "@/lib/path-header";
import { siteStructuredData } from "@/lib/seo/structured-data";
import { canonicalPath, SITE_URL } from "@/lib/site";
import "./globals.css";

// The description is what a search result and a link preview show: the public one-liner and its
// second line (ruling 2026-12-30), then the stage name — `RELEASE_STAGE`, never a literal (EA-4,
// #7326). It names no clouds: the headline copy names only clouds with a production record, and the
// catalog lists more. It is in the visitor's language, like the page it describes.

/**
 * The site-wide metadata, with the description in the request's language.
 *
 * The canonical URL and `og:url` are the page's own, from the path `proxy.ts` publishes. The Open
 * Graph and Twitter blocks name no title or description: Next fills each from the page's own, so a
 * shared link to Pricing is titled Pricing. Setting either here would override that on every page.
 */
export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("common.site");
	const description = t("description", { stage: RELEASE_STAGE });
	const title = t("title");
	const canonical = canonicalPath((await headers()).get(PATH_HEADER));
	return {
		metadataBase: new URL(SITE_URL),
		title: {
			default: title,
			// Pages set the bare name ("Pricing"); the template adds the product once.
			template: "%s · Alethia",
		},
		description,
		applicationName: "Alethia",
		alternates: { canonical },
		openGraph: {
			url: canonical,
			siteName: "Alethia",
			type: "website",
		},
		twitter: { card: "summary_large_image" },
	};
}

/**
 * The document shell. `lang` follows the request's language (i18n/request.ts), and
 * `NextIntlClientProvider` hands that language and its messages to client components.
 */
export default async function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	const locale = await getLocale();
	return (
		<html lang={locale} suppressHydrationWarning>
			<head>
				{/* The intro splash's once-per-session gate (#7742). Inline and first in <head>, so
				    it runs before first paint: a repeat load in this session gets
				    `data-intro="skip"` on <html> and the splash is `display: none` before it can
				    paint. No CSP is set on this app (no header, no nonce), so an inline script
				    needs nothing more; if one is added, this script needs its nonce or hash, like
				    next-themes' and PublicEnvScript's. `suppressHydrationWarning` on <html> already
				    covers the attribute it writes. */}
				<script dangerouslySetInnerHTML={{ __html: INTRO_GATE_SCRIPT }} />
				<PublicEnvScript />
			</head>
			<body
				className={`${brandFontVariables} antialiased`}
			>
				{/* The site follows the visitor's OS and offers no control of its own:
				    the header switcher is gone, and a marketing page is the wrong place to
				    ask someone to configure anything. Both themes are therefore a SHIPPED
				    surface — a visitor lands on either, so neither may be left unpolished.
				    `apps/blog` defaults the same way, so the theme no longer flips when you
				    cross between zones. A returning visitor whose choice is already in
				    `localStorage` keeps it; the console, same origin and same key, still has
				    a switcher. */}
				{/* First in <body>, so nothing paints before it on a first load. Marketing's
				    root layout only: the blog, the docs and the console never show it. */}
				<IntroSplash />
				{/* Light by default, like the blog, the docs and the console (maintainer ruling
				    2026-11-30). A visitor who chose a theme in the console keeps it here: same
				    host, same next-themes `theme` key. */}
				<ThemeProvider attribute="class" defaultTheme="light" enableSystem>
					<NextIntlClientProvider>
						<ConsentProvider>
							{children}
							<Toaster />
						</ConsentProvider>
					</NextIntlClientProvider>
				</ThemeProvider>
				<JsonLd data={siteStructuredData()} />
			</body>
		</html>
	);
}
