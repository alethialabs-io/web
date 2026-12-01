// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The staff app's half of the gift wire contract: the form schema, the create body built from it
// (a recipient only when one was given), the expiry-day bounds against the console's 365-day ceiling,
// the parse of the console's answers, and the list query.

import { describe, expect, it } from "vitest";
import {
	createdGiftSchema,
	expiryDayRefusal,
	giftFormDefaults,
	giftFormSchema,
	giftListQuery,
	giftPageSchema,
	giftViewSchema,
	MAX_EXPIRY_DAYS_AHEAD,
	parseStatusParam,
	recipientRecorded,
	revokeRefusalMessage,
	toCreateGiftBody,
	utcDayAfter,
} from "../../../lib/platform/gifts";

const NOW = new Date("2026-11-28T15:30:00.000Z");

/** A gift exactly as the console's toStaffView serialises it. */
const GIFT = {
	id: "00000000-0000-4000-8000-000000000001",
	plan: "team",
	termMonths: 3,
	seats: null,
	note: null,
	state: "issued",
	expiresAt: "2026-12-28T15:30:00.000Z",
	createdAt: "2026-11-28T15:30:00.000Z",
	createdByEmail: "staff@example.com",
	revokedAt: null,
	revokedByEmail: null,
	redeemedAt: null,
	redeemedOrgId: null,
	creditId: null,
};

describe("giftFormDefaults", () => {
	it("starts at one month with the code expiring 30 days out", () => {
		expect(giftFormDefaults(NOW)).toMatchObject({ termMonths: "1", expiresOn: "2026-12-28", seats: "" });
	});
});

describe("toCreateGiftBody", () => {
	const values = (over: Partial<ReturnType<typeof giftFormDefaults>> = {}) =>
		giftFormSchema.parse({ ...giftFormDefaults(NOW), reason: "launch partner", ...over });

	it("sends Pro under the id the deployed console accepts (still `team`), the numeric term, null seats and note, and the end of the chosen day", () => {
		expect(toCreateGiftBody(values({ termMonths: "12" }))).toEqual({
			termMonths: 12,
			plan: "team",
			seats: null,
			note: null,
			expiresAt: "2026-12-28T23:59:59.999Z",
		});
	});

	it("omits recipientEmail entirely when none was given", () => {
		expect("recipientEmail" in toCreateGiftBody(values())).toBe(false);
	});

	it("carries seats, a trimmed note and the recipient when given", () => {
		expect(
			toCreateGiftBody(values({ seats: " 5 ", note: "  enjoy ", recipientEmail: " a@b.co " })),
		).toMatchObject({ seats: 5, note: "enjoy", recipientEmail: "a@b.co" });
	});

	it.each(["0", "1.5", "abc", "10001"])("refuses %j seats", (seats) => {
		expect(giftFormSchema.safeParse({ ...giftFormDefaults(NOW), reason: "r", seats }).success).toBe(false);
	});

	it("refuses a blank reason and a malformed recipient", () => {
		expect(giftFormSchema.safeParse({ ...giftFormDefaults(NOW), reason: "  " }).success).toBe(false);
		expect(
			giftFormSchema.safeParse({ ...giftFormDefaults(NOW), reason: "r", recipientEmail: "nope" }).success,
		).toBe(false);
	});
});

describe("expiryDayRefusal", () => {
	it("allows today and the last offered day, whose end is inside the console's 365 days", () => {
		expect(expiryDayRefusal("2026-11-28", NOW)).toBeNull();
		const last = utcDayAfter(NOW, MAX_EXPIRY_DAYS_AHEAD);
		expect(expiryDayRefusal(last, NOW)).toBeNull();
		const endOfLast = new Date(`${last}T23:59:59.999Z`).getTime();
		// The console's ceiling, measured from the earliest moment of today it could be asked.
		const startOfToday = new Date("2026-11-28T00:00:00.000Z").getTime();
		expect(endOfLast).toBeLessThanOrEqual(startOfToday + 365 * 86_400_000);
	});

	it("refuses yesterday, the day after the last, and a non-date", () => {
		expect(expiryDayRefusal("2026-11-27", NOW)).toMatch(/past/);
		expect(expiryDayRefusal(utcDayAfter(NOW, MAX_EXPIRY_DAYS_AHEAD + 1), NOW)).toMatch(/at most/);
		expect(expiryDayRefusal("28/11/2026", NOW)).not.toBeNull();
	});
});

describe("the console's answers", () => {
	it("parses a page and a created gift", () => {
		expect(giftPageSchema.parse({ gifts: [GIFT], nextBefore: GIFT.createdAt }).gifts).toHaveLength(1);
		expect(createdGiftSchema.parse({ gift: GIFT, code: "GIFT-7K3QD-M9XDA-P2WNR-8HTNV" }).code).toBe(
			"GIFT-7K3QD-M9XDA-P2WNR-8HTNV",
		);
	});

	it("keeps parsing when the console adds a field", () => {
		expect(giftPageSchema.safeParse({ gifts: [{ ...GIFT, somethingNew: 1 }], nextBefore: null }).success).toBe(true);
	});

	it.each(["team", "pro"])("reads a %j gift as Pro (`pro`), either side of the console's #7989 rename", (plan) => {
		const page = giftPageSchema.parse({ gifts: [{ ...GIFT, plan }], nextBefore: null });
		expect(page.gifts[0]?.plan).toBe("pro");
	});

	it("refuses a plan other than Pro", () => {
		expect(giftPageSchema.safeParse({ gifts: [{ ...GIFT, plan: "enterprise" }], nextBefore: null }).success).toBe(
			false,
		);
	});
});

describe("recipientRecorded", () => {
	const gift = giftViewSchema.parse(GIFT);

	it("is false when the console's gift does not carry the recipient (it does not know the field)", () => {
		expect(recipientRecorded(gift, "a@b.co")).toBe(false);
	});

	it("is true when the console echoes the recipient it was sent", () => {
		expect(recipientRecorded({ ...gift, recipientEmail: "A@b.co" }, "a@b.co")).toBe(true);
	});

	it("is false when no recipient was sent", () => {
		expect(recipientRecorded({ ...gift, recipientEmail: "a@b.co" }, undefined)).toBe(false);
	});
});

describe("the list", () => {
	it("builds the query with only the filters given", () => {
		expect(giftListQuery({})).toBe("limit=50");
		expect(giftListQuery({ status: "revoked", before: GIFT.createdAt })).toBe(
			"status=revoked&before=2026-11-28T15%3A30%3A00.000Z&limit=50",
		);
	});

	it("reads only a known status from the URL", () => {
		expect(parseStatusParam("expired")).toBe("expired");
		expect(parseStatusParam("bogus")).toBeUndefined();
		expect(parseStatusParam(undefined)).toBeUndefined();
	});

	it("words the console's revoke refusals and passes other text through", () => {
		expect(revokeRefusalMessage("already_redeemed")).toMatch(/redeemed/);
		expect(revokeRefusalMessage("boom")).toBe("boom");
	});
});
