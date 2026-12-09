// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { Metadata } from "next";
import { SiteShell } from "@/components/site/site-shell";
import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { resolveCurrency } from "@repo/plan-catalog";
import { Pricing } from "@/components/landing/pricing";
import { getTeamPrice } from "@/lib/billing/pricing-display";

/** The page's title and description, in the visitor's language. */
export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("pricing.meta");
	return { title: t("title"), description: t("description") };
}

/**
 * Public pricing page. Mirrors the home page chrome (landing Header + Footer) and
 * renders the three tiers from PLAN_CATALOG so it stays in lockstep with the in-app
 * billing picker. The Pricing body renders its own hero; the language switch is in the header.
 * Served at /pricing.
 */
export default async function PricingPage() {
	const locale = await getLocale();
	const [teamPrice, headerList] = await Promise.all([getTeamPrice(locale === "bg" ? "bg" : "en"), headers()]);
	// Default the currency from the visitor's region (Cloudflare geo); the toggle overrides.
	const initialCurrency = resolveCurrency(headerList.get("cf-ipcountry"));
	return (
		<SiteShell>
			<Pricing teamPrice={teamPrice} initialCurrency={initialCurrency} />
		</SiteShell>
	);
}
