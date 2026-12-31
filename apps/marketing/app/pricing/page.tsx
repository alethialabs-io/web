// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/json-ld";
import { SiteShell } from "@/components/site/site-shell";
import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { resolveCurrency, type SupportedCurrency } from "@repo/plan-catalog";
import { Pricing } from "@/components/landing/pricing";
import { getTeamPrice } from "@/lib/billing/pricing-display";
import { paidAvailability } from "@/lib/billing/paid-availability";
import { softwareStructuredData } from "@/lib/seo/structured-data";

/**
 * Rendered per request, never at build time: whether Pro is on sale is read from the deployment's
 * checkout switch and today's date in Sofia (`paidAvailability`), and a statically built page would
 * keep saying whatever was true when the image was built. The site's request config already reads
 * request headers, which makes the page dynamic; this states it where the reason is.
 */
export const dynamic = "force-dynamic";

/** The page's title and description, in the visitor's language. */
export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("pricing.meta");
	return { title: t("title"), description: t("description") };
}

/**
 * The ONE currency the pricing page shows, with no switch: EUR for a visitor in the EU/EEA, USD
 * elsewhere, from Cloudflare's `CF-IPCountry` (the site is served through Cloudflare). It is
 * `resolveCurrency` from `@repo/plan-catalog` — the same function the console's checkout
 * (`currencyFromRequest`) charges by, so the currency shown is the currency charged. With no
 * header at all (not behind Cloudflare), EUR: the company sells and books in EUR.
 */
function pageCurrency(country: string | null): SupportedCurrency {
	return country ? resolveCurrency(country) : "eur";
}

/**
 * Public pricing page. Mirrors the home page chrome (landing Header + Footer) and
 * renders the three tiers from PLAN_CATALOG so it stays in lockstep with the in-app
 * billing picker. The Pricing body renders its own hero.
 * Served at /pricing.
 */
export default async function PricingPage() {
	const locale = await getLocale();
	const [teamPrice, headerList] = await Promise.all([getTeamPrice(locale === "bg" ? "bg" : "en"), headers()]);
	const currency = pageCurrency(headerList.get("cf-ipcountry"));
	const launch = paidAvailability();
	return (
		<SiteShell>
			<JsonLd data={softwareStructuredData({ proOnSale: launch.paid.status === "open" })} />
			<Pricing teamPrice={teamPrice} currency={currency} launch={launch} />
		</SiteShell>
	);
}
