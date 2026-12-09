// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { directSaleCell, VAT_ID_STATUSES, vatIdGivenOf } from "@repo/legal/commerce";
import { openMarketSummary } from "@repo/legal/launch";
import { describe, expect, it } from "vitest";
import {
	DIRECT_SALE_OPENS_ON,
	directSaleCells,
	directSaleConfigured,
	paidAvailability,
	sellerDay,
} from "../lib/billing/paid-availability";

// Values written out by hand, not derived from the module under test.
const LIVE: Readonly<Record<string, string>> = {
	BILLING_PROVIDER: "stripe",
	STRIPE_CARD_CHECKOUT: "1",
	NRA_ESHOP_NUMBER: "RF0008781",
	STRIPE_TAX_ENABLED: "true",
};
/** 23:59:59 on 1 Jan 2027 in Sofia (UTC+2). */
const LAST_CLOSED_SECOND = new Date("2027-01-01T21:59:59Z");
/** 00:00:00 on 2 Jan 2027 in Sofia. */
const OPENING_MOMENT = new Date("2027-01-01T22:00:00Z");

describe("the go-live day", () => {
	it("is 2 January 2027", () => {
		expect(DIRECT_SALE_OPENS_ON).toBe("2027-01-02");
	});

	it("is a calendar day in Sofia, not in UTC", () => {
		expect(sellerDay(LAST_CLOSED_SECOND)).toBe("2027-01-01");
		expect(sellerDay(OPENING_MOMENT)).toBe("2027-01-02");
		// Summer time: Sofia is UTC+3.
		expect(sellerDay(new Date("2027-07-01T21:30:00Z"))).toBe("2027-07-02");
	});

	it("reads an invalid date as no day at all", () => {
		expect(sellerDay(new Date("not a date"))).toBeNull();
		expect(paidAvailability(new Date("not a date"), LIVE).paid.status).toBe("closed");
	});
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
		for (const env of [{}, LIVE]) {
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

	it("opens paid and the trial at Sofia's midnight with the switch on", () => {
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

	it("reads as the go-live market in both languages", () => {
		expect(openMarketSummary(directSaleCells(), "en")).toBe(
			"businesses in Bulgaria, the US, and Canada, EU businesses with a VAT number, and individuals in the EU",
		);
		expect(openMarketSummary(directSaleCells(), "bg")).toBe(
			"фирми в България, САЩ и Канада, фирми от ЕС с ДДС номер и физически лица в ЕС",
		);
	});
});
