// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// Whether a visitor can buy a paid plan today, as the public site says it. Server-only: it reads the
// process environment.
//
// WHY THIS IS NOT JUST `paidLaunchState()`. `@repo/legal/launch` describes the PAID_MARKETS table,
// which is empty and stays empty. The console does not open its first sale through that table. It
// opens the Stripe DIRECT-SALE cells (`directSaleCell` in `@repo/legal/commerce`, Alethia as the
// seller) once a live direct sale is configured on the deployment: `BILLING_PROVIDER=stripe` with
// `STRIPE_CARD_CHECKOUT=1`, the NRA e-shop number and `STRIPE_TAX_ENABLED=true`
// (apps/console/lib/billing/provider/direct-card.ts and eligibility.ts `marketOpen` in the app
// repo). Read alone, the launch state would keep this site saying "not on sale" after checkout opens.
//
// ONE SWITCH FOR BOTH. On the production box the marketing container is started with the SAME
// `env_file: .env` as the console (deploy/prod/docker-compose.prod.yml in the app repo), and that file
// is assembled from the `alethia/prod/env` vault on every console deploy. So the keys the console
// reads reach this process too, and this module reads them with the console's rules. Turning the
// checkout on is one vault change and one console deploy, and the pricing page follows in the same
// deploy (compose recreates a service whose environment changed). There is no second flag to forget.
//
// AND A DATE. On top of the switch, nothing is shown as on sale before `DIRECT_SALE_OPENS_ON`, as a
// calendar day in `DIRECT_SALE_TIME_ZONE`. The switch can be written into the vault ahead of the day
// (the go-live runbook rehearses the deploy on 31 Dec), and the page must not announce a sale on that
// rehearsal. The date is checked at REQUEST time: every page that calls this is rendered per request
// (the site's next-intl request config reads cookies and headers, and the pricing page opts out of
// static rendering explicitly), so the page flips at Sofia midnight without a rebuild or a deploy.
//
// FAILS CLOSED. A missing, blank or malformed key, a date before the opening day, or an unreadable
// date all leave the page on the launch state, which says "not on sale yet" today.

import {
	PAID_MARKETS,
	PAYER_CAPACITIES,
	type PaidMarketCell,
	VAT_ID_STATUSES,
	directSaleCell,
	vatIdGivenOf,
} from "@repo/legal/commerce";
import { LEGAL_ENTITY } from "@repo/legal/entity";
import {
	DECIDED_MARKET_COUNTRIES,
	type LaunchState,
	currentPaidLaunchInputs,
	paidLaunchState,
} from "@repo/legal/launch";

/** The process environment, or a stand-in for it in a test. */
export type Env = Readonly<Record<string, string | undefined>>;

/**
 * The first day paid plans are shown as on sale, as `YYYY-MM-DD` in `DIRECT_SALE_TIME_ZONE`. It is the
 * day the go-live runbook (docs/releases/paid-golive-2027.md in the app repo) switches the checkout on.
 * Moving the launch is a change to this line, in its own reviewed PR.
 */
export const DIRECT_SALE_OPENS_ON = "2027-01-02";

/** The zone `DIRECT_SALE_OPENS_ON` is a calendar day in: the seller's, so midnight is Sofia's midnight. */
export const DIRECT_SALE_TIME_ZONE = "Europe/Sofia";

/** The shape the console accepts for the NRA e-shop number (`nraEshopNumber` in direct-card.ts). */
const NRA_ESHOP_NUMBER_SHAPE = /^[0-9A-Za-z-]{1,10}$/;

/**
 * Whether a LIVE direct sale is configured, read the way the console reads it: `BILLING_PROVIDER` is
 * `stripe` (trimmed, exact), `STRIPE_CARD_CHECKOUT` is exactly "1" (trimmed), `NRA_ESHOP_NUMBER` is a
 * well-formed number equal to the published one (`LEGAL_ENTITY.eShopRegistrationNumber`, which the
 * imprint shows), and `STRIPE_TAX_ENABLED` is exactly "true". The console's test-mode waiver is NOT
 * read: a test key moves no money, so it sells nothing a public page could advertise.
 */
