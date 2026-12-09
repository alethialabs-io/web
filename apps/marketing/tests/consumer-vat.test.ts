// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { EU_CONSUMER_VAT_PERCENT, eurConsumerPrice } from "../lib/billing/consumer-vat";
import { EN_MESSAGES, MESSAGES } from "../i18n/messages";

describe("eurConsumerPrice", () => {
	it("adds 20% to the catalog's EUR minor units", () => {
		// Expected values written out by hand, not derived from the function's own inputs.
		expect(eurConsumerPrice({ usd: 2000, eur: 1800 })).toBe("€21.60");
		expect(eurConsumerPrice({ usd: 10000, eur: 9000 })).toBe("€108.00");
	});

	it("shows nothing when the entry has no EUR figure", () => {
		expect(eurConsumerPrice({ usd: 2000 })).toBeNull();
		expect(eurConsumerPrice(undefined)).toBeNull();
	});

	it("shows nothing for a free entry", () => {
		expect(eurConsumerPrice({ usd: 0, eur: 0 })).toBeNull();
	});
});

describe("the VAT-inclusive suffix", () => {
	it("names the rate the arithmetic uses", () => {
		expect(EU_CONSUMER_VAT_PERCENT).toBe(20);
		// The page fills `{percent}` with EU_CONSUMER_VAT_PERCENT, so every language says the rate
		// the arithmetic uses rather than a number typed into the copy.
		const fill = (message: string): string => message.replace("{percent}", String(EU_CONSUMER_VAT_PERCENT));
		expect(fill(EN_MESSAGES.pricing.tier.consumerVat)).toBe("incl. 20% VAT for EU consumers");
		expect(fill(MESSAGES.bg.pricing.tier.consumerVat)).toContain("20%");
		expect(MESSAGES.bg.pricing.tier.consumerVat).not.toMatch(/\d/);
	});
});
