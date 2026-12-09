// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * The VAT-inclusive price an EU consumer pays, shown beside each self-serve list price.
 *
 * Alethia sells card purchases itself (Stripe, from 1 Jan 2027), so list prices are net and an EU
 * consumer pays Bulgarian VAT on top (founder decision, 2026-12-01). An EU business with a valid VAT
 * number is reverse-charged and pays the net price. If consumers are ever charged their own
 * country's rate instead, this single constant has to become a per-country lookup — and a single
 * figure beside the price stops being true. Client-safe: no Stripe SDK, no `next/cache`.
 */

import { formatMoney, money, scaleMoney } from "@repo/format";
import type { PriceByCurrency } from "@repo/plan-catalog";

/** Bulgarian standard VAT rate, in percent. The one number this module and the copy share. */
export const EU_CONSUMER_VAT_PERCENT = 20;

/**
 * The EUR price including EU consumer VAT, e.g. `€21.60` for a catalog `eur: 1800`, or `null` when
 * the entry has no EUR amount or is free — a missing figure is never invented.
 *
 * @param price the catalog's `priceMonthly`, in MINOR units per currency.
 */
export function eurConsumerPrice(price: PriceByCurrency | undefined): string | null {
	const eur = price?.eur;
	if (eur == null || eur <= 0) return null;
	return formatMoney(scaleMoney(money(eur, "eur"), 1 + EU_CONSUMER_VAT_PERCENT / 100));
}

// The words after the VAT-inclusive amount ("incl. 20% VAT for EU consumers") are the catalogue's
// `pricing.tier.consumerVat`, translated at the pricing page with this rate as `{percent}`.
