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
// AND A FIRST SALE DAY THAT IS SET AND HAS COME. On top of the switch, nothing is shown as on sale
// unless the deployment names the first sale day in `DIRECT_SALE_OPENS_ON` (YYYY-MM-DD, a calendar day
// in `DIRECT_SALE_TIME_ZONE`) and that day has come. There is NO default day: the paid launch is held
// until the maintainer opens it by configuration, and no date is announced (ruling of 31 Dec 2026,
// which removed the fixed day an earlier ruling had hard-coded here). This is the console's own rule,
// read from the same key in the same `.env` (`directSaleOpensOnSetting` in direct-card.ts in the app
// repo), so the page and the checkout cannot disagree: unset or blank is never on sale, a value that
// is not a real calendar day is never on sale, and a real day opens at 00:00 Sofia on that day.
//
// READ AT REQUEST TIME, NEVER AT BUILD. The key is a plain server environment variable (not
// `NEXT_PUBLIC_*`), so Next.js does not inline it into the build; it is read from `process.env` on each
// call. Every page that calls this is rendered per request: /pricing, / and /home declare `dynamic =
// "force-dynamic"` (and the site's next-intl request config reads
// request headers in i18n/request.ts anyway). So the answer is neither frozen into the image nor into a
// prerendered page: a vault change plus a redeploy opens the page, and a set day flips it at Sofia
// midnight without one.
//
// FAILS CLOSED. A missing, blank or malformed key, a day still ahead, or an unreadable clock all leave
// the page on the launch state, which says "not on sale yet" today.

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
 * The environment variable naming the first day paid plans are shown as on sale (YYYY-MM-DD, a calendar
 * day in `DIRECT_SALE_TIME_ZONE`) — the same key the console's checkout reads. There is no default:
 * unset or blank, nothing is on sale.
 */
export const DIRECT_SALE_OPENS_ON_ENV = "DIRECT_SALE_OPENS_ON";

/** The zone `DIRECT_SALE_OPENS_ON` names a calendar day in: the seller's, so midnight is Sofia's midnight. */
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

const CALENDAR_DAY_SHAPE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Whether `value` is a real calendar day written YYYY-MM-DD (so 2027-02-30 is not), as the console reads it. */
function isCalendarDay(value: string): boolean {
	const match = CALENDAR_DAY_SHAPE.exec(value);
	if (match === null) return false;
	const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
	return date.toISOString().slice(0, 10) === value;
}

/**
 * The reading of `DIRECT_SALE_OPENS_ON`: `unset` when it is unset or blank (nothing on sale — there is
 * no default day), `malformed` when it is set to anything that is not a real calendar day, else the
 * day, trimmed. The console's `directSaleOpensOnSetting`, rule for rule.
 */
export type DirectSaleOpensOnSetting =
	| { readonly kind: "unset" }
	| { readonly kind: "malformed" }
	| { readonly kind: "day"; readonly day: string };

/** THE one reading of `DIRECT_SALE_OPENS_ON` on this site — see {@link DirectSaleOpensOnSetting}. */
export function directSaleOpensOnSetting(env: Env): DirectSaleOpensOnSetting {
	const value = env[DIRECT_SALE_OPENS_ON_ENV]?.trim() ?? "";
	if (value === "") return { kind: "unset" };
	return isCalendarDay(value) ? { kind: "day", day: value } : { kind: "malformed" };
}

/**
 * Whether a first sale day is set in `env` and `now` is on or after it in the seller's zone. False when
 * the key is unset, blank or malformed, and for an unreadable `now`.
 */
export function directSaleDayReached(now: Date, env: Env): boolean {
	const setting = directSaleOpensOnSetting(env);
	if (setting.kind !== "day") return false;
	const day = sellerDay(now);
	return day !== null && day >= setting.day;
}

/**
 * The direct-sale cells inside the decided markets, as `PaidMarketCell`s so the launch package's
 * `openMarketSummary` can word them. DERIVED from `directSaleCell` — the rule the console's gate
 * applies — over every decided country, capacity and VAT-number status, so this list cannot name a
 * buyer the console refuses. It names only the decided markets (the EU, the US and Canada); the rule
 * also serves businesses elsewhere, which the page leaves unsaid rather than overclaims.
 */
export function directSaleCells(): PaidMarketCell[] {
	const evidence = "Direct sale (Alethia as the seller), STRIPE_CARD_CHECKOUT and DIRECT_SALE_OPENS_ON";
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
 * Open when a live direct sale is configured (`directSaleConfigured`) AND `DIRECT_SALE_OPENS_ON` names
 * a day that has come in Sofia (`directSaleDayReached`); otherwise exactly `paidLaunchState()` over the PAID_MARKETS table,
 * which today reads "closed". An invalid `now` reads as closed.
 *
 * @param now the moment asked about; the clock by default.
 * @param env the environment; `process.env` by default.
 */
export function paidAvailability(now: Date = new Date(), env: Env = process.env): PaidAvailability {
	if (directSaleConfigured(env) && directSaleDayReached(now, env)) {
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
