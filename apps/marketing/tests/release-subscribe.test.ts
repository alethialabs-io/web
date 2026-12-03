// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The public release-email box (lib/releases/subscribe.ts). What must hold: the form refuses what is
// not an email address with a plain-English message, and the confirm page has copy for every outcome.
// The server half (settings, the confirm path, SES) is tests/release-confirm.test.ts.

import { describe, expect, it } from "vitest";
import {
	normalizeEmail,
	releaseConfirmCopy,
	releaseConfirmTokenSchema,
	releaseSubscribeSchema,
	type ReleaseConfirmOutcome,
} from "../lib/releases/subscribe";

describe("the subscribe form", () => {
	it("accepts an address, trimmed", () => {
		const parsed = releaseSubscribeSchema.safeParse({ email: "  Jordan@Acme.com " });
		expect(parsed.success).toBe(true);
		expect(parsed.data?.email).toBe("Jordan@Acme.com");
	});

	it.each([
		["", "Enter your email."],
		["   ", "Enter your email."],
		["jordan", "Enter a valid email address."],
		["jordan@", "Enter a valid email address."],
		[`${"a".repeat(320)}@acme.com`, "That address is too long."],
	])("refuses %j with %j", (email, message) => {
		const parsed = releaseSubscribeSchema.safeParse({ email });
		expect(parsed.success).toBe(false);
		expect(parsed.error?.issues[0]?.message).toBe(message);
	});

	it("keeps the honeypot so the server can drop bots", () => {
		const parsed = releaseSubscribeSchema.safeParse({ email: "jordan@acme.com", website: "https://spam.example" });
		expect(parsed.data?.website).toBe("https://spam.example");
	});

	it("files one person under one lower-case address", () => {
		expect(normalizeEmail("  Jordan@Acme.COM ")).toBe("jordan@acme.com");
	});

	it("bounds the confirm token's size before it is checked", () => {
		expect(releaseConfirmTokenSchema.safeParse("short").success).toBe(false);
		expect(releaseConfirmTokenSchema.safeParse("x".repeat(3000)).success).toBe(false);
		expect(releaseConfirmTokenSchema.safeParse("abcdefghij.klmnop").success).toBe(true);
	});
});

describe("the confirm page's copy", () => {
	it.each<ReleaseConfirmOutcome["kind"]>(["subscribed", "expired", "invalid", "rate_limited", "unavailable"])("has a title and a sentence for %s", (kind) => {
		const copy = releaseConfirmCopy({ kind });
		expect(copy.title.length).toBeGreaterThan(0);
		expect(copy.text.length).toBeGreaterThan(0);
		expect(copy.confirmed).toBe(kind === "subscribed");
	});
});
