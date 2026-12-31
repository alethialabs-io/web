// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { directSaleCell, VAT_ID_STATUSES, vatIdGivenOf } from "@repo/legal/commerce";
import { openMarketSummary } from "@repo/legal/launch";
import { describe, expect, it } from "vitest";
import {
	DIRECT_SALE_OPENS_ON_ENV,
	directSaleCells,
	directSaleConfigured,
	directSaleDayReached,
	directSaleOpensOnSetting,
	paidAvailability,
	sellerDay,
} from "../lib/billing/paid-availability";

// Values written out by hand, not derived from the module under test.
/** Every switch on EXCEPT the first sale day, which has no default. */
const SWITCHES_ON: Readonly<Record<string, string>> = {
	BILLING_PROVIDER: "stripe",
	STRIPE_CARD_CHECKOUT: "1",
	NRA_ESHOP_NUMBER: "RF0008781",
	STRIPE_TAX_ENABLED: "true",
};
/** Every switch on, with a first sale day set (an example day, not a decided one). */
const LIVE: Readonly<Record<string, string>> = { ...SWITCHES_ON, DIRECT_SALE_OPENS_ON: "2027-03-15" };
/** 23:59:59 on 14 Mar 2027 in Sofia (UTC+2). */
const LAST_CLOSED_SECOND = new Date("2027-03-14T21:59:59Z");
/** 00:00:00 on 15 Mar 2027 in Sofia. */
const OPENING_MOMENT = new Date("2027-03-14T22:00:00Z");

describe("the first sale day", () => {
	it("is read from DIRECT_SALE_OPENS_ON, the console's key", () => {
		expect(DIRECT_SALE_OPENS_ON_ENV).toBe("DIRECT_SALE_OPENS_ON");
	});

	it("has no default: unset or blank reads as unset", () => {
		expect(directSaleOpensOnSetting({})).toEqual({ kind: "unset" });
		expect(directSaleOpensOnSetting({ DIRECT_SALE_OPENS_ON: "" })).toEqual({ kind: "unset" });
		expect(directSaleOpensOnSetting({ DIRECT_SALE_OPENS_ON: "   " })).toEqual({ kind: "unset" });
	});

	it("reads a real day, trimmed", () => {
		expect(directSaleOpensOnSetting({ DIRECT_SALE_OPENS_ON: " 2027-03-15 " })).toEqual({
			kind: "day",
			day: "2027-03-15",
		});
	});

	it.each(["2027-02-30", "2027-13-01", "2027-3-15", "15.03.2027", "tomorrow", "2027-03-15T00:00"])(
		"reads %s as malformed",
		(value) => {
			expect(directSaleOpensOnSetting({ DIRECT_SALE_OPENS_ON: value })).toEqual({ kind: "malformed" });
		},
	);

	it("is a calendar day in Sofia, not in UTC", () => {
		expect(sellerDay(LAST_CLOSED_SECOND)).toBe("2027-03-14");
		expect(sellerDay(OPENING_MOMENT)).toBe("2027-03-15");
		// Summer time: Sofia is UTC+3.
		expect(sellerDay(new Date("2027-07-01T21:30:00Z"))).toBe("2027-07-02");
	});

	it("reads an invalid date as no day at all", () => {
		expect(sellerDay(new Date("not a date"))).toBeNull();
		expect(directSaleDayReached(new Date("not a date"), LIVE)).toBe(false);
		expect(paidAvailability(new Date("not a date"), LIVE).paid.status).toBe("closed");
	});
});

describe("unset first sale day: the paid launch is held", () => {
	it.each([
		["1 Jan 2027", new Date("2027-01-01T12:00:00Z")],
		["2 Jan 2027", new Date("2027-01-02T12:00:00Z")],
		["2 Jan 2027 at Sofia midnight", new Date("2027-01-01T22:00:00Z")],
		["1 Jun 2027", new Date("2027-06-01T12:00:00Z")],
	])("is not on sale on %s with every other switch on", (_label, now) => {
		for (const env of [SWITCHES_ON, { ...SWITCHES_ON, DIRECT_SALE_OPENS_ON: "" }]) {
			expect(directSaleConfigured(env)).toBe(true);
			expect(directSaleDayReached(now, env)).toBe(false);
			const state = paidAvailability(now, env);
			expect(state.paid.status).not.toBe("open");
			expect(state.trial.status).not.toBe("open");
			expect(state.openCells).toEqual([]);
		}
	});

	it("announces no date", () => {
		const state = paidAvailability(new Date("2027-01-02T12:00:00Z"), SWITCHES_ON);
		expect(state.paid.status).toBe("closed");
		expect(state.trial.status).toBe("closed");
	});
});

describe("malformed first sale day", () => {
	it.each(["2027-02-30", "2027/01/02", "02.01.2027", "2027-1-2", "yes"])(
		"%s is never on sale, even years later, with every other switch on",
		(value) => {
			const env = { ...SWITCHES_ON, DIRECT_SALE_OPENS_ON: value };
			for (const now of [new Date("2027-01-02T12:00:00Z"), new Date("2030-06-01T12:00:00Z")]) {
				expect(paidAvailability(now, env).paid.status).not.toBe("open");
				expect(paidAvailability(now, env).openCells).toEqual([]);
			}
		},
	);
});