export function directSaleConfigured(env: Env): boolean {
	const number = env.NRA_ESHOP_NUMBER?.trim() ?? "";
	return (
		env.BILLING_PROVIDER?.trim() === "stripe" &&
		env.STRIPE_CARD_CHECKOUT?.trim() === "1" &&
		NRA_ESHOP_NUMBER_SHAPE.test(number) &&
		number === LEGAL_ENTITY.eShopRegistrationNumber &&
		env.STRIPE_TAX_ENABLED === "true"
	);
}

/** `now` as a `YYYY-MM-DD` calendar day in `DIRECT_SALE_TIME_ZONE`, or null if it cannot be read. */
export function sellerDay(now: Date): string | null {
	if (Number.isNaN(now.getTime())) return null;
	const parts = new Intl.DateTimeFormat("en-US", {
		timeZone: DIRECT_SALE_TIME_ZONE,
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).formatToParts(now);
	const part = (type: Intl.DateTimeFormatPartTypes): string =>
		parts.find((p) => p.type === type)?.value ?? "";
	const day = `${part("year")}-${part("month")}-${part("day")}`;
	return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
}

/** Whether `now` is on or after `DIRECT_SALE_OPENS_ON` in the seller's zone. */
export function directSaleDayReached(now: Date): boolean {
	const day = sellerDay(now);
	return day !== null && day >= DIRECT_SALE_OPENS_ON;
}

/**
 * The direct-sale cells inside the decided markets, as `PaidMarketCell`s so the launch package's
 * `openMarketSummary` can word them. DERIVED from `directSaleCell` — the rule the console's gate
 * applies — over every decided country, capacity and VAT-number status, so this list cannot name a
 * buyer the console refuses. It names only the decided markets (the EU, the US and Canada); the rule
 * also serves businesses elsewhere, which the page leaves unsaid rather than overclaims.
 */
export function directSaleCells(): PaidMarketCell[] {
	const evidence = `Direct sale (Alethia as the seller) from ${DIRECT_SALE_OPENS_ON}, STRIPE_CARD_CHECKOUT`;
	return DECIDED_MARKET_COUNTRIES.flatMap((country) =>
		PAYER_CAPACITIES.flatMap((capacity): PaidMarketCell[] => {
			if (capacity === "consumer") {
				return directSaleCell(country, capacity).open ? [{ country, capacity, evidence }] : [];
			}
			const open = VAT_ID_STATUSES.filter(
				(status) => directSaleCell(country, capacity, vatIdGivenOf(status)).open,
			);
			if (open.length === VAT_ID_STATUSES.length) return [{ country, capacity, evidence }];
			return open.map((vatId) => ({ country, capacity, vatId, evidence }));
		}),
	);
}

/** What the public site says about buying: the paid and trial state, and the cells open to buyers. */
export interface PaidAvailability {
	readonly paid: LaunchState;
	/** The same gate as `paid` (the trial sits behind the paid gate, in the console and here). */
	readonly trial: LaunchState;
	/** The open cells, for `openMarketSummary`. Empty while nothing is on sale. */
	readonly openCells: readonly PaidMarketCell[];
}

/**
 * Whether paid plans and the trial can be started today, for the public site.
 *
 * Open when a live direct sale is configured (`directSaleConfigured`) AND the opening day has come in
 * Sofia (`directSaleDayReached`); otherwise exactly `paidLaunchState()` over the PAID_MARKETS table,
 * which today reads "closed". An invalid `now` reads as closed.
 *
 * @param now the moment asked about; the clock by default.
 * @param env the environment; `process.env` by default.
 */
export function paidAvailability(now: Date = new Date(), env: Env = process.env): PaidAvailability {
	if (directSaleConfigured(env) && directSaleDayReached(now)) {
		const open: LaunchState = { status: "open" };
		return { paid: open, trial: open, openCells: [...PAID_MARKETS, ...directSaleCells()] };
	}
	if (Number.isNaN(now.getTime())) {
		// An unreadable clock cannot place the day, so nothing is announced and nothing is open.
		const closed: LaunchState = { status: "closed", lapsedAnnouncement: null };
		return { paid: closed, trial: closed, openCells: PAID_MARKETS };
	}
	const state = paidLaunchState(currentPaidLaunchInputs(now));
	return { paid: state.paid, trial: state.trial, openCells: PAID_MARKETS };
}