describe("directSaleConfigured", () => {
	it("is on only with all four keys exactly as the console reads them", () => {
		expect(directSaleConfigured(LIVE)).toBe(true);
		expect(directSaleConfigured({ ...LIVE, STRIPE_CARD_CHECKOUT: " 1 " })).toBe(true);
	});

	it.each([
		["nothing set", {}],
		["no provider", { ...LIVE, BILLING_PROVIDER: undefined }],
		["Paddle as the provider", { ...LIVE, BILLING_PROVIDER: "paddle" }],
		["the switch off", { ...LIVE, STRIPE_CARD_CHECKOUT: undefined }],
		["the switch as \"true\"", { ...LIVE, STRIPE_CARD_CHECKOUT: "true" }],
		["no e-shop number", { ...LIVE, NRA_ESHOP_NUMBER: "" }],
		["an e-shop number that is not the published one", { ...LIVE, NRA_ESHOP_NUMBER: "RF0000001" }],
		["Stripe Tax off", { ...LIVE, STRIPE_TAX_ENABLED: "false" }],
		["Stripe Tax as \"TRUE\"", { ...LIVE, STRIPE_TAX_ENABLED: "TRUE" }],
	])("is off with %s", (_label, env) => {
		expect(directSaleConfigured(env)).toBe(false);
		expect(paidAvailability(OPENING_MOMENT, env).paid.status).not.toBe("open");
	});
});

describe("paidAvailability", () => {
	it("is not on sale today, whatever the switch says", () => {
		const today = new Date("2026-12-09T12:00:00Z");
		for (const env of [{}, SWITCHES_ON, LIVE]) {
			const state = paidAvailability(today, env);
			expect(state.paid.status).toBe("closed");
			expect(state.trial.status).toBe("closed");
			expect(state.openCells).toEqual([]);
		}
	});

	it("stays closed on the last second before Sofia's midnight, with the switch on", () => {
		expect(paidAvailability(LAST_CLOSED_SECOND, LIVE).paid.status).toBe("closed");
	});

	it("stays closed after the day without the switch", () => {
		const state = paidAvailability(OPENING_MOMENT, {});
		expect(state.paid.status).toBe("closed");
		expect(state.openCells).toEqual([]);
	});

	it("opens at Sofia's midnight in summer time too (UTC+3)", () => {
		const env = { ...SWITCHES_ON, DIRECT_SALE_OPENS_ON: "2027-07-02" };
		expect(paidAvailability(new Date("2027-07-01T20:59:59Z"), env).paid.status).toBe("closed");
		expect(paidAvailability(new Date("2027-07-01T21:00:00Z"), env).paid.status).toBe("open");
	});

	it("stays closed on a set day without the switch", () => {
		expect(paidAvailability(OPENING_MOMENT, { DIRECT_SALE_OPENS_ON: "2027-03-15" }).paid.status).toBe("closed");
	});

	it("opens paid and the trial exactly at Sofia's midnight on the set day with the switch on", () => {
		expect(directSaleDayReached(LAST_CLOSED_SECOND, LIVE)).toBe(false);
		expect(directSaleDayReached(OPENING_MOMENT, LIVE)).toBe(true);
		const state = paidAvailability(OPENING_MOMENT, LIVE);
		expect(state.paid).toEqual({ status: "open" });
		expect(state.trial).toEqual({ status: "open" });
		expect(state.openCells.length).toBeGreaterThan(0);
	});
});

describe("directSaleCells", () => {
	it("names only buyers the console's direct-sale rule serves", () => {
		for (const cell of directSaleCells()) {
			const statuses = cell.vatId ? [cell.vatId] : VAT_ID_STATUSES;
			for (const status of cell.capacity === "consumer" ? [null] : statuses) {
				const vatIdGiven = status === null ? null : vatIdGivenOf(status);
				expect(directSaleCell(cell.country, cell.capacity, vatIdGiven).open).toBe(true);
			}
		}
	});

	it("never offers a consumer outside the EU", () => {
		const consumers = directSaleCells().filter((cell) => cell.capacity === "consumer");
		expect(consumers.map((cell) => cell.country)).not.toContain("US");
		expect(consumers.map((cell) => cell.country)).not.toContain("CA");
		expect(consumers).toHaveLength(27);
	});

	it("reads as the direct-sale market in both languages", () => {
		expect(openMarketSummary(directSaleCells(), "en")).toBe(
			"businesses in Bulgaria, the US, and Canada, EU businesses with a VAT number, and individuals in the EU",
		);
		expect(openMarketSummary(directSaleCells(), "bg")).toBe(
			"фирми в България, САЩ и Канада, фирми от ЕС с ДДС номер и физически лица в ЕС",
		);
	});
});
